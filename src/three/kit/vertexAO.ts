/**
 * Oclusión ambiental horneada por vértice (en el Web Worker, después de la geometría).
 *
 * Con el modelo en reposo, en coordenadas del semi: una BVH (three-mesh-bvh) con todas las
 * piezas (ruedas incluidas, cada instancia en su lugar) y el piso (y = 0) como plano. Para cada
 * vértice de cada malla fusionada se lanzan rayos en el hemisferio de su normal (distribución
 * coseno, secuencia fija: sin ruido entre vértices vecinos) y se cuenta qué fracción choca
 * antes de `maxDist`, pesada por la distancia. Resultado: `aOcc` (0 = libre, 1 = tapado), que
 * los materiales usan para apagar la luz indirecta (entorno) como un aoMap.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBVH } from 'three-mesh-bvh';

export interface AOOptions {
  rays?: number;
  maxDist?: number;
  /** Altura del piso (m). null = sin piso. */
  groundY?: number | null;
  strength?: number;
}

/** Direcciones del hemisferio (z = normal), coseno-ponderadas, en espiral de Fibonacci. */
function hemisphere(n: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const r = Math.sqrt(u);
    const a = i * ga;
    out.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)));
  }
  return out;
}

/** Hornea `aOcc` en cada malla de `targets` (devuelve los arrays por clave). */
export function bakeVertexAO(root: THREE.Object3D, targets: Map<string, THREE.Mesh>, opt: AOOptions = {}): Map<string, Float32Array> {
  const rays = opt.rays ?? 12;
  const maxDist = opt.maxDist ?? 0.55;
  const groundY = opt.groundY === undefined ? 0 : opt.groundY;
  const strength = opt.strength ?? 1.15;
  root.updateMatrixWorld(true);

  // Ocluyentes: todo lo que tenga geometría, en coordenadas del semi.
  const parts: THREE.BufferGeometry[] = [];
  const m4 = new THREE.Matrix4();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry?.getAttribute('position')) return;
    if (mesh.geometry.userData?.stub) return;
    const src = mesh.geometry;
    let base = new THREE.BufferGeometry();
    base.setAttribute('position', src.getAttribute('position'));
    if (src.index) {
      base.setIndex(src.index);
      base = base.toNonIndexed();
    }
    const im = mesh as unknown as THREE.InstancedMesh;
    if (im.isInstancedMesh) {
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m4);
        parts.push(base.clone().applyMatrix4(m4.premultiply(im.matrixWorld)));
      }
    } else parts.push(base.clone().applyMatrix4(mesh.matrixWorld));
  });
  const out = new Map<string, Float32Array>();
  if (!parts.length) return out;
  const occluders = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  if (!occluders) return out;
  const bvh = new MeshBVH(occluders);
  const dirs = hemisphere(rays);
  const ray = new THREE.Ray();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const t = new THREE.Vector3();
  const b = new THREE.Vector3();
  const d = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  const helper = new THREE.Vector3();

  for (const [key, mesh] of targets) {
    const g = mesh.geometry;
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const nor = g.getAttribute('normal') as THREE.BufferAttribute;
    if (!pos || !nor) continue;
    nm.getNormalMatrix(mesh.matrixWorld);
    const occ = new Float32Array(pos.count);
    // Vértices "enterrados" en otra pieza (p. ej. el borde del techo metido en el larguero): no se
    // ven, pero su valor se interpolaría sobre toda la cara. Se marcan y después toman el de sus
    // vecinos visibles del mismo triángulo (o 0).
    const buried = new Uint8Array(pos.count);
    // Vértices repetidos (misma posición y normal): se calcula una sola vez.
    const cache = new Map<string, number>();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      const ck = `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)},${n.x.toFixed(1)},${n.y.toFixed(1)},${n.z.toFixed(1)}`;
      const hit0 = cache.get(ck);
      if (hit0 !== undefined) {
        occ[i] = hit0 < 0 ? 0 : hit0;
        buried[i] = hit0 < 0 ? 1 : 0;
        continue;
      }
      helper.set(Math.abs(n.x) < 0.9 ? 1 : 0, Math.abs(n.x) < 0.9 ? 0 : 1, 0);
      t.crossVectors(helper, n).normalize();
      b.crossVectors(n, t);
      let sum = 0;
      let close = 0;
      for (const s of dirs) {
        d.set(0, 0, 0).addScaledVector(t, s.x).addScaledVector(b, s.y).addScaledVector(n, s.z).normalize();
        ray.origin.copy(p).addScaledVector(n, 0.006);
        ray.direction.copy(d);
        let dist = Infinity;
        const hit = bvh.raycastFirst(ray, THREE.DoubleSide, 0, maxDist);
        if (hit) dist = hit.distance;
        if (groundY !== null && d.y < -1e-4) {
          const tg = (groundY - ray.origin.y) / d.y;
          if (tg > 0 && tg < dist) dist = tg;
        }
        if (dist < maxDist) sum += 1 - (dist / maxDist) * 0.6;
        if (dist < 0.02) close++;
      }
      if (close >= rays * 0.75) {
        buried[i] = 1;
        cache.set(ck, -1);
        continue;
      }
      const v = Math.min(1, (sum / rays) * strength);
      cache.set(ck, v);
      occ[i] = v;
    }
    // Enterrados: promedio de los vértices visibles de su triángulo (geometría no indexada).
    if (!g.index) {
      for (let i = 0; i < pos.count; i++) {
        if (!buried[i]) continue;
        const t0 = i - (i % 3);
        let acc = 0;
        let n = 0;
        for (let k = t0; k < t0 + 3 && k < pos.count; k++)
          if (!buried[k]) {
            acc += occ[k];
            n++;
          }
        occ[i] = n ? acc / n : 0;
      }
    }
    out.set(key, occ);
  }
  occluders.dispose();
  return out;
}
