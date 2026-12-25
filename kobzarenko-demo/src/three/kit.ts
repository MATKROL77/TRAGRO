// Kit de construcción procedural: junta piezas estáticas por material (mergeGeometries)
// y piezas repetidas en InstancedMesh.
import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, Euler, ExtrudeGeometry, Float32BufferAttribute, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh,
  PlaneGeometry, Quaternion, Shape, TubeGeometry, Vector2, Vector3,
} from 'three';
import type { Cell } from './decals';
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
  private parts = new Map<string, { tag: string; mat: MatKey; cast: boolean; receive: boolean; geoms: BufferGeometry[] }>();
  private instanced: { tag: string; geom: BufferGeometry; mat: MatKey; matrices: Matrix4[]; cast: boolean; receive: boolean; name?: string; wheelR?: number }[] = [];
  private extra: Mesh[] = [];
  private tag = '';

  /** `split`: las piezas marcadas con `part` van en subgrupos propios (video de la configuración); si no, todo junto. */
  constructor(readonly lib: MaterialLib, readonly tier: TierSettings, private readonly split = false) {}

  /** Lo que se agregue desde acá pertenece a esa parte ('' = el resto). Sin `split` no cambia nada. */
  part(tag = ''): void { if (this.split) this.tag = tag; }

  get segs(): number { return this.tier.segments; }

  rboxGeom(w: number, h: number, d: number, r = 0): BufferGeometry {
    const rr = Math.min(r, Math.min(w, h, d) * 0.45);
    if (rr > 0.003) return chamferBox(w, h, d, rr);
    return new BoxGeometry(w, h, d);
  }

  add(geom: BufferGeometry, mat: MatKey, m?: Matrix4, opts: PartOpts = {}): void {
    if (m) geom.applyMatrix4(m);
    const cast = opts.cast ?? true, receive = opts.receive ?? true;
    const key = `${this.tag}|${mat}|${cast}|${receive}`;
    let p = this.parts.get(key);
    if (!p) { p = { tag: this.tag, mat, cast, receive, geoms: [] }; this.parts.set(key, p); }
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

  inst(geom: BufferGeometry, mat: MatKey, matrices: Matrix4[], opts: PartOpts & { name?: string; wheelR?: number } = {}): void {
    if (!matrices.length) { geom.dispose(); return; }
    this.instanced.push({ tag: this.tag, geom, mat, matrices, cast: opts.cast ?? true, receive: opts.receive ?? true, name: opts.name, wheelR: opts.wheelR });
  }

  /** Barras repetidas entre pares de puntos (patas, riostras, barrotes). */
  bars(mat: MatKey, segments: [Vec, Vec][], s: number, round = false, opts?: PartOpts): void {
    const g = round ? new CylinderGeometry(s / 2, s / 2, 1, Math.max(6, Math.round(this.segs / 3)), 1) : new BoxGeometry(s, 1, s);
    this.inst(g, mat, segments.map(([a, b]) => segmentMatrix(a, b)), opts);
  }

  mesh(m: Mesh): void { this.extra.push(m); }

  /** Piezas repetidas unidas a la malla del material (sin draw call propio): bulones, costillas, peldaños. */
  scatter(geom: BufferGeometry, mat: MatKey, matrices: Matrix4[], opts?: PartOpts): void {
    for (const m of matrices) this.add(geom.clone(), mat, m, opts);
    geom.dispose();
  }

  /** Barras repetidas unidas a la malla del material (como `bars`, sin draw call propio). */
  struts(mat: MatKey, segments: [Vec, Vec][], s: number, round = false, opts?: PartOpts): void {
    for (const [a, b] of segments) { if (round) this.tube(mat, a, b, s / 2, undefined, opts); else this.bar(mat, a, b, s, opts); }
  }

  /** Manguera o cable: tubo que pasa por los puntos (curva suave). */
  hose(mat: MatKey, pts: Vec[], r: number, opts?: PartOpts, radial = 6): void {
    // en el nivel alto las mangueras se ven de cerca (enganche, ejes): sección más redonda
    this.add(hoseGeometry(pts, r, this.tier.tier === 'low', this.tier.tier === 'high' ? Math.max(radial, 10) : radial), mat, undefined, opts);
  }

  /** Viga de sección rectangular entre dos puntos, con alto distinto en cada extremo (lanza, brazos); el ancho es horizontal. */
  beam(mat: MatKey, a: Vec, b: Vec, w: number, h0: number, h1 = h0, c = 0.012, opts?: PartOpts): void {
    const X = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const L = X.length(), hm = (h0 + h1) / 2;
    X.normalize();
    const g = c > 0.002 ? chamferBox(L, hm, w, Math.min(c, Math.min(w, h0, h1) * 0.4)) : new BoxGeometry(L, hm, w);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const t = pos.getX(i) / L + 0.5; pos.setY(i, (pos.getY(i) * (h0 + (h1 - h0) * t)) / hm); }
    const Z = new Vector3(-X.z, 0, X.x);
    if (Z.lengthSq() < 1e-8) Z.set(0, 0, 1);
    Z.normalize();
    const Y = new Vector3().crossVectors(Z, X);
    this.add(g, mat, new Matrix4().makeBasis(X, Y, Z).setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), opts);
  }

  /** Bulones de cabeza hexagonal: `axis` es hacia dónde mira la cabeza. */
  bolts(mat: MatKey, at: Vec[], r: number, h: number, axis: 'x' | 'y' | 'z' = 'z', opts?: PartOpts): void {
    const rot: Vec = axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
    for (const q of at) this.add(new CylinderGeometry(r, r, h, 6, 1), mat, mat4(q[0], q[1], q[2], rot[0], rot[1], rot[2]), opts);
  }

  /** Calco plano (rotulado, cinta, placas con recorte): celda del atlas sobre un rectángulo w × h. `face`: hacia dónde mira. */
  decal(cell: Cell, w: number, h: number, x: number, y: number, z: number, face: Facing = 'L', roll = 0, mat: MatKey = 'decal'): void {
    const g = new PlaneGeometry(w, h);
    cellUV(g, cell);
    if (roll) g.rotateZ(roll);
    const ry = face === 'L' ? Math.PI : face === 'R' ? 0 : face === 'rear' ? -Math.PI / 2 : face === 'front' ? Math.PI / 2 : 0;
    const rx = face === 'up' ? -Math.PI / 2 : 0;
    this.add(g, mat, mat4(x, y, z, rx, ry, 0), { cast: false, receive: mat !== 'decal' });
  }

  /** Pieza con volumen pintada con una celda del atlas (ópticas, catadióptricos, tableros): material opaco `sign`. */
  sign(geom: BufferGeometry, cell: Cell, m?: Matrix4, opts: PartOpts = { cast: false }): void {
    cellUV(geom, cell);
    this.add(geom, 'sign', m, opts);
  }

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
    const g = arcGeometry(r0, r1, a0, a1, depth, Math.max(8, Math.round((this.segs * Math.abs(a1 - a0)) / 2.4)));
    g.translate(cx, cy, z);
    this.add(g, mat, undefined, opts);
  }

  build(name: string): Group {
    const group = new Group();
    group.name = name;
    const into = (tag: string): Group => {
      if (!tag) return group;
      let g = group.getObjectByName(`part:${tag}`) as Group | undefined;
      if (!g) { g = new Group(); g.name = `part:${tag}`; group.add(g); }
      return g;
    };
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
      // calcos y vidrios: fuera del pase de normales de la oclusión ambiental
      if (p.mat === 'decal' || p.mat === 'glass' || p.mat === 'lampGlass' || p.mat === 'mesh' || p.mat === 'grating') mesh.userData.noAO = true;
      into(p.tag).add(mesh);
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
      // ruedas: guarda la pose de reposo y el radio de rodadura para `spinWheels`
      if (it.wheelR) im.userData.wheel = { r: it.wheelR, base: it.matrices.map((m) => m.clone()), angle: 0 };
      into(it.tag).add(im);
    }
    for (const m of this.extra) group.add(m);
    this.parts.clear();
    this.instanced = [];
    this.extra = [];
    return group;
  }
}



/** Tramo de aro (guardabarros, arcos): caras curvas con normales radiales (sombreado liso), costados y tapas planos. */
export function arcGeometry(r0: number, r1: number, a0: number, a1: number, depth: number, n: number): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], h = depth / 2;
  const quad = (q: number) => idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
  for (let i = 0; i < n; i++) {
    const ta = a0 + ((a1 - a0) * i) / n, tb = a0 + ((a1 - a0) * (i + 1)) / n;
    const ca = Math.cos(ta), sa = Math.sin(ta), cb = Math.cos(tb), sb = Math.sin(tb);
    // cara de afuera, cara de adentro y los dos costados
    const faces: [number[][], (c: number, s: number) => number[]][] = [
      [[[r1 * ca, r1 * sa, h], [r1 * ca, r1 * sa, -h], [r1 * cb, r1 * sb, h], [r1 * cb, r1 * sb, -h]], (c, s2) => [c, s2, 0]],
      [[[r0 * ca, r0 * sa, -h], [r0 * ca, r0 * sa, h], [r0 * cb, r0 * sb, -h], [r0 * cb, r0 * sb, h]], (c, s2) => [-c, -s2, 0]],
      [[[r0 * ca, r0 * sa, h], [r1 * ca, r1 * sa, h], [r0 * cb, r0 * sb, h], [r1 * cb, r1 * sb, h]], () => [0, 0, 1]],
      [[[r1 * ca, r1 * sa, -h], [r0 * ca, r0 * sa, -h], [r1 * cb, r1 * sb, -h], [r0 * cb, r0 * sb, -h]], () => [0, 0, -1]],
    ];
    for (const [v, nf] of faces) {
      quad(pos.length / 3);
      v.forEach((q, k) => { pos.push(q[0], q[1], q[2]); const m = k < 2 ? nf(ca, sa) : nf(cb, sb); nor.push(m[0], m[1], m[2]); uv.push((k < 2 ? ta : tb) * r1, q[2]); });
    }
  }
  // tapas de las puntas
  for (const [t, sgn] of [[a0, -1], [a1, 1]] as [number, number][]) {
    const c = Math.cos(t), s2 = Math.sin(t), q = pos.length / 3;
    const v = sgn < 0 ? [[r0 * c, r0 * s2, h], [r0 * c, r0 * s2, -h], [r1 * c, r1 * s2, h], [r1 * c, r1 * s2, -h]] : [[r0 * c, r0 * s2, -h], [r0 * c, r0 * s2, h], [r1 * c, r1 * s2, -h], [r1 * c, r1 * s2, h]];
    for (const w of v) { pos.push(w[0], w[1], w[2]); nor.push(-s2 * sgn, c * sgn, 0); uv.push(0, 0); }
    quad(q);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Tubo que pasa por los puntos (curva suave): mangueras, cables, caños. */
export function hoseGeometry(pts: Vec[], r: number, low = false, radial = 6): BufferGeometry {
  const curve = new CatmullRomCurve3(pts.map((q) => new Vector3(q[0], q[1], q[2])), false, 'centripetal');
  const n = Math.max(6, Math.round(curve.getLength() / (low ? 0.16 : 0.07)));
  return new TubeGeometry(curve, n, r, low ? 4 : radial);
}

export type Facing = 'L' | 'R' | 'rear' | 'front' | 'up';

/** Lleva las UV (0–1) de una geometría al rectángulo de una celda del atlas. */
export function cellUV<T extends BufferGeometry>(g: T, c: Cell): T {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, c.u0 + Math.min(1, Math.max(0, uv.getX(i))) * (c.u1 - c.u0), c.v0 + Math.min(1, Math.max(0, uv.getY(i))) * (c.v1 - c.v0));
  return g;
}

/**
 * Caja con las 12 aristas achaflanadas (44 triángulos). Cada vértice lleva la normal de su cara: el chaflán
 * interpola entre las dos caras y se ve como un canto redondeado, sin subdividir.
 */
export function chamferBox(w: number, h: number, d: number, c: number): BufferGeometry {
  const half = [w / 2, h / 2, d / 2];
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const id = (a: number, s: number, su: number, sv: number) => a * 8 + (s > 0 ? 4 : 0) + (su > 0 ? 2 : 0) + (sv > 0 ? 1 : 0);
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    const b = (a + 1) % 3, e = (a + 2) % 3, p = [0, 0, 0], n = [0, 0, 0];
    p[a] = s * half[a]; p[b] = su * (half[b] - c); p[e] = sv * (half[e] - c);
    n[a] = s;
    pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]);
    uv.push(su > 0 ? 1 : 0, sv > 0 ? 1 : 0);
  }
  const quad = (q: number[], flip: boolean) => { if (flip) idx.push(q[0], q[3], q[2], q[0], q[2], q[1]); else idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) quad([id(a, s, -1, -1), id(a, s, 1, -1), id(a, s, 1, 1), id(a, s, -1, 1)], s < 0);
  for (let e = 0; e < 3; e++) {
    const p = (e + 1) % 3, q = (e + 2) % 3;
    for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) quad([id(p, s1, s2, -1), id(p, s1, s2, 1), id(q, s2, 1, s1), id(q, s2, -1, s1)], s1 * s2 > 0);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const t = [id(0, sx, sy, sz), id(1, sy, sz, sx), id(2, sz, sx, sy)];
    if (sx * sy * sz > 0) idx.push(t[0], t[1], t[2]); else idx.push(t[0], t[2], t[1]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/**
 * Superficie por secciones (capó, guardabarros, techo): cada sección es una poligonal con la misma cantidad de
 * puntos. Normales suaves; `caps` cierra los extremos con un abanico. `flip` invierte las caras.
 */
export function loft(sections: Vec[][], opts: { flip?: boolean; capStart?: boolean; capEnd?: boolean } = {}): BufferGeometry {
  const n = sections[0].length, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  sections.forEach((sec, i) => sec.forEach((q, k) => { pos.push(q[0], q[1], q[2]); uv.push(i / (sections.length - 1), k / (n - 1)); }));
  const tri = (a: number, b: number, c: number) => { if (opts.flip) idx.push(a, c, b); else idx.push(a, b, c); };
  for (let i = 0; i + 1 < sections.length; i++) for (let k = 0; k + 1 < n; k++) {
    const a = i * n + k, b = a + 1, c = a + n, d = c + 1;
    tri(a, c, b); tri(b, c, d);
  }
  const cap = (sec: Vec[], inv: boolean) => {
    const base = pos.length / 3, cx = sec.reduce((s, q) => s + q[0], 0) / n, cy = sec.reduce((s, q) => s + q[1], 0) / n, cz = sec.reduce((s, q) => s + q[2], 0) / n;
    pos.push(cx, cy, cz); uv.push(0.5, 0.5);
    for (const q of sec) { pos.push(q[0], q[1], q[2]); uv.push(0.5, 0.5); }
    for (let k = 0; k + 1 < n; k++) { if (inv) tri(base, base + 2 + k, base + 1 + k); else tri(base, base + 1 + k, base + 2 + k); }
  };
  if (opts.capStart) cap(sections[0], false);
  if (opts.capEnd) cap(sections[sections.length - 1], true);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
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
