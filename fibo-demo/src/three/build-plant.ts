// Planta: F/FS (bastidor, tolvas, mezclador, módulo de extremo) o FP (cuerpo + Inliner).
import { BoxGeometry, ExtrudeGeometry, Path, PlaneGeometry, Shape, type Group, type Matrix4 } from 'three';
import type { FiboConfig, Selection } from '../config/types';
import { heapGeometry, hopperGeometry, Kit, mat4, type Vec } from './kit';
import type { MaterialLib } from './materials';
import type { Plan, StairPlan } from './plan';
import type { TierSettings } from './quality';

interface Ctx { cfg: FiboConfig; sel: Selection; plan: Plan; kit: Kit; lib: MaterialLib; tier: TierSettings; pause: () => Promise<void> }

/** Patas con riostras diagonales entre pares de patas consecutivas a lo largo de Z. */
function legsAndBraces(c: Ctx, xs: number[], zs: number[], legTopY: number) {
  const P = c.cfg.parts.plant_frame;
  const ls = P.leg_section.value;
  const legs: [Vec, Vec][] = [];
  const braces: [Vec, Vec][] = [];
  for (const x of xs) {
    for (const z of zs) legs.push([[x, 0, z], [x, legTopY, z]]);
    for (let i = 0; i < zs.length - 1; i++) {
      const z0 = zs[i], z1 = zs[i + 1];
      if (Math.abs(z1 - z0) < 0.4) continue;
      braces.push([[x, 0.12, z0 + ls / 2], [x, legTopY - 0.05, z1 - ls / 2]]);
    }
  }
  c.kit.bars('paint', legs, ls);
  c.kit.bars('paint', braces, c.cfg.visual_details.frame.brace_section);
  // placas de apoyo
  const plates = legs.map(([a]) => mat4(a[0], 0.01, a[2]));
  c.kit.inst(new BoxGeometry(ls * 2.2, 0.02, ls * 2.2), 'darkMetal', plates, { cast: false });
}

/** Barandas: postes instanciados + pasamanos y rodapié. */
function railing(c: Ctx, path: Vec[], height: number, postSpacing: number, tube: number, toe = false) {
  const posts: [Vec, Vec][] = [];
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(len / postSpacing));
    for (let k = 0; k <= n; k++) {
      if (i > 0 && k === 0) continue;
      const t = k / n;
      const p: Vec = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      posts.push([p, [p[0], p[1] + height, p[2]]]);
    }
    for (const f of [1, 0.5]) c.kit.tube('galv', [a[0], a[1] + height * f, a[2]], [b[0], b[1] + height * f, b[2]], tube / 2);
    if (toe) {
      // rodapié de 12 cm
      const len2 = Math.hypot(b[0] - a[0], b[2] - a[2]);
      c.kit.box('galv', len2, 0.12, 0.012, (a[0] + b[0]) / 2, a[1] + 0.06, (a[2] + b[2]) / 2, 0, [0, -Math.atan2(b[2] - a[2], b[0] - a[0]), 0], { cast: false });
    }
  }
  c.kit.bars('galv', posts, tube, true);
}

/** Escalera corta con peldaños instanciados y barandas, sube a lo largo de +Z hasta (x, topY, zTop). */
/** Escalera corta (posición, sentido y largo del plan): peldaños instanciados, largueros y barandas. */
function stair(c: Ctx, st: StairPlan) {
  const M = c.cfg.visual_details.mixer;
  const { x, zTop, topY, width, dir, run } = st;
  const z0 = zTop - dir * run;
  const n = Math.max(2, Math.round(topY / M.stair_rung_spacing));
  const treads: Matrix4[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    treads.push(mat4(x, topY * t - 0.02, z0 + dir * (run * t - 0.08)));
  }
  c.kit.inst(c.kit.rboxGeom(width - 0.06, 0.04, 0.22, 0.01), 'grating', treads);
  for (const s of [-1, 1]) {
    const xs = x + s * (width / 2 - 0.02);
    c.kit.bar('galv', [xs, 0, z0 - dir * 0.05], [xs, topY, zTop], 0.05);
    railing(c, [[xs, 0.02, z0 - dir * 0.05], [xs, topY, zTop]], M.railing_height, M.railing_post_spacing * 0.8, M.rail_tube_d);
  }
}

function mixer(c: Ctx, cx: number, cz: number, sectionW: number, sectionL: number, withStairs: boolean) {
  const { kit, cfg } = c;
  const M = cfg.parts.mixer;
  const VM = cfg.visual_details.mixer;
  const d = c.plan.model.geometry_3d.mixer_drum_diameter;
  const top = M.drum_top_y.value;
  const h = M.drum_height.value;
  const supY = VM.drum_support_y;
  const frameTop = cfg.parts.plant_frame.top_y.value;
  const segs = kit.segs;
  // soporte del tambor
  kit.cyl('paint', d / 2 * 0.86, d / 2 * 0.9, supY - frameTop, cx, (supY + frameTop) / 2, cz, 'y', segs);
  // tambor
  kit.cyl('paint', d / 2, d / 2, h, cx, top - h / 2, cz, 'y', segs);
  kit.cyl('hopperDark', d / 2 + 0.03, d / 2 + 0.03, 0.06, cx, top + 0.03, cz, 'y', segs);
  kit.cyl('paint', d / 2 + 0.035, d / 2 + 0.035, 0.08, cx, top - h + 0.04, cz, 'y', segs);
  // motor-reductor
  const ds = M.drive_size;
  const dx = cx - d * VM.drive_offset_ratio;
  kit.box('darkMetal', ds.w, M.drive_top_y.value - top - 0.06 - 0.18, ds.d, dx, (top + 0.06 + M.drive_top_y.value - 0.18) / 2, cz, 0.04);
  kit.cyl('motor', ds.w * 0.42, ds.w * 0.42, 0.36, dx, M.drive_top_y.value - 0.18, cz, 'y', segs);
  kit.cyl('motor', ds.w * 0.3, ds.w * 0.3, 0.12, dx, M.drive_top_y.value - 0.06, cz, 'y', segs);
  // compuerta de descarga bajo el tambor, centrada sobre la tolva de recepción de la cinta, con faldones de goma
  const gate = VM.gate_size;
  const conv = c.plan.conveyor, fi = cfg.visual_details.conveyor.funnel_inlet;
  const funnelX = conv.inlet.x + 0.1 + fi.l / 2, funnelTop = conv.inlet.y + 0.05 + fi.h;
  const gx = Math.max(cx - d / 2 + gate / 2 + 0.05, Math.min(cx + d / 2 - gate / 2 - 0.05, funnelX));
  const gz = Math.max(cz - d / 2 + gate / 2, Math.min(cz + d / 2 - gate / 2, conv.inlet.z));
  const drumBottom = top - h;
  kit.box('paint', gate + 0.08, Math.max(0.06, drumBottom - funnelTop - 0.04), gate + 0.08, gx, (drumBottom + funnelTop + 0.04) / 2, gz, 0.02);
  // actuador de la compuerta (cilindro neumático al costado)
  kit.cyl('galv', 0.035, 0.035, 0.5, gx, drumBottom - 0.06, gz + gate / 2 + 0.12, 'x', 10);
  // faldones de goma que entran en la tolva
  for (const sd of [-1, 1]) {
    kit.box('rubber', gate, 0.14, 0.012, gx, funnelTop - 0.03, gz + sd * (gate / 2 - 0.01), 0);
    kit.box('rubber', 0.012, 0.14, gate, gx + sd * (gate / 2 - 0.01), funnelTop - 0.03, gz, 0);
  }
  // Plataforma de servicio a la altura del soporte del tambor: cubre la sección del mezclador (con el hueco
  // del tambor), un rellano une la escalera (lado +X, desde la losa) y la baranda perimetral con rodapié
  // cierra todo salvo la llegada de la escalera. Desde la plataforma se alcanza la tapa de inspección.
  {
    const W = sectionW, L = sectionL;
    const th = VM.platform_thickness;
    const shape = new Shape();
    shape.moveTo(-W / 2, -L / 2); shape.lineTo(W / 2, -L / 2); shape.lineTo(W / 2, L / 2); shape.lineTo(-W / 2, L / 2); shape.closePath();
    const hole = new Path();
    hole.absarc(0, 0, d / 2 + 0.04, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    const deck = new ExtrudeGeometry(shape, { depth: th, bevelEnabled: false, curveSegments: Math.max(12, Math.round(segs / 2)) });
    deck.rotateX(Math.PI / 2);
    kit.add(deck, 'grating', mat4(cx, supY, cz));
    // vigas perimetrales del piso
    for (const s2 of [-1, 1]) {
      kit.box('paint', W, 0.12, 0.06, cx, supY - th - 0.06, cz + s2 * (L / 2 - 0.03), 0.01);
      kit.box('paint', 0.06, 0.12, L, cx + s2 * (W / 2 - 0.03), supY - th - 0.06, cz, 0.01);
    }
    const st = withStairs ? c.plan.stairs[0] : undefined;
    const e = 0.04; // baranda apenas adentro del borde
    let path: Vec[];
    if (st) {
      const xs2 = st.x + st.width / 2;
      const zA = st.dir > 0 ? st.zTop : st.zTop - 0.9, zB = st.dir > 0 ? Math.min(st.zTop + 0.9, cz + L / 2) : st.zTop;
      // rellano entre la escalera y la plataforma
      kit.box('grating', xs2 - (cx + W / 2), th, zB - zA, (cx + W / 2 + xs2) / 2, supY - th / 2, (zA + zB) / 2, 0.01);
      kit.box('paint', 0.06, 0.12, zB - zA, xs2 - 0.03, supY - th - 0.06, (zA + zB) / 2, 0.01);
      // ménsula y pie del rellano hasta la losa
      kit.bar('paint', [xs2 - 0.05, 0, zB - 0.05], [xs2 - 0.05, supY - th, zB - 0.05], 0.08);
      kit.boxOn('darkMetal', 0.2, 0.02, 0.2, xs2 - 0.05, 0, zB - 0.05, 0);
      // recorrido de la baranda: abre solo en la llegada de la escalera
      const zIn = st.dir > 0 ? zA : zB, zOut = st.dir > 0 ? zB : zA;
      path = [[xs2 - e, supY, zIn], [xs2 - e, supY, zOut], [cx + W / 2 - e, supY, zOut]];
      if (st.dir > 0) path.push([cx + W / 2 - e, supY, cz + L / 2 - e], [cx - W / 2 + e, supY, cz + L / 2 - e], [cx - W / 2 + e, supY, cz - L / 2 + e], [cx + W / 2 - e, supY, cz - L / 2 + e], [cx + W / 2 - e, supY, zIn]);
      else path.push([cx + W / 2 - e, supY, cz - L / 2 + e], [cx - W / 2 + e, supY, cz - L / 2 + e], [cx - W / 2 + e, supY, cz + L / 2 - e], [cx + W / 2 - e, supY, cz + L / 2 - e], [cx + W / 2 - e, supY, zIn]);
      railing(c, path, VM.railing_height, VM.railing_post_spacing, VM.rail_tube_d, true);
      stair(c, st);
    } else {
      path = [[cx - W / 2 + e, supY, cz - L / 2 + e], [cx + W / 2 - e, supY, cz - L / 2 + e], [cx + W / 2 - e, supY, cz + L / 2 - e], [cx - W / 2 + e, supY, cz + L / 2 - e], [cx - W / 2 + e, supY, cz - L / 2 + e]];
      railing(c, path, VM.railing_height, VM.railing_post_spacing, VM.rail_tube_d, true);
    }
    // tapa de inspección del mezclador con manija, del lado de la escalera
    const hx = cx + d * 0.25, hz = cz - d * 0.18;
    kit.box('paint', 0.62, 0.05, 0.5, hx, top + 0.085, hz, 0.02);
    kit.tube('galv', [hx - 0.12, top + 0.11, hz + 0.2], [hx + 0.12, top + 0.11, hz + 0.2], 0.012, 6);
    kit.cyl('darkMetal', 0.025, 0.025, 0.5, hx - 0.31, top + 0.09, hz, 'z', 8);
  }
  // opcionales sobre el mezclador
  const SE = cfg.parts.small_equipment;
  if (c.sel.dust_filter === true) {
    const fz = cz + d * 0.22, fx = cx + d * 0.12;
    kit.cyl('galv', SE.dust_filter.diameter / 2, SE.dust_filter.diameter / 2, SE.dust_filter.h, fx, top + 0.06 + SE.dust_filter.h / 2, fz, 'y', segs);
    kit.cyl('galv', SE.dust_filter.diameter / 2 + 0.03, SE.dust_filter.diameter / 2 + 0.03, 0.06, fx, top + 0.09 + SE.dust_filter.h, fz, 'y', segs);
  }
  if (c.sel.fibre_dispenser === true) {
    const f = SE.fibre_dispenser;
    kit.boxOn('paint', f.w, f.h, f.d, cx - (sectionW / 2 - f.w / 2 - 0.08), supY, cz + sectionL / 2 - f.d / 2 - 0.1, 0.04);
    kit.boxOn('darkMetal', f.w * 0.7, 0.06, f.d * 0.7, cx - (sectionW / 2 - f.w / 2 - 0.08), supY + f.h, cz + sectionL / 2 - f.d / 2 - 0.1, 0.02);
  }
}

/** Unidad de tolvas: 2 tolvas lado a lado en X. */
function hopperUnit(c: Ctx, zc: number, unitLen: number, frameW: number, hopperIndex: { n: number }) {
  const { kit, cfg, plan, sel } = c;
  const HU = cfg.parts.hopper_unit;
  const VH = cfg.visual_details.hopper;
  const frameTop = cfg.parts.plant_frame.top_y.value;
  const rimTop = plan.rimTop;
  const over = HU.rim_overhang.value;
  const straight = VH.straight_wall_height + (rimTop - HU.rim_top_y.value);
  const yb = rimTop - straight;
  const perUnit = HU.hoppers_per_unit.value;
  const wx = frameW / perUnit;
  const lz = unitLen + over * 2;
  const r = VH.corner_radius;
  const cover = String(sel.hopper_cover);
  for (let i = 0; i < perUnit; i++) {
    const hx = -frameW / 2 + wx * (i + 0.5);
    kit.add(hopperGeometry(wx, lz, rimTop, straight, HU.outlet_y.value, VH.outlet_size, VH.outlet_size), 'paint', mat4(hx, 0, zc));
    // contenido
    if (cover === 'none') {
      const heap = heapGeometry(wx - 0.12, lz - 0.12, 0.36, Math.max(6, Math.round(kit.segs / 3)));
      kit.add(heap, hopperIndex.n % 2 === 0 ? 'sand' : 'gravel', mat4(hx, rimTop - VH.fill_below_rim, zc), { cast: false });
    }
    // vibrador en la pared exterior recta
    const k = hopperIndex.n;
    if (k < Number(sel.vibrators)) {
      const v = cfg.parts.small_equipment.vibrator;
      const sx = i === 0 ? -1 : 1;
      kit.box('motor', v.d, v.h, v.w, hx + sx * (wx / 2 + v.d / 2), yb + v.h / 2 + 0.08, zc - lz / 4, 0.03);
    }
    if (k < Number(sel.bulk_bag_splitters)) {
      // cuchilla rompe-bolsas: perfil en A a lo largo de Z sobre la tolva
      const bl = lz * 0.7;
      kit.add(new BoxGeometry(0.03, 0.42, bl), 'galv', mat4(hx, rimTop - 0.12, zc, 0, 0, 0));
      kit.bar('galv', [hx - wx / 2 + 0.05, rimTop - 0.3, zc], [hx, rimTop + 0.1, zc], 0.05);
      kit.bar('galv', [hx + wx / 2 - 0.05, rimTop - 0.3, zc], [hx, rimTop + 0.1, zc], 0.05);
    }
    if (cover === 'automated') {
      kit.box('coverAuto', wx - 0.02, 0.04, lz - 0.02, hx, rimTop + 0.02, zc, 0.015);
      kit.cyl('darkMetal', 0.09, 0.09, wx - 0.04, hx, rimTop + 0.1, zc + lz / 2 - 0.1, 'x', kit.segs);
    } else if (cover === 'pvc_manual') {
      kit.box('coverPvc', wx + 0.04, 0.03, lz + 0.04, hx, rimTop + 0.04, zc, 0.012);
      kit.cyl('galv', 0.05, 0.05, 0.25, hx + wx / 2 - 0.2, rimTop - 0.25, zc + lz / 2 + 0.05, 'x', 10);
    }
    hopperIndex.n++;
  }
  // borde superior (labio) alrededor de la unidad
  const lip = VH.rim_lip;
  kit.box('paint', frameW + lip, lip, lip, 0, rimTop - lip / 2, zc - lz / 2, lip * 0.3);
  kit.box('paint', frameW + lip, lip, lip, 0, rimTop - lip / 2, zc + lz / 2, lip * 0.3);
  kit.box('paint', lip, lip, lz, -frameW / 2, rimTop - lip / 2, zc, lip * 0.3);
  kit.box('paint', lip, lip, lz, frameW / 2, rimTop - lip / 2, zc, lip * 0.3);
  kit.box('paint', lip * 0.6, lip, lz, 0, rimTop - lip / 2, zc, lip * 0.2);
  // columnas de esquina
  const cs = cfg.parts.plant_frame.leg_section.value * 0.9;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    kit.box('paint', cs, yb - frameTop + 0.05, cs, sx * (frameW / 2 - cs / 2), (yb + frameTop) / 2, zc + sz * (unitLen / 2 - cs / 2), r);
  }
  // malla lateral bajo las tolvas
  for (const sx of [-1, 1]) {
    const g = new PlaneGeometry(unitLen - cs * 2, yb - frameTop);
    const repeat = Math.max(1, Math.round((unitLen - cs * 2) / 0.6));
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeat, uv.getY(i) * Math.max(1, Math.round((yb - frameTop) / 0.6)));
    kit.add(g, 'mesh', mat4(sx * (frameW / 2 - 0.01), (yb + frameTop) / 2, zc, 0, sx * Math.PI / 2, 0), { cast: false });
  }
  // logo en la cara frontal (+X) y trasera (−X) de la unidad
  const lw = VH.logo_plate_w, lh = VH.logo_plate_h;
  for (const sx of [-1, 1]) {
    const g = new PlaneGeometry(lw, lh);
    kit.add(g, 'logo', mat4(sx * (frameW / 2 + 0.004), yb + straight * 0.5, zc, 0, sx * Math.PI / 2, 0), { cast: false });
  }
}

async function buildFFS(c: Ctx) {
  const { kit, cfg, plan } = c;
  const g = plan.ffs!;
  const PF = cfg.parts.plant_frame;
  const frameTop = PF.top_y.value, under = PF.underside_y.value;
  const ls = PF.leg_section.value;
  const fw = g.plant_frame_width;
  const beam = cfg.visual_details.frame.beam_depth;
  const fr = cfg.visual_details.frame.corner_radius;
  // vigas longitudinales (unidades de tolvas) y de la sección del mezclador
  const legX = fw / 2 - ls / 2;
  const hopperIndex = { n: 0 };
  for (const zc of g.hopper_unit_z_centers) {
    const z0 = zc - g.hopper_unit_length / 2, z1 = zc + g.hopper_unit_length / 2;
    for (const sx of [-1, 1]) kit.box('paint', ls, beam, g.hopper_unit_length, sx * legX, (frameTop + under) / 2, zc, fr);
    for (const z of [z0 + ls / 2, z1 - ls / 2]) kit.box('paint', fw, beam, ls, 0, (frameTop + under) / 2, z, fr);
    const n = cfg.parts.plant_frame.legs_per_hopper_unit.value / 2;
    const zs: number[] = [];
    for (let i = 0; i < n; i++) zs.push(z0 + ls / 2 + (g.hopper_unit_length - ls) * (n === 1 ? 0 : i / (n - 1)));
    legsAndBraces(c, [-legX, legX], zs, under);
    hopperUnit(c, zc, g.hopper_unit_length, fw, hopperIndex);
    await c.pause();
  }
  // sección del mezclador
  const mw = g.mixer_section_width, ml = g.mixer_section_length;
  const mx = mw / 2 - ls / 2;
  for (const sx of [-1, 1]) kit.box('paint', ls, beam, ml, sx * mx, (frameTop + under) / 2, 0, fr);
  for (const sz of [-1, 1]) kit.box('paint', mw, beam, ls, 0, (frameTop + under) / 2, sz * (ml / 2 - ls / 2), fr);
  kit.box('grating', mw - ls * 2, 0.04, ml - ls * 2, 0, frameTop - 0.02, 0, 0.01);
  legsAndBraces(c, [-mx, mx], [-(ml / 2 - ls / 2), ml / 2 - ls / 2], under);
  mixer(c, 0, 0, mw, ml, true);
  await c.pause();
  // cinta de pesaje bajo las tolvas
  const zMin = g.plant_z_min, zMax = g.plant_z_max;
  kit.box('convFrame', 0.7, 0.14, zMax - zMin - 0.3, 0, 0.98, (zMin + zMax) / 2, 0.02);
  // módulo de extremo
  const em = cfg.parts.end_module.size_by_family[plan.family as 'F' | 'FS'];
  const eh = cfg.parts.end_module.height.value;
  const ez = g.end_module_z_center;
  kit.boxOn('paint', em.x, eh, em.z, 0, 0, ez, 0.05);
  kit.boxOn('darkMetal', em.x + 0.04, 0.06, em.z + 0.04, 0, eh, ez, 0.02);
  for (const sx of [-0.25, 0.25]) kit.box('darkMetal', 0.01, eh * 0.75, 0.02, sx * em.x, eh * 0.48, ez + em.z / 2 + 0.006);
  kit.box('darkMetal', em.x * 0.9, 0.3, 0.02, 0, eh * 0.18, ez + em.z / 2 + 0.006, 0.005);
  // caja eléctrica en el extremo −Z
  const eb = cfg.parts.electrical_box;
  kit.box('kiosk', eb.size.w, eb.size.h, eb.size.d, fw / 2 - eb.size.w / 2 - 0.05, eb.bottom_y.value + eb.size.h / 2, zMin - eb.size.d / 2 - 0.02, 0.02);
}

async function buildFP(c: Ctx) {
  const { kit, cfg, plan, sel } = c;
  const g = plan.fp!;
  const PF = cfg.parts.plant_frame;
  const frameTop = PF.top_y.value, under = PF.underside_y.value;
  const ls = PF.leg_section.value;
  const beam = cfg.visual_details.frame.beam_depth;
  const fr = cfg.visual_details.frame.corner_radius;
  const w = g.body_w_x, l = g.body_l_z;
  const mx = w / 2 - ls / 2, mz = l / 2 - ls / 2;
  for (const sx of [-1, 1]) kit.box('paint', ls, beam, l, sx * mx, (frameTop + under) / 2, 0, fr);
  for (const sz of [-1, 1]) kit.box('paint', w, beam, ls, 0, (frameTop + under) / 2, sz * mz, fr);
  kit.box('grating', w - ls * 2, 0.04, l - ls * 2, 0, frameTop - 0.02, 0, 0.01);
  legsAndBraces(c, [-mx, mx], [-mz, mz], under);
  mixer(c, 0, 0, w, l, true);
  await c.pause();
  // gabinete técnico compacto en −Z
  kit.boxOn('paint', Math.min(1.2, w * 0.5), 1.6, 0.5, -w / 4, 0, -l / 2 - 0.3, 0.04);

  // Inliner: cajas en una fila a lo largo de +Z
  const inl = plan.inliner!;
  const VH = cfg.visual_details.hopper;
  const boxL = inl.boxLength;
  const straight = VH.straight_wall_height * 1.6;
  const boxGeom = hopperGeometry(inl.width, boxL - 0.06, inl.height, straight, inl.beltY + 0.35, inl.width * 0.3, boxL * 0.75);
  const mats: Matrix4[] = [];
  const legs: [Vec, Vec][] = [];
  const heaps: Matrix4[] = [];
  const heapsB: Matrix4[] = [];
  const logos: Matrix4[] = [];
  const legTop = inl.height - straight;
  for (let i = 0; i < inl.boxes; i++) {
    const zc = inl.startZ + boxL * (i + 0.5);
    mats.push(mat4(0, 0, zc));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push([[sx * (inl.width / 2 - ls / 2), 0, zc + sz * (boxL / 2 - ls / 2 - 0.03)], [sx * (inl.width / 2 - ls / 2), legTop, zc + sz * (boxL / 2 - ls / 2 - 0.03)]]);
    if (String(sel.hopper_cover) === 'none') (i % 2 === 0 ? heaps : heapsB).push(mat4(0, inl.height - VH.fill_below_rim, zc));
    for (const sx of [-1, 1]) logos.push(mat4(sx * (inl.width / 2 + 0.004), inl.height - straight / 2, zc, 0, sx * Math.PI / 2, 0));
    if (i < Number(sel.vibrators)) {
      const v = cfg.parts.small_equipment.vibrator;
      kit.box('motor', v.d, v.h, v.w, inl.width / 2 + v.d / 2, legTop + v.h / 2 + 0.1, zc - boxL / 4, 0.03);
    }
    if (String(sel.hopper_cover) === 'automated') {
      kit.box('coverAuto', inl.width - 0.02, 0.04, boxL - 0.08, 0, inl.height + 0.02, zc, 0.015);
      kit.cyl('darkMetal', 0.09, 0.09, inl.width - 0.04, 0, inl.height + 0.1, zc + boxL / 2 - 0.12, 'x', kit.segs);
    }
    if (i < Number(sel.bulk_bag_splitters)) {
      kit.add(new BoxGeometry(0.03, 0.42, boxL * 0.6), 'galv', mat4(0, inl.height - 0.12, zc));
    }
  }
  kit.inst(boxGeom, 'paint', mats);
  kit.bars('paint', legs, ls);
  const hs = Math.max(4, Math.round(kit.segs / 4));
  kit.inst(heapGeometry(inl.width - 0.12, boxL - 0.2, 0.35, hs), 'sand', heaps, { cast: false });
  kit.inst(heapGeometry(inl.width - 0.12, boxL - 0.2, 0.35, hs), 'gravel', heapsB, { cast: false });
  kit.inst(new PlaneGeometry(VH.logo_plate_w, VH.logo_plate_h), 'logo', logos, { cast: false });
  // cinta de pesaje
  const beltLen = inl.weighing_belt_length;
  kit.box('convFrame', cfg.inliner.feed_conveyor.width + 0.15, 0.22, beltLen, 0, inl.beltY - 0.11, inl.startZ + beltLen / 2, 0.02);
  kit.box('belt', cfg.inliner.feed_conveyor.width, 0.02, beltLen, 0, inl.beltY + 0.01, inl.startZ + beltLen / 2);
  // tramo inclinado hasta la boca del mezclador
  const fc = cfg.inliner.feed_conveyor;
  const a: Vec = [0, inl.beltY, fc.from_z], b: Vec = [0, fc.outlet_y, fc.to_z];
  const len = Math.hypot(b[1] - a[1], b[2] - a[2]);
  const ang = Math.atan2(b[1] - a[1], a[2] - b[2]);
  const mid: Vec = [0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  kit.box('convFrame', fc.width + 0.15, 0.22, len, mid[0], mid[1] - 0.11, mid[2], 0.02, [ang, 0, 0]);
  kit.box('belt', fc.width, 0.02, len, mid[0], mid[1] + 0.01, mid[2], 0, [ang, 0, 0]);
  kit.bars('galv', [[[-(fc.width / 2 + 0.05), 0, (a[2] + b[2]) / 2], [-(fc.width / 2 + 0.05), mid[1] - 0.2, (a[2] + b[2]) / 2]], [[fc.width / 2 + 0.05, 0, (a[2] + b[2]) / 2], [fc.width / 2 + 0.05, mid[1] - 0.2, (a[2] + b[2]) / 2]]], 0.1);
  kit.box('paint', 0.6, 0.5, 0.6, 0, fc.outlet_y - 0.3, fc.to_z - 0.15, 0.03);

  // cinta bypass de áridos sueltos
  if (sel.aggregate_bypass_conveyor === true) {
    const BP = cfg.visual_details.bypass_conveyor;
    const z = inl.startZ + beltLen * BP.from_inliner_ratio;
    const x0 = inl.width / 2 + 0.2;
    const dy = BP.outlet_y - inl.beltY;
    const pl = Math.sqrt(BP.length ** 2 - dy ** 2);
    const angle = Math.asin(dy / BP.length);
    const cx = x0 + pl / 2, cy = inl.beltY + dy / 2;
    kit.box('convFrame', BP.length, 0.22, BP.belt_width + 0.15, cx, cy - 0.11, z, 0.02, [0, 0, angle]);
    kit.box('belt', BP.length, 0.02, BP.belt_width, cx, cy + 0.01, z, 0, [0, 0, angle]);
    kit.bars('galv', [[[x0 + pl * 0.62, 0, z], [x0 + pl * 0.62, inl.beltY + dy * 0.62 - 0.2, z]]], 0.12);
    kit.box('paint', 0.6, 0.45, 0.7, x0 + pl + 0.15, BP.outlet_y - 0.25, z, 0.03);
  }
}

/** La planta se arma en varias tareas (unidades de tolvas, mezclador, unión) para no bloquear el hilo. */
export async function buildPlant(cfg: FiboConfig, sel: Selection, plan: Plan, lib: MaterialLib, tier: TierSettings, pause: () => Promise<void>): Promise<Group> {
  const kit = new Kit(lib, tier);
  const c: Ctx = { cfg, sel, plan, kit, lib, tier, pause };
  if (plan.ffs) await buildFFS(c);
  else await buildFP(c);
  await pause();
  return kit.build('plant');
}

