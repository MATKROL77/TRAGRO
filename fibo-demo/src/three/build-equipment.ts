// Silo de cemento + tornillo, kiosco, tanque de reciclaje y opcionales de agua, big bag, grupo electrógeno e IBC.
import { CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, PlaneGeometry, Shape, TorusGeometry, Vector2, type Matrix4 } from 'three';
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
  kit.cyl('steel', r * 1.1, r * 1.1, VS.outlet_valve_h, x, v.cone_tip_y - VS.outlet_valve_h / 2, z, 'y', 12);
  // patas con riostras
  const legs: [Vec, Vec][] = [];
  const braces: [Vec, Vec][] = [];
  const legR = R * 0.9;
  const corners: [number, number][] = [];
  for (let i = 0; i < S.legs.value; i++) {
    const a = Math.PI / 4 + (i * Math.PI * 2) / S.legs.value;
    corners.push([x + Math.cos(a) * legR, z + Math.sin(a) * legR]);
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
  kit.inst(new CylinderGeometry(VS.leg_section * 1.3, VS.leg_section * 1.3, 0.04, 8), 'steel', corners.map(([cx, cz]) => mat4(cx, 0.02, cz)), { cast: false });
  // Rótulo "fibo" (tipográfico, provisorio: el logo oficial no está autorizado) en la virola superior: uno dentro
  // del arco que mira al carril y a la vista inicial, y otro del lado opuesto. Sin banda alrededor.
  const labelAspect = 2.1;
  const labelH = Math.min(1.1, (R * 1.62) / labelAspect);
  const labelArc = (labelH * labelAspect) / (R + 0.006);
  const facing = plan.family === 'FP' ? -0.56 : -0.35; // entre +X (carril) y la cámara inicial (−Z)
  for (const f of [facing, facing + Math.PI]) {
    // CylinderGeometry: x = r·sin(θ), z = r·cos(θ) → θ = π/2 − azimut
    const g = new CylinderGeometry(R + 0.006, R + 0.006, labelH, 24, 1, true, Math.PI / 2 - f - labelArc / 2, labelArc);
    kit.add(g, 'siloLabel', mat4(x, cylTop - labelH / 2 - 0.6, z), { cast: false });
  }

  // Escalera de mano con jaula, completa y a la vista (lado del carril, fuera del arco del rótulo): tramo inferior
  // desde la losa hasta el descanso (salida lateral), tramo superior desde el descanso hasta el techo con salida
  // entre los montantes prolongados. Jaula: aros cada ≈0,9 m + 7 flejes verticales por tramo.
  const rh = S.roof_railing_height.value;
  const lw = VS.ladder_width / 2;
  const lr = R + 0.24; // radio del plano de la escalera
  const top = cylTop + rh;
  const ry = Math.round(cylTop * 5) / 10; // descanso a media altura
  const cageR = 0.36, cageOut = 0.2, cageHalf = (125 * Math.PI) / 180;
  const shift = 0.95; // corrimiento en tangente entre tramos
  const a2 = facing + labelArc / 2 + (lw + 0.2) / lr + 0.07;
  const a1 = a2 - shift / lr;
  const at = (a: number, rad: number, y: number): Vec => [x + Math.cos(a) * rad, y, z + Math.sin(a) * rad];
  const rungG = new CylinderGeometry(0.015, 0.015, VS.ladder_width, 6);
  const hoopG = new TorusGeometry(cageR, 0.014, 5, Math.max(12, Math.round(segs * 0.6)), cageHalf * 2);
  const rungs: Matrix4[] = [], hoops: Matrix4[] = [];
  const staves: [Vec, Vec][] = [], stand: [Vec, Vec][] = [];
  const flight = (a: number, y0: number, yRungTop: number, y1: number, cage0: number, cage1: number) => {
    const ux = Math.cos(a), uz = Math.sin(a), tx = -uz, tz = ux;
    const lx = x + ux * lr, lz = z + uz * lr;
    for (const sd of [-1, 1]) kit.bar('galv', [lx + tx * lw * sd, y0, lz + tz * lw * sd], [lx + tx * lw * sd, y1, lz + tz * lw * sd], 0.045);
    for (let yy = y0 + 0.28; yy <= yRungTop + 0.01; yy += VS.ladder_rung_spacing) rungs.push(mat4(lx, yy, lz, 0, Math.atan2(-tz, tx), Math.PI / 2));
    // separadores a la virola (sobre el cono) cada ≈2,2 m
    for (let yy = Math.max(y0 + 0.5, coneTop + 0.25); yy < y1 - 0.2; yy += 2.2) for (const sd of [-1, 1]) stand.push([[x + ux * (R + 0.005) + tx * lw * sd, yy, z + uz * (R + 0.005) + tz * lw * sd], [lx + tx * lw * sd, yy, lz + tz * lw * sd]]);
    const cx2 = lx + ux * cageOut, cz2 = lz + uz * cageOut;
    const n = Math.max(2, Math.ceil((cage1 - cage0) / VS.cage_hoop_spacing));
    // TorusGeometry: el arco arranca en +X local y gira hacia +Y; con rx = π/2 queda en el plano XZ
    for (let i = 0; i <= n; i++) hoops.push(mat4(cx2, cage0 + ((cage1 - cage0) * i) / n, cz2, Math.PI / 2, 0, a - cageHalf));
    for (let k = 0; k < 7; k++) {
      const an = a - cageHalf * 0.96 + (k / 6) * cageHalf * 1.92;
      const px = cx2 + Math.cos(an) * cageR, pz = cz2 + Math.sin(an) * cageR;
      staves.push([[px, cage0, pz], [px, cage1, pz]]);
    }
  };
  // tramo inferior: de la losa al descanso; jaula desde cage_start_y hasta el piso del descanso
  flight(a1, 0, ry, ry + rh, VS.cage_start_y, ry - 0.02);
  // tramo superior: del descanso al techo; jaula desde 2,2 m sobre el descanso hasta el pasamanos del techo
  flight(a2, ry, cylTop, top, ry + 2.2, top);
  kit.inst(rungG, 'galv', rungs, { cast: false });
  kit.inst(hoopG, 'galv', hoops, { cast: false });
  kit.bars('galv', staves, 0.03, false, { cast: false });
  kit.bars('galv', stand, 0.035, false, { cast: false });
  // pie del tramo inferior: placas base y ménsulas al arriostrado de las patas (bajo el cono no hay virola)
  {
    const ux = Math.cos(a1), uz = Math.sin(a1), tx = -uz, tz = ux;
    for (const sd of [-1, 1]) {
      const px = x + ux * lr + tx * lw * sd, pz = z + uz * lr + tz * lw * sd;
      kit.boxOn('steel', 0.14, 0.014, 0.14, px, 0, pz, 0, { cast: false });
      for (const yy of [1.6, coneTop - 0.02]) kit.bar('galv', [x + ux * R * 0.66 + tx * lw * sd, yy, z + uz * R * 0.66 + tz * lw * sd], [px, yy, pz], 0.035, { cast: false });
    }
    kit.bar('paint', at(a1 - 0.5, R * 0.8, 1.6), at(a1 + 0.5, R * 0.8, 1.6), 0.06);
  }
  // descanso: piso de rejilla en sector de corona, ménsulas a la virola y baranda con rodapié que también
  // encierra la llegada del tramo inferior (salida lateral hacia el piso)
  {
    const r0 = R + 0.03, r1 = R + 1.0;
    const d0 = a1 + (lw + 0.07) / lr, d1 = a2 + (lw + 0.36) / lr, s0 = a1 - (lw + 0.18) / lr;
    const shape = new Shape();
    shape.absarc(0, 0, r1, d0, d1, false);
    shape.absarc(0, 0, r0, d1, d0, true);
    shape.closePath();
    const deck = new ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 10 });
    deck.rotateX(Math.PI / 2);
    const uv = deck.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * 1.6);
    kit.add(deck, 'mesh', mat4(x, ry, z));
    for (const aa of [s0, d0 + 0.04, (d0 + d1) / 2, d1 - 0.04]) {
      kit.bar('paint', at(aa, R, ry - 0.07), at(aa, r1 - 0.02, ry - 0.07), 0.07);
      kit.bar('paint', at(aa, R, ry - 0.85), at(aa, r1 - 0.12, ry - 0.1), 0.05, { cast: false });
    }
    const nSeg = Math.max(3, Math.round(((d1 - s0) * r1) / 0.55));
    const rail: Vec[] = [at(s0, r0 + 0.03, ry)];
    for (let i = 0; i <= nSeg; i++) rail.push(at(s0 + ((d1 - 0.015 - s0) * i) / nSeg, r1 - 0.03, ry));
    rail.push(at(d1 - 0.015, r0 + 0.03, ry));
    kit.bars('galv', rail.map((p) => [p, [p[0], p[1] + rh, p[2]]] as [Vec, Vec]), 0.038, true);
    for (let i = 0; i < rail.length - 1; i++) {
      const p0 = rail[i], p1 = rail[i + 1];
      for (const f of [rh, rh * 0.5]) kit.tube('galv', [p0[0], ry + f, p0[2]], [p1[0], ry + f, p1[2]], 0.018);
      kit.bar('paint', [p0[0], ry - 0.05, p0[2]], [p1[0], ry - 0.05, p1[2]], 0.06, { cast: false });
      kit.boxM('galv', Math.hypot(p1[0] - p0[0], p1[2] - p0[2]), 0.1, 0.008, (p0[0] + p1[0]) / 2, ry + 0.05, (p0[2] + p1[2]) / 2, [0, -Math.atan2(p1[2] - p0[2], p1[0] - p0[0]), 0], { cast: false });
    }
  }
  // baranda del techo (pasamanos, travesaño y rodapié) con abertura frente a la escalera; los montantes de la
  // escalera suben hasta el pasamanos y se unen a los postes de la abertura
  const rr = R - 0.05;
  const gap = (lw + 0.1) / rr;
  const pc = Math.max(8, Math.round((Math.PI * 2 * R) / VS.railing_post_spacing));
  const posts: [Vec, Vec][] = [];
  for (let i = 0; i <= pc; i++) {
    const an = a2 + gap + (i / pc) * (Math.PI * 2 - 2 * gap);
    posts.push([at(an, rr, cylTop), at(an, rr, top)]);
  }
  kit.bars('galv', posts, 0.04, true);
  const arc = new TorusGeometry(rr, 0.02, 6, segs, Math.PI * 2 - 2 * gap);
  for (const yy of [top, cylTop + rh * 0.5, cylTop + 0.1]) kit.add(arc.clone(), 'galv', mat4(x, yy, z, Math.PI / 2, 0, a2 + gap), { cast: false });
  arc.dispose();
  for (const sd of [-1, 1]) {
    const e = at(a2 + sd * gap, rr, top), l = at(a2 + sd * (lw / lr), lr, top);
    kit.tube('galv', e, l, 0.02);
    kit.tube('galv', [e[0], cylTop + rh * 0.5, e[2]], [l[0], cylTop + rh * 0.5, l[2]], 0.018);
  }
  // Techo: filtro de venteo, válvula de seguridad, boca de hombre e indicador de nivel (posiciones: supuesto)
  {
    const fa = a2 + Math.PI, fr2 = R * 0.3;
    const [fx, , fz] = at(fa, fr2, 0);
    const fy = cylTop + VS.roof_dome_height * 0.75;
    {
      // UV en metros ×3 (como Kit.boxM): la flor del galvanizado no se estira sobre el cuerpo del filtro
      const fg = new CylinderGeometry(0.36, 0.36, 0.85, Math.max(12, Math.round(segs / 2)));
      const fuv = fg.attributes.uv;
      for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * 6.8, fuv.getY(i) * 2.5);
      kit.add(fg, 'galv', mat4(fx, fy + 0.5, fz));
    }
    kit.cyl('galv', 0.4, 0.4, 0.05, fx, fy + 0.08, fz, 'y', Math.max(12, Math.round(segs / 2)));
    kit.cyl('galv', 0.1, 0.39, 0.16, fx, fy + 1.0, fz, 'y', Math.max(12, Math.round(segs / 2)));
    kit.box('steel', 0.22, 0.2, 0.2, fx, fy + 0.3, fz + 0.4, 0.02);
    const [vx, , vz] = at(a2 + 2.1, R * 0.55, 0);
    kit.cyl('galv', 0.13, 0.13, 0.22, vx, cylTop + 0.2, vz, 'y', 12);
    kit.cyl('capYellow', 0.17, 0.17, 0.05, vx, cylTop + 0.34, vz, 'y', 12);
    const [mx, , mz] = at(a2 - 0.25, R * 0.5, 0);
    kit.cyl('paint', 0.3, 0.3, 0.08, mx, cylTop + 0.16, mz, 'y', 14);
    kit.tube('galv', [mx - 0.1, cylTop + 0.23, mz], [mx + 0.1, cylTop + 0.23, mz], 0.012, 6);
  }
  // Cañería de carga neumática (del camión cisterna): sube por la virola con abrazaderas y entra por el techo
  {
    const fa = facing - 1.95, pr = R + 0.11, r = 0.055;
    const y0 = 1.25, y1 = cylTop + 0.45;
    const [px, , pz] = at(fa, pr, 0);
    kit.tube('galv', [px, y0, pz], [px, y1, pz], r, 10);
    const inn = at(fa, R * 0.55, y1);
    kit.tube('galv', [px, y1, pz], inn, r, 10);
    kit.tube('galv', inn, [inn[0], cylTop + 0.1, inn[2]], r, 10);
    for (const p of [[px, y1, pz], inn] as Vec[]) kit.cyl('galv', r * 1.25, r * 1.25, r * 2.5, p[0], p[1], p[2], 'y', 10);
    // acople para la manguera del camión, con tapa
    const out = at(fa, pr + 0.22, y0 - 0.12);
    kit.tube('galv', [px, y0, pz], out, r, 10);
    kit.cyl('capYellow', r * 1.5, r * 1.5, 0.05, out[0], out[1], out[2], 'y', 10);
    const clamps: [Vec, Vec][] = [];
    for (let yy = coneTop + 0.4; yy < cylTop; yy += 2.4) clamps.push([at(fa, R, yy), at(fa, pr + 0.02, yy)]);
    kit.bars('galv', clamps, 0.05, false, { cast: false });
    kit.bar('galv', at(fa, R * 0.75, coneTop - 0.5), [px, coneTop - 0.5, pz], 0.04, { cast: false });
  }
  // tornillo de cemento: salida del cono → boca del mezclador
  const SC = cfg.visual_details.screw;
  const d = plan.model.geometry_3d.mixer_drum_diameter;
  const dirX = -x, dirZ = -z;
  const dl = Math.hypot(dirX, dirZ) || 1;
  const ix = x + (dirX / dl) * (dl - d * SC.inlet_offset_ratio), iz = z + (dirZ / dl) * (dl - d * SC.inlet_offset_ratio);
  const sd = cfg.parts.cement_screw.diameter.value;
  kit.tube('galv', [x, SC.outlet_y, z], [ix, SC.inlet_y, iz], sd / 2, Math.max(8, Math.round(tier.segments / 2)));
  kit.cyl('gearBlue', sd * 0.7, sd * 0.7, 0.35, x, SC.outlet_y - 0.05, z, 'y', 10);
  kit.tube('steel', [ix, SC.inlet_y, iz], [ix, cfg.parts.mixer.drum_top_y.value + 0.06, iz], sd / 2 * 0.9, 10);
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
  kit.boxOn('steel', VK.base_size, 0.05, VK.base_size, 0, 0.15, 0, 0.01);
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
    kit.box('steel', bc.d, bc.h, bc.w, b.d / 2 + bc.d / 2, cy - b.h / 2 - bc.h / 2, 0, 0.012);
  }
  // techito
  kit.box('kiosk', K.hood.d, 0.07, K.hood.w, 0.08, K.hood.top_y - 0.035, 0, 0.025);
  kit.box('steel', K.hood.d * 0.9, 0.012, K.hood.w * 0.9, 0.08, K.hood.top_y - 0.075, 0, 0.004);
  const g = kit.build('kiosk');
  g.position.set(plan.kiosk.x, 0, plan.kiosk.z);
  return g;
}

export function buildWater(cfg: FiboConfig, _sel: Selection, plan: Plan, lib: MaterialLib, tier: TierSettings): Group {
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
  // 3 cámaras con tabiques de rebalse (escotadura alternada arriba) y agua distinta por cámara:
  // 1 recibe el lavado (turbia), 2 decanta, 3 la más limpia (de ahí bombea). Turbidez y rebalses: supuesto.
  const ch = T.chambers.value;
  const span = alongX ? sizeX : sizeZ;
  const cross = (alongX ? sizeZ : sizeX) - w * 2;
  const along = (t: number) => (alongX ? [x + t * span, z] : [x, z + t * span]) as [number, number];
  const notch = 0.35;
  for (let i = 1; i < ch; i++) {
    const t = i / ch - 0.5;
    const [px, pz] = along(t);
    const off = (i % 2 ? 1 : -1) * notch / 2; // la escotadura cambia de lado en cada tabique
    const wh = h - VT.water_below_top - 0.04; // el tabique queda apenas bajo el nivel: rebalsa por la escotadura
    if (alongX) {
      kit.boxOn('paint', w * 0.8, h * 0.95, cross - notch, px, 0, pz + off, 0.01);
      kit.boxOn('paint', w * 0.8, wh, notch, px, 0, pz - (cross - notch) / 2 * Math.sign(off) , 0.01);
    } else {
      kit.boxOn('paint', cross - notch, h * 0.95, w * 0.8, px + off, 0, pz, 0.01);
      kit.boxOn('paint', notch, wh, w * 0.8, px - (cross - notch) / 2 * Math.sign(off), 0, pz, 0.01);
    }
  }
  const wl = h - VT.water_below_top;
  const keys = ['waterDirty', 'waterMid', 'water'] as const;
  // la cámara 1 es la más cercana a la planta (la planta está en x = 0)
  const nearFirst = (alongX ? x : z) < 0 ? 1 : -1;
  for (let i = 0; i < ch; i++) {
    const t = -0.5 + (i + 0.5) / ch;
    const k = nearFirst > 0 ? ch - 1 - i : i; // índice de cámara según la cercanía a la planta
    const [px, pz] = along(t);
    const cw = span / ch - w;
    kit.box(keys[Math.min(k, 2)], alongX ? cw : cross, 0.01, alongX ? cross : cw, px, wl - k * 0.015, pz, 0, [0, 0, 0], { cast: false });
  }
  // lodo decantado visible en el fondo de la cámara 1 (sin agua no se vería)
  // conexión con la planta: desagüe del lavado → cámara 1; bomba sumergible en la cámara 3 → cañería al mezclador
  {
    const c1 = along(nearFirst > 0 ? 0.5 - 0.5 / ch : -0.5 + 0.5 / ch);
    const c3 = along(nearFirst > 0 ? -0.5 + 0.5 / ch : 0.5 - 0.5 / ch);
    const toPlant = -Math.sign(alongX ? x : z) || 1;
    const edge = plan.plantHalfWidth - 0.05;
    const mixY = cfg.parts.mixer.drum_top_y.value;
    const supY = cfg.visual_details.mixer.drum_support_y;
    const zr = alongX ? z + cross / 2 - 0.15 : c3[1];
    const xr = alongX ? c3[0] : x + cross / 2 - 0.15;
    // bomba sumergible (cuerpo + manija) y cañería de retorno, con soportes
    kit.cyl('steel', 0.12, 0.12, 0.42, xr, wl - 0.25, zr, 'y', 12);
    kit.tube('galv', [xr, wl - 0.04, zr], [xr, h + 0.35, zr], 0.03, 8);
    const plantX = alongX ? -toPlant * edge * -1 : 0;
    const route: [number, number, number][] = alongX
      ? [[xr, h + 0.35, zr], [toPlant > 0 ? -edge : edge, h + 0.35, zr], [toPlant > 0 ? -edge : edge, mixY + 0.25, zr], [toPlant > 0 ? -edge * 0.3 : edge * 0.3, mixY + 0.25, zr * 0.2]]
      : [[xr, h + 0.35, zr], [xr, h + 0.35, toPlant > 0 ? -edge : edge], [xr * 0.3, mixY + 0.25, toPlant > 0 ? -edge : edge]];
    void plantX;
    for (let i = 0; i < route.length - 1; i++) kit.tube('galv', route[i], route[i + 1], 0.03, 8);
    for (let i = 1; i < route.length - 1; i++) kit.cyl('galv', 0.045, 0.045, 0.08, route[i][0], route[i][1], route[i][2], 'y', 8);
    // soporte de la cañería a mitad de camino
    const mid: [number, number, number] = [(route[0][0] + route[1][0]) / 2, h + 0.35, (route[0][2] + route[1][2]) / 2];
    kit.bar('galv', [mid[0], 0, mid[2]], [mid[0], mid[1] - 0.03, mid[2]], 0.05);
    kit.boxOn('steel', 0.18, 0.02, 0.18, mid[0], 0, mid[2], 0);
    // desagüe del lavado del mezclador a la cámara 1 (si no está la canaleta telescópica)
    if (!plan.tank.chute) {
      const zd = alongX ? z - cross / 2 + 0.2 : c1[1];
      const xd = alongX ? c1[0] : x - cross / 2 + 0.2;
      const pipe: [number, number, number][] = alongX
        ? [[toPlant > 0 ? -0.35 : 0.35, supY - 0.35, zd * 0.15], [toPlant > 0 ? -edge : edge, supY - 0.35, zd], [xd, h + 0.25, zd], [xd, wl + 0.05, zd]]
        : [[0, supY - 0.35, toPlant > 0 ? -0.35 : 0.35], [xd, supY - 0.35, toPlant > 0 ? -edge : edge], [xd, h + 0.25, zd], [xd, wl + 0.05, zd]];
      for (let i = 0; i < pipe.length - 1; i++) kit.tube('steel', pipe[i], pipe[i + 1], 0.06, 10);
    }
  }
  // borde superior (marco, deja ver el agua y las 3 cámaras)
  const lip = 0.08;
  kit.box('steel', sizeX + 0.04, 0.04, lip, x, h + 0.02, z - sizeZ / 2 + lip / 2 - 0.02, 0.01, [0, 0, 0], { cast: false });
  kit.box('steel', sizeX + 0.04, 0.04, lip, x, h + 0.02, z + sizeZ / 2 - lip / 2 + 0.02, 0.01, [0, 0, 0], { cast: false });
  kit.box('steel', lip, 0.04, sizeZ, x - sizeX / 2 + lip / 2 - 0.02, h + 0.02, z, 0.01, [0, 0, 0], { cast: false });
  kit.box('steel', lip, 0.04, sizeZ, x + sizeX / 2 - lip / 2 + 0.02, h + 0.02, z, 0.01, [0, 0, 0], { cast: false });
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
  // Accesorios en las posiciones del plan (sin choques, ver plan.ts)
  for (const w of plan.waterParts) {
    if (w.name === 'pump') {
      kit.boxOn('gearBlue', w.w, w.h, w.d, w.x, 0, w.z, 0.03);
      kit.tube('galv', [w.x, w.h, w.z], [w.x, h + 0.1, z - sizeZ / 2 + 0.1], 0.03, 8);
    } else if (w.name === 'ph') {
      kit.boxOn('kiosk', w.w, w.h, w.d, w.x, 0, w.z, 0.04);
      kit.box('screenBezel', 0.25, 0.2, 0.01, w.x, w.h * 0.7, w.z - w.d / 2 - 0.005);
    } else {
      kit.boxOn('paint', w.w, w.h, w.d, w.x, 0, w.z, 0.05);
      kit.box('steel', w.w + 0.04, 0.04, w.d + 0.04, w.x, w.h + 0.02, w.z, 0.01);
    }
  }
  return kit.build('water');
}

export function buildExtras(cfg: FiboConfig, plan: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const kit = new Kit(lib, tier);
  const VG = cfg.visual_details.generator;
  if (plan.generator) {
    const { x, z, size } = plan.generator;
    kit.boxOn('steel', size.x + 0.1, VG.base_h, size.z + 0.1, x, 0, z, 0.02);
    kit.boxOn('grating', size.x, size.h - VG.base_h, size.z, x, VG.base_h, z, 0.06);
    // rejillas
    const vents: Matrix4[] = [];
    for (let i = 0; i < 6; i++) vents.push(mat4(x - size.x * 0.32 + i * 0.07, size.h * 0.55, z + size.z / 2 + 0.004));
    kit.inst(new PlaneGeometry(0.035, size.h * 0.45), 'steel', vents, { cast: false });
    kit.cyl('steel', 0.06, 0.06, 0.35, x + size.x * 0.35, size.h + 0.17, z, 'y', 10);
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
    kit.cyl('steel', 0.08, 0.08, 0.06, b.x, ibc.h + 0.01, b.z, 'y', 10);
  }
  return kit.build('extras');
}
