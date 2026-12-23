// Vehículo receptor de "See it in action": camión volcador genérico de tres ejes, sin marca ni librea reconocible,
// al nivel del tractor (cabina hueca con vidrios e interior, luces, espejos, chasis con ejes y tanques, ruedas reales
// de `build-wheels`, caja con costillas, borde y portón). Medidas supuestas (cfg.visual_details.receiver); el interior
// de la caja y las envolventes son los de `receiver-plan.ts`. Origen: centro de la caja, en el piso; +X hacia la cabina.
import { Color, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry, type Group, type Material, type Matrix4 } from 'three';
import type { KzConfig } from '../config/types';
import { pane } from './build-tractor';
import { rimGeometry, tyreGeometry } from './build-wheels';
import type { EnvLib } from './env-materials';
import { chamferBox, Kit, mat4, type Vec } from './kit';
import type { MaterialLib } from './materials';
import { addDirt, addPaintGrain } from './patch';
import type { TierSettings } from './quality';
import { tyreTexture } from './textures';

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// Materiales propios del camión (pocos y compartidos entre armados): se crean una vez por nivel de calidad.
const libs = new Map<string, MaterialLib>();
function receiverLib(cfg: KzConfig, tier: TierSettings): MaterialLib {
  const R = cfg.visual_details.receiver, low = tier.tier === 'low', key = `${tier.tier}|${R.cab_color}|${R.body_color}|${R.dark_color}`;
  const hit = libs.get(key);
  if (hit) return hit;
  const std = (hex: string, roughness: number, metalness = 0, extra: Partial<MeshStandardMaterial> = {}) =>
    Object.assign(new MeshStandardMaterial({ color: new Color(hex), roughness, metalness }), extra);
  const paint = (hex: string, roughness: number, metalness: number, clearcoat: number) =>
    low ? std(hex, roughness, metalness) : new MeshPhysicalMaterial({ color: new Color(hex), roughness, metalness, clearcoat, clearcoatRoughness: 0.2 });
  const tyreMap = tyreTexture(low ? 256 : 512, '');
  const m: Record<string, Material> = {
    tractorBody: paint(R.cab_color, 0.42, 0.1, 0.6),
    body: paint(R.body_color, 0.55, 0.3, 0.15),
    tractorDark: std(R.dark_color, 0.6, 0.3),
    frame: std('#202326', 0.62, 0.35),
    glass: std('#1b262c', 0.05, 0.6, { envMapIntensity: 2.4, transparent: true, opacity: 0.66, depthWrite: false }),
    lampGlass: std('#dfe8ec', 0.04, 0.3, { envMapIntensity: 2.2, transparent: true, opacity: 0.3, depthWrite: false }),
    rubber: std('#17181a', 0.88, 0),
    seat: std('#3a3e42', 0.9, 0),
    steel: std('#9aa0a3', 0.42, 0.75),
    chrome: std('#dfe3e6', 0.12, 1),
    red: std('#a3160f', 0.25, 0.1, { emissive: new Color('#3a0705') }),
    amber: std('#d98a1c', 0.25, 0.1, { emissive: new Color('#402304') }),
    lens: std('#f1efe6', 0.2, 0.2),
    tyre: std('#1b1b1b', 0.9, 0, { map: tyreMap, bumpMap: tyreMap, bumpScale: 1.6 }),
    rim: std('#c2c6c8', 0.42, 0.7, { side: DoubleSide, vertexColors: true }),
  };
  for (const k of ['tractorBody', 'body']) addPaintGrain(m[k] as MeshStandardMaterial, 0.5);
  addDirt(m.tractorBody as MeshStandardMaterial, { top: 1.5, bottom: 0.3, amount: 0.3 });
  addDirt(m.body as MeshStandardMaterial, { top: 2.2, bottom: 0.4, amount: 0.38 });
  addDirt(m.frame as MeshStandardMaterial, { top: 1.2, bottom: 0.1, amount: 0.4 });
  addDirt(m.tyre as MeshStandardMaterial, { top: 0.8, bottom: 0, amount: 0.45, color: [0.2, 0.17, 0.12] });
  const lib = { m } as unknown as MaterialLib;
  libs.set(key, lib);
  return lib;
}

export function buildReceiver(cfg: KzConfig, _env: EnvLib, tier: TierSettings): Group {
  const R = cfg.visual_details.receiver, low = tier.tier === 'low';
  const kit = new Kit(receiverLib(cfg, tier), tier);
  const hx = R.body_len / 2, hw = R.width / 2, w = R.width, wall = R.wall;
  const cab0 = hx + R.cab_gap, cab1 = cab0 + R.cab_len, cl = R.cab_len, cx = (cab0 + cab1) / 2;
  const r = R.tyre_d / 2, tw = R.tyre_w, cy = R.chassis_y;
  const fx = cab0 + 0.85, t1 = -hx + 1.15, t2 = t1 + 1.36; // eje delantero y tándem

  // ---------- Ruedas: simple adelante, duales en el tándem ----------
  const segs = low ? 18 : tier.tier === 'medium' ? 28 : 36, rimR = r * 0.56;
  const tyres: Matrix4[] = [], rims: Matrix4[] = [];
  for (const s of [-1, 1]) {
    const face = s > 0 ? 0 : Math.PI, zf = s * (hw - tw / 2 - 0.02);
    tyres.push(mat4(fx, r, zf));
    rims.push(mat4(fx, r, zf, 0, face, 0));
    for (const x of [t1, t2]) {
      const zo = s * (hw - tw / 2 - 0.03), zi = s * (hw - tw * 1.5 - 0.06);
      tyres.push(mat4(x, r, zo), mat4(x, r, zi));
      // la llanta interior del dual va con el plato hacia adentro
      rims.push(mat4(x, r, zo, 0, face, 0), mat4(x, r, zi, 0, face + Math.PI, 0));
    }
  }
  kit.inst(tyreGeometry(r, tw, rimR, segs), 'tyre', tyres, { name: 'receiver:tyres', wheelR: r });
  kit.inst(rimGeometry(rimR, tw * 0.84, segs, 10), 'rim', rims, { name: 'receiver:rims', wheelR: r });

  // ---------- Chasis, ejes, transmisión, tanques ----------
  const railX0 = -hx - 0.1, railX1 = cab1 - 0.35, rz = 0.42;
  for (const s of [-1, 1]) {
    kit.box('frame', railX1 - railX0, 0.26, 0.09, (railX0 + railX1) / 2, cy - 0.13, s * rz, 0.012);
    // falso chasis de la caja
    kit.box('frame', R.body_len - 0.3, R.body_floor_y - cy - 0.08, 0.1, 0, (R.body_floor_y - 0.08 + cy) / 2, s * rz, 0.012);
    // elásticos del eje delantero y balancín del tándem
    kit.beam('steel', [fx - 0.62, r + 0.2, s * rz], [fx + 0.62, r + 0.2, s * rz], 0.08, 0.07, 0.07, 0.01);
    kit.box('frame', 0.12, cy - 0.26 - r - 0.2, 0.1, fx, (cy - 0.26 + r + 0.2) / 2, s * rz, 0.01);
    kit.beam('steel', [t1 - 0.1, r + 0.16, s * rz], [t2 + 0.1, r + 0.16, s * rz], 0.09, 0.08, 0.08, 0.01);
    kit.prism('frame', [[(t1 + t2) / 2 - 0.22, cy - 0.26], [(t1 + t2) / 2 + 0.22, cy - 0.26], [(t1 + t2) / 2, r + 0.14]], 0.08, s * rz);
  }
  kit.scatter(chamferBox(0.08, 0.18, 2 * rz, 0.01), 'frame', [railX0 + 0.05, t1 - 0.75, (t1 + t2) / 2, t2 + 0.8, hx - 0.6, cab0 + 0.2].map((x) => mat4(x, cy - 0.14, 0)));
  const nb = 9;
  kit.scatter(chamferBox(0.06, 0.09, w - 0.24, 0.008), 'frame', Array.from({ length: nb }, (_, i) => mat4(-hx + 0.25 + (i / (nb - 1)) * (R.body_len - 0.5), R.body_floor_y - 0.125, 0)));
  kit.cyl('frame', 0.07, 0.07, 2 * (hw - tw - 0.06), fx, r, 0, 'z');
  for (const x of [t1, t2]) {
    kit.cyl('frame', 0.085, 0.085, 2 * (hw - 2 * tw - 0.1), x, r, 0, 'z');
    kit.add(new SphereGeometry(0.21, low ? 10 : 16, low ? 8 : 12), 'frame', mat4(x, r, 0));
  }
  kit.tube('steel', [t2 + 0.2, r + 0.03, 0], [fx - 1.0, 0.78, 0], 0.045);
  kit.tube('steel', [t1 + 0.2, r + 0.02, 0], [t2 - 0.2, r + 0.02, 0], 0.04);
  // motor y caja bajo la cabina
  kit.box('frame', 1.5, 0.5, 0.62, fx - 0.3, 0.86, 0, 0.06);
  kit.box('frame', 0.5, 0.26, 0.5, fx + 0.1, 0.52, 0, 0.05);
  // tanque de combustible (izquierda) con zunchos y tapa; caja de baterías y tanques de aire (derecha)
  const tkx = hx - 1.6, tkz = -(hw - 0.36);
  kit.cyl('steel', 0.3, 0.3, 1.1, tkx, 0.72, tkz, 'x');
  for (const dx of [-0.33, 0.33]) kit.cyl('frame', 0.306, 0.306, 0.05, tkx + dx, 0.72, tkz, 'x');
  for (const dx of [-0.55, 0.55]) kit.cyl('steel', 0.27, 0.3, 0.03, tkx + dx * 1.02, 0.72, tkz, 'x');
  kit.cyl('frame', 0.05, 0.05, 0.05, tkx + 0.38, 1.03, tkz - 0.02);
  for (const dx of [-0.33, 0.33]) kit.box('frame', 0.06, 0.1, hw - 0.36 - rz, tkx + dx, cy - 0.2, -(hw - 0.36 + rz) / 2, 0.008);
  kit.box('frame', 0.8, 0.46, 0.46, tkx + 0.15, 0.72, hw - 0.33, 0.04);
  kit.box('rubber', 0.72, 0.02, 0.4, tkx + 0.15, 0.96, hw - 0.33);
  for (const dz of [0, -0.27]) kit.cyl('steel', 0.12, 0.12, 0.75, tkx - 0.9, 0.74, hw - 0.3 + dz, 'x');
  // escape vertical detrás de la cabina, con protector
  const exx = cab0 - 0.13, exz = hw - 0.26;
  kit.cyl('steel', 0.05, 0.05, R.cab_h + 0.2 - 1.05, exx, (R.cab_h + 0.2 + 1.05) / 2, exz);
  kit.cyl('frame', 0.085, 0.085, 0.9, exx, 1.75, exz);
  kit.tube('chrome', [exx, R.cab_h + 0.2, exz], [exx - 0.07, R.cab_h + 0.3, exz], 0.045);
  // cilindro de vuelco al frente de la caja
  kit.tube('frame', [hx + 0.125, cy - 0.05, 0], [hx + 0.125, R.body_floor_y + 0.7, 0], 0.085);
  kit.tube('chrome', [hx + 0.125, R.body_floor_y + 0.7, 0], [hx + 0.125, R.body_floor_y + 1.15, 0], 0.06);
  kit.box('frame', 0.16, 0.14, 0.3, hx + 0.1, R.body_floor_y + 1.18, 0, 0.015);
  kit.box('frame', 0.2, 0.1, 2 * rz, hx + 0.125, cy - 0.08, 0, 0.012);

  // ---------- Caja volcadora: piso, laterales con costillas y bordes, frente con visera y portón ----------
  const bh = R.body_top_y - R.body_floor_y, by = R.body_floor_y + bh / 2, zw = hw - 0.07;
  kit.box('body', R.body_len, 0.08, w - 0.1, 0, R.body_floor_y - 0.04, 0);
  const ribs: Matrix4[] = [], nr = 8;
  for (const s of [-1, 1]) {
    kit.box('body', R.body_len, bh, 0.04, 0, by, s * zw);
    kit.box('body', R.body_len + 0.04, 0.12, 0.12, 0, R.body_top_y - 0.06, s * (hw - 0.06), 0.022);
    kit.box('body', R.body_len + 0.04, 0.14, 0.1, 0, R.body_floor_y + 0.01, s * (hw - 0.05), 0.02);
    kit.box('body', R.body_len - 0.1, 0.07, 0.035, 0, by + 0.05, s * (hw - 0.033), 0.01);
    for (let i = 0; i < nr; i++) ribs.push(mat4(-hx + 0.09 + (i / (nr - 1)) * (R.body_len - 0.18), by, s * (hw - 0.026)));
    // ganchos de la lona y catadióptricos laterales
    kit.scatter(chamferBox(0.05, 0.04, 0.03, 0.006), 'steel', [0.12, 0.37, 0.63, 0.88].map((k) => mat4(lerp(-hx, hx, k), R.body_floor_y + 0.16, s * (hw - 0.005))), { cast: false });
    kit.scatter(chamferBox(0.1, 0.05, 0.012, 0.004), 'amber', [0.25, 0.5, 0.75].map((k) => mat4(lerp(-hx, hx, k), R.body_floor_y - 0.02, s * (hw + 0.002))), { cast: false });
  }
  kit.scatter(chamferBox(0.09, bh - 0.22, 0.05, 0.014), 'body', ribs);
  // frente (más alto que los laterales) con refuerzos y visera sobre la cabina
  kit.box('body', wall, bh + 0.3, w - 0.06, hx - wall / 2, by + 0.15, 0, 0.01);
  kit.scatter(chamferBox(0.05, bh + 0.2, 0.09, 0.012), 'body', [-0.75, -0.25, 0.25, 0.75].map((k) => mat4(hx + 0.022, by + 0.14, k * hw)));
  kit.box('body', 0.62, 0.05, w - 0.06, hx + 0.28, R.body_top_y + 0.3, 0, 0.014);
  kit.box('body', 0.07, 0.09, w - 0.06, hx + 0.56, R.body_top_y + 0.27, 0, 0.014);
  for (const s of [-1, 1]) kit.prism('body', [[hx, R.body_top_y + 0.28], [hx + 0.5, R.body_top_y + 0.28], [hx, R.body_top_y - 0.1]], 0.03, s * (hw - 0.06));
  // portón trasero abisagrado arriba: marco, travesaños, bisagras y trabas
  const gx = -hx + wall / 2;
  kit.box('body', wall - 0.01, bh - 0.04, w - 0.2, gx, by - 0.02, 0);
  const gz = hw - 0.14, gy0 = R.body_floor_y + 0.06, gy1 = R.body_top_y - 0.1, gxo = -hx - 0.012;
  kit.struts('body', [
    [[gxo, gy0, -gz], [gxo, gy0, gz]], [[gxo, gy1, -gz], [gxo, gy1, gz]], [[gxo, lerp(gy0, gy1, 0.5), -gz], [gxo, lerp(gy0, gy1, 0.5), gz]],
    [[gxo, gy0, -gz], [gxo, gy1, -gz]], [[gxo, gy0, gz], [gxo, gy1, gz]], [[gxo, gy0, 0], [gxo, gy1, 0]],
  ], 0.075, false);
  for (const s of [-1, 1]) {
    kit.box('body', 0.12, bh + 0.02, 0.1, -hx + 0.03, by, s * (hw - 0.06), 0.02);
    kit.cyl('steel', 0.035, 0.035, 0.16, -hx - 0.01, R.body_top_y - 0.03, s * (hw - 0.14), 'z');
    kit.box('steel', 0.09, 0.16, 0.05, -hx - 0.03, R.body_top_y - 0.1, s * (hw - 0.16), 0.01);
    kit.box('steel', 0.1, 0.12, 0.05, -hx - 0.04, R.body_floor_y + 0.02, s * (hw - 0.22), 0.012);
    kit.cyl('steel', 0.022, 0.022, 0.12, -hx - 0.06, R.body_floor_y + 0.06, s * (hw - 0.22), 'z');
  }
  // cola: travesaño con luces, paragolpes antiempotramiento y barreros
  kit.box('frame', 0.1, 0.16, w - 0.16, -hx - 0.1, 0.98, 0, 0.014);
  kit.box('frame', 0.1, 0.12, w - 0.2, -hx - 0.14, 0.56, 0, 0.02);
  for (const s of [-1, 1]) {
    kit.beam('frame', [-hx - 0.12, 0.6, s * rz], [-hx + 0.25, cy - 0.2, s * rz], 0.07, 0.08, 0.08, 0.01);
    const lz = s * (hw - 0.28);
    kit.box('rubber', 0.04, 0.13, 0.4, -hx - 0.155, 0.98, lz, 0.01);
    kit.box('red', 0.02, 0.1, 0.16, -hx - 0.18, 0.98, lz + s * 0.1, 0.004, [0, 0, 0], { cast: false });
    kit.box('amber', 0.02, 0.1, 0.1, -hx - 0.18, 0.98, lz - s * 0.04, 0.004, [0, 0, 0], { cast: false });
    kit.box('lens', 0.02, 0.1, 0.08, -hx - 0.18, 0.98, lz - s * 0.14, 0.004, [0, 0, 0], { cast: false });
    kit.box('rubber', 0.015, 0.5, 2 * tw + 0.08, t1 - r - 0.14, 0.52, s * (hw - tw - 0.04));
    // guardabarros del tándem: un arco por rueda, unidos arriba
    for (const x of [t1, t2]) kit.arc('tractorDark', x, r, r + 0.07, r + 0.1, 0.5, Math.PI - 0.5, 2 * tw + 0.1, s * (hw - tw - 0.04));
    kit.box('tractorDark', t2 - t1 - 0.5, 0.03, 2 * tw + 0.1, (t1 + t2) / 2, 2 * r + 0.035, s * (hw - tw - 0.04), 0.008);
  }

  // ---------- Cabina frontal: zócalo, parantes, techo, vidrios, interior ----------
  const y0 = 1.12, belt = 1.98, gt = R.cab_h - 0.17, cw = hw - 0.03;
  kit.box('tractorBody', cl, belt - y0, 2 * cw, cx, (y0 + belt) / 2, 0, 0.075);
  kit.box('tractorBody', cl - 0.22, R.cab_h - gt, 2 * cw - 0.1, cx - 0.11, (R.cab_h + gt) / 2, 0, 0.07);
  kit.box('tractorDark', cl - 0.3, 0.02, 2 * cw - 0.18, cx - 0.11, gt - 0.005, 0);
  const rake = 0.22, tin = 0.05;
  const A = (s: number): [Vec, Vec] => [[cab1 - 0.06, belt - 0.02, s * (cw - 0.05)], [cab1 - 0.06 - rake, gt, s * (cw - 0.05 - tin)]];
  const Bp = (s: number): [Vec, Vec] => [[cab0 + 0.78, belt - 0.02, s * (cw - 0.05)], [cab0 + 0.78, gt, s * (cw - 0.05 - tin)]];
  const Cp = (s: number): [Vec, Vec] => [[cab0 + 0.06, belt - 0.02, s * (cw - 0.05)], [cab0 + 0.06, gt, s * (cw - 0.05 - tin)]];
  for (const s of [-1, 1]) {
    const a = A(s), b = Bp(s), c = Cp(s), o: Vec = [0, 0, s];
    kit.bar('tractorBody', a[0], a[1], 0.1);
    kit.bar('tractorDark', b[0], b[1], 0.07);
    kit.bar('tractorBody', c[0], c[1], 0.12);
    kit.bar('tractorBody', a[1], c[1], 0.09);
    const sh = (q: Vec): Vec => [q[0], q[1], q[2] - s * 0.015];
    kit.add(pane(sh(c[0]), sh(a[0]), sh(a[1]), sh(c[1]), o), 'glass', undefined, { cast: false });
    // puerta: junta, manija, bisagras y estribos
    const dx0 = cab0 + 0.78, dx1 = cab1 - 0.32, dz = s * (cw + 0.004);
    kit.struts('rubber', [[[dx0, belt - 0.02, dz], [dx0, y0 + 0.1, dz]], [[dx0, y0 + 0.1, dz], [dx1, y0 + 0.1, dz]], [[dx1, y0 + 0.1, dz], [dx1 + 0.2, belt - 0.02, dz]]], 0.012, false, { cast: false });
    kit.box('rubber', 0.16, 0.035, 0.03, dx0 + 0.14, belt - 0.2, dz + s * 0.012, 0.01);
    for (const y of [y0 + 0.3, belt - 0.2]) kit.cyl('steel', 0.016, 0.016, 0.08, dx1 + 0.1, y, dz + s * 0.008);
    kit.box('tractorDark', 0.42, 0.04, 0.26, cab1 - 0.42, 0.62, s * (hw - 0.15), 0.012);
    kit.box('tractorDark', 0.42, 0.04, 0.2, cab1 - 0.42, 0.93, s * (hw - 0.13), 0.012);
    kit.box('tractorDark', 0.05, 0.5, 0.24, cab1 - 0.62, 0.78, s * (hw - 0.15), 0.012);
    // pasarruedas delantero y barrero
    kit.arc('tractorDark', fx, r, r + 0.07, r + 0.13, 0.2, Math.PI - 0.2, tw + 0.16, s * (hw - tw / 2 - 0.04));
    kit.box('rubber', 0.015, 0.42, tw + 0.1, fx - r - 0.12, 0.5, s * (hw - tw / 2 - 0.04));
    // espejos: brazo en C y carcasa con el espejo hacia atrás
    const mz = s * (hw + 0.1), my = gt - 0.12;
    kit.hose('tractorDark', [[cab1 - 0.2, my + 0.02, s * (cw - 0.06)], [cab1 - 0.02, my, mz], [cab1 - 0.02, my - 0.66, mz], [cab1 - 0.14, belt + 0.02, s * (cw - 0.02)]], 0.014, { cast: false });
    kit.box('tractorDark', 0.07, 0.44, 0.2, cab1 - 0.03, my - 0.32, mz + s * 0.02, 0.025);
    kit.box('chrome', 0.008, 0.38, 0.15, cab1 - 0.07, my - 0.32, mz + s * 0.02);
    // faros en el paragolpes: carcasa, dos ópticas, lente y giro en la esquina
    const hz2 = s * (hw - 0.36), hlx = cab1 + 0.075;
    kit.box('rubber', 0.05, 0.17, 0.42, hlx - 0.02, 0.74, hz2, 0.02);
    for (const dz2 of [-0.09, 0.09]) {
      kit.cyl('chrome', 0.058, 0.058, 0.016, hlx + 0.008, 0.74, hz2 + dz2, 'x');
      kit.cyl('lens', 0.024, 0.024, 0.014, hlx + 0.02, 0.74, hz2 + dz2, 'x');
    }
    kit.add(chamferBox(0.012, 0.15, 0.4, 0.004), 'lampGlass', mat4(hlx + 0.03, 0.74, hz2), { cast: false });
    kit.box('amber', 0.06, 0.1, 0.07, cab1 + 0.03, 0.74, s * (hw - 0.085), 0.012, [0, 0, 0], { cast: false });
    kit.box('amber', 0.05, 0.04, 0.02, cab1 - 0.4, belt - 0.5, s * (cw + 0.006), 0.006, [0, 0, 0], { cast: false });
  }
  const fl = A(-1), fr = A(1), rl = Cp(-1), rr = Cp(1);
  kit.bar('tractorBody', fl[1], fr[1], 0.09);
  kit.bar('tractorBody', rl[1], rr[1], 0.09);
  kit.add(pane(fl[0], fr[0], fr[1], fl[1], [1, 0, 0]), 'glass', undefined, { cast: false });
  // pared trasera con luneta
  kit.box('tractorBody', 0.05, gt - belt + 0.02, 2 * cw - 0.2, cab0 + 0.045, lerp(belt, gt, 0.5) - 0.3, 0, 0.01, [0, 0, 0]);
  kit.box('tractorBody', 0.05, 0.2, 2 * cw - 0.2, cab0 + 0.045, gt - 0.09, 0, 0.01);
  kit.add(pane([cab0 + 0.05, belt + 0.28, -0.6], [cab0 + 0.05, belt + 0.28, 0.6], [cab0 + 0.05, gt - 0.2, 0.6], [cab0 + 0.05, gt - 0.2, -0.6], [-1, 0, 0]), 'glass', undefined, { cast: false });
  // visera, limpiaparabrisas y luces de gálibo
  kit.box('tractorDark', 0.3, 0.03, 2 * cw - 0.2, cab1 - rake - 0.0, gt + 0.03, 0, 0.012, [0, 0, -0.3]);
  const wp = (k: number, z: number): Vec => [cab1 - 0.06 - rake * k + 0.02, lerp(belt, gt, k), z];
  for (const z0 of [-0.45, 0.4]) {
    kit.tube('rubber', wp(0.03, z0), wp(0.5, z0 - 0.3), 0.008, 5, { cast: false });
    kit.beam('rubber', wp(0.24, z0 - 0.5), wp(0.72, z0 - 0.12), 0.014, 0.022, 0.022, 0, { cast: false });
  }
  kit.scatter(chamferBox(0.04, 0.03, 0.09, 0.008), 'amber', [-0.8, -0.3, 0.3, 0.8].map((k) => mat4(cab1 - rake - 0.2, R.cab_h + 0.012, k * cw)), { cast: false });
  // frente: parrilla con lamas (sin emblema), panel inferior y paragolpes con estribo
  const gw = w - 1.0, gy = 1.52, gh = 0.5;
  kit.box('rubber', 0.02, gh, gw, cab1 + 0.004, gy, 0);
  const nsl = low ? 5 : 7;
  kit.scatter(chamferBox(0.03, 0.02, gw, 0.004), 'steel', Array.from({ length: nsl }, (_, i) => mat4(cab1 + 0.018, gy - gh / 2 + ((i + 0.5) / nsl) * gh, 0, 0, 0, 0.5)), { cast: false });
  for (const dy of [-1, 1]) kit.box('tractorDark', 0.04, 0.035, gw + 0.07, cab1 + 0.012, gy + dy * (gh / 2 + 0.01), 0, 0.01);
  for (const s of [-1, 1]) kit.box('tractorDark', 0.04, gh + 0.05, 0.035, cab1 + 0.012, gy, s * (gw / 2 + 0.018), 0.01);
  kit.box('tractorDark', 0.22, 0.2, w - 0.12, cab1 - 0.13, 1.03, 0, 0.03);
  kit.box('tractorDark', 0.3, 0.4, w, cab1 - 0.08, 0.72, 0, 0.07);
  kit.box('rubber', 0.1, 0.02, w - 1.3, cab1 + 0.02, 0.93, 0);
  kit.box('frame', 0.05, 0.1, 0.3, cab1 + 0.07, 0.55, 0, 0.02);
  // interior: tablero, columna y volante (a la izquierda), dos butacas con apoyacabezas
  kit.box('rubber', cl - 0.2, 0.02, 2 * cw - 0.2, cx, belt + 0.004, 0);
  kit.box('rubber', 0.36, 0.2, 2 * cw - 0.3, cab1 - 0.42, belt + 0.02, 0, 0.05);
  const colA: Vec = [cab1 - 0.5, belt - 0.05, -0.52], colB: Vec = [cab1 - 0.72, belt + 0.2, -0.52];
  kit.tube('rubber', colA, colB, 0.035);
  kit.add(new TorusGeometry(0.21, 0.02, 6, low ? 14 : 22).rotateY(Math.PI / 2).rotateZ(-0.72), 'rubber', mat4(colB[0], colB[1], colB[2]));
  for (const z of [-0.52, 0.52]) {
    const sx = cab0 + 0.62;
    kit.box('seat', 0.5, 0.14, 0.5, sx, belt - 0.14, z, 0.045);
    kit.box('seat', 0.13, 0.62, 0.46, sx - 0.26, belt + 0.2, z, 0.045, [0, 0, 0.12]);
    kit.box('seat', 0.1, 0.16, 0.26, sx - 0.31, belt + 0.6, z, 0.04, [0, 0, 0.12]);
  }
  return kit.build('receiver');
}
