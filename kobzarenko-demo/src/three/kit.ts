// Kit de construcción procedural: junta piezas estáticas por material (mergeGeometries)
// y piezas repetidas en InstancedMesh.
import {
  BoxGeometry, BufferGeometry, CylinderGeometry, Euler, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, Quaternion, Shape, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MatKey, MaterialLib } from './materials';
import type { TierSettings } from './quality';

export type Vec = [number, number, number];
export interface PartOpts { cast?: boolean; receive?: boolean }

const _e = new Euler();
const _q = new Quaternion();
const _v = new Vector3();
const _s = new Vector3();
const UP = new Vector3(0, 1, 0);

export function mat4(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): Matrix4 {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  return new Matrix4().compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
}

/** Matriz que lleva un cilindro unitario (eje Y, alto 1, centrado) de a hasta b. */
export function segmentMatrix(a: Vec, b: Vec, radiusScale = 1): Matrix4 {
  const dir = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length();
  const q = new Quaternion().setFromUnitVectors(UP, dir.normalize());
  return new Matrix4().compose(new Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, new Vector3(radiusScale, len, radiusScale));
}

/** Reescala las UV de una caja (BoxGeometry sin subdividir) a metros, para texturas con repetición en metros. */
export function metricBoxUV<T extends BufferGeometry>(g: T, w: number, h: number, d: number, scale = 3): T {
  const uv = g.attributes.uv;
  // scale > 1 achica el dibujo (el galvanizado KTX2 tiene una flor demasiado grande a 1:1)
  const dims: [number, number][] = [[d * scale, h * scale], [d * scale, h * scale], [w * scale, d * scale], [w * scale, d * scale], [w * scale, h * scale], [w * scale, h * scale]];
  for (let f = 0; f < 6 && f * 4 + 3 < uv.count; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
  }
  return g;
}

export class Kit {
  private parts = new Map<string, { mat: MatKey; cast: boolean; receive: boolean; geoms: BufferGeometry[] }>();
  private instanced: { geom: BufferGeometry; mat: MatKey; matrices: Matrix4[]; cast: boolean; receive: boolean; name?: string }[] = [];
  private extra: Mesh[] = [];

  constructor(readonly lib: MaterialLib, readonly tier: TierSettings) {}

  get segs(): number { return this.tier.segments; }

  rboxGeom(w: number, h: number, d: number, r = 0): BufferGeometry {
    const rr = Math.min(r, Math.min(w, h, d) / 2 - 1e-3);
    if (rr > 0.004 && this.tier.roundSegments > 0) return new RoundedBoxGeometry(w, h, d, this.tier.roundSegments, rr);
    return new BoxGeometry(w, h, d);
  }

  add(geom: BufferGeometry, mat: MatKey, m?: Matrix4, opts: PartOpts = {}): void {
    if (m) geom.applyMatrix4(m);
    const cast = opts.cast ?? true, receive = opts.receive ?? true;
    const key = `${mat}|${cast}|${receive}`;
    let p = this.parts.get(key);
    if (!p) { p = { mat, cast, receive, geoms: [] }; this.parts.set(key, p); }
    p.geoms.push(geom);
  }

  /** Caja (biselada si r > 0) centrada en (x, y, z). */
  box(mat: MatKey, w: number, h: number, d: number, x: number, y: number, z: number, r = 0, rot: Vec = [0, 0, 0], opts?: PartOpts): void {
    this.add(this.rboxGeom(w, h, d, r), mat, mat4(x, y, z, rot[0], rot[1], rot[2]), opts);
  }

  /** Caja de aristas vivas con UV en metros (chapas y perfiles largos con textura). */
  boxM(mat: MatKey, w: number, h: number, d: number, x: number, y: number, z: number, rot: Vec = [0, 0, 0], opts?: PartOpts): void {
    this.add(metricBoxUV(new BoxGeometry(w, h, d), w, h, d), mat, mat4(x, y, z, rot[0], rot[1], rot[2]), opts);
  }

  /** Caja apoyada: y es la base. */
  boxOn(mat: MatKey, w: number, h: number, d: number, x: number, y: number, z: number, r = 0, opts?: PartOpts): void {
    this.box(mat, w, h, d, x, y + h / 2, z, r, [0, 0, 0], opts);
  }

  cyl(mat: MatKey, rTop: number, rBot: number, h: number, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y', segs = this.segs, open = false, opts?: PartOpts): void {
    const g = new CylinderGeometry(rTop, rBot, h, segs, 1, open);
    const rot: Vec = axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
    this.add(g, mat, mat4(x, y, z, rot[0], rot[1], rot[2]), opts);
  }

  /** Tubo/barra cilíndrica entre dos puntos. */
  tube(mat: MatKey, a: Vec, b: Vec, r: number, segs = Math.max(6, Math.round(this.segs / 3)), opts?: PartOpts): void {
    this.add(new CylinderGeometry(r, r, 1, segs, 1, false), mat, segmentMatrix(a, b), opts);
  }

  /** Barra de sección cuadrada entre dos puntos. */
  bar(mat: MatKey, a: Vec, b: Vec, s: number, opts?: PartOpts): void {
    this.add(new BoxGeometry(s, 1, s), mat, segmentMatrix(a, b), opts);
  }

  inst(geom: BufferGeometry, mat: MatKey, matrices: Matrix4[], opts: PartOpts & { name?: string } = {}): void {
    if (!matrices.length) { geom.dispose(); return; }
    this.instanced.push({ geom, mat, matrices, cast: opts.cast ?? true, receive: opts.receive ?? true, name: opts.name });
  }

  /** Barras repetidas entre pares de puntos (patas, riostras, barrotes). */
  bars(mat: MatKey, segments: [Vec, Vec][], s: number, round = false, opts?: PartOpts): void {
    const g = round ? new CylinderGeometry(s / 2, s / 2, 1, Math.max(6, Math.round(this.segs / 3)), 1) : new BoxGeometry(s, 1, s);
    this.inst(g, mat, segments.map(([a, b]) => segmentMatrix(a, b)), opts);
  }

  mesh(m: Mesh): void { this.extra.push(m); }

  /** Chapa entre dos puntos del plano XY (vista lateral): espesor `t`, ancho `depth` en Z, centrada en `z`. */
  slab(mat: MatKey, a: [number, number], b: [number, number], t: number, depth: number, z = 0, opts?: PartOpts): void {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    this.add(new BoxGeometry(Math.hypot(dx, dy), t, depth), mat, mat4((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z, 0, 0, Math.atan2(dy, dx)), opts);
  }

  /** Polígono del plano XY extruido en Z (cachas, cartelas, perfiles): centrado en `z`. */
  prism(mat: MatKey, pts: [number, number][], depth: number, z = 0, opts?: PartOpts): void {
    const sh = new Shape(pts.map(([x, y]) => new Vector2(x, y)));
    const g = new ExtrudeGeometry(sh, { depth, bevelEnabled: false });
    g.translate(0, 0, z - depth / 2);
    this.add(g, mat, undefined, opts);
  }

  /** Sector de corona en el plano XY (guardabarros): radios r0–r1, ángulos a0–a1 (rad), extruido `depth` en Z. */
  arc(mat: MatKey, cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, depth: number, z = 0, opts?: PartOpts): void {
    const sh = new Shape();
    sh.absarc(0, 0, r1, a0, a1, false);
    sh.absarc(0, 0, r0, a1, a0, true);
    sh.closePath();
    const g = new ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: Math.max(6, Math.round(this.segs / 2)) });
    g.translate(cx, cy, z - depth / 2);
    this.add(g, mat, undefined, opts);
  }

  build(name: string): Group {
    const group = new Group();
    group.name = name;
    for (const p of this.parts.values()) {
      const anyNonIndexed = p.geoms.some((g) => !g.index);
      const geoms = anyNonIndexed ? p.geoms.map((g) => (g.index ? g.toNonIndexed() : g)) : p.geoms;
      for (const g of geoms) for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
      const merged = geoms.length === 1 ? geoms[0] : mergeGeometries(geoms, false);
      if (!merged) throw new Error(`No se pudo unir geometría (${name}/${p.mat})`);
      if (geoms.length > 1) for (const g of geoms) g.dispose();
      if (anyNonIndexed) for (const g of p.geoms) if (g.index) g.dispose();
      merged.computeBoundingSphere();
      const mesh = new Mesh(merged, this.lib.m[p.mat]);
      mesh.castShadow = p.cast && this.tier.shadows;
      mesh.receiveShadow = p.receive && this.tier.shadows;
      mesh.matrixAutoUpdate = false;
      mesh.name = `${name}:${p.mat}`;
      group.add(mesh);
    }
    for (const it of this.instanced) {
      const im = new InstancedMesh(it.geom, this.lib.m[it.mat], it.matrices.length);
      it.matrices.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = it.cast && this.tier.shadows;
      im.receiveShadow = it.receive && this.tier.shadows;
      im.matrixAutoUpdate = false;
      im.name = it.name ?? `${name}:${it.mat}:inst`;
      group.add(im);
    }
    for (const m of this.extra) group.add(m);
    this.parts.clear();
    this.instanced = [];
    this.extra = [];
    return group;
  }
}



/** Cuerpo de revolución alrededor del eje Z (ruedas): perfil [radio, posición axial]. */
export function latheZ(profile: [number, number][], segs: number): BufferGeometry {
  return new LatheGeometry(profile.map(([r, a]) => new Vector2(r, a)), segs).rotateX(Math.PI / 2);
}

/** Barra cilíndrica que cambia con la pose (vástagos y cilindros hidráulicos): se ubica con `aim`. */
export function strut(lib: MaterialLib, tier: TierSettings, mat: MatKey, r: number): Mesh {
  const m = new Mesh(new CylinderGeometry(r, r, 1, 10, 1), lib.m[mat]);
  m.castShadow = tier.shadows;
  m.matrixAutoUpdate = false;
  m.name = `strut:${mat}`;
  return m;
}

/** Lleva una barra de `strut` de a hasta b; con `length`, mide eso desde a hacia b (camisa del cilindro). */
export function aim(m: Mesh, a: Vec, b: Vec, length?: number): void {
  let e = b;
  if (length !== undefined) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, k = length / d;
    e = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  m.matrix.copy(segmentMatrix(a, e));
  m.matrixWorldNeedsUpdate = true;
}
