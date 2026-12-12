/**
 * Cosechadora genérica (sin marca) detrás del draper, con el acople visible: embocador con su cara frontal,
 * máscara del preembocador (5 variantes genéricas), cardán lateral, multiacople hidráulico y conector eléctrico.
 *
 * Coordenadas: metros; X lateral, Y arriba, Z adelante. La cara frontal del embocador queda en z = 0 (la cosechadora
 * ocupa z < 0), centrada en x = 0; y = 0 suelo. `root` se reposiciona en z al cambiar la altura de acople para que
 * la cara siga en z = 0 (el embocador pivotea en su eje superior).
 *
 * SUPUESTOS (no hay una cosechadora real detrás; ver combine-dims): largo 8,5 m (clase 5) → 9,5 m (clase 9–10),
 * rueda delantera Ø 1,80 → 2,05 m, trocha y alturas proporcionales. Sin logos ni combinación de colores de marca:
 * carrocería en el color neutro `paint`, detalles en grafito.
 */
import * as THREE from 'three';
import type { MaterialSet } from '../../three/materials';
import { cylinderX, cylinderZ, hexBolt, mergeAll, roundedBox, seg, setDetail, wheelSet } from '../seeder/parts';
import { MatBatch, V, bulgedRect, frontExtrude, hose, loft, louverGrille, planExtrude, rod, roundPoly, sideExtrude, type P2 } from './combine-geo';
import { MASK_IDS, MASK_T, buildMask, type MaskGeom, type MaskId } from './combine-mask';

export type { MaskId } from './combine-mask';
export { MASK_IDS } from './combine-mask';

export interface CombineSpec {
  /** clase 5..10 */
  cls: number;
  /** m, ancho de la boca del embocador */
  feederWidth: number;
  mask: MaskId;
  /** color de carrocería, hex */
  paint: string;
}

/** Medidas derivadas de la clase (todas S = supuesto de dibujo). */
export function combineDims(spec: CombineSpec) {
  const cls = Math.min(10, Math.max(5, spec.cls));
  const k = Math.min(1, (cls - 5) / 4);
  const k10 = cls >= 10 ? 1 : 0;
  const fw = Math.min(1.75, Math.max(1.0, spec.feederWidth));
  const Rf = (1.8 + 0.25 * k) / 2;
  const Wf = 0.66 + 0.14 * k + 0.04 * k10;
  const Rr = 0.68 + 0.1 * k;
  const Wr = 0.48 + 0.1 * k;
  const L = 8.5 + 1.0 * k + 0.1 * k10;
  const bodyHW = Math.max(fw / 2 + 0.14, 0.8 + 0.1 * k);
  const trackF = bodyHW + 0.12 + Wf / 2;
  const upperHW = trackF + Wf / 2 - 0.14;
  const trackR = trackF - 0.12;
  const hF = 0.8 + 0.06 * k; // alto exterior del embocador
  const fh = hF - 0.16; // alto de la boca
  const Lf = 2.3 + 0.15 * k; // largo del embocador (pivote → cara)
  const py = 2.0 + 0.08 * k; // altura del pivote superior
  // z del pivote: a la altura de acople por defecto la cara queda en z = 0 (root se corrige luego para otras alturas)
  const aNom = Math.asin(Math.min(0.98, (py - 0.62) / Math.hypot(Lf, hF / 2))) - Math.atan2(hF / 2, Lf);
  const zP = -(Lf * Math.cos(aNom) - (hF / 2) * Math.sin(aNom));
  const zA = zP - 0.5; // eje delantero
  const zRA = zA - (3.5 + 0.35 * k); // eje trasero
  const zE = -L + 0.05; // fin del esparcidor
  const yD = 2 * Rf + 0.1; // cubierta superior sobre las ruedas
  const yC0 = py + 0.5; // piso de la cabina
  const yC1 = yC0 + 1.5; // techo (abajo)
  const zCabF = zP + 0.62;
  const zCabR = zCabF - 1.8;
  const yT = 3.75 + 0.2 * k; // borde superior de la tolva
  const zTankF = zCabR - 0.1;
  const zTankR = zTankF - (2.3 + 0.3 * k);
  const zEngR = zTankR - (1.2 + 0.15 * k);
  const yE = yT - 0.28;
  return { cls, k, fw, Rf, Wf, Rr, Wr, L, bodyHW, trackF, upperHW, trackR, hF, fh, Lf, py, zP, zA, zRA, zE, yD, yC0, yC1, zCabF, zCabR, yT, zTankF, zTankR, zEngR, yE };
}
export type CombineDims = ReturnType<typeof combineDims>;

const DEFAULT_COUPLING_Y = 0.62;

/** Máscara de agujeros redondos (chapa perforada) generada en memoria: sin canvas ni texturas externas. */
let perfTex: THREE.DataTexture | null = null;
function perforatedMap(): THREE.DataTexture {
  if (perfTex) return perfTex;
  const n = 16;
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(i + 0.5 - n / 2, j + 0.5 - n / 2);
      const v = d < n * 0.3 ? 0 : 255;
      data.set([v, v, v, 255], (j * n + i) * 4);
    }
  perfTex = new THREE.DataTexture(data, n, n);
  perfTex.wrapS = perfTex.wrapT = THREE.RepeatWrapping;
  perfTex.repeat.set(8, 3);
  perfTex.magFilter = THREE.LinearFilter;
  perfTex.needsUpdate = true;
  return perfTex;
}

/**
 * Suciedad y variación de tono procedurales (sin texturas): leve variación de tono por chapa, polvo y chorreaduras
 * en lo bajo (coordenadas del objeto, para que no "resbale" cuando la cosechadora avanza). Usa spNoise del parche
 * de pintura de materials.ts.
 */
const COMBINE_DIRT_GLSL = `#include <normal_fragment_maps>
float cbGrime = 0.0;
{
  // sólo polvo suave abajo (degradé por altura, con apenas variación de baja frecuencia):
  // nada de bandas ni manchas que parezcan camuflaje (auditoría V-013)
  vec3 q = vCbObj;
  float low = 1.0 - smoothstep(0.35, 1.9, q.y);
  float vary = 0.85 + 0.15 * spNoise(q * vec3(0.35, 0.8, 0.35));
  cbGrime = clamp(low * vary, 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.52, 0.46, 0.38), cbGrime * 0.45);
  roughnessFactor = mix(roughnessFactor, 0.85, cbGrime * 0.6);
}`;
const COMBINE_DIRT_LIGHT = `#include <lights_physical_fragment>
material.clearcoat *= 1.0 - cbGrime * 0.85;
`;

export class CombineModel {
  readonly root = new THREE.Group();
  /** máscara del preembocador: va en el mismo padre que `root`, en (0, alturaAcople, 0); la ubica `setCouplingHeight` */
  readonly mask = new THREE.Group();
  anchors: Record<string, THREE.Object3D> = {};
  readonly D: CombineDims;
  spec: CombineSpec;

  private mats: MaterialSet;
  private own: THREE.Material[] = [];
  private body: THREE.MeshPhysicalMaterial;
  private yellow: THREE.MeshPhysicalMaterial;
  private lens: THREE.MeshPhysicalMaterial;
  private screen: THREE.MeshStandardMaterial;
  /** blanco cálido (algunas chapas), gris medio (zócalos y chasis), calcos amarillos, chapa perforada, tapa de urea */
  private warm: THREE.MeshStandardMaterial;
  private chassis: THREE.MeshStandardMaterial;
  private decal: THREE.MeshStandardMaterial;
  private perf: THREE.MeshStandardMaterial;
  private urea: THREE.MeshStandardMaterial;
  private geos: THREE.BufferGeometry[] = [];
  private faceGeos: THREE.BufferGeometry[] = [];
  private maskGeos: THREE.BufferGeometry[] = [];
  private dynGeos: THREE.BufferGeometry[] = [];

  private feeder = new THREE.Group();
  private face = new THREE.Group();
  private dyn = new THREE.Group();
  private wheelsF = new THREE.Group();
  private wheelsR = new THREE.Group();
  private chain: THREE.InstancedMesh | null = null;
  private spreader: THREE.InstancedMesh | null = null;
  private screenDisc = new THREE.Group();
  private maskGeom: MaskGeom | null = null;
  private a0 = 0;
  private angle = 0;
  private couplingY = DEFAULT_COUPLING_Y;
  private lastDist = 0;
  private chainT = 0;
  private spin = 0;
  private detail: number;
  private get plain() {
    return this.detail < 0.5;
  }

  constructor(spec: CombineSpec, mats: MaterialSet, detail = 1) {
    this.spec = { ...spec };
    this.mats = mats;
    this.detail = detail;
    this.D = combineDims(spec);
    this.root.name = 'combine';
    this.mask.name = 'combine-mask';
    this.face.name = 'feeder-face';
    this.dyn.name = 'feeder-lift';
    const tb = mats.tractorBody;
    this.body = tb.clone();
    this.body.name = 'combineBody';
    const base = tb.onBeforeCompile;
    this.body.onBeforeCompile = (sh, r) => {
      base.call(tb, sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCbObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCbObj = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCbObj;').replace('#include <normal_fragment_maps>', COMBINE_DIRT_GLSL).replace('#include <lights_physical_fragment>', COMBINE_DIRT_LIGHT);
    };
    this.body.customProgramCacheKey = () => 'combine-body-dirt';
    this.body.color.set(spec.paint);
    this.body.clearcoat = 0.6;
    this.body.clearcoatRoughness = 0.2;
    this.body.roughness = 0.35;
    this.body.metalness = 0.1;
    this.yellow = new THREE.MeshPhysicalMaterial({ color: '#f0bc00', roughness: 0.42, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.3, side: THREE.DoubleSide, name: 'cardanGuard' });
    this.lens = new THREE.MeshPhysicalMaterial({ color: '#e9eef2', emissive: '#fff4dc', emissiveIntensity: 0.35, roughness: 0.05, metalness: 0.2, clearcoat: 1, name: 'lampLens' });
    this.screen = new THREE.MeshStandardMaterial({ color: '#0a141c', emissive: '#2a6b9c', emissiveIntensity: 0.55, roughness: 0.2, name: 'cabScreen' });
    const warmCol = new THREE.Color(spec.paint).lerp(new THREE.Color('#f1ebe0'), 0.55);
    this.warm = new THREE.MeshStandardMaterial({ color: warmCol, roughness: 0.42, metalness: 0.08, name: 'combineWarm' });
    this.chassis = new THREE.MeshStandardMaterial({ color: '#8b9095', roughness: 0.55, metalness: 0.25, name: 'combineChassis' });
    this.decal = new THREE.MeshStandardMaterial({ color: '#f3c41c', roughness: 0.4, metalness: 0, name: 'safetyDecal' });
    this.perf = new THREE.MeshStandardMaterial({ color: '#b9bec3', roughness: 0.45, metalness: 0.8, alphaMap: perforatedMap(), alphaTest: 0.5, side: THREE.DoubleSide, name: 'perforated' });
    this.urea = new THREE.MeshStandardMaterial({ color: '#1f5fae', roughness: 0.35, metalness: 0, name: 'ureaCap' });
    this.own.push(this.body, this.yellow, this.lens, this.screen, this.warm, this.chassis, this.decal, this.perf, this.urea);
    setDetail(detail);
    try {
      this.build();
      this.buildFeeder();
      this.buildWheels();
      this.buildMask();
      this.buildFace();
    } finally {
      setDetail(1);
    }
    this.setCouplingHeight(DEFAULT_COUPLING_Y);
  }

  private t = (g: THREE.BufferGeometry) => {
    this.geos.push(g);
  };
  private anchor(name: string, parent: THREE.Object3D, p: THREE.Vector3) {
    const o = new THREE.Object3D();
    o.name = name;
    o.position.copy(p);
    parent.add(o);
    this.anchors[name] = o;
    return o;
  }

  /* ------------------------------------------------------------------ cuerpo */

  private build() {
    const D = this.D;
    const m = this.mats;
    const dark = m.paintDark;
    const b = new MatBatch(this.t, this.plain);
    const { bodyHW, upperHW, yD, zP, zA, zRA, zE, py, hF } = D;

    // ---------- cuerpo inferior (trilla/separación) entre las ruedas: dos tonos (arriba carrocería, abajo grafito)
    const yLowF = py - hF - 0.1;
    const lower: P2[] = roundPoly(
      [
        [zP + 0.08, yD + 0.02],
        [zE + 0.75, yD + 0.02],
        [zE + 0.55, 1.1],
        [zRA - 0.55, 1.0],
        [zRA + 0.75, 1.0],
        [zA - 0.95, 0.55],
        [zA + 0.1, 0.55],
        [zP + 0.08, yLowF],
      ],
      [0.05, 0.08, 0.1, 0.12, 0.12, 0.12, 0.08, 0.05],
      3,
    );
    b.add(sideExtrude(lower, -bodyHW, bodyHW, 0.035), dark);
    // paneles laterales de carrocería (dos tonos) con puertas de inspección
    const yMid = 1.38;
    const panel: P2[] = roundPoly(
      [
        [zA - 0.55, yD - 0.06],
        [zRA - 0.2, yD - 0.06],
        [zRA - 0.2, yMid],
        [zA - 0.55, yMid],
      ],
      0.06,
      3,
    );
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -bodyHW - 0.03 : bodyHW - 0.005;
      b.add(sideExtrude(panel, x0, x0 + 0.035, 0.012), this.chassis);
      // juntas de puertas, bisagras y manijas
      const doors = 3;
      const zA0 = zA - 0.55;
      const zA1 = zRA - 0.2;
      for (let i = 1; i < doors; i++) {
        const z = zA0 + ((zA1 - zA0) * i) / doors;
        b.box(0.012, yD - yMid - 0.14, 0.012, dark, V(s * (bodyHW + 0.033), (yD + yMid) / 2 - 0.03, z), undefined, 0.003);
      }
      for (let i = 0; i < doors; i++) {
        const z = zA0 + ((zA1 - zA0) * (i + 0.85)) / doors;
        b.box(0.03, 0.12, 0.035, dark, V(s * (bodyHW + 0.04), (yD + yMid) / 2, z), undefined, 0.008);
        const zh = zA0 + ((zA1 - zA0) * (i + 0.08)) / doors;
        for (const y of [yMid + 0.12, yD - 0.2]) b.add(cylinderX(0.016, 0.03, seg(8, 4)).rotateZ(Math.PI / 2), m.steel, V(s * (bodyHW + 0.04), y, zh));
      }
      // zócalo con nervaduras (grafito) bajo los paneles
      for (let i = 0; i < 6; i++) {
        const z = zA - 0.7 - i * ((zA - zRA - 0.4) / 6);
        b.box(0.03, 0.42, 0.04, dark, V(s * (bodyHW + 0.015), yMid - 0.24, z), undefined, 0.006);
      }
    }

    // ---------- carcasas del eje delantero y mandos finales
    for (const s of [-1, 1]) {
      const xi = bodyHW;
      const xo = D.trackF - D.Wf / 2 - 0.06;
      b.add(cylinderX(0.17, xo - xi + 0.05, seg(20, 8)), dark, V(s * (xi + xo) / 2, D.Rf, zA));
      const fd = new THREE.CylinderGeometry(0.36, 0.4, 0.2, seg(28, 10));
      fd.rotateZ(Math.PI / 2);
      b.add(fd, this.chassis, V(s * (xo - 0.06), D.Rf, zA));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        b.add(hexBolt(0.014, 0.02).rotateZ(Math.PI / 2), m.steel, V(s * (xo + 0.04), D.Rf + Math.cos(a) * 0.33, zA + Math.sin(a) * 0.33));
      }
      // guardabarros delantero (chapa curva sobre la cubierta, de atrás hacia arriba)
      const fen = new THREE.CylinderGeometry(D.Rf + 0.09, D.Rf + 0.09, D.Wf + 0.16, seg(28, 10), 1, true, Math.PI * 0.18, Math.PI * 0.62);
      for (const e of [-1, 1]) {
        const lip = new THREE.TorusGeometry(D.Rf + 0.09, 0.02, seg(6, 3), seg(28, 10), Math.PI * 0.62);
        lip.rotateZ(Math.PI * 0.2); // arco de 0,2π a 0,82π en el plano YZ tras girar en Y: mismo tramo que la chapa
        lip.rotateY(Math.PI / 2);
        b.add(lip, this.chassis, V(s * D.trackF + e * (D.Wf / 2 + 0.08), D.Rf, zA));
      }
      // soporte del guardabarros al chasis
      b.box(0.06, 0.5, 0.08, this.chassis, V(s * (D.trackF - D.Wf / 2 - 0.02), D.Rf + D.Rf * 0.75, zA - D.Rf * 0.55), [0.6, 0, 0], 0.01);
      fen.rotateZ(Math.PI / 2);
      b.add(fen, this.chassis, V(s * D.trackF, D.Rf, zA));
    }

    // ---------- cubierta superior ensanchada sobre las ruedas (bajo tolva y motor) con borde biselado
    const zDeckF = D.zCabR + 0.15;
    const deck: P2[] = roundPoly(
      [
        [-upperHW, zDeckF],
        [upperHW, zDeckF],
        [upperHW, D.zEngR - 0.05],
        [-upperHW, D.zEngR - 0.05],
      ],
      0.1,
      3,
    );
    void deck;
    // faldón de grafito bajo la cubierta, sobre las ruedas
    b.add(planExtrude(roundPoly([[-upperHW + 0.04, zDeckF - 0.02], [upperHW - 0.04, zDeckF - 0.02], [upperHW - 0.04, D.zEngR - 0.02], [-upperHW + 0.04, D.zEngR - 0.02]], 0.08, 2), yD - 0.26, yD - 0.13, 0.02), dark);
    // soporte delantero de la cabina (caja bajo el piso, carrocería)
    const cabBase: P2[] = roundPoly(
      [
        [zP + 0.05, D.yC0 + 0.04],
        [D.zCabR - 0.05, D.yC0 + 0.04],
        [D.zCabR - 0.05, yD - 0.1],
        [zP + 0.05, py + 0.06],
      ],
      [0.04, 0.04, 0.02, 0.05],
      3,
    );
    b.add(sideExtrude(cabBase, -0.96, 0.96, 0.03), this.warm);
    // parrilla frontal bajo la cabina (rejilla de admisión del aire acondicionado) y faros de ruta
    b.add(louverGrille(0.3, 1.0, 0.05, 0.05, 1, 0.9).rotateY(Math.PI / 2), dark, V(0, D.yC0 - 0.22, zP + 0.1));
    for (const s of [-1, 1]) {
      b.box(0.3, 0.13, 0.06, dark, V(s * 0.58, D.yC0 - 0.2, zP + 0.1), undefined, 0.02);
      b.box(0.26, 0.09, 0.02, this.lens, V(s * 0.58, D.yC0 - 0.2, zP + 0.135), undefined, 0.008);
    }

    this.buildCab(b);
    this.buildTank(b);
    this.buildEngine(b);
    this.buildRear(b);
    this.buildPlatform(b);
    this.buildRearAxle(b);
    for (const mesh of b.flush(this.root)) mesh.name = `combine-${(mesh.material as THREE.Material).name || 'mat'}`;

    // rejilla rotativa del radiador (gira al trabajar)
    this.screenDisc.position.set(-(D.upperHW + 0.06), (yD + D.yE) / 2 - 0.02, D.zTankR - 0.78);
    this.root.add(this.screenDisc);
    const sd = new MatBatch(this.t, this.plain);
    const r = Math.min(0.5, (D.yE - yD) / 2 - 0.08);
    const ring = new THREE.TorusGeometry(r, 0.03, seg(8, 4), seg(40, 14));
    ring.rotateY(Math.PI / 2);
    sd.add(ring, m.galvanized);
    const mesh = new THREE.CircleGeometry(r, seg(40, 14));
    mesh.rotateY(-Math.PI / 2);
    sd.add(mesh, m.galvanized, V(0.01, 0, 0));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      sd.add(rod(V(-0.02, 0, 0), V(-0.02, Math.cos(a) * r, Math.sin(a) * r), 0.012, 6), m.galvanized);
    }
    sd.add(cylinderX(0.06, 0.08, seg(14, 6)), m.galvanized, V(-0.03, 0, 0));
    sd.flush(this.screenDisc);
    this.screenMesh = this.screenDisc.children[0] as THREE.Mesh;
    // el disco gira: un solo material (galvanizado), una sola malla
  }
  private screenMesh: THREE.Mesh | null = null;

  private buildCab(b: MatBatch) {
    const D = this.D;
    const m = this.mats;
    const dark = m.paintDark;
    const hw = 0.9;
    const zF = D.zCabF;
    const zR = D.zCabR;
    const y0 = D.yC0;
    const y1 = D.yC1;
    const nB = 12;
    const bot = bulgedRect(hw, zR + 0.04, zF - 0.06, 0.18, 0.1, nB);
    const top = bulgedRect(hw - 0.03, zR + 0.04, zF + 0.12, 0.26, 0.1, nB);
    // vidrios (loft con normales suaves: reflejo curvo en el frente)
    b.add(loft(bot, top, y0 + 0.05, y1 - 0.02), m.glass);
    // marco: banda inferior de goma y parantes
    b.add(planExtrude(bulgedRect(hw + 0.02, zR + 0.02, zF - 0.05, 0.1, 0.1, nB), y0 - 0.02, y0 + 0.07, 0.015), dark);
    const nP = bot.length;
    // índices de las esquinas: 2 (trasera derecha), 3 (frente derecho), 3+nB+? → buscamos por posición
    const pillarAt = (i: number) => {
      const p0 = bot[i];
      const p1 = top[i];
      b.rod(V(p0[0], y0 + 0.05, p0[1]), V(p1[0], y1 - 0.02, p1[1]), 0.032, dark, 8);
    };
    // A (frente, donde arranca el arco), B (al medio de los laterales) y C (traseros)
    pillarAt(3);
    pillarAt(nP - 2);
    pillarAt(0);
    pillarAt(1);
    for (const s of [-1, 1]) {
      const z = (zF + zR) / 2 - 0.15;
      b.rod(V(s * hw, y0 + 0.05, z), V(s * (hw - 0.03), y1 - 0.02, z + 0.02), 0.022, dark, 8);
      // manija de la puerta (lado izquierdo) y bisagras
      if (s < 0) {
        b.box(0.03, 0.22, 0.03, m.chrome, V(-hw - 0.02, y0 + 0.95, z + 0.12), undefined, 0.01);
      }
    }
    // techo: dos capas biseladas con alero al frente, luces de trabajo y baliza
    const roof = bulgedRect(hw + 0.12, zR - 0.06, zF + 0.36, 0.2, 0.22, nB);
    b.add(planExtrude(roof, y1 - 0.03, y1 + 0.11, 0.045), this.body);
    b.add(planExtrude(bulgedRect(hw - 0.05, zR + 0.15, zF - 0.1, 0.06, 0.2, nB), y1 + 0.1, y1 + 0.19, 0.035), this.warm);
    // faros redondos sobre el techo (esquinas delanteras y traseras) y antena GPS de cúpula chata
    for (const sx of [-1, 1])
      for (const [zz, dir] of [[zF + 0.05, 1], [zR + 0.12, -1]] as const) {
        const px = sx * (hw - 0.12);
        b.add(new THREE.CylinderGeometry(0.02, 0.025, 0.08, seg(8, 4)), dark, V(px, y1 + 0.23, zz));
        b.add(cylinderZ(0.075, 0.1, seg(16, 6)), dark, V(px, y1 + 0.31, zz));
        b.add(cylinderZ(0.065, 0.012, seg(16, 6)), this.lens, V(px, y1 + 0.31, zz + dir * 0.055));
      }
    b.add(new THREE.CylinderGeometry(0.13, 0.14, 0.03, seg(20, 8)), m.plastic, V(0.15, y1 + 0.205, (zF + zR) / 2 - 0.1));
    b.add(new THREE.SphereGeometry(0.13, seg(20, 8), seg(6, 3), 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1), m.plastic, V(0.15, y1 + 0.22, (zF + zR) / 2 - 0.1));
    b.add(planExtrude(bulgedRect(hw + 0.08, zR - 0.02, zF + 0.32, 0.2, 0.2, nB), y1 - 0.07, y1 - 0.02, 0.01), dark);
    for (let i = 0; i < 6; i++) {
      const x = -0.72 + (i * 1.44) / 5;
      const zz = zF + 0.38 + 0.2 * (1 - (x / (hw + 0.12)) ** 2) - 0.03;
      b.box(0.17, 0.09, 0.07, dark, V(x, y1 + 0.04, zz - 0.02), undefined, 0.015);
      b.box(0.15, 0.07, 0.01, this.lens, V(x, y1 + 0.04, zz + 0.016), undefined, 0.004);
    }
    // luces traseras del techo y baliza ámbar
    for (const s of [-1, 1]) {
      b.box(0.16, 0.08, 0.06, dark, V(s * 0.6, y1 + 0.04, zR - 0.08), undefined, 0.015);
      b.box(0.14, 0.06, 0.01, this.lens, V(s * 0.6, y1 + 0.04, zR - 0.115), undefined, 0.004);
    }
    b.add(new THREE.CylinderGeometry(0.075, 0.085, 0.05, seg(18, 8)), dark, V(-0.55, y1 + 0.215, zR + 0.25));
    b.add(new THREE.CylinderGeometry(0.06, 0.07, 0.14, seg(18, 8)), m.lightAmber, V(-0.55, y1 + 0.31, zR + 0.25));
    b.add(new THREE.SphereGeometry(0.06, seg(18, 8), seg(8, 4), 0, Math.PI * 2, 0, Math.PI / 2), m.lightAmber, V(-0.55, y1 + 0.38, zR + 0.25));
    // espejos: rótulas en los brazos y espejo gran angular debajo del principal
    for (const s of [-1, 1]) {
      b.add(new THREE.SphereGeometry(0.03, seg(10, 5), seg(6, 3)), dark, V(s * (hw + 0.68), y1 - 0.02, zF + 0.2));
      b.box(0.07, 0.2, 0.2, m.plastic, V(s * (hw + 0.74), y1 - 0.55, zF + 0.2), [0, s * 0.35, 0], 0.03);
      b.box(0.012, 0.17, 0.17, m.chrome, V(s * (hw + 0.705), y1 - 0.55, zF + 0.19), [0, s * 0.35, 0], 0.004);
      b.rod(V(s * (hw + 0.72), y1 - 0.42, zF + 0.2), V(s * (hw + 0.72), y1 - 0.45, zF + 0.2), 0.012, dark, 6);
    }
    // espejos: brazos desde los parantes A
    for (const s of [-1, 1]) {
      const a = V(s * (hw - 0.02), y1 - 0.12, zF + 0.02);
      const c = V(s * (hw + 0.68), y1 - 0.02, zF + 0.2);
      b.rod(a, c, 0.018, dark, 8);
      b.rod(V(s * (hw - 0.02), y0 + 0.9, zF - 0.02), V(s * (hw + 0.66), y1 - 0.25, zF + 0.18), 0.014, dark, 8);
      b.box(0.08, 0.44, 0.24, m.plastic, V(s * (hw + 0.72), y1 - 0.2, zF + 0.18), [0, s * 0.25, 0], 0.03);
      b.box(0.012, 0.4, 0.2, m.chrome, V(s * (hw + 0.68), y1 - 0.2, zF + 0.16), [0, s * 0.25, 0], 0.004);
      // luz de trabajo en el brazo del espejo
      b.box(0.1, 0.07, 0.08, dark, V(s * (hw + 0.3), y1 - 0.03, zF + 0.13), undefined, 0.012);
      b.box(0.09, 0.055, 0.01, this.lens, V(s * (hw + 0.3), y1 - 0.03, zF + 0.17), undefined, 0.004);
    }
    // limpiaparabrisas
    b.rod(V(-0.15, y0 + 0.2, zF + 0.06), V(-0.35, y0 + 1.05, zF + 0.13), 0.008, dark, 5);
    // ---------- interior oscuro: piso, asiento, columna y volante, consola, monitor, tablero trasero
    const pl = m.plastic;
    b.box(1.5, 0.04, 1.6, pl, V(0, y0 + 0.06, (zF + zR) / 2), undefined, 0.01);
    const zs = zR + 0.62;
    b.box(0.52, 0.13, 0.5, pl, V(0, y0 + 0.5, zs), undefined, 0.06);
    b.box(0.5, 0.64, 0.14, pl, V(0, y0 + 0.88, zs - 0.27), [-0.15, 0, 0], 0.06);
    for (const sx of [-1, 1]) b.box(0.07, 0.07, 0.36, pl, V(sx * 0.3, y0 + 0.68, zs + 0.02), undefined, 0.03);
    b.box(0.32, 0.16, 0.08, pl, V(0, y0 + 1.27, zs - 0.33), [-0.15, 0, 0], 0.04);
    b.box(0.3, 0.32, 0.3, dark, V(0, y0 + 0.27, zs), undefined, 0.03);
    // consola derecha con palanca multifunción
    b.box(0.2, 0.16, 0.7, pl, V(0.38, y0 + 0.62, zs + 0.1), undefined, 0.03);
    b.box(0.2, 0.5, 0.5, pl, V(0.42, y0 + 0.32, zs + 0.05), undefined, 0.03);
    b.add(new THREE.SphereGeometry(0.05, seg(12, 6), seg(8, 4)), dark, V(0.38, y0 + 0.78, zs + 0.38));
    b.rod(V(0.38, y0 + 0.7, zs + 0.38), V(0.38, y0 + 0.77, zs + 0.38), 0.02, dark, 6);
    // columna de dirección y volante
    const colA = V(0, y0 + 0.1, zF - 0.28);
    const colB = V(0, y0 + 0.85, zF - 0.55);
    b.rod(colA, colB, 0.035, pl, 10);
    b.box(0.22, 0.12, 0.1, pl, V(0, y0 + 0.8, zF - 0.5), [-0.6, 0, 0], 0.03);
    const wheel = new THREE.TorusGeometry(0.19, 0.018, seg(8, 4), seg(28, 10));
    wheel.rotateX(Math.PI / 2 - 0.55);
    b.add(wheel, pl, V(0, y0 + 0.92, zF - 0.6));
    b.rod(V(-0.18, y0 + 0.92, zF - 0.6), V(0.18, y0 + 0.92, zF - 0.6), 0.012, pl, 5);
    // monitor en el parante derecho
    b.box(0.3, 0.24, 0.05, pl, V(0.55, y0 + 1.15, zF - 0.4), [-0.2, -0.5, 0], 0.02);
    b.box(0.26, 0.19, 0.01, this.screen, V(0.54, y0 + 1.155, zF - 0.37), [-0.2, -0.5, 0], 0.003);
    b.rod(V(0.68, y0 + 1.0, zF - 0.25), V(0.58, y0 + 1.1, zF - 0.38), 0.015, pl, 6);
    // panel trasero/techo interior
    b.box(1.45, 0.08, 1.5, pl, V(0, y1 - 0.07, (zF + zR) / 2 + 0.05), undefined, 0.02);
    b.box(1.45, 0.4, 0.2, pl, V(0, y0 + 0.3, zR + 0.15), undefined, 0.03);
    // ancla de cámara: ojos del operador
    this.anchor('cam-cab', this.root, V(0, y0 + 1.42, zs - 0.05));
  }

  private buildTank(b: MatBatch) {
    const D = this.D;
    const m = this.mats;
    const dark = m.paintDark;
    const tw = D.upperHW - 0.03;
    const y0 = D.yD - 0.14;
    const yT = D.yT;
    const len = D.zTankF - D.zTankR;
    // tolva: volumen con aristas de radio grande (sin cajas)
    b.add(roundedBox(2 * tw, yT - y0, len, 0.28, 5), this.body, V(0, (yT + y0) / 2, (D.zTankF + D.zTankR) / 2));
    // paneles laterales en relieve (juntas entre chapas), pliegue horizontal y bulones de las chapas
    const nP = 3;
    const pz0 = D.zTankR + 0.3;
    const pz1 = D.zTankF - 0.3;
    const pw = (pz1 - pz0 - 0.04 * (nP - 1)) / nP;
    const py0 = y0 + 0.32;
    const py1 = yT - 0.72;
    for (const sx of [-1, 1]) {
      for (let i = 0; i < nP; i++) {
        const zc = pz0 + pw / 2 + i * (pw + 0.04);
        b.box(0.024, py1 - py0, pw, i === 1 ? this.warm : this.body, V(sx * (tw + 0.008), (py0 + py1) / 2, zc), undefined, 0.012);
        // junta entre chapas: bisel oscuro
        if (i < nP - 1) b.box(0.018, py1 - py0 + 0.04, 0.03, dark, V(sx * (tw + 0.004), (py0 + py1) / 2, zc + pw / 2 + 0.02), undefined, 0.004);
        for (const yy of [py0 + 0.06, py1 - 0.06]) for (const zz of [zc - pw / 2 + 0.07, zc + pw / 2 - 0.07]) b.add(hexBolt(0.012, 0.012).rotateZ(Math.PI / 2), m.galvanized, V(sx * (tw + 0.024), yy, zz));
        // manija de la tapa
        if (i === 0) {
          const hx = sx * (tw + 0.05);
          b.rod(V(hx, py0 + 0.55, zc + pw / 2 - 0.12), V(hx, py0 + 0.55, zc + pw / 2 - 0.3), 0.012, m.chrome, 6);
          for (const zz of [zc + pw / 2 - 0.12, zc + pw / 2 - 0.3]) b.rod(V(sx * (tw + 0.02), py0 + 0.55, zz), V(hx, py0 + 0.55, zz), 0.01, m.chrome, 6);
        }
      }
      // juntas horizontales arriba y abajo de los paneles
      for (const yy of [py0 - 0.02, py1 + 0.02]) b.box(0.018, 0.025, pz1 - pz0 + 0.02, dark, V(sx * (tw + 0.004), yy, (pz0 + pz1) / 2), undefined, 0.004);
      // calcos de seguridad genéricos (amarillo, sin texto) con franja superior oscura
      for (const [zz, yy, w2, h2] of [[pz1 - 0.35, py1 - 0.25, 0.22, 0.3], [pz0 + 0.3, py0 + 0.35, 0.18, 0.24]] as const) {
        b.box(0.004, h2, w2, this.decal, V(sx * (tw + 0.022), yy, zz), undefined, 0.001);
        b.box(0.005, h2 * 0.18, w2, dark, V(sx * (tw + 0.023), yy + h2 * 0.41, zz), undefined, 0.001);
      }
      // pliegue: chapa doblada que corre a lo largo de tolva y motor (atrapa la luz)
      b.box(0.05, 0.05, D.zTankF - D.zEngR - 0.55, this.body, V(sx * (tw + 0.012), yT - 0.56, (D.zTankF + D.zEngR) / 2), [0, 0, sx * 0.6], 0.012);
      b.box(0.02, 0.035, D.zTankF - D.zEngR - 0.55, dark, V(sx * (tw + 0.006), y0 + 0.2, (D.zTankF + D.zEngR) / 2), undefined, 0.006);
    }
    // luces de trabajo en las esquinas delanteras de la tolva
    for (const sx of [-1, 1]) {
      b.box(0.16, 0.11, 0.09, dark, V(sx * (tw - 0.22), yT - 0.1, D.zTankF + 0.05), undefined, 0.015);
      b.box(0.14, 0.09, 0.012, this.lens, V(sx * (tw - 0.22), yT - 0.1, D.zTankF + 0.1), undefined, 0.004);
    }
    // ventanillas de inspección en el frente de la tolva (se ven desde la cabina)
    for (const s of [-1, 1]) {
      b.box(0.34, 0.24, 0.02, dark, V(s * 0.42, yT - 0.5, D.zTankF + 0.005), undefined, 0.02);
      b.box(0.3, 0.2, 0.012, m.glass, V(s * 0.42, yT - 0.5, D.zTankF + 0.014), undefined, 0.01);
    }
    // extensiones rebatibles (grafito) inclinadas hacia afuera, bien visibles sobre el techo; tapa interior oscura
    const ext = 0.46;
    const ang = 0.55;
    const lz = len - 0.4;
    const zc = (D.zTankF + D.zTankR) / 2;
    const xw = tw - 0.22;
    b.box(2 * xw, 0.02, lz - 0.05, dark, V(0, yT + 0.005, zc), undefined, 0.006);
    for (const s of [-1, 1]) {
      b.box(0.025, ext, lz, this.chassis, V(s * (xw + Math.sin(ang) * ext * 0.5), yT + Math.cos(ang) * ext * 0.5, zc), [0, 0, -s * ang], 0.008);
      // borde rebatible: caño a lo largo del canto superior
      b.add(cylinderZ(0.03, lz + 0.04, seg(10, 5)), m.steel, V(s * (xw + Math.sin(ang) * ext), yT + Math.cos(ang) * ext, zc));
      b.box(2 * xw + 0.12, ext * 0.85, 0.025, this.chassis, V(0, yT + Math.cos(ang) * ext * 0.42, zc + s * (lz / 2 + Math.sin(ang) * ext * 0.42)), [s * ang, 0, 0], 0.008);
      b.add(cylinderX(0.03, 2 * xw + 0.16, seg(10, 5)), m.steel, V(0, yT + Math.cos(ang) * ext * 0.85, zc + s * (lz / 2 + Math.sin(ang) * ext * 0.85)));
      // nervios y bisagras de las extensiones laterales
      for (let i = 0; i < 5; i++) {
        const z = zc - lz / 2 + 0.25 + i * ((lz - 0.5) / 4);
        b.box(0.035, ext * 0.92, 0.035, dark, V(s * (xw + Math.sin(ang) * ext * 0.5 + 0.02), yT + Math.cos(ang) * ext * 0.46, z), [0, 0, -s * ang], 0.008);
        b.add(cylinderZ(0.025, 0.14, seg(10, 5)), m.steel, V(s * xw, yT + 0.02, z));
      }
    }
    // escalera trasera derecha hasta la tolva
    const xl = tw + 0.08;
    for (let i = 0; i < 6; i++) b.box(0.05, 0.03, 0.4, m.galvanized, V(xl, D.yD + 0.3 + i * 0.22, D.zTankR + 0.35), undefined, 0.008);
    for (const t of [-1, 1]) b.rod(V(xl, D.yD + 0.15, D.zTankR + 0.35 + t * 0.21), V(xl, yT + 0.1, D.zTankR + 0.35 + t * 0.21), 0.018, m.galvanized, 8);
    // ---------- sinfín de descarga (Ø 0,35 m) plegado a lo largo del costado izquierdo, apoyado en la cola
    const xa = -(tw + 0.24);
    const ya = yT - 0.28;
    const zt = D.zTankF - 0.32;
    const zEnd = D.zEngR - 0.15;
    const ra = 0.175;
    b.add(new THREE.CylinderGeometry(ra + 0.01, ra + 0.01, ya - 0.42 - (D.yD - 0.2), seg(24, 10)), this.body, V(xa, (ya - 0.42 + D.yD - 0.2) / 2, zt));
    b.add(new THREE.CylinderGeometry(ra + 0.07, ra + 0.09, 0.2, seg(24, 10)), dark, V(xa, D.yD - 0.15, zt));
    b.add(new THREE.TorusGeometry(ra + 0.03, 0.025, seg(8, 4), seg(24, 10)).rotateX(Math.PI / 2), dark, V(xa, ya - 0.5, zt));
    const elbow = new THREE.CatmullRomCurve3([V(xa, ya - 0.42, zt), V(xa, ya - 0.18, zt - 0.02), V(xa, ya - 0.02, zt - 0.18), V(xa, ya, zt - 0.42)]);
    b.add(new THREE.TubeGeometry(elbow, seg(14, 6), ra, seg(24, 10), false), this.body);
    const z0 = zt - 0.42;
    b.add(cylinderZ(ra, z0 - zEnd, seg(24, 10)), this.body, V(xa, ya, (z0 + zEnd) / 2));
    for (let i = 0; i < 4; i++) b.add(cylinderZ(ra + 0.02, 0.05, seg(24, 10)), dark, V(xa, ya, z0 - 0.02 - i * ((z0 - zEnd - 0.6) / 3)));
    // pico de descarga en la punta trasera (grafito), mirando abajo
    b.add(new THREE.SphereGeometry(ra + 0.005, seg(20, 8), seg(10, 5), 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), dark, V(xa, ya, zEnd));
    b.add(new THREE.CylinderGeometry(ra - 0.02, ra + 0.02, 0.32, seg(20, 8)), dark, V(xa, ya - 0.2, zEnd - 0.06));
    // cuna de apoyo en la cola y brazo intermedio
    const zc2 = zEnd + 0.45;
    b.box(0.42, 0.06, 0.18, dark, V(xa + 0.02, ya - ra - 0.04, zc2), undefined, 0.015);
    for (const t of [-1, 1]) b.box(0.04, 0.2, 0.16, dark, V(xa + t * 0.2, ya - ra + 0.04, zc2), undefined, 0.01);
    b.rod(V(xa + 0.1, ya - ra - 0.06, zc2), V(-tw + 0.05, D.yE - 0.55, zc2), 0.04, dark, 8);
    b.rod(V(xa + 0.1, ya - ra - 0.06, zc2 + 0.05), V(-tw + 0.05, D.yE - 0.95, zc2 + 0.4), 0.03, dark, 8);
  }

  private buildEngine(b: MatBatch) {
    const D = this.D;
    const m = this.mats;
    const dark = m.paintDark;
    const ew = D.upperHW - 0.03;
    const y0 = D.yD - 0.14;
    const yE = D.yE;
    b.add(roundedBox(2 * ew, yE - y0, D.zTankR - D.zEngR + 0.3, 0.24, 5), this.body, V(0, (yE + y0) / 2, (D.zTankR + D.zEngR - 0.3) / 2));
    // capó trasero que cae en pendiente hacia la cola, con aristas de radio grande
    const hood: P2[] = roundPoly(
      [
        [D.zEngR + 0.2, yE - 0.03],
        [D.zEngR + 0.2, D.yD - 0.35],
        [D.zE + 0.9, 1.5],
        [D.zE + 0.62, 1.95],
      ],
      [0.05, 0.12, 0.15, 0.32],
      6,
    );
    b.add(sideExtrude(hood, -ew + 0.04, ew - 0.04, 0.16, [], 4), this.body);
    // rejilla de salida de aire sobre la pendiente y luces de cola
    const slope = Math.atan2(yE - 0.03 - 1.95, D.zEngR + 0.2 - (D.zE + 0.62));
    const gzc = (D.zEngR + D.zE) / 2 + 0.3;
    const gyc = 1.95 + ((gzc - (D.zE + 0.62)) / (D.zEngR + 0.2 - (D.zE + 0.62))) * (yE - 0.03 - 1.95);
    b.box(2 * ew - 0.9, 0.025, 0.62, dark, V(0, gyc + 0.01, gzc), [-slope, 0, 0], 0.02);
    for (let i = 0; i < 9; i++) {
      const u = -0.27 + i * 0.0675;
      b.box(2 * ew - 1.0, 0.03, 0.022, m.steel, V(0, gyc + 0.035 + u * Math.sin(slope), gzc + u * Math.cos(slope)), [-slope + 0.5, 0, 0], 0.004);
    }
    for (const s of [-1, 1]) {
      const z = D.zE + 0.62;
      b.box(0.24, 0.32, 0.08, dark, V(s * (ew - 0.3), 1.8, z - 0.02), undefined, 0.025);
      b.box(0.18, 0.12, 0.012, m.lightRed, V(s * (ew - 0.3), 1.86, z - 0.065), undefined, 0.004);
      b.box(0.18, 0.1, 0.012, m.lightAmber, V(s * (ew - 0.3), 1.72, z - 0.065), undefined, 0.004);
    }
    // rejillas de lamas a ambos lados del compartimento del motor
    const gh = yE - y0 - 0.35;
    const gz = D.zTankR - D.zEngR - 0.5;
    const zc = (D.zTankR + D.zEngR) / 2;
    for (const s of [-1, 1]) {
      b.box(0.03, gh + 0.08, gz + 0.08, dark, V(s * (ew + 0.005), (y0 + yE) / 2 - 0.05, zc - (s < 0 ? 0.2 : 0)), undefined, 0.012);
      if (s > 0) b.add(louverGrille(gh, gz, 0.06, 0.055, 1, 0.7), dark, V(ew + 0.02, (y0 + yE) / 2 - 0.05, zc));
      // tapa de motor: rejilla superior
      b.add(louverGrille(gz * 0.9, 0.5, 0.05, 0.06, 1, 0.5).rotateZ(Math.PI / 2), dark, V(s * 0.42, yE + 0.01, zc));
    }
    // tapas laterales del motor: juntas, bisagras de piano arriba y cerraduras
    for (const s of [-1, 1]) {
      const x = s * (ew + 0.012);
      const zA0 = D.zEngR + 0.18;
      const zA1 = D.zTankR - 0.12;
      b.box(0.014, 0.022, zA1 - zA0, dark, V(x, yE - 0.12, (zA0 + zA1) / 2), undefined, 0.004);
      b.add(cylinderZ(0.016, zA1 - zA0 - 0.1, seg(8, 4)), m.steel, V(s * (ew + 0.022), yE - 0.1, (zA0 + zA1) / 2));
      for (const z of [zA0 + 0.1, zA1 - 0.1]) b.box(0.03, 0.09, 0.05, dark, V(s * (ew + 0.02), y0 + 0.32, z), undefined, 0.008);
      b.box(0.014, yE - y0 - 0.4, 0.022, dark, V(x, (yE + y0) / 2 + 0.02, zA0), undefined, 0.004);
    }
    // manijas de las tapas del motor y calco de advertencia (partes calientes / en movimiento)
    for (const s of [-1, 1]) {
      const zh = D.zEngR + 0.32;
      const hx = s * (ew + 0.06);
      b.rod(V(hx, y0 + 0.75, zh), V(hx, y0 + 0.95, zh), 0.012, m.chrome, 6);
      for (const yy of [y0 + 0.75, y0 + 0.95]) b.rod(V(s * (ew + 0.015), yy, zh), V(hx, yy, zh), 0.01, m.chrome, 6);
      b.box(0.004, 0.2, 0.16, this.decal, V(s * (ew + 0.02), yE - 0.32, D.zEngR + 0.32), undefined, 0.001);
      b.box(0.005, 0.035, 0.16, dark, V(s * (ew + 0.021), yE - 0.24, D.zEngR + 0.32), undefined, 0.001);
    }
    // pasarela de chapa antideslizante sobre el motor, entre los pasamanos
    b.add(planExtrude([[-ew + 0.25, D.zTankR - 0.2], [ew - 0.25, D.zTankR - 0.2], [ew - 0.25, D.zEngR + 0.3], [-ew + 0.25, D.zEngR + 0.3]], yE - 0.005, yE + 0.025, 0.008), m.galvanized);
    // marco de la rejilla rotativa (lado izquierdo) y conducto
    const r = Math.min(0.5, (yE - D.yD) / 2 - 0.08);
    const cy = (D.yD + yE) / 2 - 0.02;
    const cz = D.zTankR - 0.78;
    b.add(cylinderX(r + 0.07, 0.1, seg(40, 14)), dark, V(-(ew + 0.03), cy, cz));
    b.add(new THREE.TorusGeometry(r + 0.06, 0.025, seg(8, 4), seg(40, 14)).rotateY(Math.PI / 2), m.steel, V(-(ew + 0.08), cy, cz));
    // escape vertical y prefiltro de aire
    b.add(new THREE.CylinderGeometry(0.075, 0.075, 0.55, seg(16, 6)), dark, V(ew - 0.35, yE + 0.27, D.zEngR + 0.35));
    b.add(new THREE.CylinderGeometry(0.09, 0.075, 0.1, seg(16, 6)), m.steel, V(ew - 0.35, yE + 0.58, D.zEngR + 0.35));
    b.add(new THREE.CylinderGeometry(0.17, 0.17, 0.3, seg(20, 8)), dark, V(-ew + 0.45, yE + 0.15, D.zEngR + 0.5));
    b.add(new THREE.CylinderGeometry(0.19, 0.17, 0.08, seg(20, 8)), dark, V(-ew + 0.45, yE + 0.34, D.zEngR + 0.5));
    // pasamanos del techo del motor
    for (const s of [-1, 1]) b.rod(V(s * (ew - 0.05), yE + 0.02, D.zEngR + 0.2), V(s * (ew - 0.05), yE + 0.02, D.zTankR - 0.25), 0.016, m.galvanized, 6);
    // caja de baterías/herramientas (grafito) y escalones del lado derecho, detrás de la rueda delantera
    const zf0 = D.zA - D.Rf - 0.25;
    b.add(sideExtrude(roundPoly([[zf0, D.yD - 0.3], [zf0 - 0.9, D.yD - 0.3], [zf0 - 0.9, D.yD - 0.85], [zf0, D.yD - 0.85]], 0.05, 2), D.bodyHW, D.bodyHW + 0.32, 0.03), dark);
    for (let i = 0; i < 2; i++) b.box(0.3, 0.025, 0.22, m.galvanized, V(D.bodyHW + 0.2, 0.55 + i * 0.38, zf0 - 1.15), undefined, 0.005);
    // bocas de carga: combustible (tapa oscura con aro de acero) y urea (tapa azul), en un nicho de la caja
    const xc = D.bodyHW + 0.32;
    b.box(0.02, 0.24, 0.5, this.chassis, V(xc + 0.01, D.yD - 0.5, zf0 - 0.45), undefined, 0.01);
    for (const [zz, mat] of [[zf0 - 0.3, dark], [zf0 - 0.6, this.urea]] as const) {
      b.add(cylinderX(0.065, 0.03, seg(16, 6)), m.steel, V(xc + 0.035, D.yD - 0.5, zz));
      b.add(cylinderX(0.055, 0.05, seg(16, 6)), mat, V(xc + 0.06, D.yD - 0.5, zz));
      b.add(cylinderX(0.012, 0.03, seg(6, 3)).rotateY(0), mat, V(xc + 0.095, D.yD - 0.5, zz));
    }
    b.rod(V(D.bodyHW + 0.34, 0.45, zf0 - 1.03), V(D.bodyHW + 0.34, D.yD - 0.3, zf0 - 1.03), 0.016, m.galvanized, 6);
  }

  private buildRear(b: MatBatch) {
    const D = this.D;
    const m = this.mats;
    const dark = m.paintDark;
    const hw = D.bodyHW + 0.16;
    // picadora / esparcidor (grafito), con faldón y deflectores
    // carcasa del picador: tambor horizontal con nervios, tapa de correa lateral y aletas de salida
    const zc = D.zE + 0.55;
    const yc = 1.3;
    const drum = new THREE.CylinderGeometry(0.42, 0.42, 2 * hw + 0.08, seg(28, 10), 1, false);
    drum.rotateZ(Math.PI / 2);
    b.add(drum, dark, V(0, yc, zc));
    b.add(sideExtrude(roundPoly([[zc + 0.45, yc + 0.42], [zc - 0.05, yc + 0.42], [zc - 0.05, yc - 0.42], [zc + 0.45, yc - 0.38]], 0.05, 2), -hw - 0.03, hw + 0.03, 0.03), dark);
    for (const x of [-hw * 0.5, 0, hw * 0.5]) b.add(new THREE.TorusGeometry(0.43, 0.018, seg(6, 3), seg(28, 10), Math.PI * 1.2).rotateY(Math.PI / 2).rotateX(-Math.PI * 0.1), m.castIron, V(x, yc, zc));
    for (const s of [-1, 1]) {
      // tapa de la transmisión por correa del picador (alargada, sube hacia el capó)
      const cov = roundPoly([[zc + 0.3, yc - 0.3], [zc - 0.25, yc - 0.3], [zc - 0.25, yc + 0.25], [zc + 0.9, yc + 0.62], [zc + 0.9, yc + 0.2]], [0.12, 0.12, 0.15, 0.12, 0.12], 4);
      const x0 = s < 0 ? -hw - 0.11 : hw + 0.05;
      b.add(sideExtrude(cov, x0, x0 + 0.06, 0.02), m.castIron);
      for (const [zz, yy] of [[zc - 0.15, yc - 0.2], [zc - 0.15, yc + 0.15], [zc + 0.75, yc + 0.48], [zc + 0.75, yc + 0.28]]) b.add(hexBolt(0.012, 0.02).rotateZ(Math.PI / 2), m.galvanized, V(s * (hw + 0.115), yy, zz));
    }
    // boca de salida y aletas deflectoras (se ven desde atrás)
    b.box(2 * hw - 0.1, 0.04, 0.5, dark, V(0, 0.96, D.zE + 0.2), [0.25, 0, 0], 0.01);
    for (let i = 0; i < 7; i++) {
      const x = -hw + 0.15 + (i * (2 * hw - 0.3)) / 6;
      b.box(0.014, 0.2, 0.42, m.castIron, V(x, 0.86, D.zE + 0.18), [0.25, (i - 3) * 0.1, 0], 0.003);
    }
    // faros de trabajo traseros en la cola del capó
    for (const s of [-1, 1]) {
      b.box(0.16, 0.1, 0.08, dark, V(s * 0.45, 1.98, D.zE + 0.6), undefined, 0.015);
      b.box(0.14, 0.08, 0.012, this.lens, V(s * 0.45, 1.98, D.zE + 0.555), undefined, 0.004);
    }
    // plato del esparcidor
    b.add(planExtrude(roundPoly([[-hw - 0.05, D.zE + 0.75], [hw + 0.05, D.zE + 0.75], [hw + 0.05, D.zE], [-hw - 0.05, D.zE]], [0.03, 0.03, 0.25, 0.25], 4), 0.86, 0.9, 0.01), dark);
    for (let i = 0; i < 5; i++) {
      const x = -hw + 0.1 + (i * (2 * hw - 0.2)) / 4;
      b.box(0.012, 0.14, 0.45, dark, V(x, 0.8, D.zE + 0.25), [0, (i - 2) * 0.12, 0], 0.003);
    }
    // eje del esparcidor: dos discos con paletas (instanciado: giran)
    const disc = mergeAll([
      new THREE.CylinderGeometry(0.34, 0.34, 0.012, seg(28, 10)),
      ...[0, 1, 2, 3].map((i) => {
        const p = new THREE.BoxGeometry(0.3, 0.07, 0.012);
        p.translate(0.17, 0.04, 0);
        p.rotateY((i * Math.PI) / 2);
        return p;
      }),
    ]);
    this.t(disc);
    this.spreader = new THREE.InstancedMesh(disc, dark, 2);
    this.spreader.castShadow = true;
    this.spreaderPos = [V(-0.36, 0.78, D.zE + 0.38), V(0.36, 0.78, D.zE + 0.38)];
    this.root.add(this.spreader);
    this.updateSpreader();
  }
  private spreaderPos: THREE.Vector3[] = [];
  private updateSpreader() {
    if (!this.spreader) return;
    const mt = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    this.spreaderPos.forEach((p, i) => {
      q.setFromAxisAngle(V(0, 1, 0), (i ? -1 : 1) * this.spin * 2.2);
      mt.compose(p, q, V(1, 1, 1));
      this.spreader!.setMatrixAt(i, mt);
    });
    this.spreader.instanceMatrix.needsUpdate = true;
  }

  private buildPlatform(b: MatBatch) {
    const D = this.D;
    const m = this.mats;
    const yP = D.yC0 + 0.0;
    const x0 = -0.94;
    const x1 = -D.upperHW + 0.02;
    const zF = D.zCabF + 0.12;
    const zR = D.zCabR + 0.15;
    // plataforma de chapa a la izquierda de la cabina, con zócalo
    b.add(new THREE.BoxGeometry(x0 - x1, 0.03, zF - zR), this.perf, V((x0 + x1) / 2, yP - 0.02, (zF + zR) / 2));
    b.box(x0 - x1, 0.04, 0.04, m.galvanized, V((x0 + x1) / 2, yP - 0.03, zF), undefined, 0.006);
    b.box(x0 - x1, 0.04, 0.04, m.galvanized, V((x0 + x1) / 2, yP - 0.03, zR), undefined, 0.006);
    b.box(0.03, 0.1, zF - zR, m.paintDark, V(x1 + 0.015, yP - 0.06, (zF + zR) / 2), undefined, 0.008);
    // pasamanos
    const hy = yP + 1.0;
    const posts = [V(x1 + 0.03, 0, zF - 0.03), V(x1 + 0.03, 0, (zF + zR) / 2), V(x1 + 0.03, 0, zR + 0.05)];
    for (const p of posts) b.rod(V(p.x, yP, p.z), V(p.x, hy, p.z), 0.02, m.galvanized, 8);
    b.rod(V(x1 + 0.03, hy, zF - 0.03), V(x1 + 0.03, hy, zR + 0.05), 0.022, m.galvanized, 8);
    b.rod(V(x1 + 0.03, yP + 0.5, zF - 0.03), V(x1 + 0.03, yP + 0.5, zR + 0.05), 0.016, m.galvanized, 8);
    b.rod(V(x1 + 0.03, hy, zF - 0.03), V(x0 + 0.1, hy, zF - 0.03), 0.022, m.galvanized, 8);
    b.rod(V(x0 + 0.1, yP, zF - 0.03), V(x0 + 0.1, hy, zF - 0.03), 0.02, m.galvanized, 8);
    // escalera inclinada adelante de la rueda delantera izquierda (peldaños de chapa)
    const xl = (x0 + x1) / 2 - 0.05;
    const top = V(xl, yP, zF - 0.02);
    const bot = V(xl, 0.42, zF + 0.42);
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const p = bot.clone().lerp(top, i / n);
      if (i < n) {
        b.add(new THREE.BoxGeometry(0.5, 0.02, 0.17), this.perf, V(p.x, p.y, p.z));
        b.box(0.5, 0.04, 0.02, m.galvanized, V(p.x, p.y - 0.01, p.z + 0.085), undefined, 0.004);
      }
    }
    for (const s of [-1, 1]) {
      b.rod(V(xl + s * 0.27, bot.y - 0.05, bot.z + 0.02), V(xl + s * 0.27, top.y, top.z), 0.022, m.paintDark, 8);
      b.rod(V(xl + s * 0.28, bot.y + 0.85, bot.z + 0.0), V(xl + s * 0.28, top.y + 1.0, top.z - 0.02), 0.018, m.galvanized, 8);
      b.rod(V(xl + s * 0.28, bot.y + 0.1, bot.z + 0.02), V(xl + s * 0.28, bot.y + 0.85, bot.z + 0.0), 0.018, m.galvanized, 8);
    }
    // calcos de seguridad junto a la escalera (sin texto)
    b.box(0.004, 0.24, 0.18, this.decal, V(-0.965, D.yC0 - 0.3, D.zCabF - 0.35), undefined, 0.001);
    b.box(0.005, 0.045, 0.18, m.paintDark, V(-0.966, D.yC0 - 0.2, D.zCabF - 0.35), undefined, 0.001);
    // luz de escalón
    b.box(0.1, 0.05, 0.04, this.lens, V(xl, yP - 0.08, zF + 0.0), undefined, 0.01);
    // faros de trabajo en el pasamanos delantero
    for (const s of [-1, 1]) {
      const x = s < 0 ? x1 + 0.15 : D.upperHW - 0.2;
      b.box(0.16, 0.1, 0.08, m.paintDark, V(x, hy + 0.08, zF + 0.0), undefined, 0.015);
      b.box(0.14, 0.08, 0.01, this.lens, V(x, hy + 0.08, zF + 0.045), undefined, 0.004);
    }
    // ménsulas bajo la plataforma
    for (const z of [zF - 0.15, zR + 0.15]) b.rod(V(-0.96, yP - 0.6, z), V(-(D.upperHW - 0.1), yP - 0.05, z), 0.03, m.paintDark, 6);
  }

  private buildRearAxle(b: MatBatch) {
    const D = this.D;
    const m = this.mats;
    const dark = m.paintDark;
    const y = D.Rr;
    const xk = D.trackR - D.Wr / 2 - 0.12;
    // viga del eje (sección cuadrada) con pivote central al chasis
    b.box(2 * xk, 0.2, 0.22, dark, V(0, y + 0.02, D.zRA), undefined, 0.03);
    b.box(0.4, 0.3, 0.5, dark, V(0, y + 0.22, D.zRA), undefined, 0.04);
    b.add(cylinderZ(0.07, 0.7, seg(14, 6)), m.steel, V(0, y + 0.22, D.zRA));
    for (const s of [-1, 1]) {
      // pivote de dirección (mangueta) y brazo
      b.add(new THREE.CylinderGeometry(0.08, 0.08, 0.36, seg(14, 6)), dark, V(s * xk, y, D.zRA));
      b.add(cylinderX(0.06, 0.16, seg(12, 6)), m.steel, V(s * (xk + 0.08), y, D.zRA));
      b.box(0.1, 0.06, 0.32, dark, V(s * (xk - 0.05), y - 0.12, D.zRA + 0.16), undefined, 0.015);
    }
    // barra de dirección y cilindro
    b.rod(V(-xk + 0.05, y - 0.12, D.zRA + 0.3), V(xk - 0.05, y - 0.12, D.zRA + 0.3), 0.025, m.steel, 8);
    b.rod(V(0.15, y - 0.05, D.zRA - 0.05), V(xk - 0.08, y - 0.1, D.zRA + 0.28), 0.045, dark, 10);
    b.rod(V(xk - 0.5, y - 0.08, D.zRA + 0.15), V(xk - 0.08, y - 0.1, D.zRA + 0.28), 0.022, m.chrome, 8);
    // contrapeso trasero (grafito) bajo el esparcidor
    b.box(1.1, 0.3, 0.35, dark, V(0, 0.98, D.zRA - 0.85), undefined, 0.05);
  }

  /* ------------------------------------------------------------------ ruedas */

  private buildWheels() {
    const D = this.D;
    const m = this.mats;
    const set = (R: number, W: number, x: number, grp: THREE.Group, lugH: number) => {
      const parts: Record<'tire' | 'rim' | 'dark', THREE.BufferGeometry[]> = { tire: [], rim: [], dark: [] };
      for (const s of [-1, 1]) {
        const w = wheelSet(R, W, { outward: s, lugH, rimR: R * 0.62, segScale: Math.max(0.3, Math.min(0.7, this.detail)) });
        for (const g of [w.tire, w.lugs, w.rim, w.metal, w.dark]) g.translate(s * x, 0, 0);
        parts.tire.push(w.tire, w.lugs);
        parts.rim.push(w.metal);
        parts.dark.push(w.rim, w.dark);
      }
      const mats: Record<'tire' | 'rim' | 'dark', THREE.Material> = { tire: m.tire, rim: m.galvanized, dark: m.paintDark };
      let lift = 0;
      for (const key of ['tire', 'rim', 'dark'] as const) {
        const g = mergeAll(parts[key]);
        if (key === 'tire') {
          g.computeBoundingBox();
          lift = -g.boundingBox!.min.y - R - 0.012; // tacos apoyados, con un poco de aplastamiento
        }
        parts[key].forEach((x2) => x2.dispose());
        g.computeBoundingSphere();
        this.t(g);
        const mesh = new THREE.Mesh(g, mats[key]);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        grp.add(mesh);
      }
      grp.position.y += lift;
      this.root.add(grp);
    };
    this.wheelsF.position.set(0, D.Rf, D.zA);
    set(D.Rf, D.Wf, D.trackF, this.wheelsF, D.Rf * 0.085);
    this.wheelsR.position.set(0, D.Rr, D.zRA);
    set(D.Rr, D.Wr, D.trackR, this.wheelsR, D.Rr * 0.07);
  }

  /* ------------------------------------------------------------------ embocador */

  private buildFeeder() {
    const D = this.D;
    const m = this.mats;
    const dark = m.paintDark;
    const f = this.feeder;
    f.name = 'feeder';
    f.position.set(0, D.py, D.zP);
    this.root.add(f);
    // ángulo nominal: el que deja la cara vertical a la altura de acople por defecto
    this.a0 = this.solveAngle(DEFAULT_COUPLING_Y);
    const a0 = this.a0;
    const { fw, hF, fh, Lf } = D;
    const hw = fw / 2;
    const tn = Math.tan(a0);
    // borde delantero cortado en ángulo (vertical a la altura nominal)
    const zTopF = Lf - (hF / 2) * tn;
    const zBotF = Lf + (hF / 2) * tn;
    const sleeve = 0.55;
    const b = new MatBatch(this.t, this.plain);
    // cuerpo cerrado (de la caja de la trilla hasta la manga delantera)
    const prof: P2[] = roundPoly(
      [
        [-0.35, 0.02],
        [zTopF - sleeve, 0.02],
        [zBotF - sleeve, -hF],
        [-0.25, -hF - 0.1],
      ],
      [0.02, 0.0, 0.0, 0.06],
      3,
    );
    b.add(sideExtrude(prof, -hw - 0.02, hw + 0.02, 0.03), this.body);
    // manga delantera hueca: chapas laterales (cortadas en ángulo), techo y piso
    const t = 0.03;
    for (const s of [-1, 1]) {
      const side: P2[] = [
        [zTopF - sleeve, 0.02],
        [zTopF, 0.02],
        [zBotF, -hF],
        [zBotF - sleeve, -hF],
      ];
      const x0 = s < 0 ? -hw - 0.02 : hw - t + 0.02;
      b.add(sideExtrude(side, x0, x0 + t, 0.01), this.body);
      b.add(sideExtrude(side.map(([z, y]) => [z, y] as P2), s < 0 ? -hw + 0.01 : hw - 0.02, s < 0 ? -hw + 0.02 : hw - 0.01, 0.002), dark);
      // chapa lateral nervada: nervios verticales, larguero y puerta de inspección
      for (let i = 0; i < 7; i++) {
        const zz = 0.15 + i * ((zTopF - sleeve - 0.25) / 6);
        b.box(0.03, hF - 0.04, 0.045, this.body, V(s * (hw + 0.03), -hF / 2 - 0.02, zz), undefined, 0.008);
      }
      b.box(0.04, 0.07, zTopF - sleeve + 0.2, this.body, V(s * (hw + 0.035), -0.06, (zTopF - sleeve) / 2 - 0.1), undefined, 0.01);
      b.box(0.04, 0.07, zBotF - sleeve + 0.1, this.body, V(s * (hw + 0.035), -hF + 0.04, (zBotF - sleeve) / 2 - 0.05), undefined, 0.01);
      b.box(0.02, hF * 0.55, 0.5, this.body, V(s * (hw + 0.025), -hF / 2, Lf * 0.6), undefined, 0.012);
      b.box(0.03, 0.08, 0.04, dark, V(s * (hw + 0.04), -hF / 2, Lf * 0.6 + 0.2), undefined, 0.008);
      // orejas de los cilindros de levante (abajo, al costado)
      b.box(0.04, 0.16, 0.2, dark, V(s * (hw + 0.07), -hF + 0.02, Lf * 0.5), undefined, 0.01);
    }
    const midTop = (zTopF - sleeve + zTopF) / 2;
    b.box(fw + 0.04, t, sleeve + 0.03, this.body, V(0, 0.02 - t / 2, midTop), undefined, 0.006);
    b.box(fw + 0.04, t, sleeve + 0.03, this.body, V(0, -hF + t / 2, (zBotF - sleeve + zBotF) / 2), undefined, 0.006);
    // interior oscuro: pared del fondo y liners
    b.box(fw - 0.02, hF - 0.04, 0.02, dark, V(0, -hF / 2, (zTopF + zBotF) / 2 - sleeve + 0.01), [-a0 * 0.0, 0, 0], 0.004);
    b.box(fw - 0.04, 0.01, sleeve, dark, V(0, -0.01, midTop), undefined, 0.002);
    b.box(fw - 0.04, 0.01, sleeve, dark, V(0, -hF + t + 0.005, (zBotF - sleeve + zBotF) / 2), undefined, 0.002);
    // tambor delantero de la cadena
    b.add(cylinderX(0.11, fw - 0.08, seg(22, 8)), m.steel, V(0, -hF + 0.2, zBotF - 0.22));
    // eje de pivote superior (sobresale a los costados)
    b.add(cylinderX(0.07, fw + 0.3, seg(18, 8)), m.steel, V(0, -0.08, -0.12));
    // un poco más angosto adelante: ensancha hacia la trilla
    for (const mesh of b.flush(f)) {
      const pa = mesh.geometry.getAttribute('position');
      for (let i = 0; i < pa.count; i++) {
        const u = Math.min(1, Math.max(0, (zBotF - pa.getZ(i)) / Lf));
        pa.setX(i, pa.getX(i) * (1 + 0.1 * u));
      }
      pa.needsUpdate = true;
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();
    }
    // cadena: listones que avanzan por el piso hacia la trilla (instanciados)
    const slat = new THREE.BoxGeometry(fw - 0.12, 0.03, 0.05);
    this.t(slat);
    this.chain = new THREE.InstancedMesh(slat, m.steel, 7);
    this.chain.castShadow = false;
    this.chainZ0 = zBotF - sleeve - 0.25;
    this.chainZ1 = zBotF - 0.25;
    this.chainY = -hF + 0.065;
    f.add(this.chain);
    this.updateChain();
    this.anchor('hs-feeder', f, V(-hw - 0.05, -hF / 2, Lf * 0.6));
    void fh;
  }
  private chainZ0 = 0;
  private chainZ1 = 0;
  private chainY = 0;
  private updateChain() {
    if (!this.chain) return;
    const n = this.chain.count;
    const span = this.chainZ1 - this.chainZ0;
    const mt = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const u = (((i / n) * span - this.chainT) % span + span) % span;
      mt.makeTranslation(0, this.chainY, this.chainZ0 + u);
      this.chain.setMatrixAt(i, mt);
    }
    this.chain.instanceMatrix.needsUpdate = true;
  }

  /** Ángulo del embocador (rad, + = nariz abajo) para que el centro de la boca quede a la altura y. */
  private solveAngle(y: number): number {
    const D = this.D;
    const A = Math.hypot(D.Lf, D.hF / 2);
    const phi = Math.atan2(D.hF / 2, D.Lf);
    const s = Math.min(0.98, Math.max(-0.6, (D.py - y) / A));
    return Math.asin(s) - phi;
  }

  /* ------------------------------------------------------------------ cara del embocador y acoples */

  private clearGroup(g: THREE.Group, list: THREE.BufferGeometry[]) {
    for (const c of g.children.slice()) g.remove(c);
    list.forEach((x) => x.dispose());
    list.length = 0;
  }

  private buildMask() {
    this.clearGroup(this.mask, this.maskGeos);
    const m = this.mats;
    const b = new MatBatch((g) => this.maskGeos.push(g), this.plain);
    this.maskGeom = buildMask(b, this.spec.mask, this.D.fw, this.D.fh, { frame: m.paintMain, steel: m.paintDark, dark: m.steel, bolt: m.galvanized });
    b.flush(this.mask);
    this.anchor('hs-mask', this.mask, this.maskGeom.hook.clone());
  }

  /** Cara frontal del embocador (vertical, en z = 0), caja lateral, cardán y acoples de servicio hasta la máscara. */
  private buildFace() {
    this.clearGroup(this.face, this.faceGeos);
    const D = this.D;
    const m = this.mats;
    const dark = m.paintDark;
    const mg = this.maskGeom!;
    const b = new MatBatch((g) => this.faceGeos.push(g), this.plain);
    const hw = D.fw / 2;
    const hh = D.hF / 2;
    const ow = hw - 0.06;
    const oh = D.fh / 2;
    // marco de la cara (placa de acople) con boca
    const outer = roundPoly([[-hw - 0.04, -hh - 0.02], [hw + 0.04, -hh - 0.02], [hw + 0.04, hh + 0.02], [-hw - 0.04, hh + 0.02]], 0.03, 2);
    const hole = roundPoly([[-ow, -oh], [ow, -oh], [ow, oh], [-ow, oh]], 0.04, 3);
    b.add(frontExtrude(outer, -0.1, -0.005, 0.01, [hole]), dark);
    // travesaño superior (donde cuelgan los ganchos de la máscara) y trabas inferiores
    b.add(cylinderX(0.045, D.fw + 0.02, seg(18, 8)), m.steel, V(0, hh + 0.02, -0.07));
    for (const s of [-1, 1]) {
      b.box(0.1, 0.12, 0.1, dark, V(s * (hw - 0.02), -hh + 0.01, -0.06), undefined, 0.012);
      b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.16, seg(10, 5)), m.steel, V(s * (hw - 0.02), -hh - 0.05, -0.06));
      // tope de goma lateral
      b.box(0.05, 0.16, 0.04, m.rubber, V(s * (hw + 0.02), 0, -0.02), undefined, 0.01);
    }
    for (let i = 0; i < 6; i++) {
      const x = -hw + 0.12 + (i * (D.fw - 0.24)) / 5;
      for (const y of [hh - 0.035, -hh + 0.035]) b.add(hexBolt(0.016, 0.012).rotateX(Math.PI / 2), m.galvanized, V(x, y, -0.002));
    }
    // ---------- caja de mando lateral (derecha) y cardán amarillo con protector hasta la máscara
    const gb = V(hw + 0.17, 0.08, -0.95);
    b.box(0.2, 0.3, 0.26, dark, gb, undefined, 0.03);
    b.box(0.12, 0.08, 0.3, dark, V(hw + 0.08, 0.08, -0.95), undefined, 0.02);
    b.add(cylinderZ(0.07, 0.06, seg(16, 6)), m.steel, V(gb.x, gb.y, gb.z + 0.15));
    const s0 = V(gb.x, gb.y, gb.z + 0.2);
    const s1 = mg.driveStub.clone().add(V(0, 0, -0.08));
    this.cardan(b, s0, s1);
    // ---------- multiacople hidráulico (izquierda) con mangueras y conector eléctrico
    const mc = V(-hw - 0.16, 0.06, -0.32);
    b.box(0.08, 0.3, 0.2, m.steel, mc, undefined, 0.012);
    b.box(0.05, 0.08, 0.26, dark, V(mc.x - 0.04, mc.y + 0.2, mc.z - 0.02), [0.35, 0, 0], 0.01);
    for (let i = 0; i < 4; i++) {
      const y = mc.y + 0.1 - i * 0.065;
      const a = V(mc.x - 0.02, y, mc.z + 0.1);
      const p = mg.hydPort.clone().add(V(-0.02, 0.07 - i * 0.05, 0));
      b.add(cylinderZ(0.017, 0.05, seg(10, 5)), m.chrome, V(a.x, a.y, a.z + 0.01));
      b.add(hose([a, V(a.x - 0.05, y - 0.04, a.z + 0.12), V(p.x - 0.06, p.y - 0.05, p.z - 0.1), p], 0.014, 24, 7), m.hose);
    }
    b.box(0.06, 0.26, 0.08, m.steel, V(mg.hydPort.x, mg.hydPort.y + 0.0, mg.hydPort.z), undefined, 0.01);
    // cable eléctrico con ficha redonda
    const ec0 = V(-hw - 0.12, -0.2, -0.45);
    const ec1 = mg.elecPort.clone();
    b.box(0.08, 0.1, 0.08, dark, ec0, undefined, 0.012);
    b.add(hose([ec0.clone().add(V(-0.03, -0.03, 0.04)), V(ec0.x - 0.1, ec0.y - 0.18, ec0.z + 0.2), V(ec1.x - 0.05, ec1.y - 0.15, ec1.z - 0.18), ec1.clone().add(V(0, 0, -0.07))], 0.011, 24, 6), m.hose);
    b.add(cylinderZ(0.032, 0.09, seg(14, 6)), dark, V(ec1.x, ec1.y, ec1.z - 0.03));
    b.add(cylinderZ(0.036, 0.02, seg(14, 6)), m.steel, V(ec1.x, ec1.y, ec1.z + 0.015));
    b.flush(this.face);
  }

  /** Cardán con yugos, crucetas y protector amarillo (conos en las puntas, caños telescópicos). */
  private cardan(b: MatBatch, a: THREE.Vector3, c: THREE.Vector3) {
    const m = this.mats;
    const dir = c.clone().sub(a);
    const len = dir.length();
    dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
    const at = (t: number) => a.clone().addScaledVector(dir, t);
    const put = (g: THREE.BufferGeometry, mat: THREE.Material, t: number) => {
      g.applyQuaternion(q);
      const p = at(t);
      g.translate(p.x, p.y, p.z);
      b.add(g, mat);
    };
    // yugos y crucetas en las dos puntas
    for (const [t, sgn] of [[0.06, 1], [len - 0.06, -1]] as const) {
      put(new THREE.CylinderGeometry(0.035, 0.035, 0.08, seg(12, 6)), m.steel, t - sgn * 0.02);
      for (const k of [-1, 1]) {
        const ear = new THREE.BoxGeometry(0.02, 0.07, 0.06);
        ear.translate(k * 0.04, sgn * 0.03, 0);
        put(ear, m.steel, t);
      }
      const cross = new THREE.CylinderGeometry(0.012, 0.012, 0.1, seg(8, 4));
      cross.rotateZ(Math.PI / 2);
      put(cross, m.steel, t + sgn * 0.04);
      // cono protector amarillo
      const cone = new THREE.CylinderGeometry(sgn > 0 ? 0.075 : 0.055, sgn > 0 ? 0.055 : 0.075, 0.16, seg(18, 8), 1, true);
      put(cone, this.yellow, t + sgn * 0.13);
    }
    // caños telescópicos (exterior desde una punta, interior desde la otra) con estrías
    const l1 = len * 0.58;
    const l2 = len * 0.5;
    put(new THREE.CylinderGeometry(0.05, 0.05, l1 - 0.2, seg(18, 8)), this.yellow, 0.21 + (l1 - 0.2) / 2);
    put(new THREE.CylinderGeometry(0.042, 0.042, l2 - 0.2, seg(18, 8)), this.yellow, len - 0.21 - (l2 - 0.2) / 2);
    for (let i = 0; i < 4; i++) put(new THREE.TorusGeometry(0.05, 0.006, seg(6, 3), seg(18, 8)).rotateX(Math.PI / 2), this.yellow, 0.3 + i * ((l1 - 0.4) / 3));
    // cadenitas antigiro (barra corta oscura)
    b.add(rod(at(0.25).add(V(0, -0.06, 0)), at(0.25).add(V(0, -0.2, 0.05)), 0.004, 4), m.paintDark);
  }

  /* ------------------------------------------------------------------ API */

  /** Altura (m) del centro de la boca del embocador: el embocador pivotea en su eje superior. */
  setCouplingHeight(y: number) {
    const D = this.D;
    this.couplingY = Math.min(1.5, Math.max(0.3, y));
    const a = this.solveAngle(this.couplingY);
    this.angle = a;
    this.feeder.rotation.x = a;
    this.feeder.updateMatrix();
    // centro de la boca en coordenadas de root
    const c = V(0, -D.hF / 2, D.Lf).applyMatrix4(this.feeder.matrix);
    this.root.position.z = -c.z;
    this.face.position.set(0, c.y, c.z);
    if (!this.face.parent) this.root.add(this.face);
    this.mask.position.set(0, c.y, 0);
    this.rebuildLift();
  }

  getCouplingHeight() {
    return this.couplingY;
  }

  /** Cilindros de levante del embocador (se rearman con la altura). */
  private rebuildLift() {
    const D = this.D;
    const m = this.mats;
    this.clearGroup(this.dyn, this.dynGeos);
    if (!this.dyn.parent) this.root.add(this.dyn);
    const b = new MatBatch((g) => this.dynGeos.push(g), this.plain);
    for (const s of [-1, 1]) {
      const x = s * (D.fw * 0.525 + 0.1);
      const base = V(x, D.py - D.hF - 0.32, D.zP + 0.02);
      const end = V(x, -D.hF - 0.06, D.Lf * 0.5).applyMatrix4(this.feeder.matrix);
      const dir = end.clone().sub(base);
      const len = dir.length();
      dir.normalize();
      const barrelL = Math.min(len - 0.1, 0.62);
      const mid = base.clone().addScaledVector(dir, barrelL);
      b.add(rod(base, mid, 0.06, 14), m.paintDark);
      b.add(rod(mid.clone().addScaledVector(dir, -0.02), end, 0.035, 12), m.chrome);
      b.add(cylinderX(0.04, 0.12, seg(10, 5)), m.steel, base);
      b.add(cylinderX(0.03, 0.12, seg(10, 5)), m.steel, end);
      // manguera del cilindro
      b.add(hose([base.clone().add(V(0, 0.08, -0.05)), base.clone().add(V(0, 0.25, -0.2)), V(x, D.py - 0.2, D.zP - 0.1)], 0.012, 14, 6), m.hose);
    }
    b.flush(this.dyn);
  }

  setMask(id: MaskId) {
    if (!MASK_IDS.includes(id)) return;
    this.spec.mask = id;
    setDetail(this.detail);
    try {
      this.buildMask();
      this.buildFace();
    } finally {
      setDetail(1);
    }
  }

  /** Avance: ruedas según la distancia; trabajando, cadena del embocador, esparcidor y rejilla rotativa. */
  update(dt: number, distance: number, working: boolean): boolean {
    let moved = false;
    if (distance !== this.lastDist) {
      this.lastDist = distance;
      this.wheelsF.rotation.x = distance / this.D.Rf;
      this.wheelsR.rotation.x = distance / this.D.Rr;
      moved = true;
    }
    if (working && dt > 0) {
      this.chainT += dt * 1.6;
      this.spin += dt * 12;
      this.updateChain();
      this.updateSpreader();
      this.screenDisc.rotation.x = this.spin * 0.05;
      moved = true;
    }
    return moved;
  }

  /** Caja envolvente en las coordenadas del padre de `root` (incluye la máscara). */
  box(): THREE.Box3 {
    const out = new THREE.Box3();
    this.root.updateMatrix();
    this.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert().premultiply(this.root.matrix);
    const tmp = new THREE.Box3();
    const add = (obj: THREE.Object3D, toParent: THREE.Matrix4) => {
      obj.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || !mesh.visible) return;
        const g = mesh.geometry;
        if (!g.boundingBox) g.computeBoundingBox();
        const mt = new THREE.Matrix4().multiplyMatrices(toParent, mesh.matrixWorld);
        if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
          const im = mesh as THREE.InstancedMesh;
          const im4 = new THREE.Matrix4();
          for (let i = 0; i < im.count; i++) {
            im.getMatrixAt(i, im4);
            tmp.copy(g.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(mt, im4));
            out.union(tmp);
          }
          return;
        }
        tmp.copy(g.boundingBox!).applyMatrix4(mt);
        out.union(tmp);
      });
    };
    add(this.root, inv);
    this.mask.updateMatrix();
    this.mask.updateMatrixWorld(true);
    const invM = new THREE.Matrix4().copy(this.mask.matrixWorld).invert().premultiply(this.mask.matrix);
    add(this.mask, invM);
    return out;
  }

  /** Triángulos y llamadas de dibujo (incluye la máscara). */
  stats(): { triangles: number; drawCalls: number } {
    let triangles = 0;
    let drawCalls = 0;
    for (const g of [this.root, this.mask])
      g.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const geo = mesh.geometry;
        const n = geo.index ? geo.index.count : geo.getAttribute('position').count;
        const inst = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).count : 1;
        triangles += (n / 3) * inst;
        drawCalls += 1;
      });
    return { triangles: Math.round(triangles), drawCalls };
  }

  /** Ángulo actual del embocador (rad, + = nariz abajo). */
  get feederAngle() {
    return this.angle;
  }

  dispose() {
    for (const list of [this.geos, this.faceGeos, this.maskGeos, this.dynGeos]) {
      list.forEach((g) => g.dispose());
      list.length = 0;
    }
    this.own.forEach((m) => m.dispose());
    this.chain?.dispose();
    this.spreader?.dispose();
    this.root.removeFromParent();
    this.mask.removeFromParent();
    this.root.clear();
    this.mask.clear();
    void this.screenMesh;
  }
}

export { MASK_T };
