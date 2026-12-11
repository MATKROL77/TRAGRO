/**
 * Cultivo en pie para Campo (máquinas nuevas): maíz o girasol que el cabezal levanta surco por surco, o soja
 * baja bajo la pulverizadora. Plantas instanciadas (cuerpo + espiga/capítulo) que se desplazan con la
 * distancia recorrida; adentro del ancho del cabezal se inclinan hacia atrás, se hunden en el cabezal y
 * quedan como rastrojo corto. A un costado queda el cultivo en pie y del otro el lote ya cosechado.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type CropKind = 'maize' | 'sunflower' | 'soy';

export interface CropParams {
  kind: CropKind;
  /** x de los surcos dentro del ancho de trabajo */
  rowX: number[];
  spacing: number;
  /** ancho cosechado (0: no se cosecha, p. ej. soja bajo la pulverizadora) */
  harvestW: number;
  /** z de la punta de los puntones y de la boca del cabezal */
  tipZ: number;
  intakeZ: number;
  /** surcos extra a la izquierda (rastrojo) y a la derecha (en pie) */
  extraLeft: number;
  extraRight: number;
  /** densidad 0..1 (calidad) */
  density: number;
}

const P_LEN = 46;
const Z_START = -14;

/** Hoja: tira doblada (4 tramos) que sale del tallo y cae. */
function leaf(len: number, w: number, droop: number, a: number, y: number): THREE.BufferGeometry {
  const seg = 4;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const x = t * len;
    const yy = Math.sin(t * Math.PI * 0.55) * len * 0.35 - t * t * droop;
    const ww = w * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08));
    pos.push(x, yy, -ww / 2, x, yy, ww / 2);
    if (i < seg) {
      const k = i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3, k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.rotateY(a);
  g.translate(0, y, 0);
  return g.toNonIndexed();
}

const clean = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
  if (!n.getAttribute('normal')) n.computeVertexNormals();
  return n;
};

function plantGeos(kind: CropKind): { body: THREE.BufferGeometry; head: THREE.BufferGeometry | null } {
  if (kind === 'soy') {
    const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.006, 0.01, 0.32, 4).translate(0, 0.16, 0)];
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      const blob = new THREE.IcosahedronGeometry(0.07, 0).scale(1, 0.45, 0.8);
      blob.translate(Math.cos(a) * 0.08, 0.14 + (i % 3) * 0.08, Math.sin(a) * 0.08);
      parts.push(blob);
    }
    return { body: mergeGeometries(parts.map(clean))!, head: null };
  }
  const maize = kind === 'maize';
  const H = maize ? 2.15 : 1.75;
  const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(maize ? 0.011 : 0.016, maize ? 0.017 : 0.022, H, 5).translate(0, H / 2, 0)];
  const nl = maize ? 7 : 5;
  for (let i = 0; i < nl; i++) {
    const y = 0.35 + (i / nl) * H * 0.72;
    parts.push(leaf(maize ? 0.62 - i * 0.03 : 0.3, maize ? 0.06 : 0.12, maize ? 0.38 : 0.32, i * 2.3, y));
  }
  if (maize) parts.push(new THREE.ConeGeometry(0.03, 0.32, 5).translate(0, H + 0.14, 0));
  const body = mergeGeometries(parts.map(clean))!;
  let head: THREE.BufferGeometry;
  if (maize) {
    head = new THREE.CylinderGeometry(0.035, 0.045, 0.24, 7).translate(0, -0.12, 0);
    head.rotateZ(0.45);
    head.translate(0.05, 1.18, 0);
  } else {
    // capítulo seco, mirando hacia abajo y adelante
    const disc = new THREE.CylinderGeometry(0.15, 0.13, 0.06, 14);
    disc.rotateX(Math.PI / 2 + 0.6);
    disc.translate(0, H - 0.05, 0.08);
    head = disc;
  }
  return { body, head: clean(head) };
}

const geoCache = new Map<CropKind, { body: THREE.BufferGeometry; head: THREE.BufferGeometry | null }>();
const matCache = new Map<string, THREE.MeshStandardMaterial>();
const mat = (c: string) => {
  let m = matCache.get(c);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.88, side: THREE.DoubleSide });
    matCache.set(c, m);
  }
  return m;
};
const COLORS: Record<CropKind, [string, string]> = { maize: ['#b9a26b', '#d2b679'], sunflower: ['#5f4a31', '#2f2418'], soy: ['#4f7d31', '#4f7d31'] };

interface Plant { x: number; z0: number; rot: number; s: number; zone: 0 | 1 | 2 }

export class CropSim {
  group = new THREE.Group();
  private body: THREE.InstancedMesh | null = null;
  private head: THREE.InstancedMesh | null = null;
  private plants: Plant[] = [];
  private p: CropParams | null = null;
  private key = '';
  private mtx = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private sc = new THREE.Vector3();
  lastD = -1;

  setParams(p: CropParams) {
    const key = `${p.kind}|${p.rowX.length}|${p.spacing}|${p.harvestW}|${p.extraLeft}|${p.extraRight}|${p.density}|${p.tipZ}`;
    if (key === this.key) return;
    this.key = key;
    this.p = p;
    this.body?.dispose();
    this.head?.dispose();
    this.group.clear();
    let g = geoCache.get(p.kind);
    if (!g) {
      g = plantGeos(p.kind);
      geoCache.set(p.kind, g);
    }
    // plantas: surcos de trabajo + extra a cada lado, con leve desorden
    const xs: { x: number; zone: 0 | 1 | 2 }[] = [];
    const sp = p.spacing;
    for (let i = 1; i <= p.extraLeft; i++) xs.push({ x: p.rowX[0] - i * sp, zone: 1 });
    for (const x of p.rowX) xs.push({ x, zone: 0 });
    for (let i = 1; i <= p.extraRight; i++) xs.push({ x: p.rowX[p.rowX.length - 1] + i * sp, zone: 2 });
    const dz = (p.kind === 'soy' ? 0.42 : p.kind === 'maize' ? 0.36 : 0.42) / Math.max(0.35, p.density);
    const rnd = mulberry(7);
    this.plants = [];
    for (const r of xs) {
      for (let z = 0; z < P_LEN; z += dz) {
        if (rnd() < 0.04) continue; // fallas
        this.plants.push({ x: r.x + (rnd() - 0.5) * 0.05, z0: z + (rnd() - 0.5) * dz * 0.5, rot: rnd() * Math.PI * 2, s: 0.88 + rnd() * 0.24, zone: r.zone });
      }
    }
    const n = this.plants.length;
    const [cb, ch] = COLORS[p.kind];
    this.body = new THREE.InstancedMesh(g.body, mat(cb), n);
    this.body.castShadow = p.kind !== 'soy';
    this.body.receiveShadow = true;
    this.body.frustumCulled = false;
    this.group.add(this.body);
    if (g.head) {
      this.head = new THREE.InstancedMesh(g.head, mat(ch), n);
      this.head.castShadow = true;
      this.head.frustumCulled = false;
      this.group.add(this.head);
    } else this.head = null;
    this.lastD = -1;
  }

  update(distance: number) {
    const p = this.p;
    if (!p || !this.body || distance === this.lastD) return;
    this.lastD = distance;
    const half = p.harvestW / 2 + 0.05;
    const span = Math.max(0.2, p.tipZ - p.intakeZ);
    for (let i = 0; i < this.plants.length; i++) {
      const pl = this.plants[i];
      let z = Z_START + ((((pl.z0 - distance) % P_LEN) + P_LEN) % P_LEN);
      let tilt = 0;
      let sink = 0;
      let sy = pl.s;
      let headOn = 1;
      const inStrip = p.harvestW > 0 && pl.zone === 0 && Math.abs(pl.x) < half;
      if (p.harvestW > 0 && pl.zone === 1) {
        sy = 0.12;
        headOn = 0;
      } else if (inStrip && z < p.tipZ) {
        const k = (p.tipZ - z) / span;
        if (k >= 1) {
          sy = 0.12;
          headOn = 0;
        } else {
          // los rolos tiran la planta hacia abajo y atrás, hacia el cabezal
          tilt = -k * 1.15;
          sink = k * k * 1.6;
          z += k * 0.15;
        }
      }
      this.e.set(tilt, pl.rot, 0, 'YXZ');
      this.q.setFromEuler(this.e);
      this.v.set(pl.x, -sink, z);
      this.sc.set(pl.s, sy, pl.s);
      this.mtx.compose(this.v, this.q, this.sc);
      this.body.setMatrixAt(i, this.mtx);
      if (this.head) {
        if (!headOn) this.sc.set(0, 0, 0);
        this.mtx.compose(this.v, this.q, this.sc);
        this.head.setMatrixAt(i, this.mtx);
      }
    }
    this.body.instanceMatrix.needsUpdate = true;
    if (this.head) this.head.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.body?.dispose();
    this.head?.dispose();
    this.group.clear();
    this.key = '';
  }
}

function mulberry(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
