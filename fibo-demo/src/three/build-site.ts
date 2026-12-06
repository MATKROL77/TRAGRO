// Sitio: suelo, losa, carril con demarcación, sombras de contacto, pickup de referencia y cotas.
import { BoxGeometry, BufferGeometry, CircleGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, PlaneGeometry, Shape } from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { FiboConfig, Selection } from '../config/types';
import { len, t } from '../core/text';
import { plantDimensions } from '../core/summary';
import { Kit, mat4, segmentMatrix, type Vec } from './kit';
import type { MaterialLib } from './materials';
import type { Box2, Plan } from './plan';
import type { TierSettings } from './quality';

/** UV planares en metros (vista superior) para texturas de suelo. */
function planarUV(g: BufferGeometry, scale: number, ox = 0, oz = 0): BufferGeometry {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + ox) / scale, (p.getZ(i) + oz) / scale);
  return g;
}

export function buildGround(cfg: FiboConfig, lib: MaterialLib, tier: TierSettings): Group {
  const kit = new Kit(lib, tier);
  const size = cfg.visual_details.site.ground_size;
  const th = cfg.parts.site.pad_thickness.value;
  // Piso de estudio: se funde con el fondo (alphaMap radial) y no deja un horizonte duro.
  const g = new CircleGeometry(size / 2, 64);
  kit.add(g, 'ground', mat4(0, -th, 0, -Math.PI / 2, 0, 0), { cast: false, receive: true });
  const grp = kit.build('ground');
  grp.traverse((o) => { o.renderOrder = -1; });
  return grp;
}

export function buildPad(cfg: FiboConfig, plan: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const kit = new Kit(lib, tier);
  const th = cfg.parts.site.pad_thickness.value;
  const p = plan.pad;
  const w = p.xMax - p.xMin, d = p.zMax - p.zMin;
  const g = new BoxGeometry(w, th, d);
  g.translate((p.xMin + p.xMax) / 2, -th / 2, (p.zMin + p.zMax) / 2);
  kit.add(planarUV(g, 5), 'concrete', undefined, { cast: false, receive: true });
  // juntas de dilatación
  const joints = [];
  for (let x = Math.ceil(p.xMin / 4) * 4; x < p.xMax; x += 4) joints.push(mat4(x, 0.001, (p.zMin + p.zMax) / 2, 0, 0, 0, 1, 1, d));
  for (let z = Math.ceil(p.zMin / 4) * 4; z < p.zMax; z += 4) joints.push(mat4((p.xMin + p.xMax) / 2, 0.001, z, 0, Math.PI / 2, 0, 1, 1, w));
  kit.inst(new BoxGeometry(0.012, 0.002, 1), 'darkMetal', joints, { cast: false, receive: false });
  return kit.build('pad');
}

/** Carril de asfalto (en X = 0 local; se traslada al fin de la cinta). */
export function buildLane(cfg: FiboConfig, plan: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const kit = new Kit(lib, tier);
  const th = cfg.parts.site.pad_thickness.value;
  const VS = cfg.visual_details.site;
  const { width, length, zCenter } = plan.lane;
  const g = new BoxGeometry(width, th, length);
  g.translate(0, -th / 2 + 0.004, zCenter);
  kit.add(planarUV(g, 4), 'asphalt', undefined, { cast: false, receive: true });
  const mw = VS.lane_marking_width;
  const y = 0.006;
  const dashes = [];
  for (const sx of [-1, 1]) {
    let z = zCenter - length / 2 + 0.5;
    while (z + VS.dash_length < zCenter + length / 2) {
      dashes.push(mat4(sx * (width / 2 - 0.2), y, z + VS.dash_length / 2, 0, 0, 0, 1, 1, VS.dash_length));
      z += VS.dash_length + VS.dash_gap;
    }
  }
  kit.inst(new BoxGeometry(mw, 0.004, 1), 'marking', dashes, { cast: false });
  // líneas de detención: kiosco y salida de la cinta
  const front = plan.vehicle.z + plan.vehicle.dir * cfg.parts.site.reference_vehicle.l / 2 + plan.vehicle.dir * 0.35;
  kit.box('marking', width - 0.6, 0.004, VS.stop_line_width, 0, y, front, 0, [0, 0, 0], { cast: false });
  return kit.build('lane');
}

/** Sombras de contacto falsas (todas en low; solo la planta en tiers con sombras reales). */
export function buildContactShadows(plan: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const g = new Group();
  g.name = 'contact';
  const add = (b: Box2, grow: number) => {
    const w = (b.xMax - b.xMin) * grow, d = (b.zMax - b.zMin) * grow;
    const m = new Mesh(new PlaneGeometry(w, d), lib.m.shadow);
    m.rotation.x = -Math.PI / 2;
    m.position.set((b.xMin + b.xMax) / 2, 0.008, (b.zMin + b.zMax) / 2);
    m.renderOrder = 1;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    g.add(m);
  };
  add(plan.plantBox, 1.35);
  if (tier.fakeShadowsEverywhere) {
    const r = plan.silo.variant.diameter / 2;
    add({ xMin: plan.silo.x - r, xMax: plan.silo.x + r, zMin: plan.silo.z - r, zMax: plan.silo.z + r }, 1.7);
    const tk = plan.tank;
    add({ xMin: tk.x - tk.sizeX / 2, xMax: tk.x + tk.sizeX / 2, zMin: tk.z - tk.sizeZ / 2, zMax: tk.z + tk.sizeZ / 2 }, 1.3);
    add({ xMin: plan.kiosk.x - 0.6, xMax: plan.kiosk.x + 0.6, zMin: plan.kiosk.z - 0.6, zMax: plan.kiosk.z + 0.6 }, 1.4);
    if (plan.generator) { const gn = plan.generator; add({ xMin: gn.x - gn.size.x / 2, xMax: gn.x + gn.size.x / 2, zMin: gn.z - gn.size.z / 2, zMax: gn.z + gn.size.z / 2 }, 1.3); }
  }
  return g;
}

/**
 * Pickup doble cabina de referencia (frente hacia +Z local). Proporciones en visual_details.pickup (supuesto):
 * capó bajo, cabina con parabrisas y luneta inclinados, caja abierta con laterales finos y ruedas con llanta.
 */
export function buildVehicle(cfg: FiboConfig, lib: MaterialLib, tier: TierSettings, withShadow: boolean): Group {
  const kit = new Kit(lib, tier);
  const v = cfg.parts.site.reference_vehicle;
  const P = cfg.visual_details.pickup;
  const W = v.w, L = v.l, H = v.h;
  const zf = L / 2;
  const z = (fromFront: number) => zf - fromFront; // distancia desde el frente → z local
  const clr = P.ground_clearance;
  const rr = P.wheel_d / 2;
  const t = P.panel_thickness;
  const segs = Math.max(4, Math.round(tier.segments / 8));
  const extrude = (shape: Shape, width: number, mat: 'pickup' | 'glass' | 'darkMetal', x0: number, bevel = 0) => {
    const g = new ExtrudeGeometry(shape, { depth: width, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: segs });
    g.rotateY(-Math.PI / 2);
    g.translate(x0 + width, 0, 0);
    kit.add(g, mat);
  };
  // Perfil lateral (u = z local, v = altura)
  const frontAxle = z(P.front_axle_from_front), rearAxle = frontAxle - P.wheelbase;
  const cabRear = z(P.cab_rear_from_front);
  // carrocería: frente redondeado, capó, cintura hasta la caja
  const body = new Shape();
  body.moveTo(zf - 0.15, clr + 0.08);
  body.quadraticCurveTo(zf, clr + 0.1, zf, clr + 0.35);
  body.lineTo(zf, P.hood_y - 0.12);
  body.quadraticCurveTo(zf - 0.02, P.hood_y - 0.02, zf - 0.2, P.hood_y);
  body.lineTo(z(P.windshield_base_from_front), P.hood_y + 0.04);
  body.lineTo(cabRear, P.hood_y + 0.04);
  body.lineTo(cabRear, clr + 0.08);
  body.closePath();
  extrude(body, W - 0.06, 'pickup', -W / 2 + 0.03, 0.03);
  // cabina (techo) con parabrisas y luneta inclinados
  const cab = new Shape();
  cab.moveTo(z(P.windshield_base_from_front), P.hood_y + 0.02);
  cab.lineTo(z(P.roof_front_from_front), H - 0.03);
  cab.quadraticCurveTo(z(P.roof_front_from_front) - 0.05, H, z(P.roof_front_from_front) - 0.15, H);
  cab.lineTo(z(P.roof_rear_from_front) + 0.08, H);
  cab.quadraticCurveTo(z(P.roof_rear_from_front), H, z(P.roof_rear_from_front), H - 0.05);
  cab.lineTo(cabRear, P.hood_y + 0.02);
  cab.closePath();
  extrude(cab, W - 0.2, 'pickup', -W / 2 + 0.1, 0.04);
  // vidrios: parabrisas y luneta como paneles inclinados más chicos que el hueco (quedan parantes de pintura)
  const glassPanel = (a: [number, number], b: [number, number], width: number) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    // normal hacia afuera: desplazar 2 cm
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const off = (ang > Math.PI / 2 ? -1 : 1) * 0.02;
    kit.box('glass', width, 0.015, len * 0.82, 0, (a[1] + b[1]) / 2 + ny * off, (a[0] + b[0]) / 2 + nx * off, 0, [-(ang), 0, 0], { cast: false });
  };
  glassPanel([z(P.windshield_base_from_front) - 0.06, P.hood_y + 0.1], [z(P.roof_front_from_front) + 0.02, H - 0.08], W - 0.42);
  glassPanel([cabRear + 0.02, P.hood_y + 0.12], [z(P.roof_rear_from_front) - 0.01, H - 0.08], W - 0.5);
  // ventanillas laterales: dos por lado (doble cabina), separadas por el parante B
  const midB = (z(P.roof_front_from_front) + z(P.roof_rear_from_front)) / 2 - 0.1;
  const win = (u0: number, u1: number, slopeFront: boolean) => {
    const sh = new Shape();
    const y0 = P.hood_y + 0.12, y1 = H - 0.1;
    sh.moveTo(u1, y0);
    sh.lineTo(slopeFront ? u1 - (H - P.hood_y) * 0.55 : u1, y1);
    sh.lineTo(u0, y1);
    sh.lineTo(u0, y0);
    sh.closePath();
    return sh;
  };
  for (const sx of [-1, 1]) {
    const x0 = sx > 0 ? W / 2 - 0.055 : -W / 2 + 0.045; // por fuera del lateral de la cabina (incluye el bisel)
    extrude(win(midB + 0.07, z(P.windshield_base_from_front) - 0.14, true), 0.01, 'glass', x0);
    extrude(win(z(P.roof_rear_from_front) + 0.06, midB - 0.07, false), 0.01, 'glass', x0);
  }
  // caja de carga: piso, laterales finos, frente y portón
  const bedRear = z(L) + 0.04, bedFront = bedRear + P.bed_length;
  const bedMid = (bedRear + bedFront) / 2;
  kit.box('darkMetal', P.bed_inner_width, 0.04, P.bed_length - 0.06, 0, P.bed_floor_y, bedMid, 0.01);
  kit.box('pickup', W - 0.04, P.bed_floor_y - clr - 0.08, P.bed_length, 0, (P.bed_floor_y + clr + 0.08) / 2, bedMid, 0.04);
  for (const sx of [-1, 1]) kit.box('pickup', (W - P.bed_inner_width) / 2, P.bed_rim_y - P.bed_floor_y, P.bed_length, sx * (W / 2 - (W - P.bed_inner_width) / 4), (P.bed_rim_y + P.bed_floor_y) / 2, bedMid, 0.02);
  kit.box('pickup', W - 0.04, P.bed_rim_y - P.bed_floor_y, t, 0, (P.bed_rim_y + P.bed_floor_y) / 2, bedRear + t / 2, 0.015);
  kit.box('pickup', W - 0.04, P.bed_rim_y - P.bed_floor_y, t, 0, (P.bed_rim_y + P.bed_floor_y) / 2, bedFront - t / 2, 0.015);
  // paragolpes, parrilla, faros, pilotos, espejos y estribos
  kit.box('darkMetal', W + 0.02, 0.18, 0.12, 0, clr + 0.18, zf - 0.02, 0.05);
  kit.box('darkMetal', W, 0.16, 0.1, 0, clr + 0.16, bedRear - 0.02, 0.04);
  kit.box('darkMetal', W * 0.55, 0.2, 0.02, 0, P.hood_y - 0.24, zf + 0.005, 0.02);
  for (const sx of [-1, 1]) {
    kit.box('marking', 0.26, 0.09, 0.02, sx * (W / 2 - 0.2), P.hood_y - 0.2, zf + 0.004, 0.02);
    kit.box('darkMetal', 0.05, 0.28, 0.02, sx * (W / 2 - 0.08), P.bed_rim_y - 0.2, bedRear - 0.004, 0.01);
    kit.box('pickup', 0.07, 0.13, 0.17, sx * (W / 2 + 0.05), P.hood_y + 0.2, z(P.windshield_base_from_front) - 0.18, 0.03);
    kit.box('darkMetal', 0.12, 0.05, cabRear - z(P.windshield_base_from_front) + 1.1, sx * (W / 2 + 0.02), clr + 0.12, (cabRear + z(P.windshield_base_from_front)) / 2 - 0.2, 0.02);
  }
  // pasaruedas y ruedas con llanta
  const axles = [frontAxle, rearAxle];
  const at = (rScale: number) => axles.flatMap((az) => [-1, 1].map((sx) => mat4(sx * (W / 2 - P.wheel_w / 2 + 0.03), rr, az, 0, 0, Math.PI / 2, rScale, 1, rScale)));
  const wseg = Math.max(16, tier.segments);
  // pasaruedas: disco oscuro sobre el lateral de la carrocería, detrás de la rueda
  const arches = axles.flatMap((az) => [-1, 1].map((sx) => mat4(sx * (W / 2 - 0.005), rr, az, 0, 0, Math.PI / 2)));
  kit.inst(cylinder(rr + 0.07, 0.01, wseg), 'darkMetal', arches, { cast: false });
  kit.inst(cylinder(rr, P.wheel_w, wseg), 'tyre', at(1));
  const rims = axles.flatMap((az) => [-1, 1].map((sx) => mat4(sx * (W / 2 - P.wheel_w / 2 + 0.03), rr, az, 0, 0, Math.PI / 2)));
  kit.inst(cylinder(rr * 0.58, P.wheel_w + 0.02, wseg), 'galv', rims, { cast: false });
  const g = kit.build('vehicle');
  if (withShadow) {
    const m = new Mesh(new PlaneGeometry(W * 1.3, L * 1.1), lib.m.shadow);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.012;
    m.renderOrder = 1;
    g.add(m);
  }
  return g;
}

function cylinder(r: number, h: number, segs: number) { return new CylinderGeometry(r, r, h, segs, 1); }

/** Cotas: barras finas sobre todo + etiquetas HTML (CSS2D). */
export function buildDimensions(cfg: FiboConfig, sel: Selection, plan: Plan, lib: MaterialLib): Group {
  const g = new Group();
  g.name = 'dims';
  const VD = cfg.visual_details.dimensions;
  const suffix = ` ${t(cfg, 'view.dimension_estimated_suffix')}`;
  const thick = 0.035;
  const bar = (a: Vec, b: Vec) => {
    const m = new Mesh(new BoxGeometry(thick, 1, thick), lib.m.dimLine);
    m.applyMatrix4(segmentMatrix(a, b));
    m.renderOrder = 10;
    g.add(m);
  };
  const dim = (a: Vec, b: Vec, tickDir: Vec, key: string, value: number, status: string) => {
    bar(a, b);
    const tk = VD.tick / 2;
    for (const p of [a, b]) bar([p[0] - tickDir[0] * tk, p[1] - tickDir[1] * tk, p[2] - tickDir[2] * tk], [p[0] + tickDir[0] * tk, p[1] + tickDir[1] * tk, p[2] + tickDir[2] * tk]);
    const el = document.createElement('div');
    el.className = 'dim-label';
    el.textContent = t(cfg, `view.dimension_labels.${key}`, { value: len(cfg, value) }) + (status === 'publicado' ? '' : suffix);
    const label = new CSS2DObject(el);
    label.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + VD.label_lift, (a[2] + b[2]) / 2);
    g.add(label);
  };
  const off = VD.offset;
  const d = plantDimensions(cfg, sel);
  const cz = plan.ffs ? (plan.ffs.plant_z_min + plan.ffs.plant_z_max) / 2 : 0;
  const xL = -Math.max(plan.plantHalfWidth, d.w / 2) - off;
  const y0 = 0.05;
  // largo (a lo largo de Z), del lado −X
  dim([xL, y0, cz - d.l / 2], [xL, y0, cz + d.l / 2], [1, 0, 0], 'plant_length', d.l, d.status);
  // ancho (X), en el extremo −Z
  const zW = (plan.ffs ? plan.ffs.plant_z_min : -d.l / 2) - off;
  dim([-d.w / 2, y0, zW], [d.w / 2, y0, zW], [0, 0, 1], 'plant_width', d.w, d.status);
  // alto, en la esquina −X −Z
  dim([xL, 0, zW], [xL, d.h, zW], [1, 0, 0], 'plant_height', d.h, d.status);
  // silo
  const sv = plan.silo.variant;
  const sx = plan.silo.x + sv.diameter / 2 + off * 0.7;
  const siloStatus = (plan.silo.key === '30' ? cfg.parts.cement_silo.diameter_30 : cfg.parts.cement_silo.diameter_57).status;
  dim([sx, 0, plan.silo.z], [sx, sv.roof_y, plan.silo.z], [0, 0, 1], 'silo_height', sv.roof_y, siloStatus);
  // cinta (inclinada), desplazada hacia −Z
  const c = plan.conveyor;
  const zc = c.inlet.z - c.frameWidth / 2 - off;
  const end: Vec = [c.endX, c.outletY + 0.05, zc];
  dim([c.inlet.x, c.inlet.y + 0.05, zc], end, [0, 0, 1], 'conveyor_length', c.length, cfg.options.find((o) => o.id === 'conveyor_length')?.status ?? 'publicado');
  // altura de salida
  const ox = c.endX + 0.9;
  dim([ox, 0, c.inlet.z], [ox, c.outletY, c.inlet.z], [0, 0, 1], 'outlet_height', c.outletY, cfg.options.find((o) => o.id === 'discharge_height')?.status ?? 'publicado');
  if (plan.inliner) {
    const iz0 = plan.inliner.startZ, iz1 = iz0 + plan.inliner.weighing_belt_length;
    const ix = plan.inliner.width / 2 + off;
    dim([ix, y0, iz0], [ix, y0, iz1], [1, 0, 0], 'inliner_length', plan.inliner.weighing_belt_length, 'publicado');
  }
  return g;
}
