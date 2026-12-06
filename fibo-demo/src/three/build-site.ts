// Sitio: suelo, losa, carril con demarcación, sombras de contacto, pickup de referencia y cotas.
import { BoxGeometry, BufferGeometry, CylinderGeometry, Group, Mesh, PlaneGeometry } from 'three';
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
  const g = new PlaneGeometry(size, size);
  kit.add(g, 'ground', mat4(0, -th, 0, -Math.PI / 2, 0, 0), { cast: false, receive: true });
  return kit.build('ground');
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

/** Pickup low-poly de referencia (frente hacia +Z local). */
export function buildVehicle(cfg: FiboConfig, lib: MaterialLib, tier: TierSettings, withShadow: boolean): Group {
  const kit = new Kit(lib, tier);
  const v = cfg.parts.site.reference_vehicle;
  const P = cfg.visual_details.pickup;
  const wl = v.w, L = v.l;
  const clr = P.ground_clearance;
  const zRear = -L / 2, zFront = L / 2;
  const bedEnd = zRear + P.bed_length;
  const cabEnd = bedEnd + P.cab_length;
  const bodyTop = v.bed_height + 0.15;
  // chasis y carrocería baja
  kit.box('pickup', wl, bodyTop - clr, L - 0.1, 0, (bodyTop + clr) / 2, 0, 0.12);
  // caja de carga (paredes y piso a bed_height)
  kit.box('darkMetal', wl - 0.16, 0.04, P.bed_length - 0.12, 0, v.bed_height, zRear + P.bed_length / 2, 0.01);
  for (const s of [-1, 1]) kit.box('pickup', 0.06, 0.45, P.bed_length, s * (wl / 2 - 0.03), bodyTop + 0.2, zRear + P.bed_length / 2, 0.025);
  kit.box('pickup', wl, 0.45, 0.06, 0, bodyTop + 0.2, zRear + 0.03, 0.025);
  kit.box('pickup', wl, 0.45, 0.06, 0, bodyTop + 0.2, bedEnd - 0.03, 0.025);
  // cabina
  const cabH = v.h - bodyTop;
  kit.box('pickup', wl - 0.04, cabH, P.cab_length - 0.25, 0, bodyTop + cabH / 2, (bedEnd + cabEnd) / 2 - 0.05, 0.14);
  kit.box('glass', wl - 0.02, cabH * 0.5, P.cab_length - 0.45, 0, bodyTop + cabH * 0.6, (bedEnd + cabEnd) / 2 - 0.05, 0.08);
  kit.box('glass', wl - 0.2, cabH * 0.5, 0.06, 0, bodyTop + cabH * 0.58, cabEnd - 0.18, 0.02, [-0.35, 0, 0]);
  // capó y paragolpes
  kit.box('pickup', wl - 0.02, 0.2, zFront - cabEnd, 0, bodyTop + 0.02, (cabEnd + zFront) / 2, 0.08);
  kit.box('darkMetal', wl + 0.02, 0.18, 0.12, 0, clr + 0.15, zFront - 0.02, 0.04);
  // parrilla, faros y franja inferior oscura
  kit.box('darkMetal', wl * 0.6, 0.16, 0.03, 0, bodyTop - 0.12, zFront - 0.04, 0.01);
  for (const s of [-1, 1]) {
    kit.box('marking', 0.26, 0.09, 0.03, s * (wl / 2 - 0.2), bodyTop - 0.08, zFront - 0.035, 0.015);
    kit.box('darkMetal', 0.2, 0.12, 0.03, s * (wl / 2 - 0.18), bodyTop - 0.02, zRear + 0.02, 0.015);
    kit.box('darkMetal', 0.04, 0.18, L - 1.0, s * (wl / 2 + 0.005), clr + 0.12, 0, 0.02);
    kit.box('darkMetal', 0.12, 0.08, 0.1, s * (wl / 2 + 0.05), bodyTop + cabH * 0.55, cabEnd - 0.5, 0.02);
  }
  kit.box('darkMetal', wl + 0.02, 0.16, 0.12, 0, clr + 0.15, zRear + 0.02, 0.04);
  // ruedas
  const wheels = [];
  const rr = P.wheel_d / 2;
  for (const sx of [-1, 1]) for (const z of [zRear + 0.95, zFront - 0.95]) wheels.push(mat4(sx * (wl / 2 - P.wheel_w / 2 + 0.03), rr, z, 0, 0, Math.PI / 2));
  const wseg = Math.max(12, tier.segments);
  kit.inst(cylinder(rr, P.wheel_w, wseg), 'tyre', wheels);
  kit.inst(cylinder(rr * 0.55, P.wheel_w + 0.01, wseg), 'galv', wheels, { cast: false });
  const g = kit.build('vehicle');
  if (withShadow) {
    const m = new Mesh(new PlaneGeometry(wl * 1.25, L * 1.12), lib.m.shadow);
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
