// Silo de cemento + tornillo, kiosco, tanque de reciclaje y opcionales de agua, big bag, grupo electrógeno e IBC.
import { CylinderGeometry, Group, LatheGeometry, PlaneGeometry, TorusGeometry, Vector2, type Matrix4 } from 'three';
import type { FiboConfig, Selection } from '../config/types';
import { Kit, mat4, type Vec } from './kit';
import type { MaterialLib } from './materials';
import type { Plan } from './plan';
import type { TierSettings } from './quality';

export function buildSilo(cfg: FiboConfig, plan: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const kit = new Kit(lib, tier);
  const S = cfg.parts.cement_silo;
  const VS = cfg.visual_details.silo;
  const v = plan.silo.variant;
  const { x, z } = plan.silo;
  const R = v.diameter / 2, r = v.cone_outlet_diameter / 2;
  const coneTop = v.cone_tip_y + v.cone_height;
  const cylTop = coneTop + v.cylinder_height;
  const segs = Math.max(16, tier.segments);
  // cuerpo con LatheGeometry: cono + cilindro + techo
  const pts = [
    new Vector2(r, v.cone_tip_y),
    new Vector2(R, coneTop),
    new Vector2(R, cylTop),
    new Vector2(R * 0.98, cylTop + 0.02),
    new Vector2(R * 0.5, cylTop + VS.roof_dome_height * 0.8),
    new Vector2(0.001, cylTop + VS.roof_dome_height),
  ];
  kit.add(new LatheGeometry(pts, segs), 'paint', mat4(x, 0, z));
  // anillos de refuerzo
  const rings: Matrix4[] = [];
  const ringCount = Math.max(2, Math.round(v.cylinder_height / 2.4));
  for (let i = 0; i <= ringCount; i++) rings.push(mat4(x, coneTop + (v.cylinder_height * i) / ringCount, z, Math.PI / 2, 0, 0));
  kit.inst(new TorusGeometry(R + 0.012, 0.022, 6, segs), 'paint', rings, { cast: false });
  // válvula de salida
  kit.cyl('darkMetal', r * 1.1, r * 1.1, VS.outlet_valve_h, x, v.cone_tip_y - VS.outlet_valve_h / 2, z, 'y', 12);
  // patas con riostras
  const legs: [Vec, Vec][] = [];
  const braces: [Vec, Vec][] = [];
  const lr = R * 0.9;
  const corners: [number, number][] = [];
  for (let i = 0; i < S.legs.value; i++) {
    const a = Math.PI / 4 + (i * Math.PI * 2) / S.legs.value;
    corners.push([x + Math.cos(a) * lr, z + Math.sin(a) * lr]);
  }
  for (const [cx, cz] of corners) legs.push([[cx, 0, cz], [cx, coneTop + 0.25, cz]]);
  for (let i = 0; i < corners.length; i++) {
    const [ax, az] = corners[i], [bx, bz] = corners[(i + 1) % corners.length];
    braces.push([[ax, 0.3, az], [bx, coneTop - 0.4, bz]]);
    braces.push([[bx, 0.3, bz], [ax, coneTop - 0.4, az]]);
    braces.push([[ax, coneTop, az], [bx, coneTop, bz]]);
  }
  kit.bars('paint', legs, VS.leg_section);
  kit.bars('paint', braces, VS.brace_section);
  kit.inst(new CylinderGeometry(VS.leg_section * 1.3, VS.leg_section * 1.3, 0.04, 8), 'darkMetal', corners.map(([cx, cz]) => mat4(cx, 0.02, cz)), { cast: false });
  // baranda del techo
  const rh = S.roof_railing_height.value;
  const posts: [Vec, Vec][] = [];
  const pc = Math.max(8, Math.round((Math.PI * 2 * R) / VS.railing_post_spacing));
  for (let i = 0; i < pc; i++) {
    const a = (i / pc) * Math.PI * 2;
    const px = x + Math.cos(a) * (R - 0.05), pz = z + Math.sin(a) * (R - 0.05);
    posts.push([[px, cylTop, pz], [px, cylTop + rh, pz]]);
  }
  kit.bars('galv', posts, 0.04, true);
  const ringsTop: Matrix4[] = [mat4(x, cylTop + rh, z, Math.PI / 2, 0, 0), mat4(x, cylTop + rh * 0.5, z, Math.PI / 2, 0, 0)];
  kit.inst(new TorusGeometry(R - 0.05, 0.022, 6, segs), 'galv', ringsTop, { cast: false });
  // escalera con jaula y descanso (orientada hacia +X/−Z, visible desde la vista inicial)
  const la = -Math.PI / 5;
  const ux = Math.cos(la), uz = Math.sin(la);
  const lx = x + ux * (R + 0.22), lz = z + uz * (R + 0.22);
  const tx = -uz, tz = ux; // tangente
  const lw = VS.ladder_width / 2;
  const top = cylTop + rh;
  for (const s of [-1, 1]) kit.bar('galv', [lx + tx * lw * s, VS.cage_start_y - 2.2, lz + tz * lw * s], [lx + tx * lw * s, top, lz + tz * lw * s], 0.05);
  const rungs: Matrix4[] = [];
  for (let y = VS.cage_start_y - 2.0; y < top; y += VS.ladder_rung_spacing) rungs.push(mat4(lx, y, lz, 0, Math.atan2(-tz, tx), Math.PI / 2));
  kit.inst(new CylinderGeometry(0.016, 0.016, VS.ladder_width, 6), 'galv', rungs, { cast: false });
  // jaula: aros (semicírculos) y montantes
  const hoops: Matrix4[] = [];
  const cageX = lx + ux * VS.cage_radius * 0.8, cageZ = lz + uz * VS.cage_radius * 0.8;
  for (let y = VS.cage_start_y; y <= top - 0.3; y += VS.cage_hoop_spacing) hoops.push(mat4(cageX, y, cageZ, Math.PI / 2, 0, -la - Math.PI / 2));
  kit.inst(new TorusGeometry(VS.cage_radius, 0.018, 5, 16, Math.PI), 'galv', hoops, { cast: false });
  const staves: [Vec, Vec][] = [];
  for (let k = 0; k <= 4; k++) {
    const a = -Math.PI / 2 + (k / 4) * Math.PI;
    const ox = Math.cos(a) * VS.cage_radius, oz = Math.sin(a) * VS.cage_radius;
    const wx = cageX + ux * oz + tx * ox, wz = cageZ + uz * oz + tz * ox;
    staves.push([[wx, VS.cage_start_y, wz], [wx, top - 0.3, wz]]);
  }
  kit.bars('galv', staves, 0.03);
  // descanso intermedio
  const ry = coneTop + v.cylinder_height * VS.rest_platform_ratio;
  const ps = VS.rest_platform_size;
  kit.box('grating', ps, 0.05, ps, lx + ux * 0.25, ry, lz + uz * 0.25, 0.01, [0, -la, 0]);
  // tornillo de cemento: salida del cono → boca del mezclador
  const SC = cfg.visual_details.screw;
  const d = plan.model.geometry_3d.mixer_drum_diameter;
  const dirX = -x, dirZ = -z;
  const dl = Math.hypot(dirX, dirZ) || 1;
  const ix = x + (dirX / dl) * (dl - d * SC.inlet_offset_ratio), iz = z + (dirZ / dl) * (dl - d * SC.inlet_offset_ratio);
  const sd = cfg.parts.cement_screw.diameter.value;
  kit.tube('galv', [x, SC.outlet_y, z], [ix, SC.inlet_y, iz], sd / 2, Math.max(8, Math.round(tier.segments / 2)));
  kit.cyl('motor', sd * 0.7, sd * 0.7, 0.35, x, SC.outlet_y - 0.05, z, 'y', 10);
  kit.tube('darkMetal', [ix, SC.inlet_y, iz], [ix, cfg.parts.mixer.drum_top_y.value + 0.06, iz], sd / 2 * 0.9, 10);
  if (plan.bigBag) buildBigBag(kit, cfg, plan);
  return kit.build('silo');
}

function buildBigBag(kit: Kit, cfg: FiboConfig, plan: Plan) {
  const B = cfg.parts.big_bag_silo;
  const VB = cfg.visual_details.big_bag;
  const { x, z } = plan.bigBag!;
  const fr = B.footprint.x / 2;
  const H = B.height.value;
  const legs: [Vec, Vec][] = [];
  const rings: [Vec, Vec][] = [];
  const pts: [number, number][] = [];
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i * Math.PI) / 4;
    pts.push([x + Math.cos(a) * fr, z + Math.sin(a) * fr]);
  }
  for (const [px, pz] of pts.filter((_p, i) => i % 2 === 0)) legs.push([[px, 0, pz], [px, H, pz]]);
  for (let i = 0; i < 8; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 8];
    for (const y of [H * 0.45, H]) rings.push([[ax, y, az], [bx, y, bz]]);
  }
  kit.bars('galv', legs, VB.frame_section);
  kit.bars('galv', rings, VB.frame_section * 0.6);
  // bolsa y cono
  const bagTop = H * VB.bag_top_ratio;
  kit.add(new CylinderGeometry(fr * 0.86, fr * 0.8, bagTop - H * 0.45 - 0.1, 8), 'bigBag', mat4(x, (bagTop + H * 0.45 + 0.1) / 2, z, 0, Math.PI / 8, 0));
  kit.add(new CylinderGeometry(fr * 0.8, 0.12, VB.cone_height, 8), 'galv', mat4(x, H * 0.45 - VB.cone_height / 2 + 0.05, z, 0, Math.PI / 8, 0));
  const r = cfg.parts.big_bag_silo.auger_diameter.value / 2;
  kit.tube('galv', [x, H * 0.45 - VB.cone_height + 0.1, z], [x * 0.35, cfg.parts.mixer.drum_top_y.value + 0.15, z * 0.3], r, 10);
}

export function buildKiosk(cfg: FiboConfig, sel: Selection, plan: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const kit = new Kit(lib, tier);
  const K = cfg.parts.kiosk;
  const VK = cfg.visual_details.kiosk;
  const ps = K.post_section.value;
  const b = K.body;
  const sc = K.screen;
  const cy = K.screen_center_y.value;
  // isla de hormigón
  kit.boxOn('concrete', K.footprint.x + 0.3, 0.15, K.footprint.z + 0.3, 0, 0, 0, 0.04);
  kit.boxOn('darkMetal', VK.base_size, 0.05, VK.base_size, 0, 0.15, 0, 0.01);
  // poste hasta el techito
  kit.box('kiosk', ps, K.hood.top_y - 0.15, ps, -b.d / 2 - ps / 2 + 0.02, 0.15 + (K.hood.top_y - 0.15) / 2, 0, 0.02);
  // cuerpo (frente hacia +X, hacia el carril)
  kit.box('kiosk', b.d, b.h, b.w, 0, cy, 0, 0.04);
  kit.box('screenBezel', 0.012, sc.h + 0.05, sc.w + 0.05, b.d / 2 + 0.003, cy + 0.04, 0, 0.004);
  kit.add(new PlaneGeometry(sc.w, sc.h), 'screen', mat4(b.d / 2 + 0.011, cy + 0.04, 0, 0, Math.PI / 2, 0), { cast: false });
  // lector de tarjeta (siempre)
  const cr = VK.card_reader;
  kit.box('screenBezel', cr.d, cr.h, cr.w, b.d / 2 + cr.d / 2, cy - b.h / 2 + cr.h / 2 + 0.03, b.w / 2 - cr.w / 2 - 0.04, 0.01);
  if (sel.payment_rfid === true) {
    const rf = VK.rfid_reader;
    kit.box('screenBezel', rf.d, rf.h, rf.w, b.d / 2 + rf.d / 2, cy - b.h / 2 + rf.h / 2 + 0.03, -b.w / 2 + rf.w / 2 + 0.04, 0.01);
    kit.box('marking', 0.004, rf.h * 0.5, rf.w * 0.5, b.d / 2 + rf.d + 0.002, cy - b.h / 2 + rf.h / 2 + 0.03, -b.w / 2 + rf.w / 2 + 0.04);
  }
  if (sel.payment_pos_barcode === true) {
    const bc = VK.barcode_scanner;
    kit.box('darkMetal', bc.d, bc.h, bc.w, b.d / 2 + bc.d / 2, cy - b.h / 2 - bc.h / 2, 0, 0.012);
  }
  // techito
  kit.box('kiosk', K.hood.d, 0.07, K.hood.w, 0.08, K.hood.top_y - 0.035, 0, 0.025);
  kit.box('darkMetal', K.hood.d * 0.9, 0.012, K.hood.w * 0.9, 0.08, K.hood.top_y - 0.075, 0, 0.004);
  const g = kit.build('kiosk');
  g.position.set(plan.kiosk.x, 0, plan.kiosk.z);
  return g;
}

export function buildWater(cfg: FiboConfig, sel: Selection, plan: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const kit = new Kit(lib, tier);
  const T = cfg.parts.recycling_tank;
  const VT = cfg.visual_details.recycling_tank;
  const { x, z, sizeX, sizeZ } = plan.tank;
  const h = T.height.value;
  const w = VT.wall;
  const alongX = sizeX >= sizeZ;
  // paredes
  kit.boxOn('paint', sizeX, h, w, x, 0, z - sizeZ / 2 + w / 2, 0.02);
  kit.boxOn('paint', sizeX, h, w, x, 0, z + sizeZ / 2 - w / 2, 0.02);
  kit.boxOn('paint', w, h, sizeZ - w * 2, x - sizeX / 2 + w / 2, 0, z, 0.02);
  kit.boxOn('paint', w, h, sizeZ - w * 2, x + sizeX / 2 - w / 2, 0, z, 0.02);
  kit.boxOn('paint', sizeX, 0.06, sizeZ, x, 0, z);
  // 3 cámaras
  const ch = T.chambers.value;
  for (let i = 1; i < ch; i++) {
    const t = i / ch - 0.5;
    if (alongX) kit.boxOn('paint', w * 0.8, h * 0.9, sizeZ - w * 2, x + t * sizeX, 0, z);
    else kit.boxOn('paint', sizeX - w * 2, h * 0.9, w * 0.8, x, 0, z + t * sizeZ);
  }
  kit.box('water', sizeX - w * 2, 0.01, sizeZ - w * 2, x, h - VT.water_below_top, z, 0, [0, 0, 0], { cast: false });
  // borde superior (marco, deja ver el agua y las 3 cámaras)
  const lip = 0.08;
  kit.box('darkMetal', sizeX + 0.04, 0.04, lip, x, h + 0.02, z - sizeZ / 2 + lip / 2 - 0.02, 0.01, [0, 0, 0], { cast: false });
  kit.box('darkMetal', sizeX + 0.04, 0.04, lip, x, h + 0.02, z + sizeZ / 2 - lip / 2 + 0.02, 0.01, [0, 0, 0], { cast: false });
  kit.box('darkMetal', lip, 0.04, sizeZ, x - sizeX / 2 + lip / 2 - 0.02, h + 0.02, z, 0.01, [0, 0, 0], { cast: false });
  kit.box('darkMetal', lip, 0.04, sizeZ, x + sizeX / 2 - lip / 2 + 0.02, h + 0.02, z, 0.01, [0, 0, 0], { cast: false });
  // canaleta telescópica: desde la planta hasta el tanque
  if (plan.tank.chute) {
    const fromX = -plan.plantHalfWidth + 0.1, toX = x + sizeX / 2 - 0.3;
    const y0 = 1.15, y1 = h + 0.1;
    const len = Math.hypot(fromX - toX, y0 - y1);
    const ang = Math.atan2(y0 - y1, fromX - toX);
    const cx = (fromX + toX) / 2, cyy = (y0 + y1) / 2;
    kit.box('galv', len, 0.03, VT.chute_width, cx, cyy, z, 0.01, [0, 0, ang]);
    for (const s of [-1, 1]) kit.box('galv', len, 0.16, 0.02, cx, cyy + 0.07, z + s * VT.chute_width / 2, 0.005, [0, 0, ang]);
    kit.bar('galv', [cx, 0, z + VT.chute_width / 2 + 0.05], [cx, cyy - 0.05, z + VT.chute_width / 2 + 0.05], 0.06);
  }
  const SE = cfg.parts.small_equipment;
  const sideZ = z + sizeZ / 2 + 0.45;
  if (sel.recycled_water_pump === true) {
    const p = SE.recycled_water_pump;
    kit.boxOn('motor', p.w, p.h, p.d, x + sizeX / 2 - p.w / 2, 0, sideZ, 0.03);
    kit.tube('galv', [x + sizeX / 2 - p.w / 2, p.h, sideZ], [x + sizeX / 2 - p.w / 2, h + 0.1, z + sizeZ / 2 - 0.1], 0.03, 8);
  }
  if (sel.ph_neutraliser === true) {
    const p = SE.ph_neutraliser;
    kit.boxOn('kiosk', p.w, p.h, p.d, x - sizeX / 2 + p.w / 2, 0, sideZ + 0.1, 0.04);
    kit.box('screenBezel', 0.01, 0.2, 0.25, x - sizeX / 2 + p.w + 0.005, p.h * 0.7, sideZ + 0.1);
  }
  if (sel.extra_water_storage === true) {
    const e = SE.extra_water_tank;
    const ex = x - sizeX / 2 - e.x / 2 - 0.05;
    kit.boxOn('paint', e.x, e.h, e.z, ex, 0, z, 0.05);
    kit.box('darkMetal', e.x + 0.04, 0.04, e.z + 0.04, ex, e.h + 0.02, z, 0.01);
  }
  return kit.build('water');
}

export function buildExtras(cfg: FiboConfig, plan: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const kit = new Kit(lib, tier);
  const VG = cfg.visual_details.generator;
  if (plan.generator) {
    const { x, z, size } = plan.generator;
    kit.boxOn('darkMetal', size.x + 0.1, VG.base_h, size.z + 0.1, x, 0, z, 0.02);
    kit.boxOn('generator', size.x, size.h - VG.base_h, size.z, x, VG.base_h, z, 0.06);
    // rejillas
    const vents: Matrix4[] = [];
    for (let i = 0; i < 6; i++) vents.push(mat4(x - size.x * 0.32 + i * 0.07, size.h * 0.55, z + size.z / 2 + 0.004));
    kit.inst(new PlaneGeometry(0.035, size.h * 0.45), 'darkMetal', vents, { cast: false });
    kit.cyl('darkMetal', 0.06, 0.06, 0.35, x + size.x * 0.35, size.h + 0.17, z, 'y', 10);
  }
  const ibc = cfg.parts.small_equipment.additive_ibc;
  const VI = cfg.visual_details.ibc;
  for (const b of plan.ibcs) {
    kit.boxOn('galv', ibc.w, VI.pallet_h, ibc.d, b.x, 0, b.z, 0.01);
    kit.boxOn('ibc', ibc.w - 0.06, ibc.h - VI.pallet_h - 0.04, ibc.d - 0.06, b.x, VI.pallet_h, b.z, 0.08);
    const bars: [Vec, Vec][] = [];
    const hx = ibc.w / 2, hz = ibc.d / 2, y0 = VI.pallet_h, y1 = ibc.h;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bars.push([[b.x + sx * hx, y0, b.z + sz * hz], [b.x + sx * hx, y1, b.z + sz * hz]]);
    for (const y of [y0 + (y1 - y0) / 2, y1]) {
      bars.push([[b.x - hx, y, b.z - hz], [b.x + hx, y, b.z - hz]], [[b.x - hx, y, b.z + hz], [b.x + hx, y, b.z + hz]]);
      bars.push([[b.x - hx, y, b.z - hz], [b.x - hx, y, b.z + hz]], [[b.x + hx, y, b.z - hz], [b.x + hx, y, b.z + hz]]);
    }
    kit.bars('galv', bars, VI.cage_tube * 2, true, { cast: false });
    kit.cyl('darkMetal', 0.08, 0.08, 0.06, b.x, ibc.h + 0.01, b.z, 'y', 10);
  }
  return kit.build('extras');
}
