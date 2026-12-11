/**
 * Mixer forrajero procedural. Vertical: 1 a 3 tinas troncocónicas con sinfín cónico de aleta helicoidal y
 * cuchillas. Horizontal: caja con 4 sinfines longitudinales. La mezcla se ve desde arriba y gira con los
 * sinfines. Descarga por puerta lateral, cinta lateral o cinta frontal; balanza con indicador.
 * Coordenadas: X lateral, Y arriba, Z adelante (lanza); z = 0 en el eje.
 */
import * as THREE from 'three';
import type { Configuration } from '../../domain/types';
import type { MaterialSet } from '../../three/materials';
import { GenericMachine, V, phase } from '../common/GenericMachine';
import { MDIM, mixerLayout, type MixerLayout } from './layout';
import { cylinderX, cylinderZ, roundedBox } from '../seeder/parts';
import { frustumWalls } from '../cart/CartModel';

let feedTex: THREE.CanvasTexture | null = null;
let feedMat: THREE.MeshStandardMaterial | null = null;
let beltTex: THREE.CanvasTexture | null = null;
let beltMat: THREE.MeshStandardMaterial | null = null;

/** Textura de la mezcla (silo, heno, granos): fibras de colores sobre fondo verde amarillento. */
function feedMaterial(): THREE.MeshStandardMaterial {
  if (feedMat) return feedMat;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#8c8a3e';
  g.fillRect(0, 0, 512, 512);
  const cols = ['#a7a04a', '#6f7a2e', '#c2a35a', '#d8c27a', '#5d6527', '#b08a3e', '#e0c97e'];
  for (let i = 0; i < 9000; i++) {
    g.strokeStyle = cols[(Math.random() * cols.length) | 0];
    g.lineWidth = 0.6 + Math.random() * 1.6;
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const a = Math.random() * Math.PI;
    const l = 3 + Math.random() * 14;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = Math.random() < 0.5 ? '#e9c84a' : '#f2e2a8';
    g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  feedTex = new THREE.CanvasTexture(c);
  feedTex.colorSpace = THREE.SRGBColorSpace;
  feedTex.wrapS = feedTex.wrapT = THREE.RepeatWrapping;
  feedTex.center.set(0.5, 0.5);
  feedMat = new THREE.MeshStandardMaterial({ map: feedTex, roughness: 0.95, name: 'feed' });
  return feedMat;
}

function beltMaterial(): THREE.MeshStandardMaterial {
  if (beltMat) return beltMat;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1f2224';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#3b4044';
  for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 4);
  beltTex = new THREE.CanvasTexture(c);
  beltTex.wrapS = beltTex.wrapT = THREE.RepeatWrapping;
  beltTex.repeat.set(1, 6);
  beltMat = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.85, name: 'belt' });
  return beltMat;
}

/** Aleta helicoidal cónica (cinta entre el eje y el borde), de abajo hacia arriba. */
function flightGeo(h: number, rBot: number, rTop: number, shaft: number, turns: number): THREE.BufferGeometry {
  const n = Math.round(turns * 40);
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * Math.PI * 2;
    const y = t * h;
    const r = rBot + (rTop - rBot) * t;
    const s = shaft * (1 - t * 0.6);
    pos.push(Math.cos(a) * s, y, Math.sin(a) * s, Math.cos(a) * r, y + 0.02, Math.sin(a) * r);
    if (i < n) {
      const k = i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  // doble cara (sin tocar el material compartido): las caras de atrás son una copia con el orden invertido
  const nv = pos.length / 3;
  const back = idx.slice();
  for (let i = 0; i < back.length; i += 3) idx.push(back[i] + nv, back[i + 2] + nv, back[i + 1] + nv);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...pos, ...pos], 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export class MixerModel extends GenericMachine {
  readonly family = 'mixer';
  L: MixerLayout;
  private rotors: { obj: THREE.Object3D; axis: 'y' | 'z'; dir: number }[] = [];
  private feeds: THREE.Mesh[] = [];
  private door: THREE.Object3D | null = null;
  private spinT = 0;
  /** piezas del generador cargadas (si no, geometría procedural) */
  private useGlb = false;

  constructor(cfg: Configuration, mats: MaterialSet) {
    super(cfg, mats);
    this.L = mixerLayout(cfg);
    this.useGlb = this.glbLod() !== null;
    const top = this.L.vertical ? this.buildVertical() : this.buildHorizontal();
    this.buildChassis(top);
    this.applyPose(0, true);
  }

  private buildVertical(): number {
    const L = this.L;
    const m = this.mats;
    const b = this.batch();
    const y0 = MDIM.baseY;
    const feed = feedMaterial();
    this.useGlb = this.glbLod() !== null;
    for (let i = 0; i < L.tubs.length; i++) {
      const T = L.tubs[i];
      const rT = T.top / 2;
      const rB = T.bottom / 2;
      const ks = V(T.top / 2.47, T.h / 2.37, T.top / 2.47);
      // batea de chapa reforzada y tornillo vertical del generador (escalados a la tina)
      if (this.useGlb && this.glbNode('mx_tub', this.root, V(0, y0, T.z), undefined, ks)) {
        const rot = this.group(this.root, V(0, y0 + 0.02, T.z), `auger${i}`);
        this.glbNode('mx_screw', rot, V(0, -0.02, 0), undefined, ks);
        this.rotors.push({ obj: rot, axis: 'y', dir: i % 2 ? -1 : 1 });
        this.feedFor(T, y0, feed);
        continue;
      }
      // tina: afuera pintada, adentro oscura (dos tornos), aro superior y fondo
      const prof = [new THREE.Vector2(rB, 0), new THREE.Vector2(rT, T.h)];
      const outer = new THREE.LatheGeometry(prof, 48);
      b.add(outer, m.paintMain, V(0, y0, T.z));
      const inner = new THREE.LatheGeometry([new THREE.Vector2(rT * 0.985, T.h), new THREE.Vector2(rB * 0.985, 0)], 48);
      b.add(inner, m.paintDark, V(0, y0, T.z));
      b.add(new THREE.TorusGeometry(rT, 0.035, 8, 48).rotateX(Math.PI / 2), m.paintAccent, V(0, y0 + T.h, T.z));
      b.add(new THREE.TorusGeometry(rT * 0.98, 0.02, 6, 48).rotateX(Math.PI / 2), m.paintMain, V(0, y0 + T.h * 0.55, T.z));
      b.add(new THREE.CircleGeometry(rB, 32).rotateX(-Math.PI / 2), m.paintDark, V(0, y0 + 0.01, T.z));
      // contra-cuchillas en la pared (fardos)
      if (L.knives === 'bale') for (const a of [0.4, 2.5, 4.4]) b.box(0.05, 0.22, 0.12, m.chrome, V(Math.cos(a) * (rB + (rT - rB) * 0.35) * 0.97, y0 + T.h * 0.35, T.z + Math.sin(a) * (rB + (rT - rB) * 0.35) * 0.97), [0, -a, 0], 0.01);
      // sinfín: eje cónico + aleta helicoidal + cuchillas
      const rot = this.group(this.root, V(0, y0 + 0.02, T.z), `auger${i}`);
      const hA = T.h * 0.92;
      this.mesh(new THREE.CylinderGeometry(0.07, 0.16, hA, 16).translate(0, hA / 2, 0), m.paintAccent, rot);
      const fl = flightGeo(hA * 0.95, rB * 0.92, rT * 0.32, 0.12, 2.2);
      this.mesh(fl, m.paintMain, rot);
      const nk = L.knives === 'bale' ? 6 : 3;
      for (let k = 0; k < nk; k++) {
        const t = (k + 0.5) / nk * 0.75;
        const a = t * 2.2 * Math.PI * 2;
        const r = rB * 0.92 + (rT * 0.32 - rB * 0.92) * t;
        this.mesh(roundedBox(0.2, 0.025, 0.07, 0.006), m.chrome, rot, V(Math.cos(a) * r, t * hA * 0.95 + 0.04, Math.sin(a) * r), [0, -a, 0.2]);
      }
      this.rotors.push({ obj: rot, axis: 'y', dir: i % 2 ? -1 : 1 });
      this.feedFor(T, y0, feed);
    }
    b.flush();
    return this.afterTubs(y0);
  }

  /** Mezcla vista desde arriba: cono bajo con la textura, gira con el sinfín. */
  private feedFor(T: { top: number; bottom: number; h: number; z: number }, y0: number, feed: THREE.Material) {
    {
      const rT = T.top / 2;
      const rB = T.bottom / 2;
      const fy = T.h * 0.56;
      const fr = (rB + (rT - rB) * 0.56) * 0.97;
      const feedGeo = new THREE.ConeGeometry(fr, 0.3, 40, 3, true).translate(0, 0.15, 0);
      const fm = this.mesh(feedGeo, feed, this.root, V(0, y0 + fy - 0.1, T.z), undefined, false);
      fm.userData.noBounds = true;
      this.feeds.push(fm);
    }
  }

  private afterTubs(y0: number): number {
    void y0;
    const L = this.L;
    const T0 = L.tubs[L.tubs.length - 1];
    this.anchor('hs-mxAugers', this.root, V(0, MDIM.baseY + T0.h + 0.1, T0.z));
    for (const s of [-1, 1]) {
      const Tm = L.tubs[0];
      const r = (Tm.bottom / 2 + Tm.top / 2) / 2 + 0.01;
      const a = this.anchor(`decal-${s}`, this.root, V(s * r, MDIM.baseY + Tm.h * 0.5, Tm.z));
      a.rotation.y = (s * Math.PI) / 2;
      a.rotation.z = (-s * Math.atan((Tm.top - Tm.bottom) / 2 / Tm.h)) * 0;
      a.userData.w = Math.min(Tm.top * 0.5, 1.1);
    }
    return MDIM.baseY + Math.max(...L.tubs.map((t) => t.h));
  }

  private buildHorizontal(): number {
    const L = this.L;
    const m = this.mats;
    const { w, h, l } = L.box;
    const y0 = MDIM.baseY;
    const top = y0 + h;
    const b = this.batch();
    for (const inward of [false, true]) b.add(frustumWalls(w * (inward ? 0.98 : 1), l * (inward ? 0.99 : 1), w * 0.72 * (inward ? 0.98 : 1), l * (inward ? 0.99 : 1), h, inward), inward ? m.paintDark : m.paintMain, V(0, top, 0));
    b.box(w * 0.72, 0.04, l, m.paintDark, V(0, y0 + 0.02, 0), undefined, 0.01);
    for (const s of [-1, 1]) {
      b.box(0.06, 0.1, l + 0.06, m.paintAccent, V(s * (w / 2 + 0.02), top + 0.02, 0), undefined, 0.01);
      b.box(w + 0.06, 0.1, 0.06, m.paintAccent, V(0, top + 0.02, s * (l / 2 + 0.02)), undefined, 0.01);
    }
    b.flush();
    // 4 sinfines longitudinales (3 abajo, 1 arriba), girando en sentidos alternados
    const ys = [0.35, 0.35, 0.35, h * 0.62];
    const xs = [-w * 0.24, 0, w * 0.24, 0];
    for (let i = 0; i < 4; i++) {
      const rot = this.group(this.root, V(xs[i], y0 + ys[i], 0), `auger${i}`);
      const r = i === 3 ? 0.28 : 0.22;
      this.mesh(cylinderZ(0.06, l - 0.1, 12), m.steel, rot);
      const pts: THREE.Vector3[] = [];
      const turns = (l - 0.2) / 0.45;
      const n = Math.round(turns * 14);
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const a = t * turns * Math.PI * 2 * (i % 2 ? -1 : 1);
        pts.push(V(Math.cos(a) * r, Math.sin(a) * r, -l / 2 + 0.1 + t * (l - 0.2)));
      }
      this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.03, 5, false), m.paintMain, rot);
      this.rotors.push({ obj: rot, axis: 'z', dir: i % 2 ? -1 : 1 });
    }
    const fm = this.mesh(new THREE.PlaneGeometry(w * 0.9, l * 0.96, 8, 16).rotateX(-Math.PI / 2), feedMaterial(), this.root, V(0, y0 + h * 0.72, 0), undefined, false);
    fm.userData.noBounds = true;
    this.feeds.push(fm);
    this.anchor('hs-mxAugers', this.root, V(0, top + 0.1, -l * 0.2));
    for (const s of [-1, 1]) {
      const a = this.anchor(`decal-${s}`, this.root, V(s * (w * 0.43 + 0.04), y0 + h * 0.62, -l * 0.1));
      a.rotation.y = (s * Math.PI) / 2;
      a.userData.w = Math.min(l * 0.4, 1.3);
    }
    return top;
  }

  private buildChassis(top: number) {
    const L = this.L;
    const m = this.mats;
    const b = this.batch();
    const y0 = MDIM.baseY;
    const front = L.length / 2;
    const rear = -L.length / 2;
    // chasis y lanza
    for (const s of [-1, 1]) b.box(0.14, 0.18, L.length + 0.2, m.paintMain, V(s * 0.42, y0 - 0.1, 0), undefined, 0.012);
    b.bar(V(-0.42, y0 - 0.1, front), V(0, 0.5, L.hitchZ - 0.25), 0.07, m.paintMain, true);
    b.bar(V(0.42, y0 - 0.1, front), V(0, 0.5, L.hitchZ - 0.25), 0.07, m.paintMain, true);
    b.box(0.16, 0.12, 0.4, m.steel, V(0, 0.48, L.hitchZ - 0.15), undefined, 0.02);
    b.box(0.1, 0.45, 0.1, m.steel, V(0, 0.25, L.hitchZ - 0.9), undefined, 0.01);
    // reductores (vertical) o transmisión (horizontal) y cardán
    // cardán: del generador (con protecciones) o barra procedural
    {
      const a = V(0, 0.55, L.hitchZ - 0.3);
      const c = V(0, y0 - 0.1, front - 0.2);
      const g = new THREE.Group();
      g.position.copy(a).add(c).multiplyScalar(0.5);
      g.quaternion.setFromUnitVectors(V(0, 0, 1), c.clone().sub(a).normalize());
      this.root.add(g);
      if (!(this.useGlb && this.glbNode('mx_cardan', g, V(), undefined, V(1, 1, a.distanceTo(c) / 1.6)))) b.bar(a, c, 0.04, m.steel);
    }
    if (L.vertical) for (const T of L.tubs) b.add(new THREE.CylinderGeometry(0.26, 0.3, 0.3, 20), m.paintDark, V(0, y0 - 0.18, T.z));
    // eje y ruedas (tándem desde 22 m³)
    const R = MDIM.wheelR;
    const halfW = L.vertical ? L.tubs[0].bottom / 2 + 0.34 : L.box.w * 0.36 + 0.34;
    const axZ = L.volume >= 22 ? [-0.62, 0.62] : [0];
    for (const z of axZ) {
      this.axle(b, -halfW, halfW, R, z, 0.06);
      for (const s of [-1, 1]) if (!(this.useGlb && this.glbWheel(s < 0 ? 'mx_wheel_L' : 'mx_wheel_R', this.root, V(s * halfW, R, z), R))) this.wheel(this.root, V(s * halfW, R, z), R, 0.3, s);
    }
    for (const s of [-1, 1]) b.box(0.18, y0 - R + 0.05, 0.22, m.paintMain, V(s * 0.42, (y0 + R) / 2 - 0.08, 0), undefined, 0.02);
    // descarga
    const T0 = L.vertical ? L.tubs[L.tubs.length - 1] : null;
    const doorZ = T0 ? T0.z : front - 0.5;
    const sideX = L.vertical ? (T0!.bottom / 2 + T0!.top / 2) / 2 : L.box.w * 0.43;
    const door = new THREE.Group();
    door.position.set(-sideX - 0.03, y0 + 0.25, doorZ);
    this.root.add(door);
    this.door = door;
    const dw = Math.min(1.1, L.vertical ? T0!.bottom * 0.6 : 1.1);
    if (!(this.useGlb && this.glbNode('mx_door', door, V(), undefined, V(1, 1, dw)))) this.mesh(roundedBox(0.04, 0.55, dw, 0.01), m.paintAccent, door, V(0, 0.28, 0));
    b.box(0.08, 0.06, dw + 0.12, m.steel, V(-sideX - 0.05, y0 + 0.88, doorZ), undefined, 0.01);
    if (L.discharge === 'doorSide') {
      // tobogán corto debajo de la puerta
      b.box(0.55, 0.03, dw, m.galvanized, V(-sideX - 0.3, y0 + 0.12, doorZ), [0, 0, -0.35], 0.005);
    } else {
      // cinta transversal: al costado (lateral) o adelante y en diagonal (frontal)
      const belt = new THREE.Group();
      const front = L.discharge === 'beltFront';
      belt.position.set(front ? -0.2 : -sideX - 0.45, y0 + 0.05, front ? L.length / 2 + 0.35 : doorZ);
      belt.rotation.set(0, front ? 0 : 0, front ? 0.12 : 0.12);
      this.root.add(belt);
      const len = front ? 2.6 : 1.4;
      const kx = len / 1.4;
      const cx = front ? 0 : -0.3;
      if (this.useGlb && this.glbNode('mx_belt', belt, V(cx + 0.3 * kx, 0, 0), undefined, V(kx, 1, 1))) {
        /* cinta del generador */
      } else {
      this.mesh(roundedBox(len, 0.06, 0.62, 0.01), beltMaterial(), belt, V(-len / 2 + (front ? len / 2 : 0.4), 0.08, 0));
      this.mesh(roundedBox(len + 0.1, 0.16, 0.06, 0.01), m.paintMain, belt, V(-len / 2 + (front ? len / 2 : 0.4), 0.1, 0.34));
      this.mesh(roundedBox(len + 0.1, 0.16, 0.06, 0.01), m.paintMain, belt, V(-len / 2 + (front ? len / 2 : 0.4), 0.1, -0.34));
      for (const x of [-len + (front ? len / 2 : 0.4), front ? len / 2 : 0.4]) this.mesh(cylinderX(0.07, 0.04, 12).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), m.steel, belt, V(x, 0.08, 0));
      }
    }
    this.anchor('hs-mxDischarge', this.root, V(-sideX - 0.3, y0 + 0.7, doorZ));
    // balanza: indicador en un mástil adelante
    if (L.scale) {
      b.bar(V(0.55, y0, front + 0.15), V(0.55, top - 0.2, front + 0.15), 0.03, m.paintDark);
      if (!(this.useGlb && this.glbNode('mx_scale_display', this.root, V(0.55, top - 0.05, front + 0.2)))) {
        b.box(0.36, 0.26, 0.09, m.paintDark, V(0.55, top - 0.05, front + 0.2), undefined, 0.02);
        b.box(0.28, 0.16, 0.01, m.glass, V(0.55, top - 0.04, front + 0.25), undefined, 0.003);
      }
      for (const z of axZ) for (const s of [-1, 1]) b.box(0.1, 0.1, 0.14, m.galvanized, V(s * 0.42, y0 - 0.22, z + 0.25), undefined, 0.01);
    }
    this.anchor('hs-mxScale', this.root, V(0.55, top + 0.1, front + 0.2));
    // escalera de inspección
    for (let k = 0; k < 4; k++) b.box(0.4, 0.03, 0.1, m.galvanized, V(0.7, y0 + 0.3 + k * ((top - y0 - 0.4) / 4), rear - 0.08), undefined, 0.01);
    for (const s of [-1, 1]) b.box(0.18, 0.1, 0.04, m.lightRed, V(s * 0.6, y0 - 0.05, rear - 0.1), undefined, 0.01);
    b.flush();
    this.anchor('hitch', this.root, V(0, 0.5, L.hitchZ));
  }

  applyPose(_t: number, _force?: boolean) {
    // el mixer no se pliega: la puerta de descarga abre mientras trabaja
  }

  protected animate(dt: number): boolean {
    const target = this.working ? 1 : 0;
    const d = this.door;
    if (d) {
      const cur = d.userData.open ?? 0;
      const nx = cur + Math.sign(target - cur) * Math.min(Math.abs(target - cur), dt * 0.8);
      d.userData.open = nx;
      d.position.y = MDIM.baseY + 0.25 + phase(nx, 0, 1) * 0.42;
    }
    if (!this.working) return !!d && Math.abs((d.userData.open ?? 0) - target) > 1e-3;
    this.spinT += dt;
    for (const r of this.rotors) {
      if (r.axis === 'y') r.obj.rotation.y = this.spinT * 1.4 * r.dir;
      else r.obj.rotation.z = this.spinT * 2.2 * r.dir;
    }
    if (feedTex) feedTex.rotation = this.L.vertical ? -this.spinT * 0.9 : 0;
    if (feedTex && !this.L.vertical) feedTex.offset.y = this.spinT * 0.05;
    for (let i = 0; i < this.feeds.length; i++) {
      const f = this.feeds[i];
      f.scale.y = 1 + Math.sin(this.spinT * 2.3 + i) * 0.08;
    }
    if (beltTex) beltTex.offset.y = -this.spinT * 1.5;
    return true;
  }

  box(_transport: boolean): THREE.Box3 {
    const L = this.L;
    const b = new THREE.Box3();
    const wx = L.transportDims.width / 2;
    b.min.set(-wx - (L.discharge === 'beltSide' ? 0 : 0.2), 0, L.rearZ);
    b.max.set(wx, L.transportDims.height + 0.1, L.hitchZ);
    return b;
  }

  override fieldShot(): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const L = this.L;
    return { pos: V(3.2, L.transportDims.height + 5.2, L.hitchZ + 3.5), target: V(0, L.transportDims.height - 0.6, 0) };
  }
}
