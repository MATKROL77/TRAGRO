/**
 * Diferencia entre dos modelos del semi: qué piezas aparecen y cuáles se van.
 *
 * Las mallas están fusionadas por material, así que "el cajón de herramientas" no existe como objeto.
 * Comparando triángulo por triángulo (posición en el semi + material) se separa lo nuevo de lo que ya
 * estaba, y lo nuevo se agrupa por cercanía: cada grupo es una pieza que el video puede montar en su lugar.
 */
import * as THREE from 'three';
import type { TrailerModel } from '../model';

export interface Part {
  /** Malla de origen ("nodo|material") y triángulos que le corresponden. */
  pieces: { key: string; tris: number[] }[];
  /** Caja en coordenadas del semi. */
  box: THREE.Box3;
}

export interface ModelDiff {
  added: Part[];
  removed: Part[];
  /** Triángulos que cambiaron / triángulos totales. */
  ratio: number;
  /** Caja de todo lo agregado (o de lo quitado, si no se agregó nada). */
  box: THREE.Box3;
}

const Q = 500; // 2 mm
/** Lado de la celda con la que se agrupan las piezas (m). */
const CELL = 0.22;

const mix = (h: number, v: number) => Math.imul(h ^ v, 0x5bd1e995) ^ (h >>> 13);

interface Tris {
  key: string;
  /** Huella de cada triángulo. */
  hash: Float64Array;
  /** Centro de cada triángulo en coordenadas del semi (x, y, z). */
  center: Float32Array;
}

function strHash(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = mix(h, s.charCodeAt(i));
  return h;
}

/** Las cargas de muestra ocultas y lo que solo aparece en acción no cuentan. */
function shown(o: THREE.Object3D | null, root: THREE.Object3D): boolean {
  for (let n = o; n && n !== root; n = n.parent) if (!n.visible) return false;
  return true;
}

function readTris(model: TrailerModel): Tris[] {
  const out: Tris[] = [];
  const inv = new THREE.Matrix4().copy(model.root.matrixWorld).invert();
  const m = new THREE.Matrix4();
  for (const [key, mesh] of model.buckets) {
    if (!shown(mesh, model.root)) continue;
    const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!pos) continue;
    const p = pos.array as Float32Array;
    const n = Math.floor(p.length / 9);
    const hash = new Float64Array(n);
    const center = new Float32Array(n * 3);
    m.multiplyMatrices(inv, mesh.matrixWorld);
    const e = m.elements;
    const seed = strHash(key);
    for (let t = 0; t < n; t++) {
      let a = seed;
      let b = seed ^ 0x9e3779b9;
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (let k = 0; k < 3; k++) {
        const i = t * 9 + k * 3;
        const x = e[0] * p[i] + e[4] * p[i + 1] + e[8] * p[i + 2] + e[12];
        const y = e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2] + e[13];
        const z = e[2] * p[i] + e[6] * p[i + 1] + e[10] * p[i + 2] + e[14];
        cx += x;
        cy += y;
        cz += z;
        const qx = Math.round(x * Q);
        const qy = Math.round(y * Q);
        const qz = Math.round(z * Q);
        a = mix(mix(mix(a, qx), qy), qz);
        b = mix(mix(mix(b, qz), qx), qy);
      }
      hash[t] = (a >>> 0) * 1048576 + ((b >>> 0) & 0xfffff);
      center[t * 3] = cx / 3;
      center[t * 3 + 1] = cy / 3;
      center[t * 3 + 2] = cz / 3;
    }
    out.push({ key, hash, center });
  }
  return out;
}

/** Triángulos de `x` que no están en `y`. */
function missing(x: Tris[], y: Tris[]): { key: string; tris: number[]; center: Float32Array }[] {
  const seen = new Set<number>();
  for (const b of y) for (const h of b.hash) seen.add(h);
  const out: { key: string; tris: number[]; center: Float32Array }[] = [];
  for (const b of x) {
    const tris: number[] = [];
    for (let t = 0; t < b.hash.length; t++) if (!seen.has(b.hash[t])) tris.push(t);
    if (tris.length) out.push({ key: b.key, tris, center: b.center });
  }
  return out;
}

/** Agrupa triángulos cercanos (celdas vecinas) en piezas. */
function cluster(list: { key: string; tris: number[]; center: Float32Array }[]): Part[] {
  const parent: number[] = [];
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const cells = new Map<string, number>();
  const cellOf = (c: Float32Array, t: number) => [Math.floor(c[t * 3] / CELL), Math.floor(c[t * 3 + 1] / CELL), Math.floor(c[t * 3 + 2] / CELL)] as const;
  for (const l of list)
    for (const t of l.tris) {
      const k = cellOf(l.center, t).join(',');
      if (!cells.has(k)) {
        cells.set(k, parent.length);
        parent.push(parent.length);
      }
    }
  for (const [k, i] of cells) {
    const [x, y, z] = k.split(',').map(Number);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++) {
          const j = cells.get(`${x + dx},${y + dy},${z + dz}`);
          if (j !== undefined && j !== i) parent[find(i)] = find(j);
        }
  }
  const parts = new Map<number, Part>();
  const v = new THREE.Vector3();
  for (const l of list) {
    const by = new Map<number, number[]>();
    for (const t of l.tris) {
      const id = find(cells.get(cellOf(l.center, t).join(','))!);
      const arr = by.get(id);
      if (arr) arr.push(t);
      else by.set(id, [t]);
      let p = parts.get(id);
      if (!p) parts.set(id, (p = { pieces: [], box: new THREE.Box3() }));
      p.box.expandByPoint(v.set(l.center[t * 3], l.center[t * 3 + 1], l.center[t * 3 + 2]));
    }
    for (const [id, tris] of by) parts.get(id)!.pieces.push({ key: l.key, tris });
  }
  return [...parts.values()];
}

/** Compara dos modelos en reposo (los dos con la misma animación aplicada). */
export function diffModels(from: TrailerModel, to: TrailerModel): ModelDiff {
  from.root.updateWorldMatrix(true, true);
  to.root.updateWorldMatrix(true, true);
  const a = readTris(from);
  const b = readTris(to);
  const add = missing(b, a);
  const rem = missing(a, b);
  const count = (l: { tris: number[] }[]) => l.reduce((n, x) => n + x.tris.length, 0);
  const total = b.reduce((n, x) => n + x.hash.length, 0) || 1;
  const ratio = (count(add) + count(rem)) / total;
  // Si cambió casi todo (otra medida, otros ejes) no tiene sentido separar piezas.
  if (ratio > 0.5) return { added: [], removed: [], ratio, box: new THREE.Box3() };
  const added = cluster(add);
  const removed = cluster(rem);
  const box = new THREE.Box3();
  for (const p of added.length ? added : removed) box.union(p.box);
  return { added, removed, ratio, box };
}

/** Geometría con solo los triángulos indicados de una malla fusionada (sin índices). */
export function subGeometry(g: THREE.BufferGeometry, tris: number[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(g.attributes)) {
    const s = attr.itemSize * 3;
    const src = (attr as THREE.BufferAttribute).array as Float32Array;
    const dst = new Float32Array(tris.length * s);
    for (let i = 0; i < tris.length; i++) dst.set(src.subarray(tris[i] * s, tris[i] * s + s), i * s);
    out.setAttribute(name, new THREE.BufferAttribute(dst, attr.itemSize, (attr as THREE.BufferAttribute).normalized));
  }
  return out;
}
