/**
 * Tolva autodescargable procedural: tolva en V con barandas, sinfín de descarga en la esquina delantera
 * izquierda (tramo superior plegable hacia atrás sobre el costado), balanza con indicador, lona enrollable,
 * eje simple o tándem, rodado simple o dual, y un camión estilizado para la animación de descarga.
 * Coordenadas: X lateral, Y arriba, Z adelante (lanza); z = 0 en el centro del tren de rodado.
 */
import * as THREE from 'three';
import type { Configuration } from '../../domain/types';
import type { MaterialSet } from '../../three/materials';
import { GenericMachine, V, phase } from '../common/GenericMachine';
import { CDIM, cartLayout, type CartLayout } from './layout';
import { roundedBox } from '../seeder/parts';

/** Paredes de un tronco de pirámide (sin tapas), con las caras hacia afuera o hacia adentro. */
export function frustumWalls(wT: number, dT: number, wB: number, dB: number, h: number, inward: boolean): THREE.BufferGeometry {
  const t = [V(-wT / 2, 0, -dT / 2), V(wT / 2, 0, -dT / 2), V(wT / 2, 0, dT / 2), V(-wT / 2, 0, dT / 2)];
  const b = [V(-wB / 2, -h, -dB / 2), V(wB / 2, -h, -dB / 2), V(wB / 2, -h, dB / 2), V(-wB / 2, -h, dB / 2)];
  const pos: number[] = [];
  const uv: number[] = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    // orden de vértices según hacia dónde mira la cara
    const quad = inward ? [t[i], t[j], b[j], b[i]] : [t[i], b[i], b[j], t[j]];
    const [a, c, d, e] = quad;
    pos.push(a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z, a.x, a.y, a.z, e.x, e.y, e.z, d.x, d.y, d.z);
    uv.push(0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

let grainTex: THREE.CanvasTexture | null = null;
let grainMat: THREE.MeshStandardMaterial | null = null;
let streamMat: THREE.PointsMaterial | null = null;
let truckMat: THREE.MeshPhysicalMaterial | null = null;
let tarpMat: THREE.MeshStandardMaterial | null = null;

/** Textura de granos (puntos de colores) para la superficie de la carga. */
export function grainMaterial(): THREE.MeshStandardMaterial {
  if (grainMat) return grainMat;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c9952e';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const l = 45 + Math.random() * 25;
    g.fillStyle = `hsl(${38 + Math.random() * 10}, ${62 + Math.random() * 20}%, ${l}%)`;
    g.beginPath();
    g.ellipse(Math.random() * 256, Math.random() * 256, 2.2, 1.6, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  grainTex = new THREE.CanvasTexture(c);
  grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
  grainTex.colorSpace = THREE.SRGBColorSpace;
  grainTex.repeat.set(3, 3);
  grainMat = new THREE.MeshStandardMaterial({ map: grainTex, roughness: 0.92, name: 'grain' });
  return grainMat;
}

const STREAM = 900;

export class CartModel extends GenericMachine {
  readonly family = 'cart';
  L: CartLayout;
  private upper = new THREE.Group();
  private spout = new THREE.Group();
  private qFold = new THREE.Quaternion();
  private qOpen = new THREE.Quaternion();
  private dFold = V();
  private dOpen = V();
  private grain: THREE.Mesh;
  private tarp: THREE.Mesh | null = null;
  private truck = new THREE.Group();
  private heap: THREE.Mesh | null = null;
  private stream: THREE.Points | null = null;
  private seeds = new Float32Array(STREAM * 2);
  /** nivel de la tolva (0..1) y del camión */
  fill = 0.85;
  truckFill = 0.05;
  private time = 0;
  private showTruck = false;
  /** piezas del generador cargadas (si no, geometría procedural) */
  private useGlb = false;

  constructor(cfg: Configuration, mats: MaterialSet) {
    super(cfg, mats);
    this.L = cartLayout(cfg);
    truckMat ??= new THREE.MeshPhysicalMaterial({ color: '#c8ccd0', roughness: 0.4, metalness: 0.3, clearcoat: 0.4, name: 'truckBody' });
    tarpMat ??= new THREE.MeshStandardMaterial({ color: '#2f3a33', roughness: 0.8, side: THREE.DoubleSide, name: 'tarp' });
    this.grain = this.buildBody();
    this.buildAuger();
    this.buildTruck();
    this.applyPose(0, true);
  }

  private buildBody(): THREE.Mesh {
    const L = this.L;
    const m = this.mats;
    const { w, h, l } = L.hopper;
    const top = CDIM.baseY + h;
    const vert = 0.55;
    const b = this.batch();
    this.useGlb = this.glbLod() !== null;
    const glb = this.useGlb;
    // tolva de chapa nervada del generador (referencia 20 t, escalada a la capacidad) o procedural
    const hopperGlb = glb && !!this.glbNode('ct_hopper', this.root, V(0, CDIM.baseY, 0), undefined, V(w / 2.75, h / 2.28, l / 6.87));
    if (hopperGlb) for (const z of [l * 0.22, -l * 0.22]) this.glbNode('ct_gate', this.root, V(0, CDIM.baseY, z));
    // tolva: parte recta arriba + V hacia el sinfín inferior (afuera pintada, adentro oscura)
    if (!hopperGlb) for (const inward of [false, true]) {
      const mat = inward ? m.paintDark : m.paintMain;
      const k = inward ? 0.985 : 1;
      b.add(frustumWalls(w * k, l * k, w * k, l * k, vert, inward), mat, V(0, top, 0));
      b.add(frustumWalls(w * k, l * k, 0.5, l * 0.9, h - vert, inward), mat, V(0, top - vert, 0));
    }
    // borde superior, franja de color y refuerzos verticales
    if (!hopperGlb) for (const s of [-1, 1]) {
      b.box(w + 0.06, 0.08, 0.06, m.paintAccent, V(0, top + 0.02, s * (l / 2 + 0.02)), undefined, 0.01);
      b.box(0.06, 0.08, l + 0.06, m.paintAccent, V(s * (w / 2 + 0.02), top + 0.02, 0), undefined, 0.01);
      b.box(0.02, 0.16, l * 0.98, m.paintAccent, V(s * (w / 2 + 0.012), top - 0.22, 0), undefined, 0.005);
      for (let z = -l / 2 + 0.6; z < l / 2 - 0.3; z += 1.2) b.box(0.05, vert, 0.08, m.paintMain, V(s * (w / 2 + 0.03), top - vert / 2, z), undefined, 0.01);
    }
    // chasis y lanza
    const cy = CDIM.baseY - 0.12;
    for (const s of [-1, 1]) b.box(0.16, 0.22, l * 0.95, m.paintMain, V(s * 0.38, cy, 0), undefined, 0.015);
    b.bar(V(-0.38, cy, l / 2 - 0.2), V(0, 0.55, L.hitchZ - 0.25), 0.08, m.paintMain, true);
    b.bar(V(0.38, cy, l / 2 - 0.2), V(0, 0.55, L.hitchZ - 0.25), 0.08, m.paintMain, true);
    b.box(0.18, 0.14, 0.45, m.steel, V(0, 0.52, L.hitchZ - 0.15), undefined, 0.02);
    b.box(0.1, 0.5, 0.1, m.steel, V(0, 0.28, L.hitchZ - 1.0), undefined, 0.01);
    // cardán y caja del sinfín
    b.bar(V(0, 0.6, L.hitchZ - 0.3), V(L.auger.x * 0.5, CDIM.baseY + 0.1, l / 2 - 0.25), 0.04, m.steel);
    b.box(0.32, 0.32, 0.32, m.paintDark, V(L.augerPts.base[0], CDIM.baseY + 0.05, L.augerPts.base[2] + 0.15), undefined, 0.03);
    // tren de rodado: eje simple o tándem (con balancín), rodado simple o dual
    const axZ = L.axles === 2 ? [-0.85, 0.85] : [0];
    const R = CDIM.wheelR;
    const tw = CDIM.tireW;
    const xs = L.dual ? [L.track / 2 - tw / 2 - 0.04, L.track / 2 + tw / 2 + 0.04] : [L.track / 2];
    for (const z of axZ) {
      this.axle(b, -xs[xs.length - 1], xs[xs.length - 1], R, z, 0.08);
      for (const s of [-1, 1]) for (const x of xs) if (!(glb && this.glbWheel(s < 0 ? 'ct_wheel_L' : 'ct_wheel_R', this.root, V(s * x, R, z), R))) this.wheel(this.root, V(s * x, R, z), R, tw, s);
    }
    // suspensión: balancín tándem con elásticos o elástico del eje simple (generador)
    for (const s of [-1, 1]) {
      if (glb && this.glbNode(L.axles === 2 ? 'ct_walking_beam' : 'ct_leaf_spring', this.root, V(s * (L.axles === 2 ? 0.55 : 0.38), R + (L.axles === 2 ? 0.1 : 0.16), 0))) continue;
      if (L.axles === 2) b.box(0.14, 0.2, 2.2, m.paintMain, V(s * 0.55, R + 0.1, 0), undefined, 0.02);
    }
    for (const s of [-1, 1]) b.box(0.2, CDIM.baseY - R - 0.05, 0.25, m.paintMain, V(s * 0.38, (CDIM.baseY + R) / 2 - 0.05, 0), undefined, 0.02);
    // balanza: celdas de carga e indicador al frente
    if (L.scale) {
      for (const z of [...axZ.map((z) => z), l / 2 - 0.6]) for (const s of [-1, 1]) b.box(0.12, 0.1, 0.16, m.galvanized, V(s * 0.38, CDIM.baseY - 0.02, z), undefined, 0.01);
      b.bar(V(w / 2 - 0.25, top - 0.4, l / 2 + 0.03), V(w / 2 - 0.25, top + 0.25, l / 2 + 0.03), 0.025, m.paintDark);
      if (!(glb && this.glbNode('ct_scale_display', this.root, V(w / 2 - 0.25, top + 0.34, l / 2 + 0.05)))) {
        b.box(0.34, 0.24, 0.08, m.paintDark, V(w / 2 - 0.25, top + 0.34, l / 2 + 0.05), undefined, 0.02);
        b.box(0.26, 0.15, 0.01, m.glass, V(w / 2 - 0.25, top + 0.35, l / 2 + 0.095), undefined, 0.003);
      }
    }
    // lona enrollable: arcos y rollo a la derecha
    if (L.tarp) {
      for (let z = -l / 2 + 0.4; z <= l / 2 - 0.3; z += 1.1) {
        const bow = new THREE.TorusGeometry(w / 2, 0.015, 6, 24, Math.PI);
        b.add(bow.scale(1, 0.28, 1), m.galvanized, V(0, top + 0.05, z));
      }
      b.add(new THREE.CylinderGeometry(0.11, 0.11, l, 16).rotateX(Math.PI / 2), tarpMat!, V(w / 2 + 0.05, top + 0.12, 0));
      const cover = new THREE.CylinderGeometry(w / 2, w / 2, l, 24, 1, true, -Math.PI / 2, Math.PI);
      cover.rotateX(Math.PI / 2);
      cover.scale(1, 0.3, 1);
      this.tarp = this.mesh(cover, tarpMat!, this.root, V(0, top + 0.05, 0));
    }
    // luces traseras
    for (const s of [-1, 1]) b.box(0.2, 0.1, 0.04, m.lightRed, V(s * (w / 2 - 0.2), CDIM.baseY + 0.1, -l / 2 - 0.02), undefined, 0.01);
    b.flush();
    // superficie del grano (sube y baja con la carga)
    const grain = this.mesh(new THREE.PlaneGeometry(1, 1, 8, 8).rotateX(-Math.PI / 2), grainMaterial(), this.root, V(0, top - 0.3, 0), undefined, false);
    const ga = grain.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < ga.count; i++) {
      const x = ga.getX(i);
      const z = ga.getZ(i);
      ga.setY(i, 0.12 * Math.cos(x * Math.PI) * Math.cos(z * Math.PI));
    }
    grain.geometry.computeVertexNormals();
    this.anchor('hitch', this.root, V(0, 0.55, L.hitchZ));
    this.anchor('hs-ctScale', this.root, V(L.scale ? w / 2 - 0.25 : 0.38, L.scale ? top + 0.45 : CDIM.baseY, l / 2 + 0.1));
    this.anchor('hs-ctAxle', this.root, V(L.track / 2 + 0.3, R + 0.4, axZ[0]));
    for (const s of [-1, 1]) {
      const a = this.anchor(`decal-${s}`, this.root, V(s * (w / 2 + 0.03), top - 0.32, -l * 0.08));
      a.rotation.y = (s * Math.PI) / 2;
      a.userData.w = Math.min(l * 0.42, 1.6);
    }
    const f = this.anchor('decal-f', this.root, V(0.15, top - 0.3, l / 2 + 0.005));
    f.userData.w = Math.min(w * 0.45, 1.1);
    return grain;
  }

  private buildAuger() {
    const L = this.L;
    const m = this.mats;
    const P = L.augerPts;
    const r = L.auger.r + 0.02;
    const base = V(...P.base);
    const hinge = V(...P.hinge);
    const b = this.batch();
    const R0 = 16 * 0.0254 / 2 + 0.02; // radio de referencia del tubo del generador
    const k = r / R0;
    let lowerGlb = false;
    if (this.useGlb) {
      // tramo inferior del generador: tubo de 1 m de referencia orientado de la base a la bisagra
      const g = new THREE.Group();
      g.position.copy(base);
      g.quaternion.setFromUnitVectors(V(0, 1, 0), hinge.clone().sub(base).normalize());
      this.root.add(g);
      lowerGlb = !!this.glbNode('ct_auger_1m', g, V(), undefined, V(k, base.distanceTo(hinge), k));
    }
    if (!lowerGlb) {
      b.bar(base, hinge, r, m.paintMain);
      b.add(new THREE.CylinderGeometry(r * 1.25, r * 1.25, 0.18, 18), m.paintAccent, hinge.clone().add(V(0, -0.1, 0)));
    }
    // apoyo del tramo plegado (atrás, sobre el borde izquierdo)
    const fold = V(...P.folded);
    b.bar(V(-L.hopper.w / 2, CDIM.baseY + L.hopper.h - 0.2, fold.z + 0.4), V(fold.x, fold.y - r, fold.z + 0.4), 0.04, m.paintMain, true);
    b.flush();
    // tramo superior: tubo a lo largo de +Y local, desde la bisagra
    this.upper.position.copy(hinge);
    this.root.add(this.upper);
    if (!(this.useGlb && this.glbNode('ct_auger_1m', this.upper, V(), undefined, V(k, P.upper, k)) && this.glbNode('ct_auger_hinge', this.upper, V(), undefined, V(k, k, k)))) {
      this.mesh(new THREE.CylinderGeometry(r, r, P.upper, 20).translate(0, P.upper / 2, 0), this.mats.paintMain, this.upper);
      this.mesh(new THREE.CylinderGeometry(r * 1.25, r * 1.25, 0.14, 18), m.paintAccent, this.upper, V(0, 0.07, 0));
    }
    // boca: codo hacia abajo y deflector
    this.spout.position.set(0, P.upper, 0);
    this.upper.add(this.spout);
    if (!(this.useGlb && this.glbNode('ct_spout', this.spout, V(), undefined, V(k, 1, k)))) {
      this.mesh(new THREE.CylinderGeometry(r * 0.9, r * 1.1, 0.55, 18), m.paintAccent, this.spout, V(0, -0.2, 0));
      this.mesh(roundedBox(r * 2.6, 0.06, r * 2.6, 0.01), m.paintDark, this.spout, V(0, -0.5, 0));
    }
    this.dOpen.set(P.spout[0] - P.hinge[0], P.spout[1] - P.hinge[1], P.spout[2] - P.hinge[2]).normalize();
    this.dFold.set(P.folded[0] - P.hinge[0], P.folded[1] - P.hinge[1], P.folded[2] - P.hinge[2]).normalize();
    this.qOpen.setFromUnitVectors(V(0, 1, 0), this.dOpen);
    this.qFold.setFromUnitVectors(V(0, 1, 0), this.dFold);
    this.anchor('hs-ctAuger', this.root, hinge.clone().add(V(0, 0.25, 0)));
    // chorro de grano
    streamMat ??= new THREE.PointsMaterial({ color: '#d9a640', size: 0.075, sizeAttenuation: true });
    const g = this.track(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(STREAM * 3), 3));
    for (let i = 0; i < STREAM; i++) {
      this.seeds[i * 2] = Math.random();
      this.seeds[i * 2 + 1] = Math.random();
    }
    this.stream = new THREE.Points(g, streamMat);
    this.stream.frustumCulled = false;
    this.stream.visible = false;
    this.stream.userData.noBounds = true;
    this.root.add(this.stream);
  }

  /** Camión estilizado con batea abierta, debajo de la boca del sinfín (sólo en Campo). */
  private buildTruck() {
    const P = this.L.augerPts;
    const m = this.mats;
    const t = this.truck;
    t.name = 'truck';
    t.visible = false;
    t.userData.noBounds = true;
    this.root.add(t);
    t.position.set(P.spout[0] - 0.1, 0, P.spout[2] - 3.2);
    const b = this.batch(t);
    const deck = 1.35;
    const bw = 2.5;
    const bl = 8.4;
    const bh = 1.5;
    b.box(bw, 0.18, bl, m.paintDark, V(0, deck - 0.1, 0), undefined, 0.02);
    for (const inward of [false, true]) b.add(frustumWalls(bw * (inward ? 0.98 : 1), bl * (inward ? 0.995 : 1), bw * (inward ? 0.98 : 1), bl * (inward ? 0.995 : 1), bh, inward), inward ? m.paintDark : truckMat!, V(0, deck + bh, 0));
    b.box(bw * 0.98, 0.04, bl * 0.99, m.paintDark, V(0, deck + 0.02, 0), undefined, 0.01);
    for (let z = -bl / 2 + 0.7; z < bl / 2; z += 1.4) for (const s of [-1, 1]) b.box(0.05, bh, 0.06, truckMat!, V(s * (bw / 2 + 0.02), deck + bh / 2, z), undefined, 0.01);
    // cabina y capot (adelante = +z)
    const cz = bl / 2 + 1.6;
    b.box(2.45, 1.9, 2.0, truckMat!, V(0, 2.05, cz), undefined, 0.12);
    b.box(2.2, 0.85, 1.85, m.glass, V(0, 2.6, cz + 0.12), undefined, 0.06);
    b.box(2.3, 0.9, 1.4, truckMat!, V(0, 1.35, cz + 1.6), undefined, 0.1);
    b.box(2.0, 0.6, 0.06, m.chrome, V(0, 1.35, cz + 2.32), undefined, 0.02);
    for (const s of [-1, 1]) b.box(0.3, 0.16, 0.05, m.lightAmber, V(s * 0.85, 1.0, cz + 2.33), undefined, 0.02);
    // chasis y ruedas
    b.box(0.9, 0.25, bl + 3.2, m.paintDark, V(0, 0.75, 1.0), undefined, 0.02);
    b.flush();
    for (const z of [cz + 1.2, -bl / 2 + 2.2, -bl / 2 + 0.9]) for (const s of [-1, 1]) this.wheel(t, V(s * 1.0, 0.52, z), 0.52, 0.34, s, false);
    // montón de grano en la batea
    const heapGeo = new THREE.PlaneGeometry(bw * 0.96, bl * 0.98, 10, 24).rotateX(-Math.PI / 2);
    const a = heapGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i) / (bw / 2);
      const z = a.getZ(i) / (bl / 2);
      a.setY(i, Math.max(0, 1 - x * x) * Math.max(0, 1 - Math.pow(Math.abs(z + 0.0), 2)) * 0.6);
    }
    heapGeo.computeVertexNormals();
    this.heap = this.mesh(heapGeo, grainMaterial(), t, V(0, deck + 0.05, 0), undefined, false);
    this.heap.userData.noBounds = true;
  }

  override setContext(scene: string) {
    this.showTruck = scene === 'field';
    this.truck.visible = this.showTruck;
    this.updateLevels();
  }

  private updateLevels() {
    const { w, h, l } = this.L.hopper;
    const top = CDIM.baseY + h;
    const vert = 0.55;
    // la superficie sigue la sección de la tolva a esa altura
    const y = CDIM.baseY + 0.25 + (h - 0.45) * this.fill;
    const k = y > top - vert ? 1 : Math.max(0, (y - CDIM.baseY) / (h - vert));
    const wy = 0.5 + (w - 0.5) * k;
    const ly = l * 0.9 + l * 0.1 * k;
    this.grain.position.y = y;
    this.grain.scale.set(wy * 0.97, Math.max(0.1, this.fill), ly * 0.97);
    this.grain.visible = this.fill > 0.02;
    if (this.heap) {
      this.heap.scale.set(1, Math.max(0.01, this.truckFill) * 2.2, 1);
      this.heap.visible = this.truckFill > 0.01;
    }
  }

  applyPose(t: number, _force?: boolean) {
    // 0 = sinfín desplegado (descarga), 1 = plegado y lona cerrada
    const s = phase(t, 0, 0.85);
    const d = this.dOpen.clone().lerp(this.dFold, s);
    d.y += Math.sin(s * Math.PI) * 0.45;
    d.normalize();
    this.upper.quaternion.setFromUnitVectors(V(0, 1, 0), d);
    // la boca siempre mira hacia abajo
    this.spout.quaternion.copy(this.upper.quaternion).invert();
    if (this.tarp) {
      const c = phase(t, 0.55, 1);
      this.tarp.visible = c > 0.01;
      this.tarp.scale.set(Math.max(0.01, c), 1, 1);
      this.tarp.position.x = (this.L.hopper.w / 2) * (1 - c);
    }
  }

  protected animate(dt: number): boolean {
    const pouring = this.working && this.state.poseT < 0.02 && this.showTruck;
    if (this.stream) this.stream.visible = pouring;
    if (!pouring) return false;
    this.time += dt;
    // vaciado (≈ 18 s por ciclo, a escala con el caudal del sinfín) y llenado del camión
    const rate = dt / (12 + 24 * (this.L.capacity / 36) / (this.L.auger.tpm / 5.5));
    this.fill = Math.max(0.04, this.fill - rate);
    this.truckFill = Math.min(1, this.truckFill + rate * 0.85);
    if (this.fill <= 0.04) {
      this.fill = 0.85;
      this.truckFill = 0.05;
    }
    this.updateLevels();
    const P = this.L.augerPts;
    const sp = V(P.spout[0], P.spout[1] - 0.55, P.spout[2]);
    const floor = 1.4 + this.truckFill * 1.2;
    const fallH = Math.max(0.3, sp.y - floor);
    const arr = (this.stream!.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    for (let i = 0; i < STREAM; i++) {
      const u = (this.time * 1.3 + this.seeds[i * 2]) % 1;
      const a = this.seeds[i * 2 + 1] * Math.PI * 2;
      const rr = 0.03 + u * 0.12 * this.seeds[(i * 2 + 3) % (STREAM * 2)];
      arr[i * 3] = sp.x + Math.cos(a) * rr;
      arr[i * 3 + 1] = sp.y - u * u * fallH;
      arr[i * 3 + 2] = sp.z + Math.sin(a) * rr + u * 0.15;
    }
    this.stream!.geometry.getAttribute('position').needsUpdate = true;
    return true;
  }

  box(transport: boolean): THREE.Box3 {
    const L = this.L;
    const b = new THREE.Box3();
    if (transport) {
      b.min.set(-L.transportDims.width / 2, 0, L.rearZ);
      b.max.set(L.transportDims.width / 2, L.transportDims.height + 0.3, L.hitchZ);
    } else {
      const P = L.augerPts;
      b.min.set(Math.min(-L.transportDims.width / 2, P.spout[0] - 0.4), 0, L.rearZ);
      b.max.set(L.transportDims.width / 2, Math.max(L.transportDims.height, P.spout[1] + 0.3), L.hitchZ);
    }
    return b;
  }

  override fieldShot(): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const P = this.L.augerPts;
    // desde atrás y a la derecha, alto: la tolva, el sinfín desplegado y el camión a la izquierda
    return { pos: V(4.2, 7.2, this.L.rearZ - 10.5), target: V(P.spout[0] * 0.55, 2.4, P.spout[2] - 1.0) };
  }
}

