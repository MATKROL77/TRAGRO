/**
 * Plataforma draper Piersanti DF2100, procedural (geometría propia en código).
 *
 * Coordenadas del cabezal (las de `layout.ts`): metros, X lateral, Y arriba, Z adelante (hacia el cultivo).
 * z = 0 en la cara trasera del bastidor: ahí está la placa del preembocador donde se acopla la máscara.
 * y = 0 en el suelo (cabezal apoyado en los patines).
 *
 * Todo lo estático se fusiona por material (`Batch`); lo repetido (púas, puntones, tacos, manojos) va en
 * `InstancedMesh`. La animación no asigna memoria en el bucle.
 */
import * as THREE from 'three';
import type { Configuration } from '../../domain/types';
import type { MaterialSet } from '../../three/materials';
import { GenericMachine, V, phase, type Batch } from '../common/GenericMachine';
import { airbagGeo, cylinderX, cylinderZ, seg, tube, wheelSet, mergeAll } from '../seeder/parts';
import { DDIM, draperLayout, type DraperLayout } from './layout';
import { cropBundleGeo, isLowDetail, rbox, drumX, flightX, guardGeo, knifeSectionGeo, loftZ, prismX, ringX, roundedProfile, tineGeo, toothedBeltGeo, type ZY } from './draper-parts';
import { brandPanelTexture, modelDecalTexture } from './draper-textures';

/* ------------------------------------------------------------ medidas de dibujo (S = supuesto, ver informe) */

/** S: cara delantera de la pared trasera de chapa */
const WALL_Z = 0.5;
/** S: lonas entre la pared y la barra (DDIM.beltDepth de profundidad) */
const BELT_Z0 = 0.55;
const BELT_Z1 = BELT_Z0 + DDIM.beltDepth;
/** S: línea de la cuchilla */
const KNIFE_Z = 1.75;
/** z de la cuchilla (la escena Campo corta el cultivo ahí) */
export const DRAPER_KNIFE_Z = KNIFE_Z;
/** S: alto de la cara superior de las lonas adelante / atrás (la lona sube un poco hacia la pared) */
const BELT_Y_FRONT = 0.17;
const BELT_Y_BACK = 0.25;
const beltY = (z: number) => BELT_Y_FRONT + ((BELT_Z1 - z) / (BELT_Z1 - BELT_Z0)) * (BELT_Y_BACK - BELT_Y_FRONT);
const BELT_SLOPE = Math.atan2(BELT_Y_BACK - BELT_Y_FRONT, BELT_Z1 - BELT_Z0);
/** S: tubo principal trasero (cuadrado) */
const TOP_TUBE = { y: DDIM.backHeight - 0.14, z: 0.2, h: 0.28, d: 0.26 };
const LOW_TUBE = { y: 0.2, z: 0.2, s: 0.14 };
/** S: pivote de los brazos del molinete (sobre el tubo principal) */
const ARM_PIVOT = V(0, DDIM.backHeight + 0.08, 0.3);
/** S: radio de las barras porta-púas y largo de púa (Ø publicado 1,08 m a la punta de las púas abajo) */
const BAT_R = 0.5;
const TINE_LEN = 0.27;
/** S: preembocador (boca DDIM.throatWidth × throatHeight) */
const THROAT_Y0 = 0.24;
const THROAT_DEPTH = 0.55;
const AUGER = { y: 0.56, z: 0.84 };
/** Altura del centro de la cara de acople (placa trasera del preembocador) y su z. */
/** S: en transporte el cabezal va de costado: de la espalda (ruedas plegadas) a la punta de las punteras */
const TRANSPORT_BACK = -0.3;
const transportFront = (L: DraperLayout) => (L.openerDivider ? 3.08 : 2.85);
export const DRAPER_COUPLING = { y: THROAT_Y0 + DDIM.throatHeight / 2, faceZ: 0 };

/* ------------------------------------------------------------ materiales propios (compartidos, no se liberan) */

interface DraperMats {
  shield: THREE.MeshPhysicalMaterial;
  copper: THREE.MeshStandardMaterial;
  seal: THREE.MeshStandardMaterial;
  belt: THREE.MeshStandardMaterial;
  tine: THREE.MeshStandardMaterial;
  crop: THREE.MeshStandardMaterial;
  panel: THREE.MeshStandardMaterial;
  decal: THREE.MeshStandardMaterial;
  airbag: THREE.MeshStandardMaterial;
}
let DM: DraperMats | null = null;
function draperMats(): DraperMats {
  if (DM) return DM;
  DM = {
    shield: new THREE.MeshPhysicalMaterial({ color: '#34383c', roughness: 0.5, metalness: 0.05, clearcoat: 0.25, clearcoatRoughness: 0.4, name: 'drShield' }),
    copper: new THREE.MeshStandardMaterial({ color: '#b5652a', roughness: 0.42, metalness: 0.75, name: 'drCopper' }),
    seal: new THREE.MeshStandardMaterial({ color: '#dfe2e3', roughness: 0.5, metalness: 0, name: 'drSeal' }),
    belt: new THREE.MeshStandardMaterial({ color: '#1b1c1d', roughness: 0.82, metalness: 0, name: 'drBelt' }),
    tine: new THREE.MeshStandardMaterial({ color: '#1e2022', roughness: 0.45, metalness: 0, name: 'drTine' }),
    crop: new THREE.MeshStandardMaterial({ color: '#d4b25e', roughness: 0.75, metalness: 0, name: 'drCrop' }),
    panel: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.32, metalness: 0.1, name: 'drPanel', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }),
    decal: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, name: 'drDecal' }),
    airbag: new THREE.MeshStandardMaterial({ color: '#2a1d1f', roughness: 0.7, metalness: 0, name: 'drAirbag' }),
  };
  return DM;
}

/* ------------------------------------------------------------ modelo */

type Reel = DraperLayout['reel'];

export class DraperModel extends GenericMachine {
  readonly family = 'draper';
  L: DraperLayout;
  /** cabezal completo (se mueve al carro en transporte) */
  protected hdr = new THREE.Group();
  private trailer = new THREE.Group();
  private dm = draperMats();
  /** piezas estáticas del cabezal: una malla por material para todo el cabezal */
  private sb!: Batch;
  /** brazos + molinete: gira alrededor del pivote para bajar el molinete en transporte */
  private reelLift = new THREE.Group();
  /** centro del molinete (no gira) */
  private reelHub = new THREE.Group();
  /** estrellas, tubo central y ruedas extremas (giran) */
  private reelRot = new THREE.Group();
  private bats: THREE.InstancedMesh | null = null;
  private tines: THREE.InstancedMesh | null = null;
  /** por barra: tramo (x0, x1) */
  private batSpan: [number, number][] = [];
  /** por púa: barra y x */
  private tineBat: Int16Array = new Int16Array(0);
  private tineX: Float32Array = new Float32Array(0);
  private cleats: THREE.InstancedMesh | null = null;
  /** tacos: tipo (0 lona izq, 1 der, 2 central), posición base */
  private cleatKind: Uint8Array = new Uint8Array(0);
  private cleatBase: Float32Array = new Float32Array(0);
  private knife = new THREE.Group();
  private rollers: THREE.InstancedMesh | null = null;
  private rollerDefs: { pos: THREE.Vector3; axis: 'x' | 'z'; len: number; dir: number }[] = [];
  /** pulmones de las ruedas de apoyo: unidos a la ménsula fija y al brazo que pliega */
  private airbags: THREE.InstancedMesh | null = null;
  private airbagEnds: { top: THREE.Vector3; armLocal: THREE.Vector3 }[] = [];
  private airbagLen = 1;
  private readonly _v = new THREE.Vector3();
  private readonly _w = new THREE.Vector3();
  private augers: THREE.Object3D[] = [];
  private yokes: THREE.InstancedMesh | null = null;
  private yokeAxes: { a: THREE.Vector3; b: THREE.Vector3; n: number }[] = [];
  private liftBarrels: THREE.InstancedMesh | null = null;
  private liftRods: THREE.InstancedMesh | null = null;
  private liftPts: { base: THREE.Vector3; armLocal: THREE.Vector3 }[] = [];
  private crop: THREE.InstancedMesh | null = null;
  private cropP: Float32Array = new Float32Array(0);
  private panels: THREE.Mesh[] = [];
  private gaugeGroups: THREE.Group[] = [];
  private gaugeFolds: THREE.Group[] = [];

  /* estado de animación */
  private workingOn = false;
  private cropOn = false;
  private speed = 1;
  private reelA = 0;
  private beltS = 0;
  private knifeT = 0;
  private spinA = 0;
  private cropT = 0;
  /** suavizado de arranque y parada (0..1) */
  private run = 0;

  // temporales (sin asignaciones en el bucle)
  private readonly _m = new THREE.Matrix4();
  private readonly _q = new THREE.Quaternion();
  private readonly _q2 = new THREE.Quaternion();
  private readonly _p = new THREE.Vector3();
  private readonly _s = new THREE.Vector3(1, 1, 1);
  private readonly _e = new THREE.Euler();
  private readonly _x = new THREE.Vector3(1, 0, 0);
  private readonly _y = new THREE.Vector3(0, 1, 0);

  constructor(cfg: Configuration, mats: MaterialSet) {
    super(cfg, mats);
    this.L = draperLayout(cfg);
    this.hdr.name = 'draper';
    this.root.add(this.hdr);
    this.dm.tine.color.set(this.L.reel === 'camSteel' ? '#a9adb1' : '#1e2022');
    this.dm.tine.metalness = this.L.reel === 'camSteel' ? 0.9 : 0;
    this.dm.tine.roughness = this.L.reel === 'camSteel' ? 0.35 : 0.45;
    this.sb = this.batch(this.hdr);
    this.buildFrame();
    this.buildCutterbar();
    this.buildBelts();
    this.buildFeeder();
    this.buildShields();
    this.buildReel();
    this.buildBack();
    this.buildGaugeWheels();
    this.buildOptions();
    this.sb.flush();
    this.buildCropFlow();
    this.buildTrailer();
    this.buildAnchors();
    this.applyPose(0, true);
    this.updateReel();
    this.updateCleats();
    this.updateRollers();
  }

  /** con detalle bajo, las cajas chicas (bisel < 3 cm) del Batch salen sin bisel: 12 triángulos cada una */
  override batch(parent: THREE.Object3D = this.root): Batch {
    const b = super.batch(parent);
    if (isLowDetail()) {
      const rounded = b.box.bind(b);
      b.box = (w, h, d, mat, pos, rot, r = 0.02) => (r >= 0.03 ? rounded(w, h, d, mat, pos, rot, r) : b.add(new THREE.BoxGeometry(w, h, d), mat, pos, rot));
    }
    return b;
  }

  /* ============================================================ bastidor */

  private buildFrame() {
    const L = this.L;
    const m = this.mats;
    const b = this.sb;
    const half = L.cutWidth / 2;
    const xw = half + 0.02;
    // tubo principal trasero (cuadrado, biselado) y tubo inferior
    b.box(2 * xw, TOP_TUBE.h, TOP_TUBE.d, m.paintMain, V(0, TOP_TUBE.y, TOP_TUBE.z), undefined, 0.035);
    // pestaña superior del tubo (chapa plegada que mira hacia adelante)
    b.box(2 * xw, 0.02, 0.16, m.paintMain, V(0, TOP_TUBE.y + TOP_TUBE.h / 2 - 0.01, TOP_TUBE.z + TOP_TUBE.d / 2 + 0.07), undefined, 0.008);
    const tw = DDIM.throatWidth / 2 + 0.06;
    for (const s of [-1, 1]) {
      const x0 = tw;
      const x1 = xw;
      b.box(x1 - x0, LOW_TUBE.s, LOW_TUBE.s, m.paintMain, V(s * (x0 + x1) / 2, LOW_TUBE.y, LOW_TUBE.z), undefined, 0.02);
      // pared trasera de chapa con pliegues (perfil z-y extruido a lo largo del ala)
      const wall: ZY[] = [
        [WALL_Z, BELT_Y_BACK - 0.02],
        [WALL_Z, 0.52],
        [WALL_Z - 0.05, 0.6],
        [WALL_Z - 0.05, 0.8],
        [WALL_Z - 0.14, TOP_TUBE.y - TOP_TUBE.h / 2 + 0.02],
        [WALL_Z - 0.146, TOP_TUBE.y - TOP_TUBE.h / 2 + 0.02],
        [WALL_Z - 0.056, 0.8],
        [WALL_Z - 0.056, 0.6],
        [WALL_Z - 0.006, 0.52],
        [WALL_Z - 0.006, BELT_Y_BACK - 0.02],
      ];
      b.add(prismX(wall, x1 - x0 + 0.04, 0.002), m.paintMain, V(s * (x0 + x1) / 2, 0, 0));
      // nervios de la pared (refuerzos horizontales del lado de atrás)
      b.box(x1 - x0, 0.05, 0.05, m.paintMain, V(s * (x0 + x1) / 2, 0.5, WALL_Z - 0.04), undefined, 0.01);
    }
    // espalda: larguero inferior y montantes traseros (como en el render "espalda")
    for (const s of [-1, 1]) b.box(xw - tw - 0.1, 0.1, 0.08, m.paintMain, V(s * (xw + tw + 0.1) / 2, 0.17, 0.04), undefined, 0.015);
    for (const x of this.postXs()) {
      b.box(0.1, TOP_TUBE.y - 0.12, 0.08, m.paintMain, V(x, 0.12 + (TOP_TUBE.y - 0.12) / 2, 0.04), undefined, 0.015);
      // cartela del montante contra el tubo principal
      b.add(prismX([[0.0, TOP_TUBE.y - 0.14], [0.08, TOP_TUBE.y - 0.14], [0.08, TOP_TUBE.y - 0.34]], 0.012, 0.003), m.paintMain, V(x + 0.056, 0, 0));
    }
    // viga trasera intermedia (rectangular) a ambos lados de la boca
    for (const s of [-1, 1]) b.box(xw - tw - 0.1, 0.18, 0.1, m.paintMain, V(s * (xw + tw + 0.1) / 2, 0.5, 0.1), undefined, 0.02);
    // postes, diagonales y refuerzos triangulares cada ~1,5 m
    const posts = this.postXs();
    for (const x of posts) {
      b.box(0.1, TOP_TUBE.y - LOW_TUBE.y - 0.1, 0.12, m.paintMain, V(x, (TOP_TUBE.y + LOW_TUBE.y) / 2, LOW_TUBE.z), undefined, 0.015);
      // cartela triangular entre el poste y la pared
      const tri: ZY[] = [
        [LOW_TUBE.z + 0.06, 0.3],
        [WALL_Z - 0.01, 0.3],
        [WALL_Z - 0.06, 0.62],
        [LOW_TUBE.z + 0.06, 0.82],
      ];
      b.add(prismX(tri, 0.016, 0.004), m.paintMain, V(x, 0, 0));
      // brazo de flotación: del tubo inferior a la barra de corte, por debajo de las lonas
      b.add(
        prismX(
          roundedProfile(
            [
              [LOW_TUBE.z, LOW_TUBE.y - 0.06],
              [LOW_TUBE.z + 0.3, LOW_TUBE.y - 0.1],
              [KNIFE_Z - 0.08, 0.045],
              [KNIFE_Z - 0.04, 0.06],
              [KNIFE_Z - 0.08, 0.1],
              [LOW_TUBE.z + 0.3, LOW_TUBE.y - 0.02],
              [LOW_TUBE.z, LOW_TUBE.y + 0.02],
            ],
            0.03,
            3,
          ),
          0.06,
          0.01,
        ),
        m.paintMain,
        V(x, 0, 0),
      );
    }
    // diagonales entre postes (alternadas), por detrás
    for (let i = 0; i < posts.length - 1; i++) {
      const a = posts[i];
      const c = posts[i + 1];
      if (Math.abs(a) < 0.9 && Math.abs(c) < 0.9) continue;
      if (a < 0 && c > 0) continue;
      const up = i % 2 === 0;
      b.bar(V(a + 0.05, up ? LOW_TUBE.y + 0.06 : TOP_TUBE.y - 0.12, LOW_TUBE.z - 0.04), V(c - 0.05, up ? TOP_TUBE.y - 0.12 : LOW_TUBE.y + 0.06, LOW_TUBE.z - 0.04), 0.03, m.paintMain, true);
    }
    // piso (bandeja) debajo de las lonas
    b.add(
      prismX(
        [
          [BELT_Z0 - 0.04, beltY(BELT_Z0) - 0.05],
          [BELT_Z1 + 0.02, beltY(BELT_Z1) - 0.05],
          [BELT_Z1 + 0.02, beltY(BELT_Z1) - 0.056],
          [BELT_Z0 - 0.04, beltY(BELT_Z0) - 0.056],
        ],
        L.cutWidth,
        0.002,
      ),
      m.castIron,
      V(),
    );
    // tapas rotomoldeadas en los extremos del tubo principal (sobre los escudos)
    for (const s of [-1, 1]) {
      const cap = loftZ(
        [
          { z: 0.02, w: 0.36, h: 0.3, y: TOP_TUBE.y + 0.02 },
          { z: 0.12, w: 0.4, h: 0.36, y: TOP_TUBE.y + 0.03 },
          { z: 0.36, w: 0.4, h: 0.36, y: TOP_TUBE.y + 0.03 },
          { z: 0.44, w: 0.34, h: 0.28, y: TOP_TUBE.y + 0.0 },
        ],
        5,
        16,
      );
      b.add(cap, this.dm.shield, V(s * (half - 0.12), 0, 0));
    }
  }

  /** x de los postes del bastidor (simétricos, sin pisar la boca del preembocador) */
  private postXs(): number[] {
    const half = this.L.cutWidth / 2;
    const out: number[] = [];
    const inner = DDIM.throatWidth / 2 + 0.12;
    const n = Math.max(2, Math.round((half - inner) / 1.5));
    for (let i = 0; i <= n; i++) {
      const x = inner + ((half - 0.12 - inner) * i) / n;
      out.push(x, -x);
    }
    return out.sort((a, b) => a - b);
  }

  /* ============================================================ barra de corte */

  private buildCutterbar() {
    const L = this.L;
    const m = this.mats;
    const half = L.cutWidth / 2;
    const b = this.sb;
    // barra (perfil de acero) y tapa del borde
    b.add(
      prismX(
        [
          [KNIFE_Z - 0.16, 0.05],
          [KNIFE_Z - 0.02, 0.05],
          [KNIFE_Z, 0.07],
          [KNIFE_Z, 0.085],
          [KNIFE_Z - 0.16, 0.1],
        ],
        L.cutWidth,
        0.004,
      ),
      m.steel,
      V(),
    );
    // planchas cobrizas debajo de la barra (patines), abulonadas, en tramos
    const n = Math.max(6, Math.round(L.cutWidth / 0.62));
    const pw = L.cutWidth / n;
    for (let i = 0; i < n; i++) {
      const x = -half + pw * (i + 0.5);
      b.add(
        prismX(
          roundedProfile(
            [
              [KNIFE_Z - 0.42, 0.13],
              [KNIFE_Z - 0.3, 0.035],
              [KNIFE_Z - 0.02, 0.015],
              [KNIFE_Z + 0.015, 0.05],
              [KNIFE_Z - 0.02, 0.03],
              [KNIFE_Z - 0.3, 0.048],
              [KNIFE_Z - 0.41, 0.14],
            ],
            [0.02, 0.08, 0.03, 0.01, 0.01, 0.06, 0.01],
            3,
          ),
          pw - 0.012,
          0.004,
        ),
        this.dm.copper,
        V(x, 0, 0),
      );
    }
    // burlete claro entre la barra y las lonas
    b.box(L.cutWidth, 0.012, 0.1, this.dm.seal, V(0, beltY(BELT_Z1) + 0.004, BELT_Z1 + 0.03), [BELT_SLOPE, 0, 0], 0.004);
    // pisadores de cuchilla (cada 4 puntones)
    const pitch = 0.0762;
    const count = Math.floor(L.cutWidth / pitch);
    const x0 = -((count - 1) * pitch) / 2;
    for (let i = 2; i < count - 1; i += 4) b.box(0.05, 0.02, 0.06, m.castIron, V(x0 + i * pitch, 0.112, KNIFE_Z - 0.03), undefined, 0.006);
    // puntones (instancias)
    const g = this.track(guardGeo());
    const guards = new THREE.InstancedMesh(g, m.castIron, count);
    for (let i = 0; i < count; i++) {
      this._m.makeTranslation(x0 + i * pitch, 0.088, KNIFE_Z + 0.02);
      guards.setMatrixAt(i, this._m);
    }
    guards.castShadow = true;
    guards.receiveShadow = true;
    guards.computeBoundingSphere();
    this.hdr.add(guards);
    // cuchilla (secciones sobre el cabezal de cuchilla): una malla que va y viene
    const secs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < count; i++) {
      const sg = knifeSectionGeo(pitch);
      sg.translate(x0 + i * pitch, 0, 0);
      secs.push(sg);
    }
    secs.push(rbox(L.cutWidth - 0.1, 0.012, 0.03, 0.004).translate(0, 0.004, -0.012));
    const kg = this.track(mergeAll(secs));
    secs.forEach((s) => s.dispose());
    this.knife.position.set(0, 0.097, KNIFE_Z - 0.02);
    this.hdr.add(this.knife);
    const km = new THREE.Mesh(kg, m.chrome);
    km.castShadow = true;
    this.knife.add(km);
  }

  /* ============================================================ lonas */

  private buildBelts() {
    const L = this.L;
    const m = this.mats;
    const b = this.sb;
    const half = L.cutWidth / 2;
    const xi = L.sideBeltInnerX;
    const zc = (BELT_Z0 + BELT_Z1) / 2;
    const yc = beltY(zc) - 0.006;
    const depth = BELT_Z1 - BELT_Z0;
    const rot: [number, number, number] = [BELT_SLOPE, 0, 0];
    for (const s of [-1, 1]) {
      // lona (banda superior) y rodillos en los extremos
      b.box(L.sideBeltWidth - 0.1, 0.012, depth - 0.02, this.dm.belt, V(s * (xi + L.sideBeltWidth / 2), yc, zc), rot, 0.004);
      for (const x of [xi + 0.05, half - 0.05]) {
        b.add(cylinderZ(0.03, depth + 0.08, seg(10, 6)), m.steel, V(s * x, yc - 0.05, zc), rot);
        this.rollerDefs.push({ pos: V(s * x, yc - 0.05, zc), axis: 'z', len: depth, dir: s > 0 ? 1 : -1 });
      }
      // bordes de goma (adelante contra la barra y atrás contra la pared)
      b.box(L.sideBeltWidth - 0.05, 0.03, 0.02, m.rubber, V(s * (xi + L.sideBeltWidth / 2), beltY(BELT_Z0) + 0.01, BELT_Z0 + 0.01), undefined, 0.006);
    }
    // lona central (lleva hacia atrás, al preembocador)
    const cw = DDIM.centerBeltWidth - 0.06;
    b.box(cw, 0.012, depth - 0.12, this.dm.belt, V(0, yc, zc + 0.05), rot, 0.004);
    this.rollerDefs.push({ pos: V(0, beltY(BELT_Z1 - 0.05) - 0.05, BELT_Z1 - 0.05), axis: 'x', len: cw, dir: -1 });
    this.rollerDefs.push({ pos: V(0, beltY(BELT_Z0 + 0.07) - 0.05, BELT_Z0 + 0.07), axis: 'x', len: cw, dir: -1 });
    // rodillos (instancias que giran con las lonas): tambor con nervios para que se vea el giro
    const rg: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.05, 0.05, 1, seg(16, 6), 1)];
    for (let k = 0; k < 4; k++) rg.push(new THREE.BoxGeometry(0.012, 0.98, 0.012).translate(0, 0, 0.05).rotateY((k * Math.PI) / 2));
    const rollerG = this.track(mergeAll(rg));
    rg.forEach((x) => x.dispose());
    this.rollers = new THREE.InstancedMesh(rollerG, this.dm.belt, this.rollerDefs.length);
    this.rollers.castShadow = true;
    this.rollers.frustumCulled = false;
    this.hdr.add(this.rollers);
    // laterales de la lona central (chapas guía)
    for (const s of [-1, 1]) b.box(0.012, 0.06, depth - 0.1, m.steel, V(s * (DDIM.centerBeltWidth / 2), yc + 0.01, zc + 0.05), rot, 0.004);
    // tacos transversales (instancias que corren)
    const step = 0.26;
    const kinds: number[] = [];
    const base: number[] = [];
    for (const s of [-1, 1]) {
      const n = Math.max(2, Math.floor((L.sideBeltWidth - 0.15) / step));
      for (let i = 0; i < n; i++) {
        kinds.push(s < 0 ? 0 : 1);
        base.push(i / n);
      }
    }
    const nc = Math.max(2, Math.floor((depth - 0.15) / step));
    for (let i = 0; i < nc; i++) {
      kinds.push(2);
      base.push(i / nc);
    }
    this.cleatKind = Uint8Array.from(kinds);
    this.cleatBase = Float32Array.from(base);
    const cg = this.track(rbox(1, 1, 1, 0.3, 1));
    this.cleats = new THREE.InstancedMesh(cg, m.rubber, kinds.length);
    this.cleats.castShadow = false;
    this.cleats.receiveShadow = true;
    this.cleats.frustumCulled = false;
    this.hdr.add(this.cleats);
  }

  /** rodillos girando con el avance de las lonas (sin asignaciones) */
  private updateRollers() {
    const r = this.rollers;
    if (!r) return;
    for (let i = 0; i < this.rollerDefs.length; i++) {
      const d = this.rollerDefs[i];
      const ang = (d.dir * this.beltS) / 0.05;
      if (d.axis === 'z') {
        // eje Z con la pendiente de la lona; giro alrededor del eje propio
        this._q.setFromAxisAngle(this._x, BELT_SLOPE + Math.PI / 2);
      } else {
        this._e.set(0, 0, -Math.PI / 2);
        this._q.setFromEuler(this._e);
      }
      this._q2.setFromAxisAngle(this._y, ang);
      this._q.multiply(this._q2);
      this._s.set(1, d.len, 1);
      this._m.compose(d.pos, this._q, this._s);
      r.setMatrixAt(i, this._m);
    }
    this._s.set(1, 1, 1);
    r.instanceMatrix.needsUpdate = true;
  }

  /** posición de los tacos según el avance de las lonas */
  private updateCleats() {
    const c = this.cleats;
    if (!c) return;
    const L = this.L;
    const xi = L.sideBeltInnerX + 0.08;
    const xo = L.cutWidth / 2 - 0.1;
    const zA = BELT_Z0 + 0.06;
    const zB = BELT_Z1 - 0.1;
    const depth = BELT_Z1 - BELT_Z0 - 0.06;
    this._q.setFromAxisAngle(this._x, BELT_SLOPE);
    for (let i = 0; i < this.cleatKind.length; i++) {
      const k = this.cleatKind[i];
      let u = this.cleatBase[i] + (k === 2 ? this.beltS / (zB - zA) : this.beltS / (xo - xi));
      u -= Math.floor(u);
      if (k < 2) {
        // hacia el centro: x va de afuera a adentro
        const s = k === 0 ? -1 : 1;
        const x = s * (xo - u * (xo - xi));
        const z = (BELT_Z0 + BELT_Z1) / 2;
        this._p.set(x, beltY(z) + 0.008, z);
        this._s.set(0.028, 0.016, depth);
      } else {
        const z = zB - u * (zB - zA);
        this._p.set(0, beltY(z) + 0.008, z);
        this._s.set(DDIM.centerBeltWidth - 0.12, 0.016, 0.028);
      }
      this._m.compose(this._p, this._q, this._s);
      c.setMatrixAt(i, this._m);
    }
    c.instanceMatrix.needsUpdate = true;
  }

  /* ============================================================ preembocador */

  private buildFeeder() {
    const m = this.mats;
    const b = this.sb;
    const tw = DDIM.throatWidth;
    const th = DDIM.throatHeight;
    const yc = DRAPER_COUPLING.y;
    // placa trasera plana (cara de acople en z = 0, libre para la máscara): marco alrededor de la boca
    const pw = tw + 0.3;
    const ph = th + 0.36;
    const pt = 0.025;
    b.box(pw, (ph - th) / 2, pt, m.paintMain, V(0, yc + th / 2 + (ph - th) / 4, pt / 2), undefined, 0.006);
    b.box(pw, (ph - th) / 2, pt, m.paintMain, V(0, yc - th / 2 - (ph - th) / 4, pt / 2), undefined, 0.006);
    for (const s of [-1, 1]) b.box((pw - tw) / 2, th, pt, m.paintMain, V(s * (tw / 2 + (pw - tw) / 4), yc, pt / 2), undefined, 0.006);
    // túnel de la boca (laterales, techo y piso) hasta la lona central
    for (const s of [-1, 1]) {
      b.add(
        prismX(
          [
            [pt, THROAT_Y0 - 0.02],
            [THROAT_DEPTH + 0.05, THROAT_Y0 - 0.02],
            [AUGER.z + 0.36, beltY(AUGER.z + 0.36) + 0.02],
            [AUGER.z + 0.12, AUGER.y + 0.2],
            [THROAT_DEPTH + 0.05, THROAT_Y0 + th + 0.12],
            [pt, THROAT_Y0 + th + 0.12],
          ],
          0.02,
          0.004,
        ),
        m.paintMain,
        V(s * (tw / 2 + 0.11), 0, 0),
      );
    }
    b.box(tw + 0.2, 0.025, THROAT_DEPTH + 0.12, m.paintMain, V(0, THROAT_Y0 + th + 0.0125, (THROAT_DEPTH + 0.12) / 2 + pt), undefined, 0.006);
    // piso del túnel (chapa de desgaste)
    b.box(tw + 0.2, 0.02, THROAT_DEPTH, m.steel, V(0, THROAT_Y0 - 0.01, THROAT_DEPTH / 2 + pt), [-0.02, 0, 0], 0.004);
    // capot sobre el sinfín (chapa curva que cubre la mitad trasera de arriba)
    // bulones de la placa de acople (marco)
    const bolt = () => cylinderZ(0.012, 0.02, 6);
    for (let i = 0; i < 6; i++) {
      const x = -pw / 2 + 0.08 + ((pw - 0.16) * i) / 5;
      b.add(bolt(), m.galvanized, V(x, yc + ph / 2 - 0.06, -0.006));
      b.add(bolt(), m.galvanized, V(x, yc - ph / 2 + 0.06, -0.006));
    }
    // sinfín alimentador con dedos retráctiles (gira)
    const aug = this.group(this.hdr, V(0, AUGER.y, AUGER.z), 'feedAuger');
    const ab = this.batch(aug);
    const len = tw + 0.16;
    ab.add(drumX(0.17, len, 28, 0.02), m.paintMain);
    const rOut = DDIM.augerDiameter / 2;
    ab.add(flightX(-len / 2 + 0.04, -0.3, 0.17, rOut, 0.42, 1, 0.01), m.paintMain);
    ab.add(flightX(0.3, len / 2 - 0.04, 0.17, rOut, 0.42, -1, 0.01), m.paintMain);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const fx = -0.22 + (i % 3) * 0.22;
      const f = new THREE.CylinderGeometry(0.011, 0.011, 0.22, 6);
      f.translate(0, 0.17 + 0.09, 0);
      f.rotateX(a);
      ab.add(f, m.chrome, V(fx, 0, 0));
      ab.add(cylinderX(0.02, 0.05, 8).translate(0, Math.cos(a) * 0.17, Math.sin(a) * 0.17), m.castIron, V(fx, 0, 0));
    }
    ab.flush();
    this.augers.push(aug);
  }

  /* ============================================================ escudos laterales y punteras */

  private buildShields() {
    const L = this.L;
    const m = this.mats;
    const b = this.sb;
    const W = 0.2;
    // perfil (z, y) del escudo rotomoldeado
    const prof = roundedProfile(
      [
        [0.04, 0.16],
        [-0.02, 0.7],
        [0.22, 0.94],
        [1.3, 0.9],
        [2.06, 0.6],
        [1.96, 0.14],
        [0.36, 0.08],
      ],
      [0.08, 0.2, 0.22, 0.3, 0.12, 0.06, 0.12],
      5,
    );
    for (const s of [-1, 1]) {
      const xc = s * L.shieldX;
      b.add(prismX(prof, W, 0.04, 3), this.dm.shield, V(xc, 0, 0));
      // marco en relieve alrededor del panel (labio)
      const lip = roundedProfile(
        [
          [0.2, 0.22],
          [0.12, 0.68],
          [0.3, 0.84],
          [1.28, 0.81],
          [1.88, 0.56],
          [1.8, 0.22],
        ],
        0.12,
        4,
      );
      // anillo: perfil exterior + interior invertido no se extruye bien; se dibuja con dos prismas finos
      b.add(prismX(lip, 0.012, 0.004), this.dm.shield, V(xc + s * (W / 2 + 0.004), 0, 0));
      // puntera (divisor) oscura: cuña que baja hasta la punta adelante
      const nose = loftZ(
        [
          { z: 1.62, w: W * 0.95, h: 0.56, y: 0.4, x: 0 },
          { z: 1.98, w: W * 0.9, h: 0.46, y: 0.34, x: 0 },
          { z: 2.3, w: W * 0.66, h: 0.3, y: 0.24, x: s * 0.02 },
          { z: 2.6, w: W * 0.38, h: 0.15, y: 0.16, x: s * 0.04 },
          { z: 2.8, w: 0.02, h: 0.025, y: 0.11, x: s * 0.06 },
        ],
        5,
        16,
      );
      b.add(nose, m.plastic, V(xc, 0, 0));
      // patín de chapa debajo del escudo y la puntera
      b.add(
        prismX(
          roundedProfile(
            [
              [0.5, 0.11],
              [0.62, 0.03],
              [2.2, 0.03],
              [2.55, 0.08],
              [2.52, 0.1],
              [2.2, 0.05],
              [0.62, 0.05],
            ],
            0.05,
            3,
          ),
          W * 0.6,
          0.004,
        ),
        m.galvanized,
        V(xc, 0, 0),
      );
      // tornillería del escudo
      for (const [z, y] of [
        [0.1, 0.92],
        [1.3, 0.93],
        [1.8, 0.5],
        [0.2, 0.25],
        [1.7, 0.2],
      ] as ZY[])
        b.add(cylinderX(0.014, 0.012, 8), m.galvanized, V(xc + s * (W / 2 + 0.004), y, z));
      // luz de posición / reflector trasero
      b.box(0.04, 0.06, 0.03, m.lightRed, V(xc, 0.98, 0.04), undefined, 0.008);
    }
    // panel azul con marca (textura generada; reemplazable con setBrandPanel)
    const tex = brandPanelTexture();
    if (tex) this.dm.panel.map = tex;
    this.dm.panel.needsUpdate = true;
    const panelGeos: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape();
      const pts = roundedProfile(
        [
          [0.26, 0.27],
          [0.19, 0.66],
          [0.34, 0.78],
          [1.26, 0.755],
          [1.8, 0.54],
          [1.73, 0.27],
        ],
        0.09,
        4,
      );
      pts.forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y)));
      const g = new THREE.ShapeGeometry(sh, 2);
      // UV de 0..1 sobre la caja del panel
      const pos = g.getAttribute('position');
      const uv = g.getAttribute('uv');
      // atlas: mitad superior del panel = escudo izquierdo, inferior = derecho
      const v0 = s < 0 ? 0.5 : 0;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - 0.19) / (1.8 - 0.19), v0 + ((pos.getY(i) - 0.27) / (0.78 - 0.27)) * 0.5);
      // del plano XY (x=z) al plano lateral: mirando hacia afuera
      g.rotateY(-Math.PI / 2);
      if (s < 0) {
        g.scale(-1, 1, 1);
        // espejo: invertir el sentido de las caras (la U ya crece hacia adelante, que del lado izquierdo es leer de izquierda a derecha)
        const idx = g.getIndex();
        if (idx) for (let i = 0; i < idx.count; i += 3) {
          const a = idx.getX(i + 1);
          idx.setX(i + 1, idx.getX(i + 2));
          idx.setX(i + 2, a);
        }
      }
      g.computeVertexNormals();
      // del lado derecho, visto desde afuera, adelante queda a la izquierda
      if (s > 0) for (let i = 0; i < pos.count; i++) uv.setX(i, 1 - uv.getX(i));
      panelGeos.push(g.translate(s * (L.shieldX + W / 2 + 0.013), 0, 0));
    }
    // los dos paneles en una sola malla (una llamada de dibujo)
    const pg = mergeAll(panelGeos);
    panelGeos.forEach((x) => x.dispose());
    this.panels.push(this.mesh(pg, this.dm.panel, this.hdr, undefined, undefined, false));
  }

  /**
   * Reemplaza la textura del panel azul de los escudos (p. ej. por el arte oficial). Atlas: mitad superior =
   * escudo izquierdo, mitad inferior = escudo derecho (cada mitad, proporción 2:1; el borde izquierdo de la
   * imagen va hacia la espalda en el escudo izquierdo y hacia adelante en el derecho).
   */
  setBrandPanel(texture: THREE.Texture | null) {
    this.dm.panel.map = texture;
    this.dm.panel.needsUpdate = true;
  }

  /* ============================================================ molinete */

  private buildReel() {
    const L = this.L;
    const m = this.mats;
    const half = L.cutWidth / 2;
    this.reelLift.position.copy(ARM_PIVOT);
    this.reelLift.name = 'reelLift';
    this.hdr.add(this.reelLift);
    // centro del molinete relativo al pivote
    const rc = V(0, DDIM.reelY - ARM_PIVOT.y, DDIM.reelZ - ARM_PIVOT.z);
    this.reelHub.position.copy(rc);
    this.reelLift.add(this.reelHub);
    this.reelHub.add(this.reelRot);
    const xEnd = half - 0.05;
    const gap = 0.06;
    const sections: [number, number][] = [
      [-xEnd, -gap],
      [gap, xEnd],
    ];
    // --- piezas que giran: tubo central, estrellas, ruedas de rayos extremas
    const rb = this.batch(this.reelRot);
    for (const [x0, x1] of sections) {
      rb.add(drumX(0.16, x1 - x0, 32, 0.01), m.paintMain, V((x0 + x1) / 2, 0, 0));
      const len = x1 - x0;
      const nStar = Math.max(2, Math.round(len / 1.5));
      for (let i = 0; i <= nStar; i++) {
        const x = x0 + 0.08 + ((len - 0.16) * i) / nStar;
        const outer = (x0 < 0 && i === 0) || (x1 > 0 && i === nStar);
        if (outer) this.spokedWheel(rb, x, x0 < 0 ? -1 : 1);
        else this.star(rb, x);
      }
    }
    rb.flush();
    // --- barras porta-púas y púas (instancias; orientación según mecanismo)
    const nb = DDIM.reelBats;
    this.batSpan = [];
    for (const sp of sections) for (let i = 0; i < nb; i++) this.batSpan.push(sp);
    const bg = this.track(drumX(0.024, 1, 12, 0.004));
    this.bats = new THREE.InstancedMesh(bg, m.paintMain, this.batSpan.length);
    this.bats.castShadow = true;
    this.bats.frustumCulled = false;
    this.reelHub.add(this.bats);
    const tb: number[] = [];
    const tx: number[] = [];
    this.batSpan.forEach(([x0, x1], bi) => {
      const n = Math.floor((x1 - x0 - 0.1) / DDIM.tineSpacing);
      const st = (x1 - x0 - 0.1) / n;
      for (let j = 0; j <= n; j++) {
        tb.push(bi);
        tx.push(x0 + 0.05 + j * st + ((bi % 2) * st) / 2 * (j < n ? 1 : 0));
      }
    });
    this.tineBat = Int16Array.from(tb);
    this.tineX = Float32Array.from(tx);
    const steel = L.reel === 'camSteel';
    const tg = this.track(steel ? tineGeo(TINE_LEN, 0.006, 0.004) : tineGeo(TINE_LEN, 0.013, 0.005));
    this.tines = new THREE.InstancedMesh(tg, this.dm.tine, tb.length);
    this.tines.castShadow = true;
    this.tines.frustumCulled = false;
    this.reelHub.add(this.tines);
    // --- mecanismo del extremo (no gira): excéntrica (orbital) o leva (a levas)
    const hb = this.batch(this.reelHub);
    for (const s of [-1, 1]) {
      const x = s * (xEnd + 0.07);
      if (L.reel === 'orbital') {
        // excéntrica: aro desplazado del centro, con rodillos y bielas cortas
        const ex = V(x, 0.04, -0.06);
        hb.add(ringX(0.2, 0.05, 0.025, 40), m.castIron, ex);
        hb.add(drumX(0.1, 0.06, 20, 0.01), m.paintMain, ex);
        hb.add(drumX(0.05, 0.1, 14, 0.01), m.galvanized, ex);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + 0.4;
          hb.bar(V(x, ex.y + Math.sin(a) * 0.1, ex.z + Math.cos(a) * 0.1), V(x, ex.y + Math.sin(a) * 0.2, ex.z + Math.cos(a) * 0.2), 0.014, m.castIron, true);
        }
      } else {
        // leva: pista cerrada en "D" (chapa gruesa) sobre la que corren los rodillos de cada barra
        const sh = new THREE.Shape();
        const n = seg(36, 14);
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * Math.PI * 2;
          const r = (BAT_R + 0.0) * (1 - 0.16 * Math.pow(Math.max(0, Math.cos(a - 0.6)), 3));
          const z = Math.cos(a) * r;
          const y = Math.sin(a) * r;
          if (i) sh.lineTo(z, y);
          else sh.moveTo(z, y);
        }
        const hole = new THREE.Path();
        for (let i = 0; i <= n; i++) {
          const a = -(i / n) * Math.PI * 2;
          const r = (BAT_R - 0.06) * (1 - 0.16 * Math.pow(Math.max(0, Math.cos(a - 0.6)), 3));
          if (i) hole.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          else hole.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        void hole;
        const cam = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 2 });
        cam.translate(0, 0, -0.015);
        cam.rotateY(-Math.PI / 2);
        hb.add(cam, m.castIron, V(x, 0, 0));
        // rodillos de leva en la pista (uno por barra)
        for (let i = 0; i < DDIM.reelBats; i++) {
          const a = (i / DDIM.reelBats) * Math.PI * 2 + 0.3;
          hb.add(drumX(0.035, 0.05, 10, 0.006), m.galvanized, V(x + s * 0.03, Math.sin(a) * (BAT_R - 0.04), Math.cos(a) * (BAT_R - 0.04)));
        }
        hb.add(drumX(0.1, 0.08, 20, 0.01), m.castIron, V(x, 0, 0));
      }
    }
    // motor hidráulico del molinete (extremo derecho) con su tapa de cadena
    hb.add(drumX(0.075, 0.12, 18, 0.015), m.castIron, V(xEnd + 0.2, 0, 0));
    hb.box(0.06, 0.34, 0.2, this.dm.shield, V(xEnd + 0.13, -0.05, 0), undefined, 0.02);
    hb.flush();
    // --- brazos del molinete (extremos y central)
    const ab = this.batch(this.reelLift);
    const armXs = [-(xEnd + 0.13), 0, xEnd + 0.13];
    const rcz = rc.z;
    const rcy = rc.y;
    this.liftPts = [];
    for (const ax of armXs) {
      const center = ax === 0;
      const prof = roundedProfile(
        [
          [-0.12, -0.08],
          [-0.12, 0.1],
          [rcz + 0.12, rcy + 0.12],
          [rcz + 0.18, rcy - 0.02],
          [rcz + 0.05, rcy - 0.12],
          [0.6, -0.12],
        ],
        [0.05, 0.05, 0.08, 0.04, 0.06, 0.08],
        3,
      );
      ab.add(prismX(prof, center ? 0.1 : 0.08, 0.012), m.paintMain, V(ax, 0, 0));
      // buje del pivote y del molinete
      ab.add(drumX(0.07, center ? 0.2 : 0.16, 16, 0.01), m.paintMain, V(ax, 0, 0));
      ab.add(drumX(0.075, 0.14, 16, 0.01), m.paintMain, V(ax, rcy, rcz));
      ab.add(drumX(0.04, 0.17, 12, 0.006), m.galvanized, V(ax, rcy, rcz));
      // cilindro de avance (amarillo) sobre el brazo
      const c0 = V(ax, 0.16, 0.25);
      const c1 = V(ax, rcy + 0.18, rcz - 0.25);
      ab.bar(c0, c0.clone().lerp(c1, 0.6), 0.035, m.paintAccent);
      ab.bar(c0.clone().lerp(c1, 0.55), c1, 0.017, m.chrome);
      ab.box(0.05, 0.08, 0.06, m.paintMain, c0.clone().add(V(0, -0.03, 0)), undefined, 0.01);
      ab.box(0.05, 0.08, 0.06, m.paintMain, c1.clone().add(V(0, -0.05, 0)), undefined, 0.01);
      // bulones amarillos visibles en los renders
      ab.add(cylinderX(0.02, (center ? 0.1 : 0.08) + 0.03, 8), m.paintAccent, V(ax, 0, 0));
      ab.add(cylinderX(0.02, (center ? 0.1 : 0.08) + 0.03, 8), m.paintAccent, V(ax, rcy + 0.06, rcz - 0.32));
      // cilindro de levante: del bastidor al brazo (se actualiza en applyPose)
      // el central apoya sobre el techo del preembocador (no dentro de la boca)
      this.liftPts.push({ base: center ? V(ax, THROAT_Y0 + DDIM.throatHeight + 0.08, WALL_Z + 0.02) : V(ax, 0.5, WALL_Z - 0.06), armLocal: V(ax, -0.1, 0.7) });
    }
    // ménsulas del pivote sobre el tubo principal (dos chapas por brazo)
    for (const ax of armXs)
      for (const d of [-1, 1]) {
        const w = ax === 0 ? 0.075 : 0.065;
        this.sb.add(
          prismX(
            roundedProfile(
              [
                [ARM_PIVOT.z - 0.2, TOP_TUBE.y + TOP_TUBE.h / 2 - 0.02],
                [ARM_PIVOT.z - 0.12, ARM_PIVOT.y + 0.08],
                [ARM_PIVOT.z + 0.1, ARM_PIVOT.y + 0.08],
                [ARM_PIVOT.z + 0.16, TOP_TUBE.y + TOP_TUBE.h / 2 - 0.02],
              ],
              [0, 0.06, 0.06, 0],
              3,
            ),
            0.018,
            0.004,
          ),
          m.paintMain,
          V(ax + d * w, 0, 0),
        );
      }
    // cadena portacables al brazo central
    this.cableChain(ab, V(0.18, 0.06, 0.05), V(0.18, -0.02, 0.85), 0.17);
    ab.flush();
    // calco del modelo en el brazo derecho (cara exterior)
    const dt = modelDecalTexture(`DF21${String(L.ft).padStart(2, '0')}`);
    if (dt) {
      this.dm.decal.map = dt;
      this.dm.decal.needsUpdate = true;
      const planes: THREE.BufferGeometry[] = [];
      for (const s of [-1, 1]) {
        const pl = new THREE.PlaneGeometry(0.44, 0.11);
        const o = new THREE.Object3D();
        o.position.set(s * (xEnd + 0.13 + 0.045), (rcy + 0.06) * 0.45, rcz * 0.42);
        o.rotation.set(-Math.atan2(rcy, rcz) * 0.9, (s * Math.PI) / 2, 0, 'YXZ');
        o.updateMatrix();
        planes.push(pl.applyMatrix4(o.matrix));
      }
      const dg = mergeAll(planes);
      planes.forEach((x) => x.dispose());
      this.mesh(dg, this.dm.decal, this.reelLift, undefined, undefined, false);
    }
    // cilindros de levante (instancias: camisa amarilla + vástago cromado)
    const cb = this.track(cylinderX(0.045, 1, 14).rotateZ(Math.PI / 2));
    const cr = this.track(cylinderX(0.02, 1, 10).rotateZ(Math.PI / 2));
    this.liftBarrels = new THREE.InstancedMesh(cb, m.paintAccent, armXs.length);
    this.liftRods = new THREE.InstancedMesh(cr, m.chrome, armXs.length);
    for (const im of [this.liftBarrels, this.liftRods]) {
      im.castShadow = true;
      im.frustumCulled = false;
      this.hdr.add(im);
    }
  }

  /** rueda de rayos del extremo del molinete (llanta de chapa, 8 rayos de perfil, cubo) */
  private spokedWheel(b: Batch, x: number, side: number) {
    const m = this.mats;
    const R = BAT_R + 0.03;
    b.add(ringX(R - 0.01, 0.12, 0.016, 64), m.paintMain, V(x, 0, 0));
    b.add(ringX(R + 0.045, 0.014, 0.07, 64), m.paintMain, V(x - side * 0.03, 0, 0));
    b.add(ringX(R - 0.065, 0.014, 0.07, 64), m.paintMain, V(x - side * 0.03, 0, 0));
    b.add(drumX(0.21, 0.05, 28, 0.01), m.paintMain, V(x, 0, 0));
    b.add(drumX(0.06, 0.1, 16, 0.01), m.galvanized, V(x + side * 0.05, 0, 0));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const spoke = rbox(0.03, R - 0.17, 0.09, 0.008, 1);
      spoke.translate(0, 0.17 + (R - 0.17) / 2 - 0.01, 0);
      spoke.rotateX(a);
      b.add(spoke, m.paintMain, V(x, 0, 0));
      const fl = rbox(0.05, R - 0.19, 0.01, 0.003, 1);
      fl.translate(0, 0.18 + (R - 0.19) / 2, 0.035);
      fl.rotateX(a);
      b.add(fl, m.paintMain, V(x, 0, 0));
    }
    // soportes de las barras en la llanta
    for (let i = 0; i < DDIM.reelBats; i++) {
      const a = (i / DDIM.reelBats) * Math.PI * 2;
      b.add(drumX(0.035, 0.05, 10, 0.005), m.castIron, V(x, -Math.cos(a) * BAT_R, -Math.sin(a) * BAT_R));
    }
  }

  /** estrella intermedia: brazos de chapa del tubo central a cada barra */
  private star(b: Batch, x: number) {
    const m = this.mats;
    b.add(drumX(0.2, 0.03, 20, 0.006), m.paintMain, V(x, 0, 0));
    for (let i = 0; i < DDIM.reelBats; i++) {
      const a = (i / DDIM.reelBats) * Math.PI * 2;
      const arm = rbox(0.03, BAT_R - 0.12, 0.05, 0.008, 1);
      arm.translate(0, 0.12 + (BAT_R - 0.12) / 2, 0);
      arm.rotateX(a + Math.PI);
      b.add(arm, m.paintMain, V(x, 0, 0));
      // tensor diagonal hacia la barra siguiente
      const a2 = a + (Math.PI * 2) / DDIM.reelBats;
      const p0 = V(x, -Math.cos(a) * 0.15, -Math.sin(a) * 0.15);
      const p1 = V(x + 0.18, -Math.cos(a2) * (BAT_R - 0.04), -Math.sin(a2) * (BAT_R - 0.04));
      b.bar(p0, p1, 0.011, m.paintMain);
    }
  }

  /** cadena portacables: eslabones negros a lo largo de un arco */
  private cableChain(b: Batch, a: THREE.Vector3, c: THREE.Vector3, rise: number) {
    const pts = [a, a.clone().lerp(c, 0.25).add(V(0, rise, 0)), a.clone().lerp(c, 0.75).add(V(0, rise, 0)), c];
    const curve = new THREE.CatmullRomCurve3(pts);
    const n = Math.max(8, Math.round(curve.getLength() / 0.06));
    const up = V(1, 0, 0);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const g = rbox(0.07, 0.035, 0.05, 0.008, 1);
      const mtx = new THREE.Matrix4().lookAt(V(), tan, up);
      g.applyMatrix4(mtx);
      g.translate(p.x, p.y, p.z);
      b.add(g, this.mats.cable);
    }
  }

  /** posición/orientación de barras y púas del molinete (sin asignaciones) */
  private updateReel() {
    if (!this.bats || !this.tines) return;
    const reel: Reel = this.L.reel;
    const nb = DDIM.reelBats;
    this.reelRot.rotation.x = this.reelA;
    for (let i = 0; i < this.batSpan.length; i++) {
      const k = i % nb;
      const phi = this.reelA + (k / nb) * Math.PI * 2;
      const y = -Math.cos(phi) * BAT_R;
      const z = -Math.sin(phi) * BAT_R;
      const [x0, x1] = this.batSpan[i];
      this._p.set((x0 + x1) / 2, y, z);
      this._q.setFromAxisAngle(this._x, phi);
      this._s.set(x1 - x0, 1, 1);
      this._m.compose(this._p, this._q, this._s);
      this.bats.setMatrixAt(i, this._m);
    }
    this.bats.instanceMatrix.needsUpdate = true;
    this._s.set(1, 1, 1);
    for (let i = 0; i < this.tineBat.length; i++) {
      const bi = this.tineBat[i];
      const k = bi % nb;
      const phi = this.reelA + (k / nb) * Math.PI * 2;
      // orbital: las púas mantienen la orientación (excéntrica); levas: se abren arriba y entran verticales abajo
      let th = 0.22;
      if (reel !== 'orbital') {
        const c = Math.cos(phi);
        th = 0.15 + 0.55 * Math.max(0, -c) * Math.sin(phi) + 0.35 * Math.max(0, -c);
      }
      this._p.set(this.tineX[i], -Math.cos(phi) * BAT_R, -Math.sin(phi) * BAT_R);
      this._q.setFromAxisAngle(this._x, th);
      this._m.compose(this._p, this._q, this._s);
      this.tines.setMatrixAt(i, this._m);
    }
    this.tines.instanceMatrix.needsUpdate = true;
  }

  /** cilindros de levante entre el bastidor y el brazo (dependen del giro del brazo) */
  private updateLift() {
    if (!this.liftBarrels || !this.liftRods) return;
    const a = this.reelLift.rotation.x;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (let i = 0; i < this.liftPts.length; i++) {
      const { base, armLocal } = this.liftPts[i];
      // punto del brazo en coordenadas del cabezal (giro alrededor de X en el pivote)
      const ly = armLocal.y * c - armLocal.z * s;
      const lz = armLocal.y * s + armLocal.z * c;
      const tx = armLocal.x;
      const ty = ARM_PIVOT.y + ly;
      const tz = ARM_PIVOT.z + lz;
      const dx = tx - base.x;
      const dy = ty - base.y;
      const dz = tz - base.z;
      const len = Math.hypot(dx, dy, dz);
      this._p.set(dx / len, dy / len, dz / len);
      this._q.setFromUnitVectors(this._y, this._p);
      // camisa: 60 % del largo desde la base
      this._s.set(1, len * 0.6, 1);
      this._p.set(base.x + dx * 0.3, base.y + dy * 0.3, base.z + dz * 0.3);
      this._m.compose(this._p, this._q, this._s);
      this.liftBarrels.setMatrixAt(i, this._m);
      this._s.set(1, len * 0.5, 1);
      this._p.set(base.x + dx * 0.75, base.y + dy * 0.75, base.z + dz * 0.75);
      this._m.compose(this._p, this._q, this._s);
      this.liftRods.setMatrixAt(i, this._m);
    }
    this._s.set(1, 1, 1);
    this.liftBarrels.instanceMatrix.needsUpdate = true;
    this.liftRods.instanceMatrix.needsUpdate = true;
  }

  /* ============================================================ espalda: transmisión, mangueras, acoples */

  private buildBack() {
    const L = this.L;
    const m = this.mats;
    const half = L.cutWidth / 2;
    const b = this.sb;
    const zb = -0.03;
    this.yokeAxes = [];
    // cajas de entrada sobre el tubo principal (a ambos lados del preembocador)
    const boxX = DDIM.throatWidth / 2 + 0.32;
    const caseX = boxX + 0.95;
    for (const s of [-1, 1]) {
      // caja central de reenvío (fundición) abulonada al tubo, a cada lado del preembocador
      b.box(0.26, 0.24, 0.22, m.castIron, V(s * boxX, TOP_TUBE.y - 0.02, TOP_TUBE.z - TOP_TUBE.d / 2 - 0.1), undefined, 0.03);
      b.add(drumX(0.07, 0.3, 14, 0.01), m.castIron, V(s * boxX, TOP_TUBE.y - 0.02, TOP_TUBE.z - TOP_TUBE.d / 2 - 0.1));
      // caja de la correa dentada Gates Poly Chain (carcasa oscura), lado de la lona
      const cy = 0.52;
      const cz = 0.08;
      b.add(
        prismX(
          roundedProfile(
            [
              [-0.18, 0.18],
              [-0.2, 0.86],
              [0.1, 0.9],
              [0.3, 0.6],
              [0.28, 0.12],
            ],
            0.08,
            4,
          ),
          0.14,
          0.02,
        ),
        this.dm.shield,
        V(s * caseX, 0, cz),
      );
      // correa y poleas a la vista del lado interno (en los renders se ve la correa dentada)
      const c0: ZY = [cz + 0.02, 0.76];
      const c1: ZY = [cz + 0.05, 0.28];
      b.add(toothedBeltGeo(c0, 0.11, c1, 0.07, 0.06, 0.012), m.cable, V(s * (caseX - s * 0.11), 0, 0));
      b.add(drumX(0.1, 0.07, 24, 0.01), m.steel, V(s * (caseX - s * 0.11), c0[1], c0[0]));
      b.add(drumX(0.06, 0.07, 18, 0.01), m.steel, V(s * (caseX - s * 0.11), c1[1], c1[0]));
      b.box(0.03, 0.66, 0.06, m.paintMain, V(s * (caseX - s * 0.16), cy, cz + 0.23), undefined, 0.01);
      // cardán amarillo corto e inclinado: de la caja central (alta) a la caja de la correa (baja)
      this.cardan(b, V(s * (boxX + 0.12), TOP_TUBE.y - 0.02, TOP_TUBE.z - TOP_TUBE.d / 2 - 0.1), V(s * (caseX + 0.1), 0.62, zb - 0.02));
      // cardán corto que sube de la caja central al mando del molinete (bomba sobre el tubo)
      const pump = V(s * 0.5, TOP_TUBE.y + TOP_TUBE.h / 2 + 0.11, -0.02);
      b.add(drumX(0.075, 0.2, 16, 0.012), m.castIron, pump.clone().add(V(s * 0.06, 0, 0)));
      b.box(0.14, 0.1, 0.18, m.castIron, pump.clone().add(V(s * 0.02, -0.09, 0.06)), undefined, 0.02);
      this.cardan(b, V(s * (boxX - 0.08), TOP_TUBE.y + 0.04, TOP_TUBE.z - TOP_TUBE.d / 2 - 0.18), pump.clone().add(V(s * 0.17, 0, -0.04)));
      // eje de transmisión (acero, detrás del bastidor) hacia el mando de la cuchilla por cardán
      if (!this.L.schumacher) {
        const x0 = caseX + 0.12;
        const x1 = half - 0.12;
        b.add(cylinderX(0.024, x1 - x0, seg(10, 6)), m.castIron, V((s * (x0 + x1)) / 2, 0.33, -0.04));
        for (let x = x0 + 0.6; x < x1 - 0.2; x += 1.4) {
          b.box(0.07, 0.12, 0.1, m.paintMain, V(s * x, 0.33, 0.0), undefined, 0.01);
          b.add(drumX(0.042, 0.08, 12, 0.008), m.castIron, V(s * x, 0.33, -0.04));
        }
        b.box(0.14, 0.2, 0.14, m.castIron, V(s * x1, 0.33, -0.02), undefined, 0.02);
      }
    }
    // multiacople hidráulico (a la izquierda de la boca, arriba)
    const mx = -(boxX + 0.45);
    const my = TOP_TUBE.y + 0.02;
    const mz = TOP_TUBE.z - TOP_TUBE.d / 2 - 0.06;
    b.box(0.34, 0.2, 0.06, m.castIron, V(mx, my, mz), undefined, 0.015);
    b.box(0.08, 0.28, 0.08, m.paintAccent, V(mx + 0.21, my + 0.04, mz - 0.02), [0, 0, 0.3], 0.02);
    for (let i = 0; i < 6; i++) b.add(cylinderZ(0.017, 0.08, 10), m.chrome, V(mx - 0.12 + (i % 3) * 0.12, my + (i < 3 ? 0.05 : -0.05), mz - 0.07));
    // mangueras: del multiacople a lo largo del tubo, hacia los extremos (motor del molinete, cilindros)
    const hose = (pts: THREE.Vector3[], r = 0.012) => b.add(tube(pts, r, Math.max(24, Math.round(pts.length * 10)), 8), m.hose);
    const ty = TOP_TUBE.y + TOP_TUBE.h / 2;
    for (let k = 0; k < 4; k++) {
      const off = k * 0.03;
      const dir = k < 2 ? 1 : -1;
      const xEnd = dir * (half - 0.4);
      hose([V(mx - 0.1 + k * 0.06, my, mz - 0.1), V(mx - 0.1 + k * 0.06, my + 0.12, mz - 0.25), V(mx + dir * 0.4, ty + 0.03 + off * 0.3, 0.05 + off), V(xEnd * 0.5, ty + 0.03 + off * 0.3, 0.05 + off), V(xEnd, ty + 0.03 + off * 0.3, 0.05 + off), V(xEnd + dir * 0.18, ty + 0.12, 0.2 + off)]);
    }
    // mangueras cortas al centro (cilindros del molinete central)
    hose([V(mx + 0.05, my, mz - 0.1), V(mx + 0.2, my + 0.2, mz - 0.1), V(-0.3, ty + 0.06, 0.1), V(-0.08, ty + 0.1, 0.26)], 0.011);
    hose([V(mx + 0.1, my, mz - 0.1), V(mx + 0.25, my + 0.24, mz - 0.1), V(-0.25, ty + 0.1, 0.12), V(-0.04, ty + 0.14, 0.24)], 0.011);
    // cadenas portacables en la espalda (a los extremos)
    this.cableChain(b, V(mx - 0.3, ty, 0.1), V(mx - 1.0, ty, 0.1), 0.18);
    // bridas de las mangueras sobre el tubo
    for (let x = -half + 0.8; x < half - 0.6; x += 1.2) b.box(0.03, 0.05, 0.14, m.castIron, V(x, ty + 0.04, 0.1), undefined, 0.006);
    // mando de cuchilla en los extremos, sobre el final de la lona, del lado interno del escudo
    for (const s of [-1, 1]) {
      const kx = s * (half - 0.12);
      if (this.L.schumacher) {
        // Schumacher: caja de mando arriba (gris, con motor hidráulico oscuro) y cubrecorrea negro que baja a la
        // caja de la cuchilla; en la versión por cardán, en ese mismo recorrido va el cardán amarillo
        const top = V(kx, 1.36, WALL_Z + 0.02);
        b.box(0.16, 0.16, 0.2, m.paintMain, V(kx, 1.19, WALL_Z - 0.02), undefined, 0.02);
        const bot = V(kx, 0.45, KNIFE_Z - 0.6);
        b.box(0.26, 0.2, 0.3, m.paintMain, top, undefined, 0.04);
        b.add(drumX(0.08, 0.22, 18, 0.012), m.castIron, top.clone().add(V(-s * 0.2, 0.02, 0)));
        b.add(tube([top.clone().add(V(-s * 0.3, 0.05, 0)), top.clone().add(V(-s * 0.45, 0.12, -0.2)), V(kx - s * 0.6, TOP_TUBE.y + TOP_TUBE.h / 2 + 0.04, 0.1)], 0.013, 16, 6), m.hose);
        this.plate(b, top.clone().add(V(0, -0.05, 0.12)), bot, 0.2, this.dm.shield);
        // volante grande de la caja (oscuro, con cubo gris), a la vista entre el escudo y el brazo del molinete
        b.add(drumX(0.19, 0.05, 32, 0.01), this.dm.shield, V(kx + s * 0.16, 1.3, WALL_Z + 0.12));
        b.add(drumX(0.06, 0.08, 16, 0.01), m.paintMain, V(kx + s * 0.18, 1.3, WALL_Z + 0.12));
        b.box(0.22, 0.3, 0.34, m.paintMain, V(kx, 0.38, KNIFE_Z - 0.4), undefined, 0.04);
        b.add(drumX(0.14, 0.08, 24, 0.01), this.dm.shield, V(kx, 0.5, KNIFE_Z - 0.56));
        b.bar(V(kx, 0.25, KNIFE_Z - 0.2), V(kx, 0.11, KNIFE_Z - 0.03), 0.022, m.steel);
      } else {
        // cardánica: caja de bielas (fundición) + cardán amarillo inclinado que baja desde la pared, con zafe
        b.box(0.22, 0.28, 0.3, m.castIron, V(kx, 0.34, KNIFE_Z - 0.4), undefined, 0.035);
        b.add(drumX(0.1, 0.1, 18, 0.01), m.paintAccent, V(kx, 0.42, KNIFE_Z - 0.6));
        // caja de reenvío sobre la pestaña del tubo y cardán que baja, a la vista sobre el escudo
        b.box(0.16, 0.16, 0.2, m.paintMain, V(kx, 1.19, WALL_Z - 0.02), undefined, 0.02);
        b.box(0.2, 0.2, 0.22, m.castIron, V(kx, 1.36, WALL_Z - 0.02), undefined, 0.025);
        this.cardan(b, V(kx, 1.36, WALL_Z + 0.09), V(kx, 0.45, KNIFE_Z - 0.66));
        // zafe (embrague a fricción) amarillo arriba, a la vista sobre el brazo del molinete
        b.add(drumX(0.13, 0.12, 24, 0.012), m.paintAccent, V(kx + s * 0.13, 1.36, WALL_Z - 0.02));
        b.add(drumX(0.05, 0.1, 12, 0.008), m.castIron, V(kx + s * 0.22, 1.36, WALL_Z - 0.02));
        b.bar(V(kx, 0.22, KNIFE_Z - 0.26), V(kx, 0.11, KNIFE_Z - 0.03), 0.022, m.steel);
      }
    }
    // horquillas de los cardanes (giran): instancias a lo largo de cada eje
    const n = this.yokeAxes.reduce((a, c) => a + c.n, 0);
    if (n) {
      const yg = this.track(rbox(0.028, 0.06, 0.1, 0.008, 1));
      this.yokes = new THREE.InstancedMesh(yg, m.castIron, n);
      this.yokes.castShadow = true;
      this.yokes.frustumCulled = false;
      this.hdr.add(this.yokes);
      this.updateYokes();
    }
  }

  /** chapa plana (ancho w hacia los costados, espesor 12 mm) entre dos puntos: la cara mira hacia adelante/arriba */
  private plate(b: Batch, a: THREE.Vector3, c: THREE.Vector3, w: number, mat: THREE.Material) {
    const dir = c.clone().sub(a);
    const len = dir.length();
    dir.normalize();
    const xa = V(1, 0, 0).addScaledVector(dir, -dir.x).normalize();
    const za = new THREE.Vector3().crossVectors(xa, dir);
    const g = rbox(w, len, 0.012, 0.004, 1);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(xa, dir, za));
    g.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2);
    b.add(g, mat);
  }

  /** cardán: protector amarillo con fuelles en los extremos y crucetas (horquillas giratorias) */
  private cardan(b: Batch, a: THREE.Vector3, c: THREE.Vector3) {
    const m = this.mats;
    const dir = c.clone().sub(a);
    const len = dir.length();
    dir.normalize();
    const p = (t: number) => a.clone().addScaledVector(dir, t);
    // tubo de protección (dos tramos telescópicos)
    b.bar(p(0.16), p(len * 0.55), 0.05, m.paintAccent);
    b.bar(p(len * 0.5), p(len - 0.16), 0.042, m.paintAccent);
    // conos de protección en los extremos
    for (const [t0, t1] of [
      [0.05, 0.16],
      [len - 0.05, len - 0.16],
    ]) {
      const cone = new THREE.CylinderGeometry(0.05, 0.085, Math.abs(t1 - t0), seg(16, 8), 1, true);
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), t1 > t0 ? dir : dir.clone().negate());
      cone.applyQuaternion(q);
      const mid = p((t0 + t1) / 2);
      cone.translate(mid.x, mid.y, mid.z);
      b.add(cone, m.paintAccent);
    }
    // eje interior oscuro entre tramos
    b.bar(p(0.02), p(len - 0.02), 0.018, m.castIron);
    this.yokeAxes.push({ a: a.clone(), b: c.clone(), n: 2 });
  }

  private updateYokes() {
    if (!this.yokes) return;
    let k = 0;
    for (const ax of this.yokeAxes) {
      this._p.subVectors(ax.b, ax.a).normalize();
      this._q.setFromUnitVectors(this._y, this._p);
      this._q2.setFromAxisAngle(this._y, this.spinA * 2);
      this._q.multiply(this._q2);
      for (let i = 0; i < ax.n; i++) {
        const t = i === 0 ? 0.03 : 0.97;
        this._p.lerpVectors(ax.a, ax.b, t);
        this._m.compose(this._p, this._q, this._s);
        this.yokes.setMatrixAt(k++, this._m);
      }
    }
    this.yokes.instanceMatrix.needsUpdate = true;
  }

  /* ============================================================ ruedas de apoyo */

  private buildGaugeWheels() {
    const L = this.L;
    if (!L.gaugeWheels) return;
    const m = this.mats;
    const half = L.cutWidth / 2;
    const R = DDIM.gaugeWheelDiameter / 2;
    const b = this.sb;
    // un solo grupo de plegado para los dos lados (mismo eje de giro), y un solo grupo de ruedas (mismo eje)
    const piv = V(0, LOW_TUBE.y, LOW_TUBE.z - 0.1);
    const fold = this.group(this.hdr, piv, 'gaugeFold');
    this.gaugeFolds.push(fold);
    const fb = this.batch(fold);
    const P = (x: number, y: number, z: number) => V(x, y - piv.y, z - piv.z);
    const wheelC = P(0, R, -0.62);
    const g = this.group(fold, wheelC, 'gaugeWheels');
    const tires: THREE.BufferGeometry[] = [];
    const rims: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const x = s * (half - 0.32);
      // soporte abulonado al tubo inferior y brazo (pliega hacia arriba en transporte)
      b.box(0.16, 0.24, 0.12, m.paintMain, V(x, LOW_TUBE.y + 0.04, LOW_TUBE.z - LOW_TUBE.s / 2 - 0.04), undefined, 0.015);
      fb.bar(P(x, piv.y, piv.z), P(x, R + 0.06, -0.55), 0.045, m.paintMain, true);
      fb.add(drumX(0.05, 0.2, 14, 0.01), m.paintMain, P(x, piv.y, piv.z));
      fb.add(cylinderX(0.035, 0.26, 12), m.castIron, P(x - s * 0.05, R, -0.62));
      // pulmón neumático entre el brazo y una ménsula del tubo principal
      const by = R + 0.22;
      b.bar(V(x, TOP_TUBE.y - 0.1, TOP_TUBE.z - TOP_TUBE.d / 2), V(x, TOP_TUBE.y - 0.05, -0.3), 0.04, m.paintMain, true);
      b.box(0.2, 0.03, 0.2, m.castIron, V(x, TOP_TUBE.y - 0.08, -0.3), undefined, 0.008);
      this.airbagEnds.push({ top: V(x, TOP_TUBE.y - 0.1, -0.3), armLocal: P(x, by + 0.015, -0.3) });
      fb.box(0.2, 0.03, 0.2, m.castIron, P(x, by, -0.3), undefined, 0.008);
      fb.bar(P(x, R + 0.06, -0.3), P(x, by, -0.3), 0.03, m.paintMain, true);
      // rueda de ruta (sin tacos)
      const w = wheelSet(R, 0.17, { rimR: R * 0.55, lugs: 30, lugH: 0.008, outward: s });
      const wx = x - s * 0.1;
      tires.push(w.tire.translate(wx, 0, 0));
      rims.push(w.rim.translate(wx, 0, 0), w.metal.translate(wx, 0, 0), w.dark.translate(wx, 0, 0));
      w.lugs.dispose();
    }
    fb.flush();
    // pulmones: geometría de largo 1 estirada entre la ménsula fija y la placa del brazo (applyPose)
    this.airbagLen = TOP_TUBE.y - 0.1 - (R + 0.22) - 0.015;
    const ag = this.track(airbagGeo(0.1, 1));
    this.airbags = new THREE.InstancedMesh(ag, this.dm.airbag, 2);
    this.airbags.castShadow = true;
    this.airbags.frustumCulled = false;
    this.hdr.add(this.airbags);
    for (const [list, mat] of [
      [tires, m.tire],
      [rims, m.rimGrey],
    ] as const) {
      const geo = this.track(mergeAll(list));
      list.forEach((x) => x.dispose());
      const mm = new THREE.Mesh(geo, mat);
      mm.castShadow = true;
      mm.receiveShadow = true;
      g.add(mm);
    }
    this.wheels.push({ obj: g, r: R });
    this.gaugeGroups.push(g);
  }

  /** pulmón entre la ménsula fija (arriba) y el brazo que pliega (abajo): se estira y adelgaza */
  private updateAirbags(fold: number) {
    const im = this.airbags;
    if (!im) return;
    const c = Math.cos(fold);
    const sn = Math.sin(fold);
    for (let i = 0; i < this.airbagEnds.length; i++) {
      const { top, armLocal } = this.airbagEnds[i];
      // abajo: punto del brazo girado alrededor del pivote (y = LOW_TUBE.y, z = LOW_TUBE.z - 0.1)
      this._v.set(armLocal.x, LOW_TUBE.y + armLocal.y * c - armLocal.z * sn, LOW_TUBE.z - 0.1 + armLocal.y * sn + armLocal.z * c);
      this._w.subVectors(top, this._v);
      const len = this._w.length();
      this._w.divideScalar(len);
      this._q.setFromUnitVectors(this._y, this._w);
      const k = Math.sqrt(this.airbagLen / len);
      this._s.set(Math.max(0.55, k), len, Math.max(0.55, k));
      this._m.compose(this._v, this._q, this._s);
      im.setMatrixAt(i, this._m);
    }
    this._s.set(1, 1, 1);
    im.instanceMatrix.needsUpdate = true;
  }

  /* ============================================================ opciones */

  private buildOptions() {
    const L = this.L;
    const m = this.mats;
    const half = L.cutWidth / 2;
    const b = this.sb;
    // sinfín transversal superior (dos tramos que llevan al centro)
    if (L.crossAuger) {
      const ay = 0.74;
      const az = 0.86;
      const xIn = DDIM.throatWidth / 2 + 0.25;
      const xOut = half - 0.22;
      for (const s of [-1, 1]) {
        const g = this.group(this.hdr, V(s * (xIn + xOut) / 2, ay, az), 'crossAuger');
        const ab = this.batch(g);
        const len = xOut - xIn;
        ab.add(drumX(0.08, len, 20, 0.01), m.paintMain);
        ab.add(flightX(-len / 2 + 0.1, len / 2 - 0.1, 0.08, 0.2, 0.5, s, 0.01), m.paintMain);
        ab.flush();
        this.augers.push(g);
        // soportes (ménsulas del tubo principal) en ambos extremos del tramo
        for (const x of [xIn - 0.06, xOut + 0.06]) {
          b.add(
            prismX(
              roundedProfile(
                [
                  [TOP_TUBE.z + 0.1, TOP_TUBE.y + 0.1],
                  [az + 0.12, ay + 0.12],
                  [az + 0.1, ay - 0.1],
                  [az - 0.05, ay - 0.1],
                  [TOP_TUBE.z + 0.1, TOP_TUBE.y - 0.1],
                ],
                0.06,
                3,
              ),
              0.03,
              0.006,
            ),
            m.paintMain,
            V(s * x, 0, 0),
          );
          b.add(drumX(0.05, 0.08, 14, 0.008), m.castIron, V(s * x, ay, az));
        }
        b.add(drumX(0.07, 0.14, 16, 0.01), m.castIron, V(s * (xOut + 0.15), ay, az));
      }
    }
    for (const s of [-1, 1]) {
      const xs = s * L.shieldX;
      // puntera abridora: nariz de chapa en punta y dos chapas anchas y planas que abren en V hacia atrás
      if (L.openerDivider) {
        const nx = xs + s * 0.05;
        b.add(
          loftZ(
            [
              { z: 2.42, w: 0.16, h: 0.2, y: 0.2 },
              { z: 2.7, w: 0.13, h: 0.14, y: 0.16 },
              { z: 2.92, w: 0.07, h: 0.07, y: 0.13 },
              { z: 3.06, w: 0.01, h: 0.012, y: 0.115 },
            ],
            4,
            12,
          ),
          m.paintMain,
          V(nx, 0, 0),
        );
        const base = V(nx, 0.24, 2.62);
        this.plate(b, base.clone().add(V(-s * 0.02, 0, 0)), V(xs - s * 0.28, 1.28, 1.5), 0.22, m.paintMain);
        this.plate(b, base.clone().add(V(s * 0.02, -0.02, -0.04)), V(xs + s * 0.02, 0.8, 1.3), 0.2, m.paintMain);
        // bisagra y bulones de la base
        b.box(0.12, 0.12, 0.16, m.castIron, base.clone().add(V(0, -0.02, -0.02)), undefined, 0.02);
        b.add(cylinderX(0.02, 0.16, 8), m.galvanized, base.clone().add(V(0, 0.02, -0.04)));
      }
      // cuchilla vertical de colza (1,2 m) al frente de la puntera, del lado interno
      if (L.verticalKnife) {
        const x = s * (L.shieldX - 0.07);
        const z = 2.2;
        const h = DDIM.verticalKnifeHeight;
        const y0 = 0.16;
        b.box(0.07, h, 0.09, m.paintMain, V(x, y0 + h / 2, z - 0.07), undefined, 0.012);
        b.box(0.016, h - 0.08, 0.05, m.steel, V(x, y0 + h / 2, z), undefined, 0.004);
        const nT = Math.round((h - 0.1) / 0.06);
        for (let i = 0; i < nT; i++) {
          const tooth = new THREE.ConeGeometry(0.028, 0.06, 4);
          tooth.rotateX(Math.PI / 2);
          tooth.scale(0.4, 1, 1);
          b.add(tooth, m.plastic, V(x, y0 + 0.08 + i * 0.06, z + 0.05));
        }
        for (let i = 0; i < 5; i++) b.box(0.1, 0.08, 0.1, m.paintAccent, V(x, y0 + 0.12 + i * ((h - 0.2) / 4), z - 0.05), undefined, 0.015);
        // caja de mando (motor hidráulico) abajo y zapata
        b.box(0.18, 0.4, 0.24, m.plastic, V(x - s * 0.03, y0 + 0.22, z - 0.3), undefined, 0.05);
        b.add(drumX(0.05, 0.16, 14, 0.008), m.castIron, V(x - s * 0.18, y0 + 0.3, z - 0.3));
        b.add(
          loftZ(
            [
              { z: z - 0.25, w: 0.16, h: 0.08, y: 0.08 },
              { z: z + 0.1, w: 0.12, h: 0.06, y: 0.07 },
              { z: z + 0.3, w: 0.02, h: 0.02, y: 0.06 },
            ],
            4,
            10,
          ),
          m.paintMain,
          V(x, 0, 0),
        );
      }
    }
    // palpador de altura (render "sensor de altura"): soporte galvanizado bajo la barra y una planchuela amarilla
    // larga y curva que avanza rozando el suelo y sube en la punta, con un buje en el extremo. La cantidad de
    // palpadores por ancho no está publicada (supuesto: 3)
    if (L.heightSensor) {
      for (const x of [-(half - 1.1), 0, half - 1.1]) {
        b.box(0.3, 0.035, 0.12, m.galvanized, V(x, 0.09, KNIFE_Z - 0.42), undefined, 0.008);
        b.box(0.08, 0.08, 0.08, m.castIron, V(x, 0.06, KNIFE_Z - 0.34), undefined, 0.01);
        const pts = [
          V(x, 0.05, KNIFE_Z - 0.34),
          V(x, 0.02, KNIFE_Z - 0.05),
          V(x, 0.02, KNIFE_Z + 0.3),
          V(x, 0.06, KNIFE_Z + 0.62),
          V(x, 0.15, KNIFE_Z + 0.88),
          V(x, 0.3, KNIFE_Z + 1.05),
        ];
        for (let i = 0; i < pts.length - 1; i++) this.plate(b, pts[i], pts[i + 1], 0.08, m.paintAccent);
        b.add(drumX(0.045, 0.1, seg(14, 8), 0.008), m.paintAccent, pts[pts.length - 1]);
      }
    }
  }

  /* ============================================================ flujo de cultivo */

  private buildCropFlow() {
    const L = this.L;
    // menos manojos con menos detalle (presupuesto de triángulos en celulares)
    const n = seg(Math.round(L.cutWidth * 30), 60);
    const g = this.track(cropBundleGeo());
    this.crop = new THREE.InstancedMesh(g, this.dm.crop, n);
    this.crop.castShadow = true;
    this.crop.frustumCulled = false;
    this.crop.visible = false;
    this.hdr.add(this.crop);
    // por manojo: x0, carril z, desfase, giro, total del recorrido
    const P = new Float32Array(n * 5);
    let seed = 12345;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const half = L.cutWidth / 2;
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      const x0 = s * (L.sideBeltInnerX + 0.15 + rnd() * (half - L.sideBeltInnerX - 0.35));
      const zl = BELT_Z0 + 0.25 + rnd() * (BELT_Z1 - BELT_Z0 - 0.45);
      const total = 0.5 + (Math.abs(x0) - 0.4) + (zl - 0.35);
      P[i * 5] = x0;
      P[i * 5 + 1] = zl;
      P[i * 5 + 2] = rnd() * total;
      P[i * 5 + 3] = (rnd() - 0.5) * 0.9;
      P[i * 5 + 4] = total;
    }
    this.cropP = P;
    this.updateCrop();
  }

  private updateCrop() {
    const c = this.crop;
    if (!c || !c.visible) return;
    const P = this.cropP;
    const n = P.length / 5;
    const drop = 0.5;
    for (let i = 0; i < n; i++) {
      const x0 = P[i * 5];
      const zl = P[i * 5 + 1];
      const total = P[i * 5 + 4];
      let d = (this.cropT + P[i * 5 + 2]) % total;
      if (d < 0) d += total;
      const s = x0 < 0 ? -1 : 1;
      const lat = Math.abs(x0) - 0.4;
      let x = x0;
      let y = 0;
      let z = zl;
      let sc = 1;
      let yaw = Math.PI / 2 + P[i * 5 + 3];
      let pitch = 0;
      if (d < drop) {
        // cae detrás de la barra sobre la lona
        const u = d / drop;
        z = BELT_Z1 + 0.05 + (zl - BELT_Z1 - 0.05) * u;
        // cae acostado (no parece espiga en pie entre los listones)
        y = beltY(z) + 0.03 + 0.08 * (1 - u);
        pitch = -0.1 * (1 - u);
        sc = Math.min(1, u * 3 + 0.2);
      } else if (d < drop + lat) {
        // viaja en la lona lateral hacia el centro
        const u = (d - drop) / lat;
        x = x0 - s * lat * u;
        y = beltY(z) + 0.03;
        yaw += u * 0.4 * s;
      } else {
        // pasa a la lona central y entra en la boca del preembocador
        const u = (d - drop - lat) / (zl - 0.35);
        x = s * 0.4 * (1 - u * 0.85);
        z = zl - (zl - 0.35) * u;
        y = beltY(Math.max(z, BELT_Z0)) + 0.03 + Math.max(0, (BELT_Z0 + 0.3 - z)) * 0.25;
        yaw = Math.PI / 2 + P[i * 5 + 3] * (1 - u) + 0.3 * s * (1 - u);
        sc = z < 0.55 ? Math.max(0, (z - 0.35) / 0.2) : 1;
      }
      this._e.set(pitch, yaw, 0, 'YXZ');
      this._q.setFromEuler(this._e);
      this._p.set(x, y, z);
      this._s.set(sc, sc, sc);
      this._m.compose(this._p, this._q, this._s);
      c.setMatrixAt(i, this._m);
    }
    this._s.set(1, 1, 1);
    c.instanceMatrix.needsUpdate = true;
  }

  /* ============================================================ carro de transporte */

  private buildTrailer() {
    const L = this.L;
    const m = this.mats;
    const t = this.trailer;
    t.name = 'trailer';
    this.root.add(t);
    const len = L.totalWidth;
    const deck = DDIM.trailerDeckY;
    const zF = len / 2 - 0.55;
    const zR = -len / 2 + 0.75;
    const track = DDIM.trailerTrack;
    const wR = 0.38;
    const b = this.batch(t);
    // largueros y travesaños (cuadrados)
    for (const s of [-1, 1]) b.box(0.14, 0.18, len - 0.3, m.paintMain, V(s * 0.55, deck - 0.2, 0), undefined, 0.02);
    for (let z = -len / 2 + 0.3; z <= len / 2 - 0.3; z += 1.6) b.box(1.24, 0.12, 0.12, m.paintMain, V(0, deck - 0.2, z), undefined, 0.015);
    // cunas: reciben el tubo inferior y la barra (con apoyo de goma)
    const cradles = [-len / 2 + 1.2, 0, len / 2 - 1.4];
    for (const z of cradles) {
      b.add(
        prismX(
          [
            [-1.3, deck - 0.12],
            [1.45, deck - 0.12],
            [1.45, deck + 0.0],
            [0.6, deck + 0.0],
            [-0.9, deck + 0.0],
            [-1.3, deck + 0.0],
          ],
          0.16,
          0.015,
        ),
        m.paintMain,
        V(0, 0, z),
        [0, Math.PI / 2, 0],
      );
      b.box(0.18, 0.03, 0.4, m.rubber, V(-1.1, deck + 0.015, z), undefined, 0.01);
      b.box(0.18, 0.03, 0.4, m.rubber, V(0.25, deck + 0.015, z), undefined, 0.01);
      b.box(0.1, 0.22, 0.1, m.paintAccent, V(-1.38, deck + 0.08, z), undefined, 0.02);
    }
    // eje trasero reforzado y avantrén (plato giratorio) adelante
    b.box(track + 0.1, 0.12, 0.14, m.paintMain, V(0, wR, zR), undefined, 0.02);
    for (const s of [-1, 1]) b.bar(V(s * 0.55, deck - 0.28, zR - 0.4), V(s * 0.7, wR + 0.05, zR), 0.05, m.paintMain, true);
    b.add(drumX(0.42, 0.06, 32, 0.01).rotateZ(Math.PI / 2), m.paintMain, V(0, deck - 0.33, zF));
    b.box(track + 0.1, 0.12, 0.14, m.paintMain, V(0, wR, zF), undefined, 0.02);
    b.box(1.0, 0.2, 0.5, m.paintMain, V(0, deck - 0.44, zF), undefined, 0.03);
    // lanza (en A) hasta el ojal
    const zT = len / 2 + 0.2 + DDIM.trailerTongue;
    b.bar(V(-0.45, wR + 0.06, zF + 0.1), V(0, 0.5, zT - 0.25), 0.05, m.paintMain, true);
    b.bar(V(0.45, wR + 0.06, zF + 0.1), V(0, 0.5, zT - 0.25), 0.05, m.paintMain, true);
    b.box(0.12, 0.08, 0.3, m.paintMain, V(0, 0.5, zT - 0.12), undefined, 0.02);
    b.add(ringX(0.05, 0.03, 0.04, 20).rotateZ(Math.PI / 2), m.paintMain, V(0, 0.5, zT - 0.02));
    // paragolpes trasero con luces reglamentarias y placa
    const zB = -len / 2 - 0.12;
    b.box(track + 0.2, 0.12, 0.1, m.paintMain, V(0, 0.55, zB), undefined, 0.02);
    for (const s of [-1, 1]) {
      b.bar(V(s * 0.55, deck - 0.28, -len / 2 + 0.15), V(s * 0.55, 0.6, zB), 0.04, m.paintMain, true);
      b.box(0.22, 0.12, 0.05, m.lightRed, V(s * (track / 2 - 0.05), 0.58, zB - 0.06), undefined, 0.015);
      b.box(0.1, 0.12, 0.05, m.lightAmber, V(s * (track / 2 - 0.25), 0.58, zB - 0.06), undefined, 0.015);
      // luces de gálibo adelante
      b.box(0.08, 0.08, 0.05, m.lightAmber, V(s * 0.62, deck - 0.12, len / 2 - 0.1), undefined, 0.015);
    }
    b.box(0.34, 0.16, 0.02, m.rubber, V(0, 0.43, zB - 0.06), undefined, 0.006);
    b.flush();
    // ruedas duales: un grupo por eje con las 4 ruedas fusionadas por material (rueda con la distancia)
    const sides = { [1]: wheelSet(wR, 0.2, { rimR: wR * 0.58, outward: 1 }), [-1]: wheelSet(wR, 0.2, { rimR: wR * 0.58, outward: -1 }) };
    for (const z of [zF, zR]) {
      const g = this.group(t, V(0, wR, z), 'axle');
      const tires: THREE.BufferGeometry[] = [];
      const rims: THREE.BufferGeometry[] = [];
      for (const s of [-1, 1] as const)
        for (const dx of [-0.13, 0.13]) {
          const w = sides[s];
          const x = s * (track / 2) + dx;
          tires.push(w.tire.clone().translate(x, 0, 0), w.lugs.clone().translate(x, 0, 0));
          rims.push(w.rim.clone().translate(x, 0, 0), w.metal.clone().translate(x, 0, 0), w.dark.clone().translate(x, 0, 0));
        }
      for (const [list, mat] of [
        [tires, m.tire],
        [rims, m.rimGrey],
      ] as const) {
        const geo = this.track(mergeAll(list));
        list.forEach((x) => x.dispose());
        const mm = new THREE.Mesh(geo, mat);
        mm.castShadow = true;
        mm.receiveShadow = true;
        g.add(mm);
      }
      this.wheels.push({ obj: g, r: wR });
    }
    for (const w of Object.values(sides)) for (const x of Object.values(w)) (x as THREE.BufferGeometry).dispose();
    this.anchor('hitch', t, V(0, 0.5, zT));
  }

  /* ============================================================ anclas */

  private buildAnchors() {
    const L = this.L;
    const W = L.totalWidth;
    const half = L.cutWidth / 2;
    const cam = (name: string, pos: THREE.Vector3, target: THREE.Vector3) => {
      const a = this.anchor(name, this.hdr, pos);
      a.userData.target = target.clone();
      a.lookAt(target);
      return a;
    };
    cam('cam-overview', V(-W * 0.62, W * 0.32 + 1.5, W * 0.5 + 3), V(0, 0.6, 1.2));
    cam('cam-front', V(0, 1.8, W * 0.95 + 4), V(0, 0.6, 1.2));
    cam('cam-coupling', V(1.6, 1.7, -2.6), V(0, DRAPER_COUPLING.y, 0.2));
    cam('cam-belts', V(half * 0.55, 2.3, 3.6), V(half * 0.3, 0.2, 1.0));
    cam('cam-reel', V(-half - 1.4, 1.9, 4.0), V(-half + 0.6, DDIM.reelY, DDIM.reelZ));
    this.anchor('hs-reel', this.reelHub, V(-half * 0.5, BAT_R, 0));
    this.anchor('hs-belts', this.hdr, V(half * 0.45, beltY(1.1) + 0.05, 1.1));
    this.anchor('hs-cutter', this.hdr, V(half * 0.3, 0.1, KNIFE_Z + 0.08));
    this.anchor('hs-coupling', this.hdr, V(0, DRAPER_COUPLING.y, -0.02));
    this.anchor('hs-auger', this.hdr, V(0, AUGER.y + DDIM.augerDiameter / 2, AUGER.z));
    this.anchor('hs-wheels', this.hdr, L.gaugeWheels ? V(half - 0.42, DDIM.gaugeWheelDiameter, -0.6) : V(half - 0.42, LOW_TUBE.y, 0));
    this.anchor('hs-divider', this.hdr, V(L.shieldX, 0.3, 2.4));
  }

  /* ============================================================ pose, animación, caja */

  applyPose(t: number, _force?: boolean) {
    const L = this.L;
    // 0–0,3: el molinete baja; 0,3–1: el cabezal sube, gira 90° y apoya en su carro
    const lower = phase(t, 0, 0.3);
    this.reelLift.rotation.x = 0.13 * lower;
    this.updateLift();
    const u = phase(t, 0.3, 1);
    this.trailer.visible = t > 0.2;
    const deck = DDIM.trailerDeckY;
    const lift = Math.sin(u * Math.PI) * 0.7;
    this.hdr.rotation.set(0, (Math.PI / 2) * u, 0);
    this.hdr.position.set((-(TRANSPORT_BACK + transportFront(L)) / 2) * u, deck * u + lift, 0);
    // ruedas de apoyo: se pliegan hacia arriba antes de subir al carro
    const fold = phase(t, 0.05, 0.3) * 1.5;
    for (const g of this.gaugeFolds) g.rotation.x = fold;
    this.updateAirbags(fold);
    void L;
  }

  /** Encendido de la plataforma (molinete, lonas, sinfín, cuchilla, cardanes). */
  setWorking(on: boolean, speed = 1) {
    this.workingOn = on;
    this.speed = speed;
  }

  /** Flujo de cultivo: manojos que caen detrás de la barra y viajan por las lonas hasta la boca. */
  setCropFlow(on: boolean) {
    this.cropOn = on;
    if (this.crop) {
      this.crop.visible = on;
      if (on) this.updateCrop();
    }
  }

  protected animate(dt: number): boolean {
    // la escena Campo puede usar `working` del visor; el flujo de cultivo implica la plataforma en marcha
    const want = this.workingOn || this.working || this.cropOn;
    const target = want ? 1 : 0;
    if (this.run === target && !want) return false;
    const d = Math.min(dt, 0.05);
    this.run += Math.sign(target - this.run) * Math.min(Math.abs(target - this.run), d * 1.5);
    const k = this.run * this.speed;
    if (k <= 0) return this.run !== target;
    this.reelA += d * 2.2 * k;
    this.beltS += d * 1.6 * k;
    this.knifeT += d * 9 * k;
    this.spinA += d * 7 * k;
    this.knife.position.x = 0.038 * Math.sin(this.knifeT * Math.PI * 2 * 0.35);
    for (const a of this.augers) a.rotation.x = this.spinA * 0.7;
    this.updateReel();
    this.updateCleats();
    this.updateRollers();
    this.updateYokes();
    if (this.cropOn) {
      this.cropT += d * 1.6 * k;
      this.updateCrop();
    }
    return true;
  }

  box(transport: boolean): THREE.Box3 {
    const L = this.L;
    const b = new THREE.Box3();
    if (transport) {
      const d = L.transportDims;
      const w = Math.max(d.width, transportFront(L) - TRANSPORT_BACK + 0.05);
      b.min.set(-w / 2, 0, -L.totalWidth / 2 - 0.2);
      b.max.set(w / 2, d.height, L.totalWidth / 2 + 0.2 + DDIM.trailerTongue);
      return b;
    }
    const top = Math.max(DDIM.reelY + BAT_R + 0.2, L.verticalKnife ? 0.12 + DDIM.verticalKnifeHeight + 0.02 : 0, L.openerDivider ? 1.3 : 0);
    b.min.set(-L.totalWidth / 2, 0, L.gaugeWheels ? -0.62 - DDIM.gaugeWheelDiameter / 2 : -0.35);
    b.max.set(L.totalWidth / 2, top, L.openerDivider ? 3.1 : 2.85);
    return b;
  }

  override fieldShot(): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const w = this.L.totalWidth;
    return { pos: V(-(w * 0.45 + 3), 3.4, 2.8 + 5.5 + w * 0.25), target: V(w * 0.05, 0.6, 1.0) };
  }

  override dispose() {
    for (const im of [this.bats, this.tines, this.cleats, this.yokes, this.liftBarrels, this.liftRods, this.crop, this.rollers, this.airbags]) im?.dispose();
    super.dispose();
  }
}
