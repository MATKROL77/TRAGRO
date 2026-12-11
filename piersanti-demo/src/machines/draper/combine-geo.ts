/**
 * Helpers de geometría de la cosechadora genérica: perfiles extruidos con bisel, lofts entre dos plantas,
 * rejillas, y un acumulador por material (todo lo estático se fusiona en una malla por material).
 * Coordenadas: X lateral, Y arriba, Z adelante.
 */
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { mergeAll, roundedBox, seg } from '../seeder/parts';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export type P2 = [number, number];

/** Polígono con esquinas redondeadas (radio por vértice o único). Devuelve los puntos (sentido conservado). */
export function roundPoly(pts: P2[], r: number | number[], segs = 4): P2[] {
  const out: P2[] = [];
  const n = pts.length;
  const sN = Math.max(1, seg(segs, 1));
  for (let i = 0; i < n; i++) {
    const rr = Array.isArray(r) ? r[i] : r;
    const p = pts[i];
    if (rr <= 1e-5) {
      out.push(p);
      continue;
    }
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const da = Math.hypot(a[0] - p[0], a[1] - p[1]);
    const db = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const t = Math.min(rr, da * 0.49, db * 0.49);
    const pa: P2 = [p[0] + ((a[0] - p[0]) / da) * t, p[1] + ((a[1] - p[1]) / da) * t];
    const pb: P2 = [p[0] + ((b[0] - p[0]) / db) * t, p[1] + ((b[1] - p[1]) / db) * t];
    // curva cuadrática pa → p → pb
    for (let k = 0; k <= sN; k++) {
      const u = k / sN;
      const w0 = (1 - u) * (1 - u);
      const w1 = 2 * u * (1 - u);
      const w2 = u * u;
      out.push([w0 * pa[0] + w1 * p[0] + w2 * pb[0], w0 * pa[1] + w1 * p[1] + w2 * pb[1]]);
    }
  }
  return out;
}

function shapeOf(pts: P2[]): THREE.Shape {
  const s = new THREE.Shape();
  pts.forEach((p, i) => (i === 0 ? s.moveTo(p[0], p[1]) : s.lineTo(p[0], p[1])));
  s.closePath();
  return s;
}

/** Saca el sentido horario (Shape lo necesita antihorario para normales correctas). */
function ccw(pts: P2[]): P2[] {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a < 0 ? pts.slice().reverse() : pts;
}

function extrudeRaw(pts: P2[], depth: number, bevel: number, holes: P2[][] = [], bevelSegs = 2): THREE.BufferGeometry {
  const sh = shapeOf(ccw(pts));
  for (const h of holes) {
    const hp = ccw(h).slice().reverse();
    const path = new THREE.Path();
    hp.forEach((p, i) => (i === 0 ? path.moveTo(p[0], p[1]) : path.lineTo(p[0], p[1])));
    path.closePath();
    sh.holes.push(path);
  }
  const bv = Math.min(bevel, depth * 0.45);
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: Math.max(1e-4, depth - 2 * bv),
    bevelEnabled: bv > 1e-4,
    bevelThickness: bv,
    bevelSize: bv,
    bevelOffset: -bv,
    bevelSegments: bv > 1e-4 ? seg(bevelSegs, 1) : 0,
    curveSegments: 1,
  });
  g.translate(0, 0, bv);
  return g;
}

/** Perfil lateral (z, y) extruido en X entre x0 y x1, con bisel. */
export function sideExtrude(pts: P2[], x0: number, x1: number, bevel = 0.02, holes: P2[][] = [], bevelSegs = 2): THREE.BufferGeometry {
  const g = extrudeRaw(
    pts.map(([z, y]) => [-z, y] as P2),
    x1 - x0,
    bevel,
    holes.map((h) => h.map(([z, y]) => [-z, y] as P2)),
    bevelSegs,
  );
  g.rotateY(Math.PI / 2);
  g.translate(x0, 0, 0);
  return g;
}

/** Perfil frontal (x, y) extruido en Z entre z0 y z1, con bisel. */
export function frontExtrude(pts: P2[], z0: number, z1: number, bevel = 0.02, holes: P2[][] = []): THREE.BufferGeometry {
  const g = extrudeRaw(pts, z1 - z0, bevel, holes);
  g.translate(0, 0, z0);
  return g;
}

/** Planta (x, z) extruida en Y entre y0 e y1, con bisel. */
export function planExtrude(pts: P2[], y0: number, y1: number, bevel = 0.02): THREE.BufferGeometry {
  const g = extrudeRaw(
    pts.map(([x, z]) => [x, -z] as P2),
    y1 - y0,
    bevel,
  );
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  return g;
}

/**
 * Loft entre dos plantas de igual cantidad de puntos (x, z) a alturas y0 e y1 (paredes laterales; tapas opcionales).
 * Las normales salen suaves (vidrios curvos, carenados).
 */
export function loft(bottom: P2[], top: P2[], y0: number, y1: number, caps = false): THREE.BufferGeometry {
  const n = bottom.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < n; i++) pos.push(bottom[i][0], y0, bottom[i][1]);
  for (let i = 0; i < n; i++) pos.push(top[i][0], y1, top[i][1]);
  // orientación: si la planta es antihoraria en (x, -z) las caras miran afuera
  let a = 0;
  for (let i = 0; i < n; i++) {
    const p = bottom[i];
    const q = bottom[(i + 1) % n];
    a += p[0] * -q[1] - q[0] * -p[1];
  }
  const flip = a < 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const b0 = i;
    const b1 = j;
    const t0 = n + i;
    const t1 = n + j;
    if (!flip) idx.push(b0, b1, t1, b0, t1, t0);
    else idx.push(b0, t1, b1, b0, t0, t1);
  }
  if (caps) {
    const cb = pos.length / 3;
    let cx = 0;
    let cz = 0;
    bottom.forEach((p) => ((cx += p[0]), (cz += p[1])));
    pos.push(cx / n, y0, cz / n);
    let tx = 0;
    let tz = 0;
    top.forEach((p) => ((tx += p[0]), (tz += p[1])));
    pos.push(tx / n, y1, tz / n);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (!flip) {
        idx.push(cb, j, i);
        idx.push(cb + 1, n + i, n + j);
      } else {
        idx.push(cb, i, j);
        idx.push(cb + 1, n + j, n + i);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Rectángulo de planta (x, z) con el lado delantero curvo (abombado hacia +z) y esquinas redondeadas. */
export function bulgedRect(hw: number, z0: number, z1: number, bulge: number, r: number, segs = 10): P2[] {
  // recorrido: trasera izquierda → trasera derecha → delantera derecha → arco → delantera izquierda
  const pts: P2[] = [];
  const n = Math.max(3, seg(segs, 3));
  const rr = Math.min(r, hw * 0.4);
  pts.push([-hw + rr, z0], [hw - rr, z0]);
  pts.push([hw, z0 + rr]);
  pts.push([hw, z1 - rr]);
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = hw - rr - u * (2 * hw - 2 * rr);
    const s = (x / hw) ** 2;
    pts.push([x, z1 + bulge * (1 - s)]);
  }
  pts.push([-hw, z1 - rr]);
  pts.push([-hw, z0 + rr]);
  return pts;
}

/** Rejilla de lamas inclinadas en un rectángulo vertical (plano YZ, mirando a ±X). */
export function louverGrille(h: number, d: number, slat: number, pitch: number, out: number, tilt = 0.6): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  const n = Math.max(2, Math.floor(h / pitch));
  for (let i = 0; i < n; i++) {
    const y = -h / 2 + (i + 0.5) * (h / n);
    const g = new THREE.BoxGeometry(slat, 0.008, d);
    g.translate(slat / 2, 0, 0);
    g.rotateZ(-tilt * out);
    if (out < 0) g.rotateY(Math.PI);
    g.translate(0, y, 0);
    geos.push(g);
  }
  const m = mergeAll(geos);
  geos.forEach((g) => g.dispose());
  return m;
}

/** Tubo entre dos puntos (radio r). */
export function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, segs = 12): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, seg(segs, 5));
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q);
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** Manguera o cable por una curva suave. */
export function hose(points: THREE.Vector3[], r: number, tub = 28, rad = 8): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg(tub, 6), r, seg(rad, 4), false);
}

/** Caja con chaflán de un solo segmento en aristas (44 triángulos; la arista biselada atrapa la luz). */
export function chamferBox(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const c = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
  const pts: THREE.Vector3[] = [];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        pts.push(V(sx * (w / 2), sy * (h / 2 - c), sz * (d / 2 - c)));
        pts.push(V(sx * (w / 2 - c), sy * (h / 2), sz * (d / 2 - c)));
        pts.push(V(sx * (w / 2 - c), sy * (h / 2 - c), sz * (d / 2)));
      }
  return new ConvexGeometry(pts);
}

/** Acumulador por material: todo lo que se agrega se fusiona en una malla por material al hacer `flush`. */
export class MatBatch {
  private byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  /** plain = cajas sin bisel (detalle bajo: 12 triángulos en lugar de ~100) */
  constructor(
    private track: (g: THREE.BufferGeometry) => void,
    private plain = false,
  ) {}
  add(geo: THREE.BufferGeometry, mat: THREE.Material, pos?: THREE.Vector3, rot?: [number, number, number], scale?: THREE.Vector3): this {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    if (rot) q.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
    m.compose(pos ?? V(), q, scale ?? V(1, 1, 1));
    geo.applyMatrix4(m);
    const list = this.byMat.get(mat) ?? [];
    list.push(geo);
    this.byMat.set(mat, list);
    return this;
  }
  box(w: number, h: number, d: number, mat: THREE.Material, pos: THREE.Vector3, rot?: [number, number, number], r = 0.015): this {
    const m = Math.min(w, h, d);
    let g: THREE.BufferGeometry;
    if (this.plain || m < 0.03 || r < 0.004) g = new THREE.BoxGeometry(w, h, d);
    else if (r >= 0.05 && m > 0.2) g = roundedBox(w, h, d, r, 2);
    else g = chamferBox(w, h, d, Math.max(r, 0.006));
    return this.add(g, mat, pos, rot);
  }
  rod(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, segs = 12): this {
    return this.add(rod(a, b, r, segs), mat);
  }
  /** Fusiona y cuelga las mallas del padre. Devuelve las mallas creadas. */
  flush(parent: THREE.Object3D, shadow = true): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const [mat, geos] of this.byMat) {
      const g = mergeAll(geos);
      geos.forEach((x) => x.dispose());
      g.computeBoundingBox();
      g.computeBoundingSphere();
      this.track(g);
      const mesh = new THREE.Mesh(g, mat);
      const transparent = (mat as THREE.Material).transparent;
      mesh.castShadow = shadow && !transparent;
      mesh.receiveShadow = !transparent;
      parent.add(mesh);
      out.push(mesh);
    }
    this.byMat.clear();
    return out;
  }
}
