// Kit de construcción procedural: junta piezas estáticas por material (mergeGeometries)
// y piezas repetidas en InstancedMesh.
import {
  BoxGeometry, BufferGeometry, CylinderGeometry, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type Object3D,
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

/**
 * Tolva/caja: paredes rectas desde el borde hasta topY − straight y luego tronco de pirámide invertido
 * hasta la boca (outletW × outletL) a outletY. Abierta arriba, doble cara. Centrada en X/Z.
 */
export function hopperGeometry(wx: number, lz: number, topY: number, straight: number, outletY: number, outletW: number, outletL: number): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const hx = wx / 2, hz = lz / 2, ox = outletW / 2, oz = outletL / 2;
  const yb = topY - straight;
  const quad = (a: Vec, b: Vec, c: Vec, d: Vec) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    uv.push(0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0);
  };
  // paredes rectas (normales hacia afuera: orden antihorario visto desde afuera)
  quad([-hx, topY, hz], [hx, topY, hz], [hx, yb, hz], [-hx, yb, hz]); // +Z... (doble cara igual)
  quad([hx, topY, -hz], [-hx, topY, -hz], [-hx, yb, -hz], [hx, yb, -hz]);
  quad([hx, topY, hz], [hx, topY, -hz], [hx, yb, -hz], [hx, yb, hz]);
  quad([-hx, topY, -hz], [-hx, topY, hz], [-hx, yb, hz], [-hx, yb, -hz]);
  // embudo
  quad([-hx, yb, hz], [hx, yb, hz], [ox, outletY, oz], [-ox, outletY, oz]);
  quad([hx, yb, -hz], [-hx, yb, -hz], [-ox, outletY, -oz], [ox, outletY, -oz]);
  quad([hx, yb, hz], [hx, yb, -hz], [ox, outletY, -oz], [ox, outletY, oz]);
  quad([-hx, yb, -hz], [-hx, yb, hz], [-ox, outletY, oz], [-ox, outletY, -oz]);
  // fondo (boca cerrada por la compuerta)
  quad([-ox, outletY, oz], [ox, outletY, oz], [ox, outletY, -oz], [-ox, outletY, -oz]);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Montículo de áridos: plano con domo suave (para el interior de tolvas y cajas). */
export function heapGeometry(wx: number, lz: number, rise: number, segs: number): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= segs; j++) for (let i = 0; i <= segs; i++) {
    const u = i / segs, v = j / segs;
    const x = (u - 0.5) * wx, z = (v - 0.5) * lz;
    const r = Math.min(1, Math.hypot((u - 0.5) * 2, (v - 0.5) * 2));
    const n = Math.sin(i * 1.7 + j * 2.3) * 0.02 + Math.cos(i * 2.9 - j * 1.1) * 0.015;
    pos.push(x, rise * (1 - r * r) + n * rise * 4, z);
    uv.push(u * wx, v * lz);
  }
  for (let j = 0; j < segs; j++) for (let i = 0; i < segs; i++) {
    const a = j * (segs + 1) + i, b = a + 1, c = a + segs + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Tronco de pirámide rectangular abierto (embudos de la cinta). */
export function funnelGeometry(topW: number, topL: number, botW: number, botL: number, h: number): BufferGeometry {
  return hopperGeometry(topW, topL, h, 0.0001, 0, botW, botL);
}

/**
 * Instancia un modelo cargado (GLB) en varias posiciones: una InstancedMesh por malla del modelo, con
 * geometría y material compartidos (no se liberan con el subgrafo).
 */
export function placeModel(kit: Kit, model: Object3D, placements: Matrix4[], opts: { cast?: boolean; receive?: boolean } = {}): void {
  if (!placements.length) return;
  model.updateMatrixWorld(true);
  const inv = new Matrix4().copy(model.matrixWorld).invert();
  model.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    const rel = new Matrix4().multiplyMatrices(inv, m.matrixWorld);
    const im = new InstancedMesh(m.geometry, m.material, placements.length);
    placements.forEach((p, i) => im.setMatrixAt(i, new Matrix4().multiplyMatrices(p, rel)));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.castShadow = opts.cast ?? true;
    im.receiveShadow = opts.receive ?? true;
    im.userData.sharedGeometry = true;
    kit.mesh(im as unknown as Mesh);
  });
}
