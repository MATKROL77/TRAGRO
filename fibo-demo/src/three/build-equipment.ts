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
  // Escalera con jaula (lado +X/+Z, lejos de la cinta y del big bag): tramo inferior desde el piso hasta un
  // descanso lateral con baranda; el tramo superior arranca desplazado sobre el descanso y llega a la
  // baranda del techo por una abertura. Las jaulas no atraviesan el descanso.
  const rh = S.roof_railing_height.value;
  const lw = VS.ladder_width / 2;
  const lr = R + 0.22; // radio del eje de la escalera
  const ry = coneTop + v.cylinder_height * VS.rest_platform_ratio;
  const top = cylTop + rh;
  const a1 = Math.PI / 4, shift = 0.95; // tramo superior corrido ~0,95 m en tangente
  const a2 = a1 + shift / lr;
  const at = (a: number, rad: number, y: number): Vec => [x + Math.cos(a) * rad, y, z + Math.sin(a) * rad];
  const flight = (a: number, y0: number, y1: number, cage0: number, cage1: number) => {
    const ux = Math.cos(a), uz = Math.sin(a), tx = -uz, tz = ux;
    const lx = x + ux * lr, lz = z + uz * lr;
    for (const sd of [-1, 1]) kit.bar('galv', [lx + tx * lw * sd, y0, lz + tz * lw * sd], [lx + tx * lw * sd, y1, lz + tz * lw * sd], 0.05);
    const rungs: Matrix4[] = [];
    for (let yy = y0 + 0.25; yy < y1 - 0.05; yy += VS.ladder_rung_spacing) rungs.push(mat4(lx, yy, lz, 0, Math.atan2(-tz, tx), Math.PI / 2));
    kit.inst(new CylinderGeometry(0.016, 0.016, VS.ladder_width, 6), 'galv', rungs, { cast: false });
    // soportes a la virola
    for (let yy = Math.max(y0, coneTop) + 0.6; yy < y1 - 0.3; yy += 2.4) for (const sd of [-1, 1]) kit.bar('galv', [x + ux * (R + 0.01) + tx * lw * sd, yy, z + uz * (R + 0.01) + tz * lw * sd], [lx + tx * lw * sd, yy, lz + tz * lw * sd], 0.035);
    if (cage1 - cage0 < 0.6) return;
    const cx2 = lx + ux * VS.cage_radius * 0.8, cz2 = lz + uz * VS.cage_radius * 0.8;
    const hoops: Matrix4[] = [];
    // medio aro centrado en la dirección hacia afuera (a): arco de a − π/2 a a + π/2
    for (let yy = cage0; yy <= cage1; yy += VS.cage_hoop_spacing) hoops.push(mat4(cx2, yy, cz2, Math.PI / 2, 0, a - Math.PI / 2));
    kit.inst(new TorusGeometry(VS.cage_radius, 0.018, 5, 16, Math.PI), 'galv', hoops, { cast: false });
    const staves: [Vec, Vec][] = [];
    for (let k = 0; k <= 4; k++) {
      const an = -Math.PI / 2 + (k / 4) * Math.PI;
      const ox = Math.cos(an) * VS.cage_radius, oz = Math.sin(an) * VS.cage_radius;
      staves.push([[cx2 + ux * oz + tx * ox, cage0, cz2 + uz * oz + tz * ox], [cx2 + ux * oz + tx * ox, cage1, cz2 + uz * oz + tz * ox]]);
    }
    kit.bars('galv', staves, 0.03);
  };
  // tramo inferior: del piso al descanso, jaula desde cage_start_y hasta bajo el descanso; pasamanos 1,1 m arriba
  flight(a1, 0.02, ry + 1.1, VS.cage_start_y, ry - 0.15);
  // descanso lateral: entre el tramo inferior (al costado) y el pie del tramo superior
  {
    // el descanso arranca al costado del tramo inferior (no lo atraviesa): se sube hasta el nivel del piso, se
    // da un paso lateral entre los parantes prolongados del tramo inferior y se camina hasta el pie del superior
    const t0 = lw + 0.06, t1 = shift + lw + 0.35; // en metros a lo largo de la tangente desde a1
    const r0 = R + 0.03, r1 = R + 1.0;
    const am = a1 + ((t0 + t1) / 2) / lr;
    const pc = at(am, (r0 + r1) / 2, ry);
    kit.box('grating', t1 - t0, 0.05, r1 - r0, pc[0], ry - 0.025, pc[2], 0.01, [0, -am - Math.PI / 2, 0]);
    // ménsulas
    for (const tt of [t0 + 0.1, t1 - 0.1]) {
      const aa = a1 + tt / lr;
      kit.bar('paint', at(aa, R, ry - 0.05), at(aa, r1 - 0.05, ry - 0.05), 0.06);
      kit.bar('paint', at(aa, R, ry - 0.7), at(aa, r1 - 0.05, ry - 0.06), 0.05);
    }
    // baranda: borde exterior y extremo lejano (el lado del tramo inferior queda abierto para pasar)
    const rail: Vec[] = [at(a1 + (t0 + 0.03) / lr, r1 - 0.03, ry), at(a1 + (t1 - 0.03) / lr, r1 - 0.03, ry), at(a1 + (t1 - 0.03) / lr, r0 + 0.05, ry)];
    const posts: [Vec, Vec][] = rail.map((p) => [p, [p[0], p[1] + 1.1, p[2]]]);
    kit.bars('galv', posts, 0.04, true);
    for (const f of [1.1, 0.55]) for (let i = 0; i < rail.length - 1; i++) kit.tube('galv', [rail[i][0], ry + f, rail[i][2]], [rail[i + 1][0], ry + f, rail[i + 1][2]], 0.02);
    for (let i = 0; i < rail.length - 1; i++) {
      const p0 = rail[i], p1 = rail[i + 1];
      kit.box('galv', Math.hypot(p1[0] - p0[0], p1[2] - p0[2]), 0.12, 0.012, (p0[0] + p1[0]) / 2, ry + 0.06, (p0[2] + p1[2]) / 2, 0, [0, -Math.atan2(p1[2] - p0[2], p1[0] - p0[0]), 0], { cast: false });
    }
  }
  // tramo superior: desde el descanso hasta la baranda del techo, jaula desde 2,2 m sobre el descanso
  flight(a2, ry, top + 0.05, ry + 2.2, top - 0.25);
  // baranda del techo con abertura frente a la escalera
  const gap = (lw + 0.12) / (R - 0.05);
  const pc = Math.max(8, Math.round((Math.PI * 2 * R) / VS.railing_post_spacing));
  const posts: [Vec, Vec][] = [];
  for (let i = 0; i <= pc; i++) {
    const an = a2 + gap + (i / pc) * (Math.PI * 2 - 2 * gap);
    const px = x + Math.cos(an) * (R - 0.05), pz = z + Math.sin(an) * (R - 0.05);
    posts.push([[px, cylTop, pz], [px, cylTop + rh, pz]]);
  }
  kit.bars('galv', posts, 0.04, true);
  // aros de la baranda como arcos (TorusGeometry arranca en +X y gira hacia +Y; rotado a XZ)
  const arc = new TorusGeometry(R - 0.05, 0.022, 6, segs, Math.PI * 2 - 2 * gap);
  for (const yy of [cylTop + rh, cylTop + rh * 0.5]) kit.add(arc.clone(), 'galv', mat4(x, yy, z, Math.PI / 2, 0, a2 + gap), { cast: false });
  // Rótulo "fibo" (tipográfico, provisorio: el logo oficial no está autorizado) en la virola superior: uno dentro
  // del arco que mira al carril y a la vista inicial, y otro del lado opuesto. Sin banda alrededor.
  {
    const aspect = 2.1;
    const lh = Math.min(1.1, (R * 1.62) / aspect), lwid = lh * aspect;
    const arcLen = lwid / (R + 0.006);
    const facing = plan.family === 'FP' ? -0.56 : -0.35; // entre +X (carril) y la cámara inicial (−Z)
    for (const f of [facing, facing + Math.PI]) {
      // CylinderGeometry: x = r·sin(θ), z = r·cos(θ) → θ = π/2 − azimut
      const g = new CylinderGeometry(R + 0.006, R + 0.006, lh, 24, 1, true, Math.PI / 2 - f - arcLen / 2, arcLen);
      kit.add(g, 'siloLabel', mat4(x, cylTop - lh / 2 - 0.6, z), { cast: false });
    }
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
