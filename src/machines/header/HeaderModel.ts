/**
 * Cabezal maicero / girasolero procedural: pared trasera, sinfín transversal, cuerpos por surco con cadenas
 * recolectoras, rolos (cuchilla o espigados), picador bajo cada surco, puntones (maíz) o bandejas (girasol),
 * alas plegables hacia arriba sobre el centro, carro porta-cabezal y una cosechadora estilizada.
 * Coordenadas del cabezal: X lateral, Y arriba, Z adelante; z = 0 en la pared trasera.
 */
import * as THREE from 'three';
import type { Configuration } from '../../domain/types';
import type { MaterialSet } from '../../three/materials';
import { GenericMachine, V, phase, type Batch } from '../common/GenericMachine';
import { HDIM, headerLayout, type HeaderLayout } from './layout';
import { cylinderX, cylinderZ, roundedBox } from '../seeder/parts';

/** Puntón: arco semi-elíptico que se afina hacia una punta (maíz) o más chato y ancho (girasol). */
function snoutGeo(w: number, h: number, len: number, tipDrop: number, flat = false): THREE.BufferGeometry {
  const nu = 14;
  const nv = 10;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    // perfil: ancho casi constante atrás y punta redondeada adelante
    const taper = flat ? Math.pow(1 - u, 0.35) : Math.pow(1 - u, 0.62);
    const ww = (w / 2) * Math.max(0.02, taper);
    const hh = h * Math.max(0.02, flat ? Math.pow(1 - u, 0.8) * 0.75 : Math.pow(1 - u, 0.85));
    const z = u * len;
    const y0 = -tipDrop * u * u;
    for (let j = 0; j <= nv; j++) {
      const a = (j / nv) * Math.PI;
      pos.push(Math.cos(a) * ww, y0 + Math.sin(a) * hh, z);
    }
  }
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      const b = a + nv + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Hélice (aleta del sinfín) como tubo fino. */
function helix(x0: number, x1: number, r: number, turns: number, hand: number, wire = 0.014): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const n = Math.max(8, Math.round(turns * 14));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = hand * t * turns * Math.PI * 2;
    pts.push(V(x0 + (x1 - x0) * t, Math.cos(a) * r, Math.sin(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, wire, 5, false);
}

let combineMat: THREE.MeshPhysicalMaterial | null = null;
let deckMat: THREE.MeshStandardMaterial | null = null;

export class HeaderModel extends GenericMachine {
  readonly family = 'header';
  L: HeaderLayout;
  private hdr = new THREE.Group();
  private wingL: THREE.Group | null = null;
  private wingR: THREE.Group | null = null;
  private trailer = new THREE.Group();
  combine = new THREE.Group();
  private augers: THREE.Object3D[] = [];
  private chop: THREE.InstancedMesh | null = null;
  private chopX: number[] = [];
  /** el visor indica si se ve la cosechadora (Campo, o Ruta sin carro) */
  private scene = 'studio';
  private raised = 0;
  private spinA = 0;

  constructor(cfg: Configuration, mats: MaterialSet) {
    super(cfg, mats);
    this.L = headerLayout(cfg);
    combineMat ??= Object.assign(mats.tractorBody.clone(), { name: 'combineBody' });
    deckMat ??= new THREE.MeshStandardMaterial({ color: '#3a3f44', roughness: 0.7, metalness: 0.4, name: 'headerDeck' });
    this.root.add(this.hdr);
    this.build();
    this.buildTrailer();
    this.buildCombine();
    this.applyPose(0, true);
  }

  /* ------------------------------------------------------------ construcción */

  private build() {
    const L = this.L;
    const m = this.mats;
    const center = this.group(this.hdr, V(), 'center');
    const hinge = L.hingeX;
    const parts: { g: THREE.Group; x0: number; x1: number; ox: number }[] = [];
    if (L.foldable) {
      const pivotY = HDIM.height;
      this.wingL = this.group(this.hdr, V(-hinge, pivotY, 0.06), 'wingL');
      this.wingR = this.group(this.hdr, V(hinge, pivotY, 0.06), 'wingR');
      parts.push({ g: center, x0: -hinge, x1: hinge, ox: 0 });
      parts.push({ g: this.wingL, x0: -L.width / 2, x1: -hinge, ox: -hinge });
      parts.push({ g: this.wingR, x0: hinge, x1: L.width / 2, ox: hinge });
    } else parts.push({ g: center, x0: -L.width / 2, x1: L.width / 2, ox: 0 });
    // piezas del generador (biblioteca de la marca) si están cargadas; si no, geometría procedural
    this.useGlb = this.glbLod() !== null;
    for (const p of parts) {
      const b = this.batch(p.g);
      const oy = p.g === center ? 0 : -HDIM.height;
      const oz = p.g === center ? 0 : -0.06;
      if (this.useGlb) this.buildSectionGlb(p.x0 - p.ox, p.x1 - p.ox, p.ox, oy, oz, p.g, p.g === center);
      else this.buildSection(b, p.x0 - p.ox, p.x1 - p.ox, p.ox, oy, oz, p.g);
      b.flush();
    }
    // bisagras y cilindros de plegado
    if (L.foldable) {
      const b = this.batch(center);
      for (const s of [-1, 1]) {
        b.add(cylinderZ(0.07, 0.3, 14), m.steel, V(s * hinge, HDIM.height, 0.1));
        b.bar(V(s * (hinge - 0.9), 0.8, -0.05), V(s * (hinge - 0.1), HDIM.height - 0.05, -0.05), 0.045, m.chrome);
        b.bar(V(s * (hinge - 0.9), 0.8, -0.05), V(s * (hinge - 0.55), 1.0, -0.05), 0.07, m.paintDark);
      }
      b.flush();
    }
    // picadores: un solo InstancedMesh (giran todos juntos); con las piezas del generador van en el cuerpo
    if (L.chopper && !this.useGlb) {
      const blade = this.track(roundedBox(Math.min(0.5, L.spacing * 0.8), 0.018, 0.07, 0.006));
      this.chop = new THREE.InstancedMesh(blade, m.steel, L.rows);
      this.chop.castShadow = true;
      this.chopX = L.rowX.slice();
      center.add(this.chop);
      this.updateChoppers();
    }
    // anclas de puntos técnicos
    const mid = L.rowX[Math.floor(L.rows / 2)] ?? 0;
    this.anchor('hs-hdSnouts', center, V(mid + L.spacing / 2, 0.42, HDIM.depth - 0.5));
    this.anchor('hs-hdChopper', center, V(mid, 0.16, 0.95));
    this.anchor('hs-hdFold', center, V(L.foldable ? hinge : L.width / 2 - 0.2, HDIM.height + 0.05, 0.1));
    const dL = this.anchor('decal-l', this.hdr, V(-Math.min(1.6, L.width / 4), 0.82, -0.005));
    dL.rotation.y = Math.PI;
    dL.userData.w = 0.95;
    const dR = this.anchor('decal-r', this.hdr, V(Math.min(1.6, L.width / 4), 0.82, -0.005));
    dR.rotation.y = Math.PI;
    dR.userData.w = 0.95;
  }

  private useGlb = false;

  /**
   * Tramo con las piezas del generador: cuerpos de surco, rolos y picadores instanciados por surco, puntones
   * de chapa escalados al espaciado, extremos, pared y sinfín por metro (estirados al ancho del tramo).
   */
  private buildSectionGlb(x0: number, x1: number, ox: number, oy: number, oz: number, parent: THREE.Group, isCenter: boolean) {
    const L = this.L;
    const W = x1 - x0;
    const xc = (x0 + x1) / 2;
    const P = (x: number, y: number, z: number) => V(x, y + oy, z + oz);
    const M = (pos: THREE.Vector3, sx = 1) => new THREE.Matrix4().compose(pos, new THREE.Quaternion(), V(sx, 1, 1));
    this.glbNode('hd_wall_1m', parent, P(xc, 0, 0), undefined, V(W, 1, 1));
    const aug = new THREE.Group();
    aug.position.copy(P(xc, 0.62, 0.48));
    parent.add(aug);
    const gx = xc + ox;
    if (Math.abs(gx) < 0.01) {
      this.glbNode('hd_auger_1m_L', aug, V(-W / 4, 0, 0), undefined, V(W / 2, 1, 1));
      this.glbNode('hd_auger_1m_R', aug, V(W / 4, 0, 0), undefined, V(W / 2, 1, 1));
    } else this.glbNode(gx > 0 ? 'hd_auger_1m_R' : 'hd_auger_1m_L', aug, V(0, 0, 0), undefined, V(W, 1, 1));
    this.augers.push(aug);
    const rows = L.rowX.map((x) => x - ox).filter((x) => x > x0 - 1e-6 && x < x1 + 1e-6);
    const rm = rows.map((xr) => M(P(xr, 0, 0)));
    this.glbInstances('hd_row_unit', parent, rm);
    this.glbInstances(L.spiked ? 'hd_rolls_spiked' : 'hd_rolls_knife', parent, rm, false);
    if (L.chopper) this.glbInstances('hd_chopper', parent, rm);
    // puntones (escalados al espaciado) y extremos
    const sp = L.spacing;
    const kind = L.crop === 'sunflower' ? 'hd_snout_sunflower' : 'hd_snout_maize';
    const ws = Math.max(0.22, sp - 0.17) / 0.355;
    const snouts: THREE.Matrix4[] = [];
    for (let j = 0; j <= L.rows; j++) {
      const gxj = L.rowX[0] - sp / 2 + j * sp;
      const lx = gxj - ox;
      if (lx < x0 - 1e-6 || lx > x1 + 1e-6) continue;
      if (ox !== 0 && Math.abs(Math.abs(gxj) - L.hingeX) < 1e-6) continue;
      if (j === 0) this.glbNode('hd_divider_L', parent, P(lx, 0, 0));
      else if (j === L.rows) this.glbNode('hd_divider_R', parent, P(lx, 0, 0));
      else snouts.push(M(P(lx, 0, 0), ws));
    }
    this.glbInstances(kind, parent, snouts);
    if (isCenter) this.glbNode('hd_main_drive', parent, P(0, 0, 0));
  }

  /** Arma un tramo del cabezal entre x0 y x1 (coordenadas locales del grupo), ox = desplazamiento del grupo. */
  private buildSection(b: Batch, x0: number, x1: number, ox: number, oy: number, oz: number, parent: THREE.Group) {
    const L = this.L;
    const m = this.mats;
    const W = x1 - x0;
    const xc = (x0 + x1) / 2;
    const P = (x: number, y: number, z: number) => V(x, y + oy, z + oz);
    // pared trasera, caño superior y piso de la batea
    b.box(W, 0.86, 0.07, m.paintMain, P(xc, 0.72, 0.035), undefined, 0.01);
    b.add(cylinderX(0.055, W, 16), m.paintMain, P(xc, HDIM.height - 0.04, 0.06));
    b.box(W, 0.06, 0.16, m.paintAccent, P(xc, 1.11, 0.1), undefined, 0.01);
    const pan = new THREE.CylinderGeometry(0.36, 0.36, W, 24, 1, true, Math.PI * 0.5, Math.PI * 0.9);
    pan.rotateZ(Math.PI / 2);
    b.add(pan, m.paintDark, P(xc, 0.62, 0.48));
    b.box(W, 0.04, 0.5, m.paintMain, P(xc, 0.3, 0.92), undefined, 0.01);
    // sinfín transversal (gira): tubo + aletas convergentes hacia el centro de la máquina
    const aug = new THREE.Group();
    aug.position.copy(P(xc, 0.62, 0.48));
    parent.add(aug);
    this.mesh(cylinderX(0.14, W - 0.06, 16), m.galvanized, aug);
    const gx = xc + ox; // x global del centro del tramo
    const hand = gx < -0.01 ? -1 : gx > 0.01 ? 1 : 1;
    if (Math.abs(gx) < 0.01) {
      this.mesh(helix(-W / 2 + 0.05, -0.25, 0.3, (W / 2) / 0.55, 1, 0.016), m.galvanized, aug);
      this.mesh(helix(0.25, W / 2 - 0.05, 0.3, (W / 2) / 0.55, -1, 0.016), m.galvanized, aug);
    } else this.mesh(helix(-W / 2 + 0.05, W / 2 - 0.05, 0.3, W / 0.55, hand, 0.016), m.galvanized, aug);
    this.augers.push(aug);
    // eje de mando y cajas por surco
    b.add(cylinderX(0.03, W, 10), m.steel, P(xc, 0.98, 0.72));
    const rows = L.rowX.map((x) => x - ox).filter((x) => x > x0 - 1e-6 && x < x1 + 1e-6);
    for (const xr of rows) {
      b.box(0.16, 0.16, 0.2, m.paintDark, P(xr, 0.5, 0.66), undefined, 0.02);
      // cuerpo: bastidor del surco, chapas despojadoras y cadenas recolectoras
      b.box(0.24, 0.12, 1.05, deckMat!, P(xr, 0.34, 1.25), undefined, 0.015);
      for (const s of [-1, 1]) {
        b.box(0.075, 0.016, 1.0, m.steel, P(xr + s * 0.06, 0.41, 1.25), undefined, 0.004);
        b.box(0.03, 0.05, 1.05, m.paintDark, P(xr + s * 0.13, 0.44, 1.28), undefined, 0.006);
        for (let k = 0; k < 8; k++) b.box(0.05, 0.035, 0.022, m.galvanized, P(xr + s * 0.1, 0.48, 0.82 + k * 0.13), undefined, 0.004);
        // rolos bajo la cubierta (cuchilla: lisos con filos; espigados: púas)
        b.add(cylinderZ(0.045, 0.9, 10), m.steel, P(xr + s * 0.045, 0.2, 1.25));
        if (L.spiked) {
          for (let k = 0; k < 7; k++) {
            const cone = new THREE.ConeGeometry(0.018, 0.05, 5);
            cone.rotateZ(s * Math.PI / 2);
            b.add(cone, m.steel, P(xr + s * 0.045 + s * 0.055, 0.2, 0.86 + k * 0.13));
          }
        } else for (let k = 0; k < 3; k++) b.box(0.012, 0.11, 0.86, m.chrome, P(xr + s * 0.045, 0.2, 1.25), [0, 0, (k * Math.PI) / 3], 0.003);
      }
      if (L.chopper) b.box(0.18, 0.12, 0.18, m.paintDark, P(xr, 0.2, 0.62), undefined, 0.02);
    }
    // puntones: entre surcos y en los extremos
    const sp = L.spacing;
    const sunflower = L.crop === 'sunflower';
    for (let j = 0; j <= L.rows; j++) {
      const gxj = L.rowX[0] - sp / 2 + j * sp;
      const lx = gxj - ox;
      // cada puntón en un solo tramo: los de la bisagra quedan en el centro
      if (lx < x0 - 1e-6 || lx > x1 + 1e-6) continue;
      if (ox !== 0 && Math.abs(Math.abs(gxj) - L.hingeX) < 1e-6) continue;
      const outer = j === 0 || j === L.rows;
      const w = outer ? Math.min(0.42, sp * 0.62) : Math.max(0.22, sp - 0.17);
      const len = sunflower ? 1.4 : outer ? 1.85 : 1.78;
      const h = outer ? 0.62 : sunflower ? 0.22 : 0.4;
      const g = snoutGeo(w, h, len, sunflower ? 0.02 : 0.22, sunflower);
      b.add(g, m.paintAccent, P(lx, 0.34, 0.56));
      if (outer) {
        // chapa lateral del extremo
        const side = new THREE.BoxGeometry(0.035, 0.95, 1.2);
        b.add(side, m.paintMain, P(lx + (j === 0 ? -w / 2 : w / 2) * 0.6, 0.75, 0.62));
      }
      if (sunflower) {
        // bandejas: chapas largas hacia adelante que juntan los capítulos
        const tray = roundedBox(Math.max(0.16, sp - 0.07), 0.025, 1.15, 0.008);
        b.add(tray, m.galvanized, P(lx, 0.24, HDIM.depth - 0.1), [0.16, 0, 0]);
        b.box(0.02, 0.1, 1.0, m.galvanized, P(lx + (sp - 0.07) / 2 - 0.01, 0.3, HDIM.depth - 0.15), [0.16, 0, 0], 0.004);
      }
    }
    // patines de apoyo debajo de la pared trasera
    for (const x of [x0 + 0.25, x1 - 0.25]) if (W > 1) b.box(0.1, 0.32, 0.5, m.steel, P(x, 0.16, 0.3), undefined, 0.02);
  }

  private updateChoppers() {
    if (!this.chop) return;
    const mtx = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < this.chopX.length; i++) {
      q.setFromAxisAngle(V(0, 1, 0), this.spinA * 3 + i * 0.7);
      mtx.compose(V(this.chopX[i], 0.11, 0.62), q, V(1, 1, 1));
      this.chop.setMatrixAt(i, mtx);
    }
    this.chop.instanceMatrix.needsUpdate = true;
  }

  private buildTrailer() {
    const L = this.L;
    const m = this.mats;
    this.root.add(this.trailer);
    this.trailer.name = 'trailer';
    const len = L.foldedWidth + 0.2;
    const deck = HDIM.trailerDeck;
    const b = this.batch(this.trailer);
    for (const s of [-1, 1]) b.box(0.12, 0.16, len, m.paintMain, V(s * 0.85, deck - 0.1, 0), undefined, 0.01);
    for (let z = -len / 2 + 0.3; z <= len / 2 - 0.2; z += 1.1) b.box(1.9, 0.1, 0.1, m.paintMain, V(0, deck - 0.08, z), undefined, 0.01);
    // cunas donde apoya el cabezal
    for (const z of [-len / 2 + 0.6, len / 2 - 0.6]) b.box(2.2, 0.12, 0.25, m.paintAccent, V(0, deck + 0.02, z), undefined, 0.02);
    // lanza
    const front = len / 2;
    b.bar(V(-0.85, deck - 0.1, front), V(0, deck - 0.15, front + HDIM.trailerTongue), 0.05, m.paintMain, true);
    b.bar(V(0.85, deck - 0.1, front), V(0, deck - 0.15, front + HDIM.trailerTongue), 0.05, m.paintMain, true);
    b.box(0.14, 0.1, 0.3, m.steel, V(0, deck - 0.15, front + HDIM.trailerTongue + 0.1), undefined, 0.02);
    // ejes y ruedas (rueda chica de carro)
    for (const z of [-len / 2 + 0.55, len / 2 - 0.55]) {
      this.axle(b, -1.05, 1.05, 0.38, z, 0.045);
      for (const s of [-1, 1]) if (!this.glbWheel(s < 0 ? 'hd_trailer_wheel_L' : 'hd_trailer_wheel_R', this.trailer, V(s * 1.05, 0.38, z), 0.38)) this.wheel(this.trailer, V(s * 1.05, 0.38, z), 0.38, 0.2, s);
    }
    // luces traseras y cartel de "carga ancha"
    for (const s of [-1, 1]) b.box(0.18, 0.08, 0.04, m.lightRed, V(s * 0.85, deck - 0.05, -len / 2 - 0.03), undefined, 0.01);
    b.flush();
    this.anchor('hitch', this.trailer, V(0, deck - 0.15, front + HDIM.trailerTongue + 0.25));
  }

  /** Cosechadora estilizada (detrás del cabezal, mirando a +Z). */
  private buildCombine() {
    const c = this.combine;
    c.name = 'combine';
    this.root.add(c);
    const m = this.mats;
    const body = combineMat!;
    const b = this.batch(c);
    const z0 = -1.6; // frente del cuerpo
    // embocador (inclinado del cabezal al cuerpo)
    b.box(1.25, 0.85, 1.9, body, V(0, 1.15, -0.75), [-0.42, 0, 0], 0.05);
    // cuerpo principal y tolva de granos
    b.box(2.9, 2.2, 6.4, body, V(0, 2.25, z0 - 3.4), undefined, 0.12);
    b.box(3.05, 1.1, 3.6, body, V(0, 3.85, z0 - 3.2), undefined, 0.12);
    b.box(2.95, 0.12, 3.5, m.paintDark, V(0, 4.42, z0 - 3.2), undefined, 0.03);
    // cabina
    b.box(1.75, 1.45, 1.6, m.glass, V(0, 3.55, z0 - 0.75), undefined, 0.08);
    b.box(1.9, 0.12, 1.85, body, V(0, 4.32, z0 - 0.75), undefined, 0.04);
    b.box(1.7, 0.7, 1.5, body, V(0, 2.5, z0 - 0.8), undefined, 0.05);
    // motor y parrilla trasera, desparramador
    b.box(2.6, 1.2, 1.4, m.paintDark, V(0, 3.1, z0 - 7.0), undefined, 0.08);
    b.box(2.2, 0.5, 0.8, m.paintDark, V(0, 1.2, z0 - 7.4), undefined, 0.05);
    // tubo de descarga plegado sobre el costado izquierdo
    b.add(cylinderZ(0.2, 5.4, 16), body, V(-1.75, 4.1, z0 - 3.0));
    b.add(cylinderZ(0.22, 0.4, 16), m.paintDark, V(-1.75, 4.1, z0 - 0.2));
    // escalera y pasamanos
    for (let k = 0; k < 5; k++) b.box(0.6, 0.04, 0.22, m.galvanized, V(-1.75, 0.6 + k * 0.42, z0 - 1.4), undefined, 0.01);
    b.bar(V(-2.05, 0.6, z0 - 1.3), V(-2.05, 2.7, z0 - 1.3), 0.025, m.galvanized);
    // ejes
    this.axle(b, -1.6, 1.6, 0.95, z0 - 1.0, 0.09);
    this.axle(b, -1.1, 1.1, 0.62, z0 - 6.6, 0.07);
    // franjas de color, zócalo oscuro y luces
    for (const s of [-1, 1]) {
      b.box(0.02, 0.18, 6.2, m.paintAccent, V(s * 1.46, 2.9, z0 - 3.4), undefined, 0.005);
      b.box(0.02, 0.5, 6.3, m.paintDark, V(s * 1.455, 1.35, z0 - 3.4), undefined, 0.005);
      b.box(0.3, 0.12, 0.08, m.lightAmber, V(s * 0.8, 4.4, z0 + 0.12), undefined, 0.02);
    }
    b.flush();
    for (const s of [-1, 1]) {
      this.wheel(c, V(s * 1.72, 0.95, z0 - 1.0), 0.95, 0.72, s);
      this.wheel(c, V(s * 1.3, 0.62, z0 - 6.6), 0.62, 0.42, s);
    }
  }

  /* ------------------------------------------------------------ pose y animación */

  /** El visor indica la escena: en Campo y en Ruta sin carro el cabezal va montado en la cosechadora. */
  override setContext(scene: string) {
    this.scene = scene;
    // sin carro, en transporte viaja levantado en la cosechadora
    this.raised = !this.L.trailer && scene !== 'field' ? 0.75 : 0;
    this.applyPose(this.state.poseT, true);
  }

  override vehicle(scene: string): 'tractor' | 'self' {
    if (scene === 'field') return 'self';
    return this.L.trailer ? 'tractor' : 'self';
  }

  applyPose(t: number, _force?: boolean) {
    const L = this.L;
    // 0–0,55: alas hacia arriba y sobre el centro; 0,5–1: al carro (si hay)
    const f = L.foldable ? phase(t, 0, 0.55) : 0;
    if (this.wingL && this.wingR) {
      const a = f * Math.PI * 0.985;
      this.wingR.rotation.z = a;
      this.wingL.rotation.z = -a;
    }
    const onTrailer = L.trailer ? phase(t, 0.5, 1) : 0;
    const showTrailer = L.trailer && t > 0.45;
    this.trailer.visible = showTrailer;
    const tilt = 0.09 * (1 - onTrailer);
    if (onTrailer > 0) {
      // sube, gira 90° y apoya sobre el carro (los puntones quedan hacia la derecha)
      const lift = Math.sin(onTrailer * Math.PI) * 0.6;
      this.hdr.rotation.set(tilt, (Math.PI / 2) * onTrailer, 0);
      this.hdr.position.set(-HDIM.depth * 0.5 * onTrailer, (HDIM.trailerDeck + 0.04) * onTrailer + 0.32 * (1 - onTrailer) + lift, 0);
    } else {
      this.hdr.rotation.set(tilt, 0, 0);
      this.hdr.position.set(0, 0.32 + this.raised * phase(t, 0.3, 1), 0);
    }
    this.combine.visible = this.combineOn(t > 0.5);
  }

  /** La cosechadora se ve en Campo y, sin carro, cuando el cabezal viaja montado en ella. */
  private combineOn(transport: boolean): boolean {
    return this.scene === 'field' || (!this.L.trailer && transport);
  }

  protected animate(dt: number): boolean {
    if (!this.working) return false;
    this.spinA += dt * 6;
    for (const a of this.augers) a.rotation.x = -this.spinA * 0.5;
    this.updateChoppers();
    return true;
  }

  box(transport: boolean): THREE.Box3 {
    const L = this.L;
    const b = new THREE.Box3();
    if (transport && L.trailer) {
      const len = L.foldedWidth + 0.2;
      b.min.set(-L.transportDims.width / 2, 0, -len / 2 - 0.1);
      b.max.set(L.transportDims.width / 2, L.transportDims.height, len / 2 + HDIM.trailerTongue + 0.3);
      return b;
    }
    const w = transport ? L.foldedWidth : L.width + 0.1;
    const h = transport ? L.foldedHeight + 0.35 : HDIM.height + 0.35;
    b.min.set(-w / 2, 0, -0.1);
    b.max.set(w / 2, h + (transport ? this.raised : 0), HDIM.depth + 0.1);
    if (this.combineOn(transport)) {
      b.min.z = -9.3;
      b.max.y = Math.max(b.max.y, 4.5);
      b.min.x = Math.min(b.min.x, -2.3);
      b.max.x = Math.max(b.max.x, 2.3);
    }
    return b;
  }

  /** Encuadre de Campo: de frente y abajo, con los surcos entrando al cabezal y la cosechadora atrás. */
  override fieldShot(): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const w = this.L.width;
    // desde el lado ya cosechado (izquierda), un poco alto: se ven los surcos entrando y el cultivo en pie detrás
    return { pos: V(-(w * 0.5 + 4.5), 3.6, HDIM.depth + 6.5 + w * 0.2), target: V(w * 0.08, 0.9, -0.5) };
  }
}
