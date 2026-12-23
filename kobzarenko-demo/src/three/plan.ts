// Plan del semirremolque: geometría pura calculada desde la selección (sin three), para la escena, la secuencia
// "See it in action" y las pruebas. Ejes: X a lo largo (adelante = +X), Y arriba, Z al costado (izquierda = −Z).
// El origen está en el piso, bajo el centro de la caja. Medidas publicadas: cfg.models / cfg.shared;
// las no publicadas: cfg.visual_details (supuestos, ver docs/kobzarenko/SUPUESTOS.md §3).
import type { KzConfig, Model, Selection } from '../config/types';
import { receiverPlan, type ReceiverPlan } from './receiver-plan';
import { extraBoxes } from './build-boxes';

export interface Box2 { xMin: number; xMax: number; zMin: number; zMax: number }
export interface Box3 { name: string; xMin: number; xMax: number; yMin: number; yMax: number; zMin: number; zMax: number }
export interface P3 { x: number; y: number; z: number }
export type RearUnit = 'tailgate' | 'reloading_auger' | 'manure_spreader' | 'manure_spreader_discs' | 'beet_clamp' | 'beet_reloader';
export type Cover = 'none' | 'guides' | 'platform';
export type LoadKind = 'silage' | 'grain' | 'manure' | 'beet';

export interface PileShape { x: number; z: number; rx: number; rz: number; h: number }

export interface RearPlan {
  unit: RearUnit;
  /** Punto más atrasado del equipo (m). */
  rearX: number;
  topY: number;
  /** Por dónde sale el material. */
  outlet: P3;
  /** Eje del sinfín o recorrido de la banda (vacío en portón y esparcidores). */
  path: P3[];
  /** Pila final (portón, sinfín, cintas) o abanico esparcido (esparcidores). */
  drop: 'pile' | 'fan';
  pile: PileShape;
  fan: { length: number; halfWidth: number };
  load: LoadKind;
}

export interface Plan {
  model: Model;
  unit: RearUnit;
  ext: boolean;
  cover: Cover;
  shaft: boolean;
  hydraulic: boolean;
  tyre: { id: string; r: number; w: number; rim: number };
  /** Cuánto sube el remolque con cubiertas más grandes que las de serie (m). */
  lift: number;
  wheelZ: number;
  axles: { x: number; steer: number }[];
  body: { x0: number; x1: number; halfIn: number; halfOut: number; floorY: number; rimY: number; topY: number; wallX: number; travel: number; midX: number };
  chassis: { top: number; bottom: number; x0: number; x1: number };
  drawbar: { rootX: number; eyeX: number; eyeY: number; standX: number };
  fender: { gap: number; top: number };
  lightBarY: number;
  toolbox: Box3;
  rear: RearPlan;
  /** Medidas que muestran las cotas: remolque sin el equipo trasero opcional. */
  dims: { length: number; width: number; height: number; bodyLength: number };
  rearMost: number;
  maxHeight: number;
  /** `scale`: porte del tractor según la potencia recomendada del modelo (1 = 250–300 hp). */
  tractor: { x: number; frontX: number; halfW: number; height: number; scale: number };
  /** Kit de dirección forzada: la opción «steering axle» en un modelo que ya trae ejes direccionales (supuesto). */
  forcedSteer: boolean;
  /** Volumen de carga (m³): con o sin suplementos. */
  volume: number;
  trailerBox: Box2;
  fullBox: Box2;
  /** Vehículo receptor de la secuencia (sinfín y cinta recargadora); null en los demás equipos. */
  receiver: ReceiverPlan | null;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Perfil de la pila: 1 en el centro, 0 en el borde (entre cono y paraboloide). */
export const pileProfile = (u: number) => (u >= 1 ? 0 : 1 - u ** 1.5);
/** Volumen de una pila elíptica con ese perfil: K · rx · rz · h. */
export const PILE_K = 2 * Math.PI * (1 / 2 - 1 / 3.5);
export const pileVolume = (p: { rx: number; rz: number; h: number }) => PILE_K * p.rx * p.rz * p.h;

/** Pila de `volume` m³: talud natural hasta `maxH`; si no alcanza, se ensancha. */
export function solvePile(volume: number, slope: number, aspect: number, maxH: number): { rx: number; rz: number; h: number } {
  let rz = Math.cbrt(volume / (PILE_K * aspect * slope));
  let h = slope * rz;
  if (h > maxH) { h = maxH; rz = Math.sqrt(volume / (PILE_K * aspect * h)); }
  return { rx: rz * aspect, rz, h };
}

export function modelOf(cfg: KzConfig, sel: Selection): Model {
  return cfg.models.find((m) => m.id === sel.model) ?? cfg.models.find((m) => m.id === cfg.defaults.model) ?? cfg.models[0];
}

/** Ejes direccionales: los que publica el modelo (1.º y 3.º en TZP-39) o, con la opción, el último (supuesto). */
/** Porte del tractor de escena: 0,86 hasta 200 hp, 0,93 hasta 250, 1 hasta 300 y 1,07 por encima (potencia publicada). */
export function tractorScale(model: Model): number {
  const hp = Math.max(...(model.tractor_hp ?? [300]));
  return hp <= 200 ? 0.86 : hp <= 250 ? 0.93 : hp <= 300 ? 1 : 1.07;
}

function steeredAxles(model: Model, sel: Selection): boolean[] {
  const out = Array.from({ length: model.axles }, () => false);
  if (model.steering_std || sel.steering_axle === true) out[model.axles - 1] = true;
  if (model.steering_std && model.axles >= 3) out[0] = true;
  return out;
}

export function computePlan(cfg: KzConfig, sel: Selection): Plan {
  const V = cfg.visual_details, T = V.trailer, TR = V.tractor;
  const model = modelOf(cfg, sel);
  const unit = (typeof sel.rear_unit === 'string' ? sel.rear_unit : 'tailgate') as RearUnit;
  const ext = sel.extensions === true;
  const cover = (sel.cover === 'guides' || sel.cover === 'platform' ? sel.cover : 'none') as Cover;
  const stdTyre = cfg.shared.tyres[String(cfg.defaults.tyres)];
  const tyreId = cfg.shared.tyres[String(sel.tyres)] ? String(sel.tyres) : String(cfg.defaults.tyres);
  const ty = cfg.shared.tyres[tyreId];
  const tyre = { id: tyreId, r: ty.diameter_m / 2, w: ty.width_m, rim: (tyreId.includes('26_5') ? V.running.rim_d_26_5 : V.running.rim_d_22_5) / 2 };
  const lift = ty.diameter_m - stdTyre.diameter_m;
  const wheelZ = (model.width_m - stdTyre.width_m) / 2;

  const len = model.body.length_m;
  const x0 = -len / 2, x1 = len / 2;
  const extH = ext ? cfg.shared.extensions_height_m.value : 0;
  const floorY = model.height_m - T.top_extra - model.body.height_m + lift;
  const rimY = floorY + model.body.height_m;
  const topY = rimY + extH;
  const halfIn = model.body.width_m / 2;
  const halfOut = halfIn + T.wall + T.rib_d + 0.02;
  const wallX = x1 - T.wall_gap;
  const travel = wallX - T.wall_t - x0 - 0.15;

  const centre = -len * T.bogie_offset_ratio;
  const sp = model.axle_spacing_m.value;
  const steered = steeredAxles(model, sel);
  const forcedSteer = !!model.steering_std && sel.steering_axle === true;
  const axles = Array.from({ length: model.axles }, (_, i) => {
    const x = centre + ((model.axles - 1) / 2 - i) * sp;
    // 1.º y último giran en sentidos opuestos (el remolque sigue la curva)
    // (con dirección forzada el ángulo cambia una milésima: así la escena, que arma su clave con estos ángulos, redibuja)
    const steer = steered[i] ? rad(V.running.steer_deg) * (i === 0 && model.axles > 2 ? 1 : -1) * (forcedSteer ? 1.001 : 1) : 0;
    return { x, steer };
  });

  const chassisTop = floorY - T.floor_t - T.underframe;
  const chassis = { top: chassisTop, bottom: chassisTop - T.rail_h, x0: x0 + 0.15, x1 };
  const eyeX = x1 + (model.length_m - len - T.rear_overhang);
  const drawbar = { rootX: x1, eyeX, eyeY: T.hitch_height, standX: x1 + T.stand_x };

  const railUnder = floorY - T.bottom_rail_drop;
  const gap = Math.max(0.02, Math.min(T.fender_gap, railUnder - 2 * tyre.r - T.fender_t - 0.004));
  const fender = { gap, top: 2 * tyre.r + gap + T.fender_t };

  const lightBarY = Math.min(T.light_bar_y, chassis.bottom - T.light_bar_h / 2 - 0.02);
  const firstAxle = axles[0].x;
  const tbX = Math.min(x1 - 0.6 - T.toolbox_l, firstAxle + tyre.r + 0.75);
  const toolbox: Box3 = { name: 'toolbox', xMin: tbX, xMax: tbX + T.toolbox_l, yMin: chassis.bottom - T.toolbox_h + 0.12, yMax: chassis.bottom + 0.12, zMin: -halfOut + 0.03, zMax: -halfOut + 0.03 + T.toolbox_d };

  const volume = ext ? model.volume_ext_m3 : model.volume_m3;
  const rear = rearPlan(cfg, unit, { x0, floorY, rimY, topY, halfIn, halfOut, volume });

  const ts = tractorScale(model);
  const tractorX = eyeX + TR.hitch_back * ts;
  const tractor = { x: tractorX, frontX: tractorX + (TR.wheelbase + TR.front_tyre_d / 2 + TR.weight_len + 0.35) * ts, halfW: (TR.rear_track_z + TR.rear_tyre_w / 2) * ts, height: TR.roof_y * ts, scale: ts };
  const width = Math.max(2 * halfOut, 2 * wheelZ + tyre.w);
  const dims = { length: model.length_m, width, height: model.height_m + lift + extH, bodyLength: len };
  const half = width / 2;
  const trailerBox: Box2 = { xMin: rear.rearX, xMax: eyeX + T.eye_r, zMin: -half, zMax: half };
  const fullBox: Box2 = { xMin: rear.rearX, xMax: tractor.frontX, zMin: -Math.max(half, tractor.halfW), zMax: Math.max(half, tractor.halfW) };
  return {
    model, unit, ext, cover, shaft: sel.shaft_set === true, hydraulic: sel.suspension === 'hydraulic', tyre, lift, wheelZ, axles,
    body: { x0, x1, halfIn, halfOut, floorY, rimY, topY, wallX, travel, midX: (x0 + x1) / 2 },
    chassis, drawbar, fender, lightBarY, toolbox, rear, dims, rearMost: rear.rearX, maxHeight: Math.max(dims.height, rear.topY), tractor, forcedSteer, volume, trailerBox, fullBox,
    receiver: receiverPlan(cfg, unit, rear.outlet, half),
  };
}

interface RearCtx { x0: number; floorY: number; rimY: number; topY: number; halfIn: number; halfOut: number; volume: number }

function rearPlan(cfg: KzConfig, unit: RearUnit, b: RearCtx): RearPlan {
  const V = cfg.visual_details, T = V.trailer, R = V.rear, A = V.action, S = cfg.shared;
  /** Pila con la cima `back` m detrás de la salida; con `edge`, con el borde delantero a esa distancia. */
  const pileAt = (outlet: P3, maxH: number, back: number, edge = false): PileShape => {
    const s = solvePile(b.volume, A.pile_slope, A.pile_aspect, maxH);
    return { ...s, x: outlet.x - back - (edge ? s.rx : 0), z: outlet.z };
  };
  const none = { length: 0, halfWidth: 0 };
  switch (unit) {
    case 'reloading_auger': {
      const a = rad(R.auger_incline_deg);
      // El caño sube en diagonal hacia un costado (sd: −1 izquierda), para descargar a un camión parado al lado.
      const sd = R.auger_side < 0 ? -1 : 1, D = S.auger.diameter;
      const base: P3 = { x: b.x0 - R.hopper_depth * 0.62, y: b.floorY - R.auger_drop + D / 2, z: -sd * R.auger_base_offset };
      // el caño llega a la altura de descarga publicada (boca incluida)
      const tipY = S.auger.unloading_height + R.spout_len * 0.5;
      const length = Math.min(S.auger.length, (tipY - base.y) / Math.sin(a));
      const tip: P3 = { x: base.x, y: base.y + Math.sin(a) * length, z: base.z + sd * Math.cos(a) * length };
      const outlet: P3 = { x: tip.x, y: tip.y - R.spout_len, z: tip.z + sd * D * 0.55 };
      // sin camión, el grano forma un cordón al costado, separado de las ruedas
      const s = solvePile(b.volume, A.pile_slope, R.auger_pile_aspect, Math.min(A.pile_max_h, outlet.y - 0.9));
      const pile: PileShape = { ...s, x: outlet.x - R.auger_pile_back, z: sd * (b.halfOut + R.auger_pile_gap + s.rz) };
      return { unit, rearX: b.x0 - R.hopper_depth - 0.03, topY: tip.y + D * 0.6, outlet, path: [base, tip], drop: 'pile', pile, fan: none, load: 'grain' };
    }
    case 'manure_spreader':
    case 'manure_spreader_discs': {
      const discs = unit === 'manure_spreader_discs';
      const rearX = b.x0 - R.spreader_depth - (discs ? R.disc_d * 0.5 : 0);
      const outlet: P3 = { x: b.x0 - R.spreader_depth, y: discs ? b.floorY - R.disc_drop : b.floorY + R.beater_d, z: 0 };
      const halfWidth = (discs ? S.spreading_width_m.max : S.spreading_width_m.standard) / 2;
      return { unit, rearX, topY: b.topY, outlet, path: [], drop: 'fan', pile: { x: outlet.x, z: 0, rx: 0, rz: 0, h: 0 }, fan: { length: R.fan_length, halfWidth }, load: 'manure' };
    }
    case 'beet_clamp':
    case 'beet_reloader': {
      const reloader = unit === 'beet_reloader';
      const a = rad(reloader ? R.reloader_incline_deg : R.clamp_incline_deg);
      const start: P3 = { x: b.x0 - 0.2, y: b.floorY - R.conveyor_start_drop, z: 0 };
      const headY = (reloader ? S.beet_conveyor.reloader_height : S.beet_conveyor.clamp_height + R.head_clearance);
      const length = (headY - start.y) / Math.sin(a);
      const head: P3 = { x: start.x - Math.cos(a) * length, y: headY, z: 0 };
      const path = [start, head];
      let end = head;
      if (reloader) { end = { x: head.x - S.beet_conveyor.reloader_nose, y: head.y - 0.12, z: 0 }; path.push(end); }
      const outlet: P3 = { x: end.x - R.roller_d * 0.6, y: end.y - 0.1, z: 0 };
      const maxH = reloader ? Math.min(A.pile_max_h * 1.3, outlet.y - 1.0) : S.beet_conveyor.clamp_height;
      return { unit, rearX: outlet.x - 0.1, topY: Math.max(b.topY, headY + R.conveyor_side_h + 0.1), outlet, path, drop: 'pile', pile: pileAt(outlet, maxH, 0.5), fan: none, load: 'beet' };
    }
    default: {
      const outlet: P3 = { x: b.x0 - 0.05, y: b.floorY, z: 0 };
      const rearX = b.x0 - T.rear_overhang;
      return { unit: 'tailgate', rearX, topY: b.topY, outlet, path: [], drop: 'pile', pile: pileAt({ ...outlet, x: rearX }, A.pile_max_h, 0.05, true), fan: none, load: 'silage' };
    }
  }
}

/** Cajas envolventes de las piezas principales, para la prueba de choques. */
export function collisionBoxes(cfg: KzConfig, plan: Plan, withTractor = true): Box3[] {
  const V = cfg.visual_details, T = V.trailer, TR = V.tractor;
  const p = plan, b = p.body, out: Box3[] = [];
  const box = (name: string, xMin: number, xMax: number, yMin: number, yMax: number, zMin: number, zMax: number) => out.push({ name, xMin, xMax, yMin, yMax, zMin, zMax });
  box('body', b.x0, b.x1, b.floorY - T.floor_t, b.topY, -b.halfIn - T.wall, b.halfIn + T.wall);
  box('chassis', p.chassis.x0, p.chassis.x1, p.chassis.bottom, p.chassis.top, -(T.rail_z + T.rail_w / 2), T.rail_z + T.rail_w / 2);
  box('siderail:L', b.x0, b.x1, b.floorY - T.bottom_rail_drop, b.floorY, -b.halfOut, -b.halfIn - T.wall);
  box('siderail:R', b.x0, b.x1, b.floorY - T.bottom_rail_drop, b.floorY, b.halfIn + T.wall, b.halfOut);
  p.axles.forEach((a, i) => {
    for (const s of [-1, 1]) {
      const z = s * p.wheelZ, name = `wheel:${i}:${s < 0 ? 'L' : 'R'}`;
      box(name, a.x - p.tyre.r, a.x + p.tyre.r, 0, 2 * p.tyre.r, z - p.tyre.w / 2, z + p.tyre.w / 2);
      box(`fender:${i}:${s < 0 ? 'L' : 'R'}`, a.x - p.tyre.r, a.x + p.tyre.r, p.fender.top - T.fender_t, p.fender.top, z - p.tyre.w / 2, z + p.tyre.w / 2);
    }
  });
  out.push(p.toolbox);
  box('stand', p.drawbar.standX - T.stand_tube, p.drawbar.standX + T.stand_tube, withTractor ? T.stand_raise : 0, p.chassis.bottom, -T.rail_z - T.stand_tube * 2, -T.rail_z + 0.02);
  box('lightbar', b.x0 + 0.04, b.x0 + 0.14, p.lightBarY - T.light_bar_h / 2, p.lightBarY + T.light_bar_h / 2, -b.halfOut, b.halfOut);
  box('bumper', b.x0 - 0.02, b.x0 + 0.1, T.bumper_y - T.bumper_h / 2, T.bumper_y + T.bumper_h / 2, -b.halfOut + 0.1, b.halfOut - 0.1);
  const r = p.rear;
  if (r.unit === 'tailgate') box('rear:tailgate', r.rearX, b.x0 - 0.005, b.floorY - 0.1, b.topY + 0.05, -b.halfOut, b.halfOut);
  else if (r.unit === 'reloading_auger') box('rear:hopper', b.x0 - V.rear.hopper_depth, b.x0 - 0.005, b.floorY - V.rear.auger_drop, b.topY, -b.halfOut, b.halfOut);
  else if (r.drop === 'fan') box('rear:spreader', r.rearX, b.x0 - 0.005, r.unit === 'manure_spreader_discs' ? r.outlet.y - 0.1 : b.floorY - 0.15, b.topY, -b.halfOut, b.halfOut);
  else box('rear:chute', b.x0 - V.rear.chute_depth, b.x0 - 0.005, r.path[0].y - 0.2, b.rimY, -b.halfOut, b.halfOut);
  // con vehículo receptor la carga cae en su caja: no hay pila en el piso
  if (p.receiver) out.push(...p.receiver.boxes);
  else if (r.drop === 'pile') box('pile', r.pile.x - r.pile.rx * 0.6, r.pile.x + r.pile.rx * 0.6, 0, r.pile.h * 0.45, r.pile.z - r.pile.rz * 0.6, r.pile.z + r.pile.rz * 0.6);
  if (withTractor) {
    const t = p.tractor, k = t.scale;
    for (const s of [-1, 1]) {
      box(`tractor:rear:${s}`, t.x - k * TR.rear_tyre_d / 2, t.x + k * TR.rear_tyre_d / 2, 0, k * TR.rear_tyre_d, k * (s * TR.rear_track_z - TR.rear_tyre_w / 2), k * (s * TR.rear_track_z + TR.rear_tyre_w / 2));
      box(`tractor:front:${s}`, t.x + k * (TR.wheelbase - TR.front_tyre_d / 2), t.x + k * (TR.wheelbase + TR.front_tyre_d / 2), 0, k * TR.front_tyre_d, k * (s * TR.front_track_z - TR.front_tyre_w / 2), k * (s * TR.front_track_z + TR.front_tyre_w / 2));
    }
    box('tractor:cab', t.x + k * (TR.cab_x - TR.cab_len / 2), t.x + k * (TR.cab_x + TR.cab_len / 2), k * (TR.rear_tyre_d + 0.06), k * TR.roof_y, -k * TR.cab_w / 2, k * TR.cab_w / 2);
    box('tractor:chassis', t.x - k * 0.5, t.x + k * (TR.wheelbase + 0.4), k * TR.chassis_y, k * (TR.chassis_y + TR.chassis_h), -k * TR.chassis_w / 2, k * TR.chassis_w / 2);
  }
  if (p.cover === 'platform') box('platform', b.x1 + 0.005, b.x1 + T.platform_depth, b.rimY - T.platform_drop - 0.05, b.rimY - T.platform_drop + T.platform_rail, -b.halfIn, b.halfIn);
  out.push(...extraBoxes(cfg, p, withTractor));
  return out;
}

/** Pares de cajas que se superponen (debe ser []). Los guardabarros apoyan sobre su rueda sin tocarla. */
export function collisions(boxes: Box3[]): string[] {
  const hit: string[] = [];
  const eps = 0.002;
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.xMin < b.xMax - eps && a.xMax > b.xMin + eps && a.yMin < b.yMax - eps && a.yMax > b.yMin + eps && a.zMin < b.zMax - eps && a.zMax > b.zMin + eps) hit.push(`${a.name} × ${b.name}`);
  }
  return hit;
}
