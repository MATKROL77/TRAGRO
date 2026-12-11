/**
 * Pulverizadora de arrastre procedural: chasis, tanque de polietileno, tanque de agua limpia y lavamanos,
 * bomba y filtros, botalón con picos (centro + 2 o 4 tramos plegables hacia adelante), marcador de espuma,
 * monitor / GPS, y abanicos de gotas con partículas livianas mientras pulveriza.
 * Coordenadas: X lateral, Y arriba, Z adelante (lanza); z = 0 en el eje.
 */
import * as THREE from 'three';
import type { Configuration } from '../../domain/types';
import type { MaterialSet } from '../../three/materials';
import { GenericMachine, V, phase, type Batch } from '../common/GenericMachine';
import { SDIM, sprayerLayout, type SprayerLayout } from './layout';
import { cylinderX, cylinderZ, roundedBox } from '../seeder/parts';

let tankMat: THREE.MeshPhysicalMaterial | null = null;
let dropMat: THREE.PointsMaterial | null = null;
let fanMat: THREE.MeshBasicMaterial | null = null;
let foamMat: THREE.MeshStandardMaterial | null = null;

const BAR_TOP = 0.42;
const DROPS_PER_NOZZLE = 22;
const FAN_LEN = 0.82;

export class SprayerModel extends GenericMachine {
  readonly family = 'sprayer';
  L: SprayerLayout;
  private lift = new THREE.Group();
  private wings: { inner: THREE.Group; outer: THREE.Group | null; side: number }[] = [];
  /** picos en posición de trabajo (coordenadas de la máquina) */
  nozzleX: number[] = [];
  private drops: THREE.Points | null = null;
  private dropSeed: Float32Array = new Float32Array(0);
  private fans: THREE.Mesh | null = null;
  private foam: THREE.InstancedMesh | null = null;
  private foamZ: number[] = [];
  private lastFoamD = 0;
  private time = 0;
  /** picos encendidos (1) / apagados (0) por el corte por secciones */
  nozzleOn: Uint8Array = new Uint8Array(0);

  constructor(cfg: Configuration, mats: MaterialSet) {
    super(cfg, mats);
    this.L = sprayerLayout(cfg);
    tankMat ??= new THREE.MeshPhysicalMaterial({ color: '#f1eee6', roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5, name: 'polyTank' });
    this.buildChassis();
    this.buildBoom();
    this.buildSpray();
    this.applyPose(0, true);
  }

  /** piezas del generador cargadas (si no, geometría procedural) */
  private useGlb = false;
  private nozzleMats = new Map<THREE.Object3D, THREE.Matrix4[]>();

  private buildChassis() {
    const L = this.L;
    const m = this.mats;
    this.useGlb = this.glbLod() !== null;
    const glb = this.useGlb;
    const b = this.batch();
    const T = L.tank;
    const cy = SDIM.chassisY;
    const front = T.z + T.l / 2;
    // largueros y travesaños
    for (const s of [-1, 1]) b.box(0.12, 0.16, front - SDIM.boomZ + 0.25, m.paintMain, V(s * 0.45, cy, (front + SDIM.boomZ) / 2 - 0.05), undefined, 0.012);
    for (let z = SDIM.boomZ + 0.2; z < front; z += 0.75) b.box(1.02, 0.1, 0.1, m.paintMain, V(0, cy, z), undefined, 0.01);
    // lanza
    b.bar(V(-0.45, cy - 0.02, front), V(0, 0.55, L.hitchZ - 0.25), 0.065, m.paintMain, true);
    b.bar(V(0.45, cy - 0.02, front), V(0, 0.55, L.hitchZ - 0.25), 0.065, m.paintMain, true);
    b.box(0.16, 0.12, 0.4, m.steel, V(0, 0.52, L.hitchZ - 0.15), undefined, 0.02);
    b.box(0.1, 0.5, 0.1, m.steel, V(0, 0.3, L.hitchZ - 0.9), undefined, 0.01);
    // eje y guardabarros
    this.axle(b, -SDIM.track / 2, SDIM.track / 2, SDIM.wheelR, 0, 0.07);
    for (const s of [-1, 1]) {
      const fender = new THREE.CylinderGeometry(SDIM.wheelR + 0.12, SDIM.wheelR + 0.12, 0.44, 24, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
      fender.rotateZ(Math.PI / 2);
      b.add(fender, m.paintMain, V(s * SDIM.track / 2, SDIM.wheelR, 0));
      const wp = V(s * SDIM.track / 2, SDIM.wheelR, 0);
      if (!(glb && this.glbWheel(s < 0 ? 'sp_wheel_L' : 'sp_wheel_R', this.root, wp, SDIM.wheelR))) this.wheel(this.root, wp, SDIM.wheelR, 0.34, s);
    }
    // tanque principal (polietileno rotomoldeado) con tapa, cinchas y visor de nivel
    if (!(glb && this.glbNode('sp_tank', this.root, V(0, T.y, T.z), undefined, V(T.w / 1.6, T.h / 1.34, T.l / 1.9)))) {
      const r = Math.min(T.w, T.h) * 0.38;
      b.add(roundedBox(T.w, T.h, T.l, r, 6), tankMat!, V(0, T.y + T.h / 2, T.z));
      b.add(new THREE.CylinderGeometry(0.22, 0.24, 0.12, 24), m.paintDark, V(0, T.y + T.h + 0.04, T.z + T.l * 0.2));
      for (const z of [T.z - T.l * 0.3, T.z + T.l * 0.3]) {
        const strap = new THREE.TorusGeometry(T.w * 0.52, 0.018, 6, 40, Math.PI);
        b.add(strap, m.paintDark, V(0, T.y + T.h * 0.42, z));
      }
      b.box(0.04, T.h * 0.7, 0.05, m.glass, V(T.w / 2 + 0.005, T.y + T.h * 0.5, T.z + T.l * 0.42), undefined, 0.01);
    }
    // pasarela, escalera y baranda al costado derecho
    b.box(0.42, 0.04, Math.min(1.6, T.l), m.galvanized, V(T.w / 2 + 0.24, T.y + T.h - 0.55, T.z + T.l * 0.1), undefined, 0.01);
    for (let k = 0; k < 5; k++) b.box(0.36, 0.03, 0.12, m.galvanized, V(T.w / 2 + 0.24, 0.55 + k * ((T.y + T.h - 1.1) / 5), front - 0.15), undefined, 0.01);
    b.bar(V(T.w / 2 + 0.44, T.y + T.h - 0.55, T.z - T.l * 0.3), V(T.w / 2 + 0.44, T.y + T.h + 0.35, T.z - T.l * 0.3), 0.02, m.galvanized);
    b.bar(V(T.w / 2 + 0.44, T.y + T.h + 0.35, T.z - T.l * 0.3), V(T.w / 2 + 0.44, T.y + T.h + 0.35, T.z + T.l * 0.45), 0.02, m.galvanized);
    // bomba, filtros y mangueras (adelante, abajo)
    if (!(glb && this.glbNode('sp_pump', this.root, V(0, cy - 0.2, front + 0.35)))) b.add(cylinderX(0.14, 0.32, 18), m.paintAccent, V(0, cy - 0.2, front + 0.35));
    for (const x of [-0.3, 0.3]) if (!(glb && this.glbNode('sp_filter', this.root, V(x, cy, front + 0.18)))) b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 14), m.plastic, V(x, cy + 0.15, front + 0.18));
    // colector de válvulas de sección (una por sección; pico a pico: un bloque por cada 6 picos)
    if (glb) {
      const nv = L.sections > 0 ? L.sections : Math.ceil(L.nozzles / 6);
      const span = Math.min(0.8, nv * 0.13);
      for (let i = 0; i < nv; i++) this.glbNode('sp_valve', this.root, V(-span / 2 + (span * (i + 0.5)) / nv, cy + 0.08, SDIM.boomZ + 0.62));
    }
    b.bar(V(0, cy - 0.2, front + 0.2), V(0, cy - 0.15, SDIM.boomZ + 0.3), 0.025, m.hose);
    // tanque de agua limpia y lavamanos
    if (L.clean && glb && this.glbNode('sp_rinse_tank', this.root, V(0, T.y + 0.06, front + 0.32), undefined, V((T.w * 0.86) / 1.3, 1, 1))) {
      this.glbNode('sp_handwash', this.root, V(-0.62, cy + 0.1, front + 0.55));
    } else if (L.clean) {
      b.add(roundedBox(T.w * 0.86, 0.48, 0.55, 0.14, 4), tankMat!, V(0, T.y + 0.3, front + 0.32));
      b.add(roundedBox(0.28, 0.36, 0.24, 0.06, 3), tankMat!, V(-0.62, cy + 0.28, front + 0.55));
      b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 8), m.chrome, V(-0.62, cy + 0.06, front + 0.62));
      b.box(0.1, 0.02, 0.05, m.paintAccent, V(-0.62, cy + 0.02, front + 0.66), undefined, 0.005);
    }
    // marcador de espuma: tanque y compresor
    if (L.foam && glb && this.glbNode('sp_foam', this.root, V(0.62, cy + 0.11, front + 0.5))) {
      /* marcador de espuma del generador */
    } else if (L.foam) {
      b.add(new THREE.CylinderGeometry(0.2, 0.2, 0.62, 20), tankMat!, V(0.62, cy + 0.42, front + 0.5));
      b.box(0.3, 0.22, 0.25, m.paintDark, V(0.62, cy + 0.02, front + 0.5), undefined, 0.03);
    }
    // monitor / antena GPS en un mástil adelante del tanque
    const mastY = T.y + T.h + 0.55;
    b.bar(V(0, T.y + T.h - 0.2, front + 0.05), V(0, mastY, front + 0.05), 0.03, m.paintDark);
    if (L.computer === 'gps' && glb && this.glbNode('sp_gps', this.root, V(0, mastY, front + 0.05))) {
      /* antena del generador */
    } else if (L.computer === 'gps') {
      const dome = new THREE.SphereGeometry(0.13, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      b.add(dome, m.plastic, V(0, mastY, front + 0.05));
      b.add(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 20), m.paintDark, V(0, mastY - 0.01, front + 0.05));
    } else b.box(0.18, 0.12, 0.08, m.paintDark, V(0, mastY, front + 0.05), undefined, 0.02);
    // cunas delanteras donde apoya el botalón plegado
    for (const s of [-1, 1]) {
      const z = Math.min(front + 0.2, SDIM.boomZ + L.foldedLen - 0.6);
      b.bar(V(s * 0.45, cy, z), V(s * (SDIM.centerW / 2 + 0.02), SDIM.foldY - 0.18, z), 0.04, m.paintMain, true);
      b.box(0.3, 0.06, 0.18, m.rubber, V(s * (SDIM.centerW / 2 + 0.02), SDIM.foldY - 0.12, z), undefined, 0.02);
    }
    // luces traseras
    for (const s of [-1, 1]) b.box(0.16, 0.1, 0.04, m.lightRed, V(s * 0.42, cy - 0.1, SDIM.boomZ + 0.12), undefined, 0.01);
    b.flush();
    this.anchor('hitch', this.root, V(0, 0.55, L.hitchZ));
    this.anchor('hs-spTank', this.root, V(0, T.y + T.h + 0.05, T.z));
    this.anchor('hs-spCab', this.root, V(0, mastY + 0.1, front + 0.05));
    const dw = Math.min(T.l * 0.62, 1.25);
    for (const s of [-1, 1]) {
      const a = this.anchor(`decal-${s}`, this.root, V(s * (T.w / 2 + 0.006), T.y + T.h * 0.55, T.z - T.l * 0.05));
      a.rotation.y = (s * Math.PI) / 2;
      a.userData.w = dw;
    }
  }

  private buildBoom() {
    const L = this.L;
    const m = this.mats;
    // mástil del levante (fijo al chasis) y marco central que sube al plegar
    const fb = this.batch();
    for (const s of [-1, 1]) fb.bar(V(s * 0.45, SDIM.chassisY - 0.05, SDIM.boomZ + 0.35), V(s * 0.45, SDIM.foldY + 0.15, SDIM.boomZ + 0.35), 0.05, m.paintMain, true);
    fb.box(1.0, 0.1, 0.1, m.paintMain, V(0, SDIM.foldY + 0.15, SDIM.boomZ + 0.35), undefined, 0.01);
    fb.flush();
    this.lift.name = 'boomLift';
    this.lift.position.set(0, SDIM.boomY, SDIM.boomZ);
    this.root.add(this.lift);
    const c = this.batch(this.lift);
    const half = SDIM.centerW / 2;
    // centro: reticulado + cilindros del paralelogramo
    this.truss(c, -half, half, BAR_TOP, BAR_TOP);
    c.box(1.0, 0.5, 0.12, m.paintMain, V(0, 0.32, 0.3), undefined, 0.02);
    for (const s of [-1, 1]) c.bar(V(s * 0.45, 0.1, 0.36), V(s * 0.45, 0.62, 0.36), 0.04, m.chrome);
    // picos: posiciones simétricas
    const cm = L.nozzleCm / 100;
    const n = L.nozzles;
    const x0 = -((n - 1) * cm) / 2;
    this.nozzleX = Array.from({ length: n }, (_, i) => x0 + i * cm);
    this.nozzleOn = new Uint8Array(n).fill(1);
    for (const x of this.nozzleX) if (Math.abs(x) <= half + 1e-6) this.nozzle(c, x);
    c.flush();
    this.anchor('hs-spBoom', this.lift, V(half - 0.3, BAR_TOP + 0.1, 0));
    // alas: la derecha se construye y la izquierda es su espejo
    for (const side of [1, -1]) {
      const inner = this.group(this.lift, V(side * half, 0, 0), `wing${side}`);
      inner.scale.x = side;
      const seg0 = L.segs[0];
      const bi = this.batch(inner);
      const topAt = (d: number) => BAR_TOP * Math.max(0.3, 1 - d / ((L.boom - SDIM.centerW) / 2));
      this.truss(bi, 0, seg0, topAt(0), topAt(seg0));
      bi.add(cylinderZ(0.05, 0.18, 12), m.steel, V(0, 0.1, 0));
      bi.bar(V(0.05, 0.25, -0.08), V(0.9, 0.1, -0.08), 0.035, m.chrome);
      for (const x of this.nozzleX) {
        const d = x - half;
        if (x > half + 1e-6 && d <= seg0 + 1e-6) this.nozzle(bi, d);
      }
      let outer: THREE.Group | null = null;
      if (L.tramos === 5) {
        outer = this.group(inner, V(seg0, 0, -0.06), `outer${side}`);
        const bo = this.batch(outer);
        const seg1 = L.segs[1];
        this.truss(bo, 0, seg1, topAt(seg0), topAt(seg0 + seg1), 0.06);
        bo.add(cylinderZ(0.04, 0.14, 12), m.steel, V(0, 0.1, 0.06));
        for (const x of this.nozzleX) {
          const d = x - half - seg0;
          if (d > 1e-6) this.nozzle(bo, d, 0.06);
        }
        // punta con protección (muelle de seguridad)
        bo.bar(V(seg1, 0, 0.06), V(seg1 + 0.25, 0.12, 0.06), 0.02, m.paintAccent);
        bo.flush();
      } else bi.bar(V(seg0, 0, 0), V(seg0 + 0.25, 0.12, 0), 0.02, m.paintAccent);
      bi.flush();
      if (this.useGlb) this.glbNode('sp_hinge', inner, V(0, -0.05, 0.05));
      this.wings.push({ inner, outer, side });
    }
    // portapicos del generador: un InstancedMesh por parte y tramo
    for (const [parent, mats] of this.nozzleMats) this.glbInstances('sp_nozzle', parent, mats, false);
    this.nozzleMats.clear();
  }

  /** Reticulado del botalón entre x0 y x1 (caño de pulverización abajo). */
  private truss(b: Batch, x0: number, x1: number, h0: number, h1: number, dz = 0) {
    const m = this.mats;
    const len = x1 - x0;
    // tramo reticulado del generador (1 m de referencia, estirado al largo y a la altura del tramo)
    if (this.useGlb && this.glbNode('sp_truss_1m', b.parent, V(x0, 0, dz), undefined, V(len, (h0 + h1) / 2 / 0.42, 1))) return;
    const top = (x: number) => h0 + ((h1 - h0) * (x - x0)) / Math.max(1e-6, len);
    b.add(cylinderX(0.035, len, 10), m.paintMain, V((x0 + x1) / 2, 0.06, dz));
    b.bar(V(x0, top(x0), dz), V(x1, top(x1), dz), 0.028, m.paintMain, true);
    b.add(cylinderX(0.016, len, 8), m.galvanized, V((x0 + x1) / 2, -0.02, dz - 0.05));
    const n = Math.max(1, Math.round(len / 0.8));
    for (let i = 0; i < n; i++) {
      const a = x0 + (len * i) / n;
      const c = x0 + (len * (i + 1)) / n;
      b.bar(V(a, 0.06, dz), V(c, top(c), dz), 0.016, m.paintMain);
      b.bar(V(c, 0.06, dz), V(c, top(c), dz), 0.014, m.paintMain);
    }
  }

  /** Portapicos: cuerpo, antigoteo y pastilla (color según el pico). */
  private nozzle(b: Batch, x: number, dz = 0) {
    const m = this.mats;
    if (this.useGlb) {
      const l = this.nozzleMats.get(b.parent) ?? [];
      l.push(new THREE.Matrix4().makeTranslation(x, 0, dz));
      this.nozzleMats.set(b.parent, l);
      return;
    }
    b.add(new THREE.CylinderGeometry(0.016, 0.016, 0.07, 8), m.paintDark, V(x, -0.06, dz - 0.05));
    b.add(new THREE.CylinderGeometry(0.012, 0.008, 0.03, 8), m.paintAccent, V(x, -0.11, dz - 0.05));
  }

  /** Abanicos de gotas (puntos) y láminas translúcidas de cada pico + espuma. */
  private buildSpray() {
    const n = this.nozzleX.length;
    dropMat ??= new THREE.PointsMaterial({ color: '#e9f4ff', size: 0.028, sizeAttenuation: true, transparent: true, opacity: 0.75, depthWrite: false });
    fanMat ??= new THREE.MeshBasicMaterial({ color: '#dcecff', transparent: true, opacity: 0.11, depthWrite: false, side: THREE.DoubleSide });
    foamMat ??= new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
    const count = n * DROPS_PER_NOZZLE;
    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
    this.dropSeed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.dropSeed[i * 3] = (Math.random() - 0.5) * 1.9; // ángulo del abanico (±55°)
      this.dropSeed[i * 3 + 1] = Math.random(); // fase
      this.dropSeed[i * 3 + 2] = 0.8 + Math.random() * 0.5; // velocidad
    }
    this.drops = new THREE.Points(geo, dropMat);
    this.drops.frustumCulled = false;
    this.drops.visible = false;
    this.drops.userData.noBounds = true;
    this.root.add(this.drops);
    // láminas: un triángulo por pico
    const pos: number[] = [];
    const spread = Math.tan(0.95) * FAN_LEN;
    for (const x of this.nozzleX) {
      const y = SDIM.boomY - 0.13;
      const z = SDIM.boomZ - 0.05;
      pos.push(x, y, z, x - spread, y - FAN_LEN, z - 0.12, x + spread, y - FAN_LEN, z - 0.12);
    }
    const fg = this.track(new THREE.BufferGeometry());
    fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    fg.computeVertexNormals();
    this.fans = new THREE.Mesh(fg, fanMat);
    this.fans.visible = false;
    this.fans.userData.noBounds = true;
    this.root.add(this.fans);
    if (this.L.foam) {
      const blob = this.track(new THREE.SphereGeometry(0.12, 10, 6).scale(1, 0.55, 1));
      this.foam = new THREE.InstancedMesh(blob, foamMat, 40);
      this.foam.count = 0;
      this.foam.userData.noBounds = true;
      this.foam.frustumCulled = false;
      this.root.add(this.foam);
    }
  }

  applyPose(t: number, _force?: boolean) {
    const L = this.L;
    // 0–0,3 sube el botalón; 0,2–0,5 tramo externo sobre el interno (5 tramos); 0,45–1 alas hacia adelante
    this.lift.position.y = SDIM.boomY + (SDIM.foldY - SDIM.boomY) * phase(t, 0, 0.3);
    const o = L.tramos === 5 ? phase(t, 0.2, 0.5) : 0;
    const f = phase(t, L.tramos === 5 ? 0.45 : 0.3, 1);
    for (const w of this.wings) {
      w.inner.rotation.y = -w.side * (Math.PI / 2) * f;
      if (w.outer) w.outer.rotation.y = Math.PI * 0.985 * o;
    }
    if (t > 0.01 && this.drops) {
      this.drops.visible = false;
      if (this.fans) this.fans.visible = false;
    }
  }

  /** Cada cuadro: gotas (si pulveriza), espuma que queda en el suelo. */
  protected animate(dt: number): boolean {
    const spraying = this.working && this.state.poseT < 0.01;
    if (this.drops) this.drops.visible = spraying;
    if (this.fans) this.fans.visible = spraying;
    if (!spraying && !this.foam?.count) return false;
    this.time += dt;
    if (spraying && this.drops) {
      const a = this.drops.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = a.array as Float32Array;
      const y0 = SDIM.boomY - 0.13;
      const z0 = SDIM.boomZ - 0.05;
      for (let k = 0; k < this.nozzleX.length; k++) {
        const on = this.nozzleOn[k] === 1;
        for (let j = 0; j < DROPS_PER_NOZZLE; j++) {
          const i = k * DROPS_PER_NOZZLE + j;
          if (!on) {
            arr[i * 3 + 1] = -10;
            continue;
          }
          const ang = this.dropSeed[i * 3];
          const r = ((this.time * 1.7 * this.dropSeed[i * 3 + 2] + this.dropSeed[i * 3 + 1]) % 1) * FAN_LEN / Math.cos(ang * 0.5);
          arr[i * 3] = this.nozzleX[k] + Math.sin(ang * 0.5) * r * 1.05;
          arr[i * 3 + 1] = y0 - Math.cos(ang * 0.5) * r;
          arr[i * 3 + 2] = z0 - r * 0.15;
        }
      }
      a.needsUpdate = true;
    }
    // espuma: una gota grande cada 5 m en la punta del lado de la pasada siguiente
    if (this.foam) {
      const d = this.state.distance;
      if (spraying && d - this.lastFoamD > 5) {
        this.lastFoamD = d;
        this.foamZ.push(d);
        if (this.foamZ.length > 40) this.foamZ.shift();
      }
      const mtx = new THREE.Matrix4();
      const tip = this.L.boom / 2 + 0.15;
      let n = 0;
      for (const fz of this.foamZ) {
        const z = SDIM.boomZ - (d - fz);
        if (z < SDIM.boomZ - 120) continue;
        mtx.makeTranslation(tip, 0.06, z);
        this.foam.setMatrixAt(n++, mtx);
      }
      this.foam.count = n;
      this.foam.instanceMatrix.needsUpdate = true;
    }
    return spraying;
  }

  box(transport: boolean): THREE.Box3 {
    const L = this.L;
    const b = new THREE.Box3();
    if (transport) {
      b.min.set(-L.transportDims.width / 2, 0, L.rearZ);
      b.max.set(L.transportDims.width / 2, L.transportDims.height, L.hitchZ);
    } else {
      b.min.set(-L.boom / 2 - 0.3, 0, L.rearZ);
      b.max.set(L.boom / 2 + 0.3, Math.max(L.tank.y + L.tank.h + 0.7, SDIM.boomY + BAR_TOP + 0.2), L.hitchZ);
    }
    return b;
  }

  override fieldShot(): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const B = this.L.boom;
    return { pos: V(B * 0.32 + 2.5, 2.6 + B * 0.05, SDIM.boomZ - 6.5 - B * 0.12), target: V(B * 0.12, 0.7, SDIM.boomZ + 0.6) };
  }
}
