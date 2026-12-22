// Armado del entorno y del vehículo receptor: junta geometrías por material (una malla por material) y admite
// color por vértice e instancias. Independiente del kit del producto.
import { BufferGeometry, Color, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type ColorRepresentation, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];

const _e = new Euler(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), _c = new Color();
const UP = new Vector3(0, 1, 0);

/** Matriz de traslación, rotación (Euler XYZ) y escala. */
export function trs(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): Matrix4 {
  return new Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}

/** Matriz que lleva una pieza unitaria (eje Y, alto 1, centrada) de a hasta b. */
export function between(a: V3, b: V3): Matrix4 {
  const dir = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length() || 1e-6;
  return new Matrix4().compose(new Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new Quaternion().setFromUnitVectors(UP, dir.normalize()), new Vector3(1, len, 1));
}

/** Color por vértice (para materiales con vertexColors, también en piezas instanciadas). `hex`: "#rrggbb" en sRGB. */
export function tint<T extends BufferGeometry>(g: T, hex: string): T {
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  const lin = (i: number) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const r = lin(1), gg = lin(3), b = lin(5);
  for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = gg; c[i * 3 + 2] = b; }
  g.setAttribute('color', new Float32BufferAttribute(c, 3));
  return g;
}

/** Generador pseudoaleatorio determinista. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let q = s; q = Math.imul(q ^ (q >>> 15), q | 1); q ^= q + Math.imul(q ^ (q >>> 7), q | 61); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
}

export interface BatchOpts { cast?: boolean; receive?: boolean; noAO?: boolean; layer?: number }

export class Batch<K extends string> {
  private parts = new Map<K, BufferGeometry[]>();
  private insts: { geom: BufferGeometry; key: K; matrices: Matrix4[]; name: string }[] = [];

  constructor(private readonly mats: Record<K, Material>) {}

  /** Suma una geometría (se transforma con `m`); con `color` lleva color por vértice (material con vertexColors). */
  add(geom: BufferGeometry, key: K, m?: Matrix4, color?: ColorRepresentation): void {
    if (m) geom.applyMatrix4(m);
    if (color !== undefined) {
      _c.set(color);
      const n = geom.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
      geom.setAttribute('color', new Float32BufferAttribute(col, 3));
    }
    let list = this.parts.get(key);
    if (!list) { list = []; this.parts.set(key, list); }
    list.push(geom);
  }

  inst(geom: BufferGeometry, key: K, matrices: Matrix4[], name: string): void {
    if (!matrices.length) { geom.dispose(); return; }
    this.insts.push({ geom, key, matrices, name });
  }

  build(name: string, o: BatchOpts = {}): Group {
    const group = new Group();
    group.name = name;
    const finish = (mesh: Mesh) => {
      mesh.castShadow = !!o.cast;
      mesh.receiveShadow = !!o.receive;
      mesh.matrixAutoUpdate = false;
      if (o.noAO) mesh.userData.noAO = true;
      if (o.layer !== undefined) mesh.layers.enable(o.layer);
      group.add(mesh);
    };
    for (const [key, list] of this.parts) {
      // se conservan los atributos que tienen todas las piezas (uv o color por vértice)
      const keep = ['position', 'normal', ...['uv', 'color'].filter((k) => list.every((g) => g.attributes[k]))];
      const flat = list.some((g) => !g.index);
      const geoms = list.map((g) => {
        const q = flat && g.index ? g.toNonIndexed() : g;
        if (q !== g) g.dispose();
        for (const k of Object.keys(q.attributes)) if (!keep.includes(k)) q.deleteAttribute(k);
        return q;
      });
      const merged = geoms.length === 1 ? geoms[0] : mergeGeometries(geoms, false);
      if (!merged) throw new Error(`No se pudo unir geometría (${name}/${key})`);
      if (geoms.length > 1) for (const g of geoms) g.dispose();
      merged.computeBoundingSphere();
      const mesh = new Mesh(merged, this.mats[key]);
      mesh.name = `${name}:${key}`;
      finish(mesh);
    }
    for (const it of this.insts) {
      const im = new InstancedMesh(it.geom, this.mats[it.key], it.matrices.length);
      it.matrices.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.name = it.name;
      finish(im);
    }
    this.parts.clear();
    this.insts = [];
    return group;
  }
}
