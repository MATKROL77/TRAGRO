/**
 * Máscara del preembocador (placa de adaptación del cabezal al embocador de cada marca de cosechadora).
 *
 * SUPUESTO: es una representación GENÉRICA. Piersanti publica "preembocador con máscara adaptable a diferentes
 * modelos" pero no los planos; acá cada variante sólo cambia la disposición y la forma de ganchos superiores,
 * trabas inferiores, orejas y marco para que se distingan a simple vista. No copia piezas registradas.
 *
 * Origen local: centro de la boca de acople, z = 0 en la cara de contacto con el embocador; la placa va hacia +z
 * (hacia el cabezal). Los ganchos superiores pasan por encima del travesaño del embocador (z < 0).
 */
import * as THREE from 'three';
import { cylinderX, cylinderZ, hexBolt, seg } from '../seeder/parts';
import { MatBatch, V, frontExtrude, roundPoly, rod, type P2 } from './combine-geo';

export type MaskId = 'deere' | 'cnh' | 'claas' | 'agco' | 'nacional';
export const MASK_IDS: MaskId[] = ['deere', 'cnh', 'claas', 'agco', 'nacional'];

export interface MaskMats {
  frame: THREE.Material;
  steel: THREE.Material;
  dark: THREE.Material;
  bolt: THREE.Material;
}

/** Boca del preembocador (DDIM.throatWidth × throatHeight). */
export const THROAT_W = 1.45;
export const THROAT_H = 0.62;
/** Espesor de la placa de la máscara (z de 0 a T). */
export const MASK_T = 0.1;

export interface MaskGeom {
  /** ancho y alto exterior del marco */
  w: number;
  h: number;
  /** punto (local) donde se apoya el extremo del cardán (oreja derecha) */
  driveStub: THREE.Vector3;
  /** receptáculo hidráulico y eléctrico (oreja izquierda) */
  hydPort: THREE.Vector3;
  elecPort: THREE.Vector3;
  /** gancho superior (para el punto técnico) */
  hook: THREE.Vector3;
}

/** Medidas exteriores de la máscara para un embocador de ancho fw y alto de boca fh. */
export function maskSize(id: MaskId, fw: number, fh: number): { w: number; h: number } {
  const base = Math.max(THROAT_W, fw) + 0.34;
  const h = Math.max(THROAT_H, fh) + 0.24;
  const k: Record<MaskId, number> = { deere: 0.1, cnh: 0.02, claas: 0.06, agco: 0, nacional: 0.14 };
  return { w: base + k[id], h: h + (id === 'nacional' ? 0.04 : id === 'claas' ? 0.03 : 0) };
}

/** Arma la máscara en `b` (coordenadas del grupo de la máscara). */
export function buildMask(b: MatBatch, id: MaskId, fw: number, fh: number, M: MaskMats): MaskGeom {
  const { w, h } = maskSize(id, fw, fh);
  const hw = w / 2;
  const hh = h / 2;
  const T = MASK_T;
  const ow = THROAT_W / 2;
  const oh = THROAT_H / 2;
  // ---------- marco (placa con la boca recortada)
  let outline: P2[];
  switch (id) {
    case 'cnh': {
      const c = 0.2; // esquinas ochavadas
      outline = [[-hw + c, -hh], [hw - c, -hh], [hw, -hh + c], [hw, hh - c], [hw - c, hh], [-hw + c, hh], [-hw, hh - c], [-hw, -hh + c]];
      break;
    }
    case 'claas': {
      const tb = 0.22; // trapecio: más ancho abajo
      outline = roundPoly([[-hw - tb / 2, -hh], [hw + tb / 2, -hh], [hw - tb / 2, hh], [-hw + tb / 2, hh]], 0.04, 3);
      break;
    }
    case 'agco':
      outline = roundPoly([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], 0.24, 6);
      break;
    case 'nacional':
      outline = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
      break;
    default:
      outline = roundPoly([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], 0.03, 2);
  }
  const hole = roundPoly([[-ow, -oh], [ow, -oh], [ow, oh], [-ow, oh]], 0.05, 3);
  b.add(frontExtrude(outline, 0.012, 0.03, 0.006, [hole]), M.frame);
  // reborde oscuro del contorno (del lado del embocador): deja leer la silueta de cada marco contra el cabezal gris
  const inset = outline.map(([x, y]) => [x * (1 - 0.05 / hw), y * (1 - 0.05 / hh)] as P2);
  b.add(frontExtrude(outline, 0.0, 0.014, 0.003, [inset]), M.steel);
  // pestaña perimetral de la boca (tubo de chapa hacia el cabezal) y refuerzos
  const lip = roundPoly([[-ow - 0.02, -oh - 0.02], [ow + 0.02, -oh - 0.02], [ow + 0.02, oh + 0.02], [-ow - 0.02, oh + 0.02]], 0.06, 3);
  b.add(frontExtrude(lip, 0.03, T, 0.005, [hole]), M.frame);
  // nervios verticales entre la boca y el borde
  for (const s of [-1, 1]) {
    const x = s * (ow + (hw - ow) * 0.55);
    b.box(0.018, h - 0.1, T - 0.03, M.frame, V(x, 0, (T + 0.03) / 2), undefined, 0.004);
  }
  // bulones del marco
  const boltRow = (y: number, n: number, x0: number, x1: number) => {
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1);
      b.add(hexBolt(0.022, 0.014), M.bolt, V(x, y, 0.035), [Math.PI / 2, 0, 0]);
    }
  };
  // ---------- variantes
  let hook = V(0, hh, -0.04);
  switch (id) {
    case 'deere': {
      // gancho superior continuo (canal en C a todo el ancho) + dos trabas de perno vertical en las esquinas bajas
      const L = w - 0.14;
      b.box(L, 0.025, 0.2, M.steel, V(0, hh + 0.02, -0.06), undefined, 0.006);
      b.box(L, 0.2, 0.025, M.steel, V(0, hh - 0.07, -0.15), undefined, 0.005);
      b.box(L, 0.08, 0.04, M.frame, V(0, hh - 0.03, 0.03), undefined, 0.006);
      for (const s of [-1, 1]) {
        const x = s * (hw - 0.13);
        b.box(0.16, 0.12, 0.14, M.frame, V(x, -hh + 0.02, -0.03), undefined, 0.01);
        b.add(new THREE.CylinderGeometry(0.022, 0.022, 0.26, seg(12, 6)), M.steel, V(x, -hh - 0.03, -0.07));
        b.add(cylinderX(0.012, 0.18, seg(8, 4)), M.dark, V(x - s * 0.08, -hh + 0.1, -0.07));
        // orejas triangulares chicas
        const ear: P2[] = [[0, -0.18], [0.1, -0.05], [0.1, 0.12], [0, 0.2]];
        b.add(frontExtrude(ear.map(([x2, y]) => [s * (hw + x2 - 0.005), y] as P2), 0.02, 0.04, 0.004), M.frame);
      }
      boltRow(hh - 0.06, 7, -hw + 0.18, hw - 0.18);
      hook = V(0, hh + 0.03, -0.06);
      break;
    }
    case 'cnh': {
      // dos bolsillos-gancho separados arriba, trabas de gancho abajo con palanca del lado izquierdo
      for (const s of [-1, 1]) {
        const x = s * (hw - 0.27);
        b.box(0.3, 0.035, 0.24, M.steel, V(x, hh + 0.03, -0.06), undefined, 0.006);
        b.box(0.3, 0.22, 0.03, M.steel, V(x, hh - 0.08, -0.17), undefined, 0.006);
        for (const t of [-1, 1]) b.box(0.02, 0.2, 0.24, M.frame, V(x + t * 0.11, hh - 0.04, -0.03), undefined, 0.004);
        // traba inferior en gancho
        b.box(0.12, 0.16, 0.12, M.frame, V(s * (hw - 0.22), -hh + 0.05, -0.02), undefined, 0.01);
        const hk: P2[] = [[0, 0], [0.05, 0], [0.05, -0.1], [-0.06, -0.14], [-0.06, -0.1], [0, -0.07]];
        b.add(frontExtrude(hk.map(([x2, y]) => [s * (hw - 0.22) + x2, -hh + y - 0.01] as P2), -0.12, -0.09, 0.004), M.steel);
        // orejas rectangulares con dos bulones
        b.box(0.08, 0.3, 0.025, M.frame, V(s * (hw + 0.035), 0, 0.03), undefined, 0.005);
        for (const y of [-0.08, 0.08]) b.add(hexBolt(0.02, 0.014), M.bolt, V(s * (hw + 0.035), y, 0.05), [Math.PI / 2, 0, 0]);
      }
      // palanca de las trabas
      b.rod(V(-hw + 0.22, -hh + 0.06, -0.08), V(-hw + 0.02, -hh + 0.35, -0.12), 0.014, M.dark);
      b.rod(V(-hw + 0.22, -hh - 0.02, -0.08), V(hw - 0.22, -hh - 0.02, -0.08), 0.016, M.steel);
      boltRow(hh - 0.06, 4, -hw + 0.4, hw - 0.4);
      hook = V(hw - 0.27, hh + 0.04, -0.06);
      break;
    }
    case 'claas': {
      // silla central ancha con caño redondo, cerrojos horizontales deslizantes a los costados de la base
      b.add(cylinderX(0.06, 0.8, seg(18, 8)), M.steel, V(0, hh + 0.04, -0.08));
      b.box(0.86, 0.025, 0.2, M.steel, V(0, hh + 0.11, -0.06), undefined, 0.005);
      for (const t of [-1, 1]) {
        const plate: P2[] = [[0, -0.12], [0, 0.12], [-0.09, 0.12], [-0.17, 0.04], [-0.17, -0.12]];
        const g = frontExtrude(plate, -0.01, 0.01, 0.003);
        g.rotateY(Math.PI / 2);
        b.add(g, M.frame, V(t * 0.33, hh, 0.02));
      }
      for (const s of [-1, 1]) {
        const x = s * (hw - 0.08);
        b.add(cylinderX(0.035, 0.24, seg(14, 6)), M.frame, V(x, -hh + 0.08, -0.04));
        b.add(cylinderX(0.02, 0.36, seg(10, 5)), M.steel, V(x - s * 0.05, -hh + 0.08, -0.04));
        b.add(cylinderZ(0.016, 0.1, seg(8, 4)), M.dark, V(x - s * 0.04, -hh + 0.13, -0.04));
        // orejas redondeadas con agujero
        const ear = roundPoly([[0, -0.12], [0.12, -0.12], [0.12, 0.08], [0, 0.08]], [0, 0, 0.06, 0], 4);
        const holeE = roundPoly([[0.04, -0.03], [0.08, -0.03], [0.08, 0.01], [0.04, 0.01]], 0.02, 3);
        b.add(frontExtrude(ear.map(([x2, y]) => [s * (hw - 0.01 + x2), y + 0.12] as P2), 0.012, 0.035, 0.004, [holeE.map(([x2, y]) => [s * (hw - 0.01 + x2), y + 0.12] as P2)]), M.frame);
      }
      boltRow(hh - 0.07, 5, -hw + 0.25, hw - 0.25);
      hook = V(0, hh + 0.05, -0.07);
      break;
    }
    case 'agco': {
      // dos ganchos inclinados hacia atrás a media distancia, una traba central abajo con manija
      for (const s of [-1, 1]) {
        const x = s * w * 0.22;
        const hk: P2[] = ([[0, 0], [0.02, 0.16], [-0.14, 0.2], [-0.18, 0.16], [-0.06, 0.12], [-0.05, 0]] as P2[]).map(([a, c]) => [a * 1.5, c * 1.5] as P2);
        const g = frontExtrude(hk, -0.035, 0.035, 0.006);
        g.rotateY(-Math.PI / 2);
        b.add(g, M.steel, V(x, hh - 0.08, 0.02));
        b.box(0.16, 0.16, 0.05, M.frame, V(x, hh - 0.05, 0.03), undefined, 0.01);
        // orejas largas inclinadas
        const ear: P2[] = [[0, -0.28], [0.14, -0.12], [0.14, 0.22], [0, 0.26]];
        b.add(frontExtrude(ear.map(([x2, y]) => [s * (hw - 0.01 + x2), y] as P2), 0.012, 0.035, 0.004), M.frame);
      }
      b.box(0.26, 0.14, 0.12, M.frame, V(0, -hh + 0.02, -0.01), undefined, 0.012);
      b.add(new THREE.CylinderGeometry(0.026, 0.026, 0.22, seg(12, 6)), M.steel, V(0, -hh - 0.04, -0.06));
      b.rod(V(0, -hh + 0.04, -0.08), V(0.24, -hh + 0.12, -0.14), 0.013, M.dark);
      b.add(new THREE.SphereGeometry(0.025, seg(10, 5), seg(6, 3)), M.dark, V(0.24, -hh + 0.12, -0.14));
      boltRow(-hh + 0.06, 6, -hw + 0.2, hw - 0.2);
      hook = V(w * 0.22, hh + 0.08, -0.08);
      break;
    }
    case 'nacional': {
      // postes laterales gruesos que sobresalen arriba, caño superior a todo el ancho con dos chapas-gancho en los
      // extremos, y dos pernos grandes abajo con tuerca
      for (const s of [-1, 1]) {
        b.box(0.1, h + 0.36, 0.08, M.steel, V(s * (hw - 0.05), 0.18, 0.04), undefined, 0.01);
        const hk: P2[] = [[0, 0], [0, 0.12], [-0.12, 0.12], [-0.16, 0.06], [-0.1, 0.05], [-0.06, 0.0]];
        const g = frontExtrude(hk, -0.012, 0.012, 0.003);
        g.rotateY(-Math.PI / 2);
        b.add(g, M.steel, V(s * (hw - 0.05), hh + 0.24, 0.0));
        // perno inferior pasante con tuerca
        b.box(0.14, 0.12, 0.1, M.frame, V(s * (hw - 0.2), -hh + 0.02, -0.04), undefined, 0.01);
        b.add(cylinderZ(0.024, 0.26, seg(12, 6)), M.steel, V(s * (hw - 0.2), -hh + 0.02, -0.06));
        b.add(hexBolt(0.05, 0.03), M.bolt, V(s * (hw - 0.2), -hh + 0.02, -0.19), [Math.PI / 2, 0, 0]);
        // orejas con tres agujeros
        const ear: P2[] = [[0, -0.2], [0.11, -0.2], [0.11, 0.2], [0, 0.2]];
        const holes = [-0.12, 0, 0.12].map((y) => roundPoly([[0.035, y - 0.02], [0.075, y - 0.02], [0.075, y + 0.02], [0.035, y + 0.02]], 0.019, 3).map(([x2, yy]) => [s * (hw + x2), yy] as P2));
        b.add(frontExtrude(ear.map(([x2, y]) => [s * (hw + x2), y] as P2), 0.015, 0.04, 0.004, holes), M.frame);
      }
      b.add(cylinderX(0.05, w - 0.2, seg(18, 8)), M.frame, V(0, hh + 0.24, -0.02));
      boltRow(hh - 0.07, 3, -0.45, 0.45);
      boltRow(-hh + 0.07, 3, -0.45, 0.45);
      hook = V(hw - 0.05, hh + 0.3, -0.06);
      break;
    }
  }
  // ---------- soporte del cardán (oreja derecha) y receptáculos (oreja izquierda), comunes
  const driveStub = V(hw + 0.12, 0.12, 0.16);
  b.box(0.2, 0.22, 0.02, M.frame, V(hw + 0.06, 0.12, 0.05), undefined, 0.004);
  b.box(0.12, 0.14, 0.12, M.dark, V(hw + 0.12, 0.12, 0.12), undefined, 0.012);
  b.add(cylinderZ(0.035, 0.1, seg(14, 6)), M.steel, V(driveStub.x, driveStub.y, driveStub.z - 0.08));
  const hydPort = V(-hw - 0.08, 0.05, 0.08);
  const elecPort = V(-hw - 0.08, -0.15, 0.08);
  b.box(0.16, 0.42, 0.02, M.frame, V(-hw - 0.06, -0.04, 0.05), undefined, 0.004);
  return { w, h, driveStub, hydPort, elecPort, hook };
}

/** Bulón suelto (rótulas y uniones) reutilizable. */
export function pin(b: MatBatch, a: THREE.Vector3, c: THREE.Vector3, r: number, mat: THREE.Material) {
  b.add(rod(a, c, r, 10), mat);
}
