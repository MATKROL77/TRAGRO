// Plan de la escena: posiciones y medidas derivadas del JSON y de la selección. Puro (sin three) y testeable.
import type { Family, FiboConfig, InlinerConfig, Model, ModelGeometryFFS, ModelGeometryFP, Selection, SiloVariant } from '../config/types';
import { familyOf, inlinerOf, modelOf } from '../core/rules';
import { bypassBox, bypassZ, fillPipe, screwAxis, siloLadder } from './pipes';

export interface Box2 { xMin: number; xMax: number; zMin: number; zMax: number }
const box = (xMin: number, xMax: number, zMin: number, zMax: number): Box2 => ({ xMin, xMax, zMin, zMax });
const union = (a: Box2, b: Box2): Box2 => box(Math.min(a.xMin, b.xMin), Math.max(a.xMax, b.xMax), Math.min(a.zMin, b.zMin), Math.max(a.zMax, b.zMax));
const around = (x: number, z: number, hx: number, hz: number) => box(x - hx, x + hx, z - hz, z + hz);

export interface ConveyorPlan {
  type: string;
  hydraulic: boolean;
  length: number;
  beltWidth: number;
  frameWidth: number;
  inlet: { x: number; y: number; z: number };
  outletY: number;
  /** Ángulo de la cinta (rad) para la altura de salida. */
  angle: number;
  planLength: number;
  endX: number;
  pivot: boolean;
  /**
   * Giro efectivo (rad, > 0 = hacia −Z) de la cinta pivotante entre el punto de descarga 1 y el 2: el ángulo del
   * JSON (supuesto) recortado a lo que deja libre el bastidor del mezclador y a que el punto 2 quede sobre el carril.
   */
  pivotAngle: number;
  /** Borde del carril del lado de la planta (x). */
  laneEdgeX: number;
  /** La pendiente supera MAX_CONVEYOR_ANGLE: con la cola bajo el mezclador, la cinta tocaría el fondo del tambor. */
  tooSteep: boolean;
  /** Con la opción pivotante: si queda un giro útil para esta combinación de modelo, largo y altura de descarga. */
  pivotFeasible: boolean;
  /** Motivo cuando no es factible: 'steep' (pendiente) o 'no-room' (giro libre menor a MIN_PIVOT_ANGLE). */
  pivotReason: '' | 'steep' | 'no-room';
}

/** Pendiente máxima de la cinta de descarga que entra bajo el mezclador sin tocarlo (supuesto geométrico). */
export const MAX_CONVEYOR_ANGLE = (24 * Math.PI) / 180;
/** Giro mínimo para que el segundo punto de descarga tenga sentido (supuesto). */
export const MIN_PIVOT_ANGLE = (8 * Math.PI) / 180;

export interface StairPlan {
  /** Lado de la planta: −1 (−X) o +1 (+X). */
  side: -1 | 1;
  x: number;
  width: number;
  /** z del peldaño superior y sentido de subida (+1: sube hacia +Z). */
  zTop: number;
  dir: 1 | -1;
  topY: number;
  run: number;
}

/** Caja envolvente 3D para el control de choques entre piezas. */
export interface Box3 { name: string; xMin: number; xMax: number; yMin: number; yMax: number; zMin: number; zMax: number }

export interface Plan {
  family: Family;
  model: Model;
  /** Geometría F/FS (null en FP). */
  ffs: ModelGeometryFFS | null;
  fp: ModelGeometryFP | null;
  inliner: (InlinerConfig & { startZ: number; boxLength: number; height: number; beltY: number }) | null;
  rimTop: number;
  plantBox: Box2;
  plantHalfWidth: number;
  /** Medidas de la sección del mezclador (F/FS) o del cuerpo (FP). */
  mixerSection: { w: number; l: number };
  stairs: StairPlan[];
  /** Plataforma de servicio del mezclador (lado −X, opuesto a la cinta): borde exterior, borde hacia el tambor y extremos en Z. */
  service: { deckY: number; xOut: number; xIn: number; zMin: number; zMax: number };
  conveyor: ConveyorPlan;
  silo: { x: number; z: number; variant: SiloVariant; key: string };
  /** Altura del tornillo de cemento en la bajada al mezclador, si difiere de la de config (F con cinta de 6 m). */
  screwMixerY?: number;
  kiosk: { x: number; z: number };
  tank: { x: number; z: number; sizeX: number; sizeZ: number; chute: boolean };
  /** Accesorios del tanque (bomba, neutralizador, tanque extra) con su caja en planta. */
  waterParts: { name: string; x: number; z: number; w: number; d: number; h: number }[];
  bigBag: { x: number; z: number } | null;
  generator: { x: number; z: number; kva: number; size: { x: number; z: number; h: number } } | null;
  ibcs: { x: number; z: number }[];
  lane: { x: number; zCenter: number; length: number; width: number; dir: 1 | -1 };
  vehicle: { x: number; z: number; dir: 1 | -1 };
  /** Envolvente de todas las piezas (sin losa ni carril). */
  content: Box2;
  /** Losa = envolvente + margen. */
  pad: Box2;
  maxHeight: number;
}

/** Plataforma de servicio del mezclador (supuestos visuales): altura sobre el apoyo del tambor, ancho mínimo de paso y cuánto abraza al tambor. */
export const SERVICE_DECK = { rise: 0.18, minWalk: 1.0, wrap: 0.55 };

/**
 * Altura de descarga dibujada (V-002). Con el camión de referencia la baranda de la caja queda a 1,395 m
 * (carril 0,045 + piso 0,95 + baranda 0,40, ver TRUCK.box en build-truck.ts): el tambor de cabeza con su rascador
 * (0,41 m bajo la línea de la banda) y el bastidor (0,29 m) donde cruza la baranda lateral tienen que quedar 0,10 m
 * por encima. Si la altura elegida es menor, se dibuja la mínima que cumple; precio, resumen y JSON siguen con la
 * elegida (supuesto, ver NOTAS.md).
 */
/** Silo de FS con cinta de 6 m: del otro lado de la planta (x, z en m). Buscado contra choques y recorrido del tornillo. */
export const FS_SILO_6M = { x: -2.4, z: -3.4 };

/**
 * F con cinta de 6 m (silo del otro lado): el tornillo de cemento sube en pendiente desde la boca del silo hasta pasar
 * por encima de la tolva más cercana (≥ 0,12 m libres), y baja al mezclador por la manga, como en las plantas reales.
 */
export function screwRiseOverHoppers(cfg: FiboConfig, sel: Selection, plan: Plan): number {
  const tol = collisionBoxes(cfg, sel, plan).filter((b) => /^(tolvas|plataforma|escalera|modulo)/.test(b.name));
  for (let y = cfg.visual_details.screw.inlet_y; y < 4.5; y += 0.05) {
    plan.screwMixerY = y;
    const sc = screwAxis(cfg, plan), a = sc.seg.a, c = sc.seg.b, r = sc.seg.r + 0.12;
    const hit = tol.some((q) => {
      for (let t = 0.04; t <= 0.98; t += 0.02) {
        const X = a[0] + (c[0] - a[0]) * t, Y = a[1] + (c[1] - a[1]) * t, Z = a[2] + (c[2] - a[2]) * t;
        if (X > q.xMin - r && X < q.xMax + r && Z > q.zMin - r && Z < q.zMax + r && Y - r < q.yMax && Y + r > q.yMin) return true;
      }
      return false;
    });
    if (!hit) return Math.round(y * 100) / 100;
  }
  return 4.5;
}

export const TRUCK_RAIL_TOP = 0.045 + 0.95 + 0.4;
export function drawnOutletY(cfg: FiboConfig, length: number, inletY: number, chosen: number): number {
  const need = TRUCK_RAIL_TOP + 0.1, head = 0.41, frame = cfg.visual_details.conveyor.frame_depth + 0.01, cross = 2.06 / 2 + 0.05;
  const ok = (y: number) => {
    const a = conveyorAngle(length, inletY, y), co = Math.cos(a);
    return y - head * co >= need && y - (cross / co) * Math.sin(a) - frame / co >= need;
  };
  let y = chosen;
  while (!ok(y) && y < chosen + 2) y += 0.01;
  return Math.round(y * 100) / 100;
}

export function conveyorAngle(length: number, inletY: number, outletY: number): number {
  return Math.asin(Math.max(-0.99, Math.min(0.99, (outletY - inletY) / length)));
}

export function computePlan(cfg: FiboConfig, sel: Selection): Plan {
  const P = cfg.parts;
  const V = cfg.visual_details;
  const model = modelOf(cfg, sel);
  const family = familyOf(cfg, sel);
  const L = cfg.layouts[family];
  const isFP = family === 'FP';
  const ffs = isFP ? null : (model.geometry_3d as ModelGeometryFFS);
  const fp = isFP ? (model.geometry_3d as ModelGeometryFP) : null;
  const rimTop = sel.hopper_extended_sides === true && !isFP ? P.hopper_unit.rim_top_y_extended.value : P.hopper_unit.rim_top_y.value;

  // Planta
  let plantBox: Box2;
  let plantHalfWidth: number;
  if (ffs) {
    const hw = Math.max(ffs.mixer_section_width, ffs.plant_frame_width) / 2;
    const em = P.end_module.size_by_family[family as 'F' | 'FS'];
    plantBox = box(-hw, hw, ffs.plant_z_min - P.hopper_unit.rim_overhang.value, Math.max(ffs.plant_z_max + P.hopper_unit.rim_overhang.value, ffs.end_module_z_center + em.z / 2));
    plantHalfWidth = ffs.mixer_section_width / 2;
  } else {
    plantBox = around(0, 0, fp!.body_w_x / 2, fp!.body_l_z / 2);
    plantHalfWidth = fp!.body_w_x / 2;
  }

  // Plataforma de servicio y escalera del mezclador: del lado −X (el del tanque de reciclaje, opuesto a la cinta),
  // como en la foto oficial de Videbaek. Un tramo de escalera paralelo a la planta sube a la plataforma; baja
  // hacia el extremo en Z que deja libre el pasillo del tanque (si hace falta, la plataforma se alarga: descanso).
  const mixerSection = ffs ? { w: ffs.mixer_section_width, l: ffs.mixer_section_length } : { w: fp!.body_w_x, l: fp!.body_l_z };
  const stairW = P.plant_frame.access_stairs.width;
  const topY = V.mixer.drum_support_y + SERVICE_DECK.rise;
  const run = topY * V.mixer.stair_run_ratio;
  // La escalera corre por fuera de las tolvas (y de sus vibradores) y del ancho de la sección del mezclador.
  const hopperHalf = ffs ? ffs.plant_frame_width / 2 + P.small_equipment.vibrator.d + 0.02 + V.hopper.rim_lip : 0;
  const drumR = model.geometry_3d.mixer_drum_diameter / 2;
  const stairInner = Math.max(mixerSection.w / 2, hopperHalf, drumR + SERVICE_DECK.minWalk - stairW) + 0.02;
  const tankHalfZ = (L.recycling_tank.rotated ? P.recycling_tank.size.x : P.recycling_tank.size.z) / 2;
  const tankClear = tankHalfZ + V.site.service_aisle + 0.1;
  const half = mixerSection.l / 2;
  const topPlus = Math.max(half, L.recycling_tank.z + tankClear), topMinus = Math.min(-half, L.recycling_tank.z - tankClear);
  const down: 1 | -1 = topPlus - half <= -half - topMinus ? 1 : -1; // sentido en que baja la escalera
  const zTop = down > 0 ? topPlus : topMinus;
  const stairs: StairPlan[] = [{ side: -1, x: -(stairInner + stairW / 2), width: stairW, zTop, dir: down > 0 ? -1 : 1, topY, run }];
  const service = { deckY: topY, xOut: -(stairInner + stairW + 0.03), xIn: -drumR * SERVICE_DECK.wrap, zMin: Math.min(-half, zTop), zMax: Math.max(half, zTop) };

  // Inliner (FP)
  const inl = inlinerOf(cfg, sel);
  const inliner = inl ? {
    ...inl,
    startZ: cfg.inliner.start_z.value,
    boxLength: inl.weighing_belt_length / inl.boxes,
    height: cfg.inliner.box_height.value,
    beltY: cfg.inliner.belt_height_y.value,
  } : null;
  if (inliner) plantBox = union(plantBox, box(-inliner.width / 2, inliner.width / 2, cfg.inliner.feed_conveyor.to_z, inliner.startZ + inliner.weighing_belt_length));

  // Cinta
  const type = String(sel.conveyor_type);
  const ct = P.conveyor.types[type];
  const length = Number(sel.conveyor_length);
  const inletY = P.conveyor.inlet_y.value;
  const outletY = drawnOutletY(cfg, length, inletY, Number(sel.discharge_height));
  const angle = conveyorAngle(length, inletY, outletY);
  const planLength = Math.sqrt(length * length - (outletY - inletY) ** 2);
  const inlet = { x: L.conveyor_inlet.x, y: inletY, z: L.conveyor_inlet.z };
  const endX = inlet.x + planLength;
  const frameWidth = ct.belt_width + P.conveyor.frame_width_extra.value;
  const conveyor: ConveyorPlan = {
    type, hydraulic: !!ct.outlet_height_range, length, beltWidth: ct.belt_width, frameWidth,
    inlet, outletY, angle, planLength, endX, pivot: sel.pivoting_conveyor === true,
    pivotAngle: 0, laneEdgeX: endX - P.site.lane_width.value / 2, tooSteep: angle > MAX_CONVEYOR_ANGLE + 1e-9, pivotFeasible: true, pivotReason: '',
  };
  {
    const swing = pivotSwing(cfg, { w: mixerSection.w, l: mixerSection.l }, ffs, inlet, frameWidth, planLength);
    conveyor.pivotReason = conveyor.tooSteep ? 'steep' : Math.abs(swing) < MIN_PIVOT_ANGLE ? 'no-room' : '';
    conveyor.pivotFeasible = conveyor.pivotReason === '';
    conveyor.pivotAngle = conveyor.pivotFeasible ? swing : 0;
  }

  // Silo
  const siloKey = String(sel.silo_size);
  const silo = { x: L.silo.x, z: L.silo.z, variant: P.cement_silo.variants[siloKey], key: siloKey };
  // V-001 (decisión de Matías, 24 y 25-dic): con cinta de 6 m el carril queda tan cerca que el silo lo invadía. En F y FS
  // el silo pasa al otro lado de la planta, detrás de la plataforma de servicio (supuesto de layout, ver NOTAS.md): ahí
  // no pisa tolvas, mezclador, plataforma ni escalera. En F el tornillo sube en pendiente para pasar sobre la tolva.
  if (family !== 'FP' && Number(sel.conveyor_length) <= 6) { silo.x = FS_SILO_6M.x; silo.z = FS_SILO_6M.z; }

  // Kiosco
  const kiosk = { x: endX + L.kiosk.dx_from_conveyor_end, z: L.kiosk.z };

  // Tanque de reciclaje (rotado en FP; separado de la planta con margen; canaleta telescópica: −2 m en X)
  const rotated = !!L.recycling_tank.rotated;
  const sizeX = rotated ? P.recycling_tank.size.z : P.recycling_tank.size.x;
  const sizeZ = rotated ? P.recycling_tank.size.x : P.recycling_tank.size.z;
  const chute = sel.telescopic_chute === true;
  let tankX = L.recycling_tank.x;
  // El tanque no puede invadir la planta ni la escalera −X si se superponen en Z.
  const tz0 = L.recycling_tank.z - sizeZ / 2, tz1 = L.recycling_tank.z + sizeZ / 2;
  // (la escalera está en +X: del lado del tanque solo cuenta el ancho de la planta)
  const sw = stairs.find((st) => st.side < 0);
  const swZ = sw ? [Math.min(sw.zTop, sw.zTop - sw.dir * sw.run) - 0.1, Math.max(sw.zTop, sw.zTop - sw.dir * sw.run) + 0.1] : [0, 0];
  const stairOverlapsZ = !!sw && tz1 > swZ[0] && tz0 < swZ[1];
  void rotated;
  const innerEdge = stairOverlapsZ && sw ? -sw.x + sw.width / 2 : plantHalfWidth;
  const maxX = -(innerEdge + V.site.piece_clearance + sizeX / 2);
  if (tankX > maxX) tankX = maxX;
  const tank = { x: tankX, z: L.recycling_tank.z, sizeX, sizeZ, chute };
  // Accesorios del tanque: tanque extra contiguo por el extremo −X; bomba y neutralizador sobre el lado −Z,
  // lejos de la planta y de la escalera.
  const SE = P.small_equipment;
  const waterParts: Plan['waterParts'] = [];
  const gap = V.site.piece_clearance;
  // bomba y neutralizador fuera del pasillo de servicio del tanque
  const sideZ = tank.z - sizeZ / 2 - V.site.service_aisle;
  if (sel.extra_water_storage === true) waterParts.push({ name: 'extra-tank', x: tankX - sizeX / 2 - SE.extra_water_tank.x / 2 - 0.05, z: tank.z, w: SE.extra_water_tank.x, d: SE.extra_water_tank.z, h: SE.extra_water_tank.h });
  if (sel.recycled_water_pump === true) waterParts.push({ name: 'pump', x: tankX + sizeX / 2 - SE.recycled_water_pump.w / 2, z: sideZ - SE.recycled_water_pump.d / 2, w: SE.recycled_water_pump.w, d: SE.recycled_water_pump.d, h: SE.recycled_water_pump.h });
  if (sel.ph_neutraliser === true) waterParts.push({ name: 'ph', x: tankX - sizeX / 2 + SE.ph_neutraliser.w / 2, z: sideZ - SE.ph_neutraliser.d / 2, w: SE.ph_neutraliser.w, d: SE.ph_neutraliser.d, h: SE.ph_neutraliser.h });

  const bigBag = sel.big_bag_silo === true ? { x: L.big_bag_silo.x, z: L.big_bag_silo.z } : null;
  const genOpt = cfg.options.find((o) => o.id === 'generator');
  const kva = genOpt?.size_by_mixer?.[String(model.mixer_size)] ?? 0;
  const generator = sel.generator === true && kva ? { x: L.generator.x, z: L.generator.z, kva, size: P.generator.size_by_kva[String(kva)] } : null;
  const ibcs: { x: number; z: number }[] = [];
  // La fila de IBC respeta el mismo margen con la planta (el FP2200 es más ancho que el plano del FP1200).
  const ibcHalf = P.small_equipment.additive_ibc.w / 2;
  const ibcX = Math.min(L.additive_ibc_row.x, -(Math.max(plantHalfWidth, ffs ? ffs.plant_frame_width / 2 + P.small_equipment.vibrator.d : 0) + gap + ibcHalf));
  for (let i = 0; i < Number(sel.additive_pumps); i++) ibcs.push({ x: ibcX, z: L.additive_ibc_row.z + i * L.additive_ibc_row.step_z });

  // Carril y vehículo: el vehículo pasa por el kiosco y frena con la caja de carga bajo la salida.
  const dir: 1 | -1 = inlet.z >= kiosk.z ? 1 : -1;
  const laneLength = P.site.lane_length.value;
  const lane = { x: endX, zCenter: (kiosk.z + inlet.z) / 2, length: laneLength, width: P.site.lane_width.value, dir };
  const veh = P.site.reference_vehicle;
  const bedCenterOffset = veh.l / 2 - V.pickup.bed_length / 2;
  const vehicle = { x: endX, z: inlet.z + dir * bedCenterOffset, dir };

  const plan: Plan = { family, model, ffs, fp, inliner, rimTop, plantBox, plantHalfWidth, mixerSection, stairs, service, conveyor, silo, kiosk, tank, waterParts, bigBag, generator, ibcs, lane, vehicle, content: plantBox, pad: plantBox, maxHeight: 0 };
  resolveOverlaps(cfg, sel, plan);
  if (family === 'F' && Number(sel.conveyor_length) <= 6) plan.screwMixerY = screwRiseOverHoppers(cfg, sel, plan);
  envelope(cfg, sel, plan);
  return plan;
}

/**
 * Giro que puede hacer la cinta pivotante alrededor de su cola (bajo el mezclador) sin tocar la columna +X del
 * bastidor ni la unidad de tolvas de ese lado, y dejando el segundo punto de descarga sobre el carril.
 */
export function pivotSwing(cfg: FiboConfig, section: { w: number; l: number }, ffs: ModelGeometryFFS | null, inlet: { x: number; z: number }, frameWidth: number, planLength: number): number {
  const P = cfg.parts, V = cfg.visual_details;
  const want = Math.abs(P.conveyor.pivot_alt_angle_deg.value) * Math.PI / 180;
  const side = P.conveyor.pivot_alt_angle_deg.value < 0 ? -1 : 1; // negativo: hacia −Z
  const ls = P.plant_frame.leg_section.value;
  const hw = frameWidth / 2 + 0.08;
  // obstáculos del lado del giro: (x, |z| libre hasta el obstáculo, medido desde el eje de la cinta)
  const obstacles: [number, number][] = [[section.w / 2 - ls / 2 - inlet.x, section.l / 2 - 0.04 - ls / 2 - 0.04 - side * inlet.z]];
  if (ffs && ffs.hopper_unit_z_centers.some((zc) => Math.sign(zc) === side)) {
    obstacles.push([ffs.plant_frame_width / 2 + 0.12 - inlet.x, section.l / 2 - P.hopper_unit.rim_overhang.value - 0.08 - side * inlet.z]);
  }
  const laneRoom = P.site.lane_width.value / 2 - V.pickup.bed_inner_width / 2 - 0.35;
  let a = want;
  const ok = (t: number) => obstacles.every(([ox, free]) => ox * Math.tan(t) + hw / Math.cos(t) <= free) && planLength * (1 - Math.cos(t)) <= laneRoom;
  while (a > 0 && !ok(a)) a -= Math.PI / 360;
  return Math.max(0, a) * (side < 0 ? 1 : -1);
}

/** Losa, envolvente y altura máxima (después de resolver choques). */
function envelope(cfg: FiboConfig, sel: Selection, p: Plan): void {
  const P = cfg.parts;
  const V = cfg.visual_details;
  const { plantBox, conveyor, silo, kiosk, tank, waterParts, stairs, bigBag, generator, ibcs, inliner, rimTop, service } = p;
  const { inlet, endX } = conveyor;
  const { sizeX, sizeZ } = tank;
  // Envolvente
  let content = plantBox;
  const hf = conveyor.frameWidth / 2;
  content = union(content, box(inlet.x, endX + V.conveyor.funnel_outlet.l, inlet.z - hf, inlet.z + hf));
  const sr = silo.variant.diameter / 2;
  content = union(content, around(silo.x, silo.z, sr, sr));
  content = union(content, around(kiosk.x, kiosk.z, P.kiosk.footprint.x / 2, P.kiosk.footprint.z / 2));
  content = union(content, around(tank.x, tank.z, sizeX / 2, sizeZ / 2));
  if (bigBag) content = union(content, around(bigBag.x, bigBag.z, P.big_bag_silo.footprint.x / 2, P.big_bag_silo.footprint.z / 2));
  if (generator) content = union(content, around(generator.x, generator.z, generator.size.x / 2, generator.size.z / 2));
  const ibc = P.small_equipment.additive_ibc;
  for (const b of ibcs) content = union(content, around(b.x, b.z, ibc.w / 2, ibc.d / 2));
  for (const w of waterParts) content = union(content, around(w.x, w.z, w.w / 2, w.d / 2));
  for (const st of stairs) content = union(content, box(st.x - st.width / 2, st.x + st.width / 2, Math.min(st.zTop, st.zTop - st.dir * st.run), Math.max(st.zTop, st.zTop - st.dir * st.run)));
  content = union(content, box(service.xOut, service.xIn, service.zMin, service.zMax));
  if (conveyor.pivot && Math.abs(conveyor.pivotAngle) > 0.02) {
    // el segundo punto de descarga (con su vehículo) queda dentro del predio
    const hx = inlet.x + conveyor.planLength * Math.cos(conveyor.pivotAngle), hz = inlet.z - conveyor.planLength * Math.sin(conveyor.pivotAngle);
    content = union(content, around(hx, hz, 1.2, P.site.reference_vehicle.l / 2));
  }
  if (inliner && sel.aggregate_bypass_conveyor === true) {
    // el bypass sale por el lado −X (opuesto al carril) hasta su punto de retiro
    const bb = bypassBox(V.bypass_conveyor.length, V.bypass_conveyor.outlet_y, bypassZ(inliner.startZ, inliner.boxLength, inliner.boxes, V.bypass_conveyor.from_inliner_ratio), V.bypass_conveyor.belt_width);
    content = union(content, box(bb.xMin, bb.xMax, bb.zMin, bb.zMax));
  }
  const m = P.site.pad_margin.value;
  const pad = box(content.xMin - m, content.xMax + m, content.zMin - m, content.zMax + m);
  p.content = content;
  p.pad = pad;
  p.maxHeight = Math.max(silo.variant.roof_y + P.cement_silo.roof_railing_height.value, rimTop, P.mixer.drive_top_y.value);

}

/**
 * Resuelve choques corriendo las piezas movibles en un sentido fijo, en pasos de 10 cm, hasta que no toquen
 * nada fijo ni ya ubicado. La planta, sus escaleras, la cinta y el Inliner no se mueven.
 */
const MOVABLE: { key: string; match: RegExp; move(p: Plan, d: number, hits: string[]): void }[] = [
  // el silo se aparta del carril hacia la planta; de lo demás, hacia +Z
  { key: 'silo', match: /^silo-/, move: (p, d, hits) => { if (hits.some((h) => h.includes('carril'))) p.silo.x -= d; else p.silo.z += d; } },
  { key: 'tanque', match: /^(tanque|agua-|pasillo-tanque)/, move: (p, d) => { p.tank.x -= d; for (const w of p.waterParts) w.x -= d; } },
  { key: 'ibc', match: /^ibc-/, move: (p, d) => { for (const b of p.ibcs) b.x -= d; } },
  { key: 'generador', match: /^generador$/, move: (p, d) => { if (p.generator) p.generator.x -= d; } },
  { key: 'big-bag', match: /^big-bag$/, move: (p, d) => { if (p.bigBag) p.bigBag.x -= d; } },
  // el kiosco se aparta del carril hacia −X; de lo demás, a lo largo del carril
  { key: 'kiosco', match: /^(kiosco|pasillo-kiosco)$/, move: (p, d, hits) => { if (hits.some((h) => /carril/.test(h) && /kiosco$/.test(h.replace(/pasillo-kiosco/g, '')))) p.kiosk.x -= d; else p.kiosk.z -= p.vehicle.dir * d; } },
];

function resolveOverlaps(cfg: FiboConfig, sel: Selection, plan: Plan): void {
  const placed = (name: string, done: Set<string>) => !MOVABLE.some((m) => m.match.test(name) && !done.has(m.key));
  const done = new Set<string>();
  for (const m of MOVABLE) {
    for (let step = 0; step < 120; step++) {
      const boxes = collisionBoxes(cfg, sel, plan);
      const mine = boxes.filter((b) => m.match.test(b.name));
      const others = boxes.filter((b) => !m.match.test(b.name) && placed(b.name, done));
      const hits = collisions([...mine, ...others]).filter((h) => h.split(' × ').some((n) => m.match.test(n)));
      if (!mine.length || !hits.length) break;
      m.move(plan, 0.1, hits);
    }
    // Canaleta telescópica: el tanque se aleja 2 m (−X) de su posición ya libre de choques.
    if (m.key === 'tanque' && plan.tank.chute) m.move(plan, -cfg.parts.recycling_tank.telescopic_chute_offset_x.value, []);
    done.add(m.key);
  }
}

/**
 * Cajas envolventes de las piezas para detectar choques. La cinta se parte en tramos (sigue la pendiente)
 * y el cono del silo en rebanadas, para no dar falsos positivos con cajas demasiado gruesas.
 */
export function collisionBoxes(cfg: FiboConfig, sel: Selection, plan: Plan): Box3[] {
  const P = cfg.parts;
  const V = cfg.visual_details;
  const out: Box3[] = [];
  const add = (name: string, xMin: number, xMax: number, yMin: number, yMax: number, zMin: number, zMax: number) => out.push({ name, xMin, xMax, yMin, yMax, zMin, zMax });
  const vib = P.small_equipment.vibrator.d + 0.02;
  if (plan.ffs) {
    const g = plan.ffs;
    const fw = g.plant_frame_width / 2 + (Number(sel.vibrators) > 0 ? vib : 0) + V.hopper.rim_lip;
    g.hopper_unit_z_centers.forEach((zc, i) => add(`tolvas-${i}`, -fw, fw, 0, plan.rimTop, zc - g.hopper_unit_length / 2 - P.hopper_unit.rim_overhang.value, zc + g.hopper_unit_length / 2 + P.hopper_unit.rim_overhang.value));
    add('mezclador', -g.mixer_section_width / 2, g.mixer_section_width / 2, 0, P.mixer.drive_top_y.value, -g.mixer_section_length / 2, g.mixer_section_length / 2);
    const em = P.end_module.size_by_family[plan.family as 'F' | 'FS'];
    add('modulo-extremo', -em.x / 2, em.x / 2, 0, P.end_module.height.value, g.end_module_z_center - em.z / 2, g.end_module_z_center + em.z / 2);
  } else {
    const f = plan.fp!;
    add('mezclador', -f.body_w_x / 2, f.body_w_x / 2, 0, P.mixer.drive_top_y.value, -f.body_l_z / 2, f.body_l_z / 2);
    const inl = plan.inliner!;
    const iw = inl.width / 2 + (Number(sel.vibrators) > 0 ? vib : 0);
    add('inliner', -iw, iw, 0, inl.height, inl.startZ, inl.startZ + inl.weighing_belt_length);
    if (sel.aggregate_bypass_conveyor === true) {
      const BP = V.bypass_conveyor;
      const bb = bypassBox(BP.length, BP.outlet_y, bypassZ(inl.startZ, inl.boxLength, inl.boxes, BP.from_inliner_ratio), BP.belt_width);
      add('bypass', bb.xMin, -inl.width / 2, 0, bb.yMax, bb.zMin, bb.zMax);
    }
  }
  for (const st of plan.stairs) {
    const z0 = Math.min(st.zTop, st.zTop - st.dir * st.run) - 0.1, z1 = Math.max(st.zTop, st.zTop - st.dir * st.run) + 0.1;
    add(`escalera-${st.side > 0 ? '+x' : '-x'}`, st.x - st.width / 2, st.x + st.width / 2, 0, st.topY + V.mixer.railing_height, z0, z1);
  }
  // plataforma de servicio con sus postes (sólida desde la losa: nada pasa por debajo)
  const svc = plan.service;
  add('plataforma', svc.xOut, -plan.mixerSection.w / 2, 0, svc.deckY + V.mixer.railing_height, svc.zMin, svc.zMax);
  const t = plan.tank;
  add('tanque', t.x - t.sizeX / 2, t.x + t.sizeX / 2, 0, P.recycling_tank.height.value, t.z - t.sizeZ / 2, t.z + t.sizeZ / 2);
  for (const w of plan.waterParts) add(`agua-${w.name}`, w.x - w.w / 2, w.x + w.w / 2, 0, w.h, w.z - w.d / 2, w.z + w.d / 2);
  const k = plan.kiosk;
  add('kiosco', k.x - P.kiosk.footprint.x / 2 - 0.15, k.x + P.kiosk.footprint.x / 2 + 0.15, 0, P.kiosk.hood.top_y, k.z - P.kiosk.footprint.z / 2 - 0.15, k.z + P.kiosk.footprint.z / 2 + 0.15);
  // silo: patas (cuadrado por los centros de las patas a 45°) + cono en rebanadas + cuerpo
  const sv = plan.silo.variant;
  const { x: sx, z: sz } = plan.silo;
  const coneTop = sv.cone_tip_y + sv.cone_height;
  const lr = (sv.diameter / 2) * 0.9 * Math.SQRT1_2 + V.silo.leg_section / 2;
  add('silo-patas', sx - lr, sx + lr, 0, coneTop, sz - lr, sz + lr);
  const slices = 8;
  for (let i = 0; i < slices; i++) {
    const r = sv.cone_outlet_diameter / 2 + ((sv.diameter - sv.cone_outlet_diameter) / 2) * ((i + 1) / slices);
    add('silo-cono', sx - r, sx + r, sv.cone_tip_y + (sv.cone_height * i) / slices, sv.cone_tip_y + (sv.cone_height * (i + 1)) / slices, sz - r, sz + r);
  }
  const R = sv.diameter / 2;
  add('silo-cuerpo', sx - R, sx + R, coneTop, sv.roof_y + P.cement_silo.roof_railing_height.value, sz - R, sz + R);
  // Huella completa del silo (patas, escalera con jaula y caño de carga con su acople) contra el carril con
  // cordón + margen: solo se prueban entre sí (V-001), así el silo se aparta en X sin alterar el resto.
  // Huella del silo contra el carril con cordón y margen (V-001; con cinta de 6 m el silo de F/FS va del otro lado).
  {
    const L = siloLadder(cfg, plan), F = fillPipe(cfg, plan);
    const xs: number[] = [sx - R, sx + R], zs: number[] = [sz - R, sz + R];
    const rc = L.lr + L.cageOut + L.cageR + 0.05;
    for (let i = 0; i <= 6; i++) { const a = L.a1 - 0.12 + ((L.a2 - L.a1 + 0.24) * i) / 6; xs.push(sx + Math.cos(a) * rc); zs.push(sz + Math.sin(a) * rc); }
    for (const q of F.pts) { xs.push(q[0] + F.radius * 2); xs.push(q[0] - F.radius * 2); zs.push(q[2]); }
    add('silo-huella', Math.min(...xs), Math.max(...xs), 0, sv.roof_y, Math.min(...zs), Math.max(...zs));
  }
  if (plan.bigBag) {
    const b = plan.bigBag, f = P.big_bag_silo.footprint;
    add('big-bag', b.x - f.x / 2, b.x + f.x / 2, 0, P.big_bag_silo.height.value, b.z - f.z / 2, b.z + f.z / 2);
  }
  if (plan.generator) {
    const g = plan.generator;
    add('generador', g.x - g.size.x / 2 - 0.05, g.x + g.size.x / 2 + 0.05, 0, g.size.h + 0.35, g.z - g.size.z / 2 - 0.05, g.z + g.size.z / 2 + 0.05);
  }
  const ibc = P.small_equipment.additive_ibc;
  plan.ibcs.forEach((b, i) => add(`ibc-${i}`, b.x - ibc.w / 2, b.x + ibc.w / 2, 0, ibc.h, b.z - ibc.d / 2, b.z + ibc.d / 2));
  // Zonas libres (no son sólidas: pueden solaparse entre sí, pero ninguna pieza puede invadirlas)
  const acc = V.site.stair_access, aisle = V.site.service_aisle;
  for (const st of plan.stairs) {
    const foot = st.zTop - st.dir * st.run;
    const z0 = st.dir > 0 ? foot - acc - 0.1 : foot + 0.1, z1 = st.dir > 0 ? foot - 0.1 : foot + acc + 0.1;
    // V-006: paso libre al pie de la escalera: el ancho de la escalera + 0,8 m hacia afuera (lado opuesto a la
    // planta), para bajar y salir caminando sin chocar con IBC ni generador
    const out = st.side > 0 ? 0.8 : -0.8;
    add(`acceso-escalera-${st.side > 0 ? '+x' : '-x'}`, Math.min(st.x - st.width / 2, st.x - st.width / 2 + out), Math.max(st.x + st.width / 2, st.x + st.width / 2 + out), 0, 2, z0, z1);
  }
  const ext = plan.waterParts.find((w) => w.name === 'extra-tank');
  const tx0 = Math.min(t.x - t.sizeX / 2, ext ? ext.x - ext.w / 2 : Infinity);
  add('pasillo-tanque', tx0 - aisle, t.x + t.sizeX / 2 + aisle, 0, 2, t.z - t.sizeZ / 2 - aisle, t.z + t.sizeZ / 2 + aisle);
  add('pasillo-kiosco', k.x - P.kiosk.footprint.x / 2 - aisle, k.x + P.kiosk.footprint.x / 2 + aisle, 0, 2, k.z - P.kiosk.footprint.z / 2 - aisle, k.z + P.kiosk.footprint.z / 2 + aisle);
  const ln = plan.lane;
  add('carril', ln.x - ln.width / 2, ln.x + ln.width / 2, 0, P.site.reference_vehicle.h + 0.1, ln.zCenter - ln.length / 2, ln.zCenter + ln.length / 2);
  const SILO_LANE = 0.15 + 0.3; // cordón + margen
  add('carril-silo', ln.x - ln.width / 2 - SILO_LANE, ln.x + ln.width / 2 + SILO_LANE, 0, 30, ln.zCenter - ln.length / 2, ln.zCenter + ln.length / 2);

  // cinta en tramos que siguen la pendiente
  const c = plan.conveyor;
  if (c.pivot && Math.abs(c.pivotAngle) > 0.02) {
    // zona barrida por la cinta pivotante (cinta, caballete y manga) y vehículo en el punto 2: nada sólido adentro
    const steps = 8, hwS = c.frameWidth / 2 + 0.3;
    for (let k = 1; k <= steps; k++) {
      const t = (c.pivotAngle * k) / steps, co = Math.cos(t), si = Math.sin(t);
      for (let i = 1; i <= 6; i++) {
        const r0 = (c.planLength * (i - 1)) / 6, r1 = (c.planLength * i) / 6 + (i === 6 ? 0.6 : 0);
        if (r1 < plan.mixerSection.w / 2) continue;
        const xs = [c.inlet.x + r0 * co, c.inlet.x + r1 * co], zs = [c.inlet.z - r0 * si, c.inlet.z - r1 * si];
        add(`barrido-${k}`, Math.min(...xs) - hwS, Math.max(...xs) + hwS, 0, c.inlet.y + (c.outletY - c.inlet.y) * (i / 6) + 0.5, Math.min(...zs) - hwS, Math.max(...zs) + hwS);
      }
    }
    const hx = c.inlet.x + c.planLength * Math.cos(c.pivotAngle), hz = c.inlet.z - c.planLength * Math.sin(c.pivotAngle);
    const veh = P.site.reference_vehicle;
    add('barrido-punto-2', hx - veh.w / 2 - 0.2, hx + veh.w / 2 + 0.2, 0, veh.h + 0.1, hz - veh.l / 2, hz + veh.l / 2);
  }
  const n = 6;
  const hw = c.frameWidth / 2;
  for (let i = 0; i < n; i++) {
    const a0 = i / n, a1 = (i + 1) / n;
    const x0 = c.inlet.x + c.planLength * a0, x1 = c.inlet.x + c.planLength * a1;
    const y0 = c.inlet.y + (c.outletY - c.inlet.y) * a0, y1 = c.inlet.y + (c.outletY - c.inlet.y) * a1;
    const top = Math.max(y0, y1) + (i === 0 ? V.conveyor.funnel_inlet.h : 0.3);
    add('cinta', x0, x1 + (i === n - 1 ? V.conveyor.funnel_outlet.l : 0), Math.min(y0, y1) - V.conveyor.frame_depth - 0.1, top, c.inlet.z - hw, c.inlet.z + hw);
  }
  return out;
}

/** Pares que se tocan a propósito: la cinta entra bajo el mezclador, las tolvas y las escaleras se apoyan en él. */
const ZONE = /^(acceso-|pasillo-|carril$)/;
const ALLOWED: [RegExp, RegExp][] = [
  // la huella del silo solo se prueba contra el carril con cordón y margen
  [/^silo-huella$/, /^(?!carril-silo$)/],
  [/^carril-silo$/, /^(?!silo-huella$)/],
  [ZONE, ZONE],
  [/^pasillo-tanque$/, /^(tanque|agua-)/],
  [/^pasillo-kiosco$/, /^kiosco$/],
  [/^acceso-escalera/, /^escalera/],
  // la cinta descarga sobre el carril (por encima de la caja de carga)
  [/^carril$/, /^cinta$/],
  [/^cinta$/, /^mezclador$/],
  [/^tolvas/, /^mezclador$/],
  [/^escalera/, /^mezclador$/],
  [/^plataforma$/, /^(mezclador|escalera|tolvas)/],
  // la cinta pivotante barre por encima del carril y sale del bastidor del mezclador
  [/^barrido/, /^(barrido|cinta$|carril$|mezclador$|tolvas|acceso-|pasillo-|plataforma$)/],
  [/^bypass$/, /^inliner$/],
  [/^silo-/, /^silo-/],
  [/^cinta$/, /^cinta$/],
  [/^(tanque|agua-)/, /^(tanque|agua-)/],
  [/^ibc-/, /^ibc-/],
];

export function collisions(boxes: Box3[]): string[] {
  const hits: string[] = [];
  const eps = 0.005;
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (ALLOWED.some(([p, q]) => (p.test(a.name) && q.test(b.name)) || (p.test(b.name) && q.test(a.name)))) continue;
    if (a.xMin < b.xMax - eps && a.xMax > b.xMin + eps && a.yMin < b.yMax - eps && a.yMax > b.yMin + eps && a.zMin < b.zMax - eps && a.zMax > b.zMin + eps) {
      hits.push(`${a.name} × ${b.name}`);
    }
  }
  return [...new Set(hits)];
}
