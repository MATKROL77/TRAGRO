// Tractor genérico de 250–300 hp, sin marca ni emblemas (blanco y gris oscuro), enganchado al ojal de la lanza.
// Origen del grupo: el piso bajo el eje trasero; adelante = +X. Incluye el juego de cardanes (grupo aparte).
import { CylinderGeometry, Group } from 'three';
import type { KzConfig } from '../config/types';
import { rimGeometry, tyreGeometry, wheelPair } from './build-running';
import { Kit, segmentMatrix, type Vec } from './kit';
import type { MaterialLib } from './materials';
import type { Plan } from './plan';
import type { TierSettings } from './quality';

export function buildTractor(cfg: KzConfig, p: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const V = cfg.visual_details, TR = V.tractor, T = V.trailer;
  const kit = new Kit(lib, tier);
  const R = TR.rear_tyre_d / 2, rf = TR.front_tyre_d / 2, wb = TR.wheelbase;
  kit.inst(tyreGeometry(R, TR.rear_tyre_w, TR.rear_rim_d / 2, kit.segs + 8, TR.lug_count), 'tyreAg', wheelPair(0, R, TR.rear_track_z), { name: 'tractor:rear-tyres' });
  kit.inst(rimGeometry(TR.rear_rim_d / 2, TR.rear_tyre_w * 0.8, kit.segs, 12), 'rimTractor', wheelPair(0, R, TR.rear_track_z), { name: 'tractor:rear-rims' });
  kit.inst(tyreGeometry(rf, TR.front_tyre_w, TR.front_rim_d / 2, kit.segs + 4, Math.round(TR.lug_count * 0.8)), 'tyreAg', wheelPair(wb, rf, TR.front_track_z), { name: 'tractor:front-tyres' });
  kit.inst(rimGeometry(TR.front_rim_d / 2, TR.front_tyre_w * 0.8, kit.segs, 10), 'rimTractor', wheelPair(wb, rf, TR.front_track_z), { name: 'tractor:front-rims' });

  // chasis, ejes y motor
  const cy = TR.chassis_y, ch = TR.chassis_h, cw = TR.chassis_w;
  kit.box('tractorDark', wb + 0.95, ch, cw, wb / 2 - 0.1, cy + ch / 2, 0, 0.03);
  kit.cyl('tractorDark', 0.2, 0.2, 2 * TR.rear_track_z - TR.rear_tyre_w * 0.5, 0, R, 0, 'z');
  kit.box('tractorDark', 0.2, 0.2, 2 * TR.front_track_z - TR.front_tyre_w * 0.5, wb, rf, 0, 0.02);
  kit.box('tractorDark', 0.5, cy + 0.1 - rf, 0.4, wb, (cy + 0.1 + rf) / 2, 0, 0.02);
  const cabX0 = TR.cab_x - TR.cab_len / 2, cabX1 = TR.cab_x + TR.cab_len / 2, hoodX1 = cabX1 + TR.hood_len;
  kit.box('tractorDark', TR.hood_len - 0.1, TR.hood_y - 0.3 - cy - ch + 0.05, TR.hood_w - 0.14, cabX1 + TR.hood_len / 2 - 0.05, (TR.hood_y - 0.3 + cy + ch) / 2, 0);
  // capó: perfil que baja hacia adelante, parrilla y faros
  const hy = TR.hood_y, hd = TR.hood_drop;
  kit.prism('tractorBody', [[cabX1 - 0.02, hy - 0.42], [hoodX1, hy - hd - 0.5], [hoodX1, hy - hd - 0.1], [hoodX1 - 0.16, hy - hd], [cabX1 - 0.02, hy]], TR.hood_w);
  kit.box('tractorDark', 0.04, 0.34, TR.hood_w - 0.2, hoodX1 + 0.01, hy - hd - 0.3, 0, 0.01);
  for (const s of [-1, 1]) kit.box('lens', 0.03, 0.09, 0.2, hoodX1 + 0.02, hy - hd - 0.58, s * (TR.hood_w / 2 - 0.16), 0.01, [0, 0, 0], { cast: false });
  kit.box('tractorDark', 0.1, 0.42, TR.hood_w, hoodX1 - 0.03, hy - hd - 0.72, 0, 0.02);
  // contrapesos delanteros
  kit.box('tractorDark', TR.weight_len, TR.weight_h, TR.weight_w, hoodX1 + 0.12 + TR.weight_len / 2, cy + TR.weight_h / 2 + 0.02, 0, 0.05);
  kit.box('tractorDark', 0.2, 0.12, 0.5, hoodX1 + 0.06, cy + 0.2, 0);

  // cabina: zócalo entre las ruedas, vidrios con parantes y techo
  const beltY = TR.rear_tyre_d + 0.12, tubW = 2 * (TR.rear_track_z - TR.rear_tyre_w / 2 - 0.04), glassTop = TR.roof_y - TR.roof_t;
  kit.box('tractorDark', TR.cab_len, beltY - TR.cab_base_y, tubW, TR.cab_x, (beltY + TR.cab_base_y) / 2, 0, 0.03);
  const gw = TR.cab_w / 2, gh = glassTop - beltY, gy = (glassTop + beltY) / 2;
  kit.box('tractorBody', TR.cab_len + 0.04, 0.1, TR.cab_w + 0.04, TR.cab_x, beltY + 0.03, 0, 0.02);
  for (const x of [cabX0 + 0.012, cabX1 - 0.012]) kit.box('glass', 0.02, gh, TR.cab_w - 0.1, x, gy, 0, 0, [0, 0, 0], { cast: false });
  for (const s of [-1, 1]) {
    kit.box('glass', TR.cab_len - 0.1, gh, 0.02, TR.cab_x, gy, s * (gw - 0.012), 0, [0, 0, 0], { cast: false });
    for (const x of [cabX0 + 0.04, TR.cab_x - 0.2, cabX1 - 0.04]) kit.box('tractorDark', 0.08, gh + 0.06, 0.08, x, gy, s * (gw - 0.04), 0.015);
    // guardabarros traseros y delanteros
    kit.arc('tractorBody', 0, R, R + 0.07, R + 0.11, 0.55, 2.85, TR.rear_tyre_w + 0.06, s * TR.rear_track_z);
    kit.box('red', 0.03, 0.12, 0.1, -R - 0.02, R + 0.5, s * (TR.rear_track_z + 0.1), 0, [0, 0, 0], { cast: false });
    kit.arc('tractorDark', wb, rf, rf + 0.07, rf + 0.1, 0.5, 2.6, TR.front_tyre_w * 0.85, s * TR.front_track_z);
    kit.bar('tractorDark', [wb - 0.05, rf + rf + 0.07, s * (TR.front_track_z - TR.front_tyre_w * 0.4)], [wb - 0.05, cy + ch - 0.1, s * cw / 2], 0.05);
    // tanques bajo la cabina y espejos
    kit.box('tractorDark', 1.0, 0.5, 0.3, TR.cab_x + 0.55, cy + 0.3, s * (cw / 2 + 0.17), 0.05);
    kit.bar('tractorDark', [cabX1 - 0.04, glassTop - 0.5, s * gw], [cabX1 + 0.1, glassTop - 0.5, s * (gw + 0.3)], 0.025);
    kit.box('tractorDark', 0.03, 0.34, 0.18, cabX1 + 0.1, glassTop - 0.58, s * (gw + 0.32), 0.01);
    // luces de trabajo
    for (const x of [cabX0 - 0.06, cabX1 + 0.06]) kit.box('lens', 0.04, 0.07, 0.16, x, TR.roof_y - TR.roof_t / 2, s * (gw - 0.25), 0.01, [0, 0, 0], { cast: false });
  }
  kit.box('tractorBody', TR.cab_len + 0.22, TR.roof_t, TR.cab_w + 0.1, TR.cab_x, TR.roof_y - TR.roof_t / 2, 0, 0.05);
  kit.cyl('beacon', 0.06, 0.06, 0.13, cabX0 + 0.2, TR.roof_y + 0.065, -gw + 0.25, 'y', 12, false, { cast: false });
  // escape y escalones (a la izquierda)
  kit.cyl('tractorDark', TR.exhaust_d / 2, TR.exhaust_d / 2, TR.roof_y + 0.1 - hy + 0.2, cabX1 + 0.09, (TR.roof_y + 0.1 + hy - 0.2) / 2, gw - 0.1);
  for (let i = 0; i < 3; i++) kit.box('tractorDark', 0.42, 0.04, 0.26, TR.cab_x + 0.62, 0.5 + i * 0.34, -(cw / 2 + 0.4 + (2 - i) * 0.04));
  for (const dx of [-0.21, 0.21]) kit.bar('tractorDark', [TR.cab_x + 0.62 + dx, 0.5, -(cw / 2 + 0.52)], [TR.cab_x + 0.62 + dx, 1.3, -(cw / 2 + 0.36)], 0.03);

  // enganche trasero: brazos, barra de tiro con horquilla y perno, toma de fuerza
  const hx = -TR.hitch_back, hy0 = T.hitch_height;
  for (const s of [-1, 1]) {
    kit.bar('tractorDark', [-0.45, cy + 0.06, s * 0.42], [hx - 0.05, hy0 + 0.12, s * 0.5], 0.07);
    kit.tube('steel', [-0.9, hy0 + 0.17, s * 0.47], [-0.55, cy + ch + 0.05, s * 0.4], 0.025);
  }
  kit.tube('steel', [-0.55, cy + ch - 0.02, 0], [-1.0, cy + ch - 0.12, 0], 0.03);
  kit.box('tractorDark', TR.hitch_back - 0.3, 0.07, 0.12, (hx - 0.42) / 2 + 0.05, hy0 - 0.11, 0);
  for (const dy of [-0.075, 0.075]) kit.box('tractorDark', 0.24, 0.03, 0.14, hx + 0.02, hy0 + dy, 0);
  kit.box('tractorDark', 0.05, 0.2, 0.14, hx + 0.16, hy0, 0);
  kit.cyl('steel', 0.028, 0.028, 0.26, hx, hy0, 0);
  kit.cyl('steel', 0.035, 0.035, 0.2, -0.62, TR.pto_y, 0, 'x');
  const g = kit.build('tractor');
  g.position.x = p.tractor.x;
  return g;
}

/** Juego de cardanes: de la toma de fuerza del tractor a la caja de mando del remolque, con protector. */
export function buildShaft(cfg: KzConfig, p: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const V = cfg.visual_details, TR = V.tractor, T = V.trailer;
  const kit = new Kit(lib, tier);
  const a: Vec = [p.tractor.x - 0.72, TR.pto_y, 0];
  const gx = p.body.x1 + 0.5, gy = T.hitch_height + 0.52;
  const bq: Vec = [gx + 0.17, gy, 0];
  const at = (k: number): Vec => [a[0] + (bq[0] - a[0]) * k, a[1] + (bq[1] - a[1]) * k, 0];
  kit.tube('steel', a, bq, 0.03);
  kit.tube('ptoGuard', at(0.08), at(0.56), 0.075, 14);
  kit.tube('ptoGuard', at(0.5), at(0.92), 0.062, 14);
  kit.add(new CylinderGeometry(0.075, 0.11, 1, 14, 1, true), 'ptoGuard', segmentMatrix(at(0.08), at(0.0)));
  kit.add(new CylinderGeometry(0.1, 0.062, 1, 14, 1, true), 'ptoGuard', segmentMatrix(at(1), at(0.92)));
  // caja de mando sobre la lanza
  kit.box('frame', 0.34, 0.3, 0.3, gx, gy, 0, 0.02);
  kit.box('frame', 0.1, 0.06, 0.9, gx, gy - 0.18, 0);
  for (const s of [-1, 1]) kit.bar('frame', [gx, gy - 0.18, s * 0.4], [gx, p.chassis.bottom - 0.35, s * 0.36], 0.05);
  kit.tube('rubber', [gx - 0.17, gy + 0.05, 0.08], [p.body.x1 + 0.02, p.body.floorY + 0.05, 0.12], 0.018);
  return kit.build('shaft');
}
