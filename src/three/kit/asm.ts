/**
 * Ensamblador: junta cientos de piezas chicas en muy pocas mallas (una por
 * material y por nodo móvil). Menos draw calls = más fps en GPU integradas.
 */
import * as THREE from 'three';
import { geoMode, stubGeometry } from './geo';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MatKey, MaterialSet } from '../materials';

interface NodeDef {
  parent: string | null;
  /** Punto de pivote en coordenadas del semi (pose de reposo). */
  pivot: THREE.Vector3;
}

interface Bucket {
  node: string;
  mat: MatKey;
  geos: THREE.BufferGeometry[];
}

export interface BuiltAssembly {
  root: THREE.Group;
  nodes: Record<string, THREE.Group>;
  /** Mallas fusionadas por nodo y material ("nodo|material"): el worker devuelve su geometría con esta clave. */
  buckets: Map<string, THREE.Mesh>;
  dispose: () => void;
  triangles: number;
  meshes: number;
}

/**
 * Piezas chicas o planas que no aportan sombra visible: no entran en la pasada de
 * sombras (menos draw calls por cuadro).
 */
const NO_SHADOW: MatKey[] = ['lensRed', 'lensAmber', 'lensWhite', 'lensTurnL', 'lensTurnR', 'lensWarn', 'reflex', 'plate', 'speed', 'flapPrint', 'glass'];

/** Materiales cuya geometría lleva el atributo de proyección del logo/texto. */
const LIVERY_MATS: MatKey[] = ['bodyPaint', 'lona', 'container'];

function normalize(g: THREE.BufferGeometry): THREE.BufferGeometry {
  // mergeGeometries exige los mismos atributos en todas las piezas.
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
  }
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
  if (g.index) {
    const ng = g.toNonIndexed();
    g.dispose();
    g = ng;
  }
  g.morphAttributes = {};
  return geoMode.lowDetail ? g : subdivideLarge(g);
}

/**
 * Parte los triángulos grandes (más de ~0,08 m²) por la arista más larga hasta que queden
 * chicos: la oclusión ambiental por vértice necesita vértices adentro de las caras grandes (si
 * no, la de los bordes se interpolaría sobre toda la cara). Los triángulos largos y finos (caños,
 * hilos) no se tocan.
 */
function subdivideLarge(g: THREE.BufferGeometry, maxArea = 0.08, maxEdge = 0.55): THREE.BufferGeometry {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const n = pos.count;
  let needs = false;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const area = (i: number) => {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    return b.sub(a).cross(c.sub(a)).length() / 2;
  };
  for (let i = 0; i < n && !needs; i += 3) if (area(i) > maxArea) needs = true;
  if (!needs) return g;
  type V = number[];
  const P: V[] = [];
  const N: V[] = [];
  const U: V[] = [];
  const lerp = (x: V, y: V) => x.map((v, k) => (v + y[k]) / 2);
  const len = (x: V, y: V) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  const triArea = (p: V[]) => {
    a.set(p[0][0], p[0][1], p[0][2]);
    b.set(p[1][0] - a.x, p[1][1] - a.y, p[1][2] - a.z);
    c.set(p[2][0] - a.x, p[2][1] - a.y, p[2][2] - a.z);
    return b.cross(c).length() / 2;
  };
  const emit = (p: V[], nn: V[], u: V[], depth: number) => {
    const e = [len(p[0], p[1]), len(p[1], p[2]), len(p[2], p[0])];
    const k = e.indexOf(Math.max(...e));
    if (depth < 10 && e[k] > maxEdge && triArea(p) > maxArea / 4) {
      const i0 = k;
      const i1 = (k + 1) % 3;
      const i2 = (k + 2) % 3;
      const mp = lerp(p[i0], p[i1]);
      const mn = lerp(nn[i0], nn[i1]);
      const mu = lerp(u[i0], u[i1]);
      emit([p[i0], mp, p[i2]], [nn[i0], mn, nn[i2]], [u[i0], mu, u[i2]], depth + 1);
      emit([mp, p[i1], p[i2]], [mn, nn[i1], nn[i2]], [mu, u[i1], u[i2]], depth + 1);
      return;
    }
    for (let j = 0; j < 3; j++) {
      P.push(p[j]);
      N.push(nn[j]);
      U.push(u[j]);
    }
  };
  for (let i = 0; i < n; i += 3) {
    const p: V[] = [];
    const nn: V[] = [];
    const u: V[] = [];
    for (let j = 0; j < 3; j++) {
      p.push([pos.getX(i + j), pos.getY(i + j), pos.getZ(i + j)]);
      nn.push([nor.getX(i + j), nor.getY(i + j), nor.getZ(i + j)]);
      u.push([uv.getX(i + j), uv.getY(i + j)]);
    }
    if (area(i) > maxArea) emit(p, nn, u, 0);
    else
      for (let j = 0; j < 3; j++) {
        P.push(p[j]);
        N.push(nn[j]);
        U.push(u[j]);
      }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.flat()), 3));
  out.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N.flat()), 3));
  out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U.flat()), 2));
  g.dispose();
  return out;
}

export class Assembly {
  private nodes = new Map<string, NodeDef>([['root', { parent: null, pivot: new THREE.Vector3() }]]);
  private buckets = new Map<string, Bucket>();
  private extras: { node: string; object: THREE.Object3D }[] = [];
  private current = 'root';
  /** Material que reemplaza a otro en todo lo que se agregue (chasis galvanizado). */
  readonly remap: Partial<Record<MatKey, MatKey>> = {};

  /** Declara un nodo móvil (grupo) con su pivote en coordenadas del semi. */
  node(name: string, parent = 'root', pivot: [number, number, number] = [0, 0, 0]): this {
    this.nodes.set(name, { parent, pivot: new THREE.Vector3(...pivot) });
    return this;
  }

  /** Las piezas que se agreguen a continuación van a este nodo. */
  into(name: string): this {
    if (!this.nodes.has(name)) throw new Error(`Nodo no declarado: ${name}`);
    this.current = name;
    return this;
  }

  get currentNode(): string {
    return this.current;
  }

  add(mat: MatKey, ...geos: (THREE.BufferGeometry | THREE.BufferGeometry[] | null | undefined)[]): this {
    mat = this.remap[mat] ?? mat;
    const key = `${this.current}|${mat}`;
    let b = this.buckets.get(key);
    if (!b) {
      b = { node: this.current, mat, geos: [] };
      this.buckets.set(key, b);
    }
    for (const g of geos) {
      if (!g) continue;
      if (Array.isArray(g)) b.geos.push(...g);
      else b.geos.push(g);
    }
    return this;
  }

  /** Agrega un objeto ya armado (por ejemplo un InstancedMesh) a un nodo. Coordenadas del semi. */
  attach(object: THREE.Object3D, node = this.current): this {
    this.extras.push({ node, object });
    return this;
  }

  build(mats: MaterialSet): BuiltAssembly {
    const groups: Record<string, THREE.Group> = {};
    const disposables: THREE.BufferGeometry[] = [];
    const bucketMeshes = new Map<string, THREE.Mesh>();
    let triangles = 0;
    let meshes = 0;

    for (const [name] of this.nodes) {
      const g = new THREE.Group();
      g.name = name;
      groups[name] = g;
    }
    for (const [name, def] of this.nodes) {
      if (!def.parent) continue;
      const parent = this.nodes.get(def.parent);
      if (!parent) throw new Error(`Nodo padre inexistente: ${def.parent}`);
      groups[def.parent].add(groups[name]);
      groups[name].position.copy(def.pivot).sub(parent.pivot);
      groups[name].userData.rest = groups[name].position.clone();
    }

    for (const b of this.buckets.values()) {
      if (b.geos.length === 0) continue;
      const def = this.nodes.get(b.node)!;
      if (geoMode.stub) {
        // Esqueleto: la geometría llega armada del worker (applyBuffers); fusionar los triángulos
        // de relleno era trabajo tirado en el hilo principal en cada cambio de opción.
        const mesh = new THREE.Mesh(stubGeometry(), mats[b.mat]);
        mesh.name = `${b.node}:${b.mat}`;
        mesh.castShadow = !NO_SHADOW.includes(b.mat);
        mesh.receiveShadow = true;
        groups[b.node].add(mesh);
        bucketMeshes.set(`${b.node}|${b.mat}`, mesh);
        meshes++;
        continue;
      }
      const parts = b.geos.map(normalize);
      const merged = mergeGeometries(parts, false);
      parts.forEach((p) => p.dispose());
      if (!merged) continue;
      if (LIVERY_MATS.includes(b.mat)) {
        // Posición en reposo (coordenadas del semi): el shader proyecta el logo con esto.
        merged.setAttribute('aLivery', merged.getAttribute('position').clone());
      }
      if (def.pivot.lengthSq() > 0) merged.translate(-def.pivot.x, -def.pivot.y, -def.pivot.z);
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      const mesh = new THREE.Mesh(merged, mats[b.mat]);
      mesh.name = `${b.node}:${b.mat}`;
      mesh.castShadow = !NO_SHADOW.includes(b.mat);
      mesh.receiveShadow = true;
      groups[b.node].add(mesh);
      bucketMeshes.set(`${b.node}|${b.mat}`, mesh);
      disposables.push(merged);
      triangles += merged.getAttribute('position').count / 3;
      meshes++;
    }

    for (const e of this.extras) {
      const def = this.nodes.get(e.node)!;
      e.object.position.sub(def.pivot);
      groups[e.node].add(e.object);
      meshes++;
    }

    this.buckets.clear();
    const extras = this.extras;
    return {
      root: groups.root,
      nodes: groups,
      buckets: bucketMeshes,
      triangles,
      meshes,
      dispose: () => {
        disposables.forEach((g) => g.dispose());
        // Geometrías que llegaron del worker y reemplazaron a las del esqueleto.
        bucketMeshes.forEach((m) => m.geometry.dispose());
        // Los InstancedMesh comparten geometría cacheada: solo se libera la instancia.
        extras.forEach((e) => (e.object as THREE.InstancedMesh).dispose?.());
      },
    };
  }
}
