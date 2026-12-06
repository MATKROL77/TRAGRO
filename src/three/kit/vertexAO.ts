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

  /** Oclusión en un punto con su normal: 0..1, o −1 si el punto quedó enterrado en otra pieza. */
  const dirsArea = hemisphere(Math.max(4, Math.round(rays / 2)));
  const sampleAt = (pt: THREE.Vector3, nn: THREE.Vector3, set = dirs): number => {
    helper.set(Math.abs(nn.x) < 0.9 ? 1 : 0, Math.abs(nn.x) < 0.9 ? 0 : 1, 0);
    t.crossVectors(helper, nn).normalize();
    b.crossVectors(nn, t);
    let sum = 0;
    let close = 0;
    for (const s of set) {
      d.set(0, 0, 0).addScaledVector(t, s.x).addScaledVector(b, s.y).addScaledVector(nn, s.z).normalize();
      ray.origin.copy(pt).addScaledVector(nn, 0.006);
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
    if (close >= set.length * 0.75) return -1;
    return Math.min(1, (sum / set.length) * strength);
  };
  const wp = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const sp = new THREE.Vector3();
  const dir = new THREE.Vector3();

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
    const keys: string[] = new Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      const ck = `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)},${n.x.toFixed(1)},${n.y.toFixed(1)},${n.z.toFixed(1)}`;
      keys[i] = ck;
      let v = cache.get(ck);
      if (v === undefined) {
        v = sampleAt(p, n);
        cache.set(ck, v);
      }
      occ[i] = v < 0 ? 0 : v;
      buried[i] = v < 0 ? 1 : 0;
    }
    // Triángulos grandes (hojas de puerta, paneles lisos): el valor de un vértice se interpola sobre
    // toda la cara, así que un herraje o un travesaño pegado a la esquina oscurecía media hoja
    // (manchas difusas). En esos vértices la oclusión es el promedio de su entorno inmediato
    // (a ~22 cm hacia adentro de cada triángulo ancho que lo toca), no la de un solo punto.
    if (!g.index) {
      const tris = new Map<string, number[]>();
      const big = new Set<string>();
      for (let t0 = 0; t0 + 2 < pos.count; t0 += 3) {
        for (let k = 0; k < 3; k++) wp[k].fromBufferAttribute(pos, t0 + k).applyMatrix4(mesh.matrixWorld);
        const e = Math.max(wp[0].distanceTo(wp[1]), wp[1].distanceTo(wp[2]), wp[2].distanceTo(wp[0]));
        // Anchos de verdad (la altura menor pasa los 25 cm): las tiras largas y finas (chapa
        // corrugada, caños) no cuentan, ahí el valor ya es local a lo ancho.
        const twiceArea = dir.subVectors(wp[1], wp[0]).cross(sp.subVectors(wp[2], wp[0])).length();
        if (e < 1e-6 || twiceArea / e < 0.25) continue;
        for (let k = 0; k < 3; k++) {
          const ck = keys[t0 + k];
          let l = tris.get(ck);
          if (!l) tris.set(ck, (l = []));
          l.push(t0);
          big.add(ck);
        }
      }
      const area = new Map<string, number>();
      for (let i = 0; i < pos.count; i++) {
        const ck = keys[i];
        if (!big.has(ck)) continue;
        let v = area.get(ck);
        if (v === undefined) {
          p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
          n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
          let acc = buried[i] ? 0 : occ[i];
          let cnt = buried[i] ? 0 : 1;
          for (const t0 of tris.get(ck) ?? []) {
            for (let k = 0; k < 3; k++) wp[k].fromBufferAttribute(pos, t0 + k).applyMatrix4(mesh.matrixWorld);
            const c = sp.copy(wp[0]).add(wp[1]).add(wp[2]).divideScalar(3);
            const targetsT = [wp[0], wp[1], wp[2], c.clone()];
            for (const q of targetsT) {
              const len = q.distanceTo(p);
              if (len < 1e-3) continue;
              dir.subVectors(q, p).divideScalar(len);
              const s = sampleAt(new THREE.Vector3().copy(p).addScaledVector(dir, Math.min(0.22, len * 0.5)), n, dirsArea);
              if (s >= 0) {
                acc += s;
                cnt++;
              }
            }
          }
          v = cnt ? acc / cnt : 0;
          area.set(ck, v);
        }
        occ[i] = v;
        buried[i] = 0;
      }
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
