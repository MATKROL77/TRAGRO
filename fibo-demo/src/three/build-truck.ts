// Vehículo de referencia: cabina real (modelo "LCT 3000 '95", Daniel Zhabotinsky, CC BY 4.0, modificado:
// caja reemplazada, emblemas y patentes quitados) + caja volcadora de barandas rebatibles en código, como la
// de la foto principal de fibo Collect. Medidas de la caja: supuesto (≈ 3,2 × 2,0 × 0,4 m interior).
import { Group, type Object3D } from 'three';
import type { FiboConfig } from '../config/types';
import { Kit, mat4, placeModel, type Vec } from './kit';
import type { MaterialLib } from './materials';
import type { TierSettings } from './quality';

/** Medidas en coordenadas del camión (frente hacia +Z, centrado): ver scripts/models.mjs. */
export const TRUCK = {
  cabBackZ: 1.04, // fondo de la cabina
  frameTopY: 0.79, // largueros del bastidor
  rearZ: -2.76,
  box: { outerL: 3.3, outerW: 2.06, sideH: 0.4, floorY: 0.95, gap: 0.08 },
};

/**
 * Camión + caja, con la caja centrada en z = bedZ (coordenadas locales del vehículo).
 * Devuelve el grupo y la altura del piso de carga (para el hormigón de "See it in action").
 */
export function buildTruck(_cfg: FiboConfig, lib: MaterialLib, tier: TierSettings, model: Object3D, bedZ: number): Group {
  const kit = new Kit(lib, tier);
  const B = TRUCK.box;
  const boxFront = TRUCK.cabBackZ - B.gap, boxCenter = boxFront - B.outerL / 2;
  const dz = bedZ - boxCenter; // corrimiento del camión para que la caja quede bajo la salida
  placeModel(kit, model, [mat4(0, 0, dz)]);
  const z0 = boxFront - B.outerL + dz, z1 = boxFront + dz, zc = (z0 + z1) / 2;
  const hw = B.outerW / 2;
  const fy = B.floorY;
  // falso chasis y travesaños sobre los largueros
  for (const sx of [-0.45, 0.45]) kit.box('darkMetal', 0.1, fy - 0.04 - TRUCK.frameTopY, B.outerL - 0.1, sx, (fy - 0.04 + TRUCK.frameTopY) / 2, zc, 0.01);
  for (let i = 0; i <= 6; i++) kit.box('darkMetal', B.outerW - 0.04, 0.08, 0.06, 0, fy - 0.08, z0 + 0.1 + ((B.outerL - 0.2) * i) / 6, 0.01);
  // piso de chapa
  kit.box('bedSteel', B.outerW, 0.04, B.outerL, 0, fy - 0.02, zc, 0.005);
  // frontal alto con rejilla de protección de cabina
  const fh = 1.05;
  kit.box('alu', B.outerW, B.sideH + 0.05, 0.06, 0, fy + (B.sideH + 0.05) / 2, z1 - 0.03, 0.01);
  const gridBars: [Vec, Vec][] = [];
  for (let i = 0; i <= 8; i++) { const x = -hw + 0.08 + (i * (B.outerW - 0.16)) / 8; gridBars.push([[x, fy + B.sideH, z1 - 0.03], [x, fy + fh, z1 - 0.03]]); }
  for (const yy of [fy + B.sideH + 0.02, fy + (B.sideH + fh) / 2, fy + fh]) gridBars.push([[-hw + 0.04, yy, z1 - 0.03], [hw - 0.04, yy, z1 - 0.03]]);
  kit.bars('galv', gridBars, 0.03, true);
  for (const sx of [-1, 1]) kit.box('darkMetal', 0.08, fh, 0.08, sx * (hw - 0.04), fy + fh / 2, z1 - 0.04, 0.01);
  // barandas de aluminio acanalado (laterales y trasera) con nervios, bisagras abajo y cierres arriba
  const side = (cx: number, cz: number, len: number, alongZ: boolean) => {
    const w = alongZ ? 0.04 : len, d = alongZ ? len : 0.04;
    kit.box('alu', w, B.sideH, d, cx, fy + B.sideH / 2, cz, 0.008);
    for (let k = 1; k < 5; k++) {
      const y = fy + (B.sideH * k) / 5;
      kit.box('aluDark', alongZ ? 0.012 : len - 0.04, 0.012, alongZ ? len - 0.04 : 0.012, cx + (alongZ ? Math.sign(cx) * 0.022 : 0), y, cz + (alongZ ? 0 : Math.sign(cz - zc) * 0.022), 0);
    }
    // bisagras
    const n = Math.max(2, Math.round(len / 0.9));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n - 0.5;
      const hx = alongZ ? cx : cx + t * len, hz = alongZ ? cz + t * len : cz;
      kit.cyl('darkMetal', 0.025, 0.025, 0.1, hx + (alongZ ? Math.sign(cx) * 0.03 : 0), fy + 0.02, hz + (alongZ ? 0 : Math.sign(cz - zc) * 0.03), alongZ ? 'z' : 'x', 8);
    }
    // cierres en las esquinas
    for (const e of [-0.5, 0.5]) {
      const lx = alongZ ? cx + Math.sign(cx) * 0.035 : cx + e * (len - 0.12), lz = alongZ ? cz + e * (len - 0.12) : cz + Math.sign(cz - zc) * 0.035;
      kit.box('darkMetal', 0.05, 0.12, 0.05, lx, fy + B.sideH - 0.1, lz, 0.01);
    }
  };
  side(-hw + 0.02, zc, B.outerL - 0.06, true);
  side(hw - 0.02, zc, B.outerL - 0.06, true);
  side(0, z0 + 0.02, B.outerW - 0.04, false);
  // postes de esquina
  for (const sx of [-1, 1]) kit.box('darkMetal', 0.07, B.sideH + 0.04, 0.07, sx * (hw - 0.035), fy + (B.sideH + 0.04) / 2, z0 + 0.035, 0.01);
  // guardabarros traseros sobre las ruedas (eje trasero del modelo ≈ z −1,26 antes del corrimiento)
  const rearAxle = -1.26 + dz;
  for (const sx of [-1, 1]) {
    kit.box('rubber', 0.3, 0.02, 0.95, sx * 0.85, fy - 0.12, rearAxle, 0.01);
    kit.box('rubber', 0.3, 0.32, 0.01, sx * 0.85, fy - 0.28, rearAxle - 0.47, 0);
  }
  // ganchos de amarre
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) kit.cyl('darkMetal', 0.015, 0.015, 0.08, sx * (hw + 0.01), fy - 0.06, z0 + 0.4 + i * 0.8, 'x', 6);
  // paragolpes trasero con luces
  kit.box('darkMetal', 1.9, 0.12, 0.1, 0, 0.55, z0 - 0.08, 0.02);
  for (const sx of [-1, 1]) {
    kit.box('tailLight', 0.22, 0.09, 0.03, sx * 0.72, 0.62, z0 - 0.12, 0.01);
    kit.bar('darkMetal', [sx * 0.72, 0.6, z0 - 0.06], [sx * 0.72, fy - 0.08, z0 + 0.1], 0.04);
  }
  const g = kit.build('truck');
  g.userData.bedFloorY = fy;
  g.userData.bedZ = zc;
  return g;
}
