// Plan de la escena: posiciones y medidas derivadas del JSON y de la selección. Puro (sin three) y testeable.
import type { Family, FiboConfig, InlinerConfig, Model, ModelGeometryFFS, ModelGeometryFP, Selection, SiloVariant } from '../config/types';
import { familyOf, inlinerOf, modelOf } from '../core/rules';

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
}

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
  conveyor: ConveyorPlan;
  silo: { x: number; z: number; variant: SiloVariant; key: string };
  kiosk: { x: number; z: number };
  tank: { x: number; z: number; sizeX: number; sizeZ: number; chute: boolean };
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
  const outletY = Number(sel.discharge_height);
  const angle = conveyorAngle(length, inletY, outletY);
  const planLength = Math.sqrt(length * length - (outletY - inletY) ** 2);
  const inlet = { x: L.conveyor_inlet.x, y: inletY, z: L.conveyor_inlet.z };
  const endX = inlet.x + planLength;
  const conveyor: ConveyorPlan = {
    type, hydraulic: !!ct.outlet_height_range, length, beltWidth: ct.belt_width, frameWidth: ct.belt_width + P.conveyor.frame_width_extra.value,
    inlet, outletY, angle, planLength, endX, pivot: sel.pivoting_conveyor === true,
  };

  // Silo
  const siloKey = String(sel.silo_size);
  const silo = { x: L.silo.x, z: L.silo.z, variant: P.cement_silo.variants[siloKey], key: siloKey };

  // Kiosco
  const kiosk = { x: endX + L.kiosk.dx_from_conveyor_end, z: L.kiosk.z };

  // Tanque de reciclaje (rotado en FP; separado de la planta con margen; canaleta telescópica: −2 m en X)
  const rotated = !!L.recycling_tank.rotated;
  const sizeX = rotated ? P.recycling_tank.size.z : P.recycling_tank.size.x;
  const sizeZ = rotated ? P.recycling_tank.size.x : P.recycling_tank.size.z;
  const chute = sel.telescopic_chute === true;
  let tankX = L.recycling_tank.x;
  const maxX = -(plantHalfWidth + V.site.piece_clearance + sizeX / 2);
  if (tankX > maxX) tankX = maxX;
  if (chute) tankX += P.recycling_tank.telescopic_chute_offset_x.value;
  const tank = { x: tankX, z: L.recycling_tank.z, sizeX, sizeZ, chute };

  const bigBag = sel.big_bag_silo === true ? { x: L.big_bag_silo.x, z: L.big_bag_silo.z } : null;
  const genOpt = cfg.options.find((o) => o.id === 'generator');
  const kva = genOpt?.size_by_mixer?.[String(model.mixer_size)] ?? 0;
  const generator = sel.generator === true && kva ? { x: L.generator.x, z: L.generator.z, kva, size: P.generator.size_by_kva[String(kva)] } : null;
  const ibcs: { x: number; z: number }[] = [];
  for (let i = 0; i < Number(sel.additive_pumps); i++) ibcs.push({ x: L.additive_ibc_row.x, z: L.additive_ibc_row.z + i * L.additive_ibc_row.step_z });

  // Carril y vehículo: el vehículo pasa por el kiosco y frena con la caja de carga bajo la salida.
  const dir: 1 | -1 = inlet.z >= kiosk.z ? 1 : -1;
  const laneLength = P.site.lane_length.value;
  const lane = { x: endX, zCenter: (kiosk.z + inlet.z) / 2, length: laneLength, width: P.site.lane_width.value, dir };
  const veh = P.site.reference_vehicle;
  const bedCenterOffset = veh.l / 2 - V.pickup.bed_length / 2;
  const vehicle = { x: endX, z: inlet.z + dir * bedCenterOffset, dir };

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
  if (sel.extra_water_storage === true) {
    const ex = P.small_equipment.extra_water_tank;
    content = union(content, around(tank.x - sizeX / 2 - ex.x / 2, tank.z, ex.x / 2, ex.z / 2));
  }
  if (inliner && sel.aggregate_bypass_conveyor === true) {
    const z = inliner.startZ + inliner.weighing_belt_length * V.bypass_conveyor.from_inliner_ratio;
    content = union(content, box(inliner.width / 2, inliner.width / 2 + V.bypass_conveyor.length, z - 1, z + 1));
  }
  const m = P.site.pad_margin.value;
  const pad = box(content.xMin - m, content.xMax + m, content.zMin - m, content.zMax + m);
  const maxHeight = Math.max(silo.variant.roof_y + P.cement_silo.roof_railing_height.value, rimTop, P.mixer.drive_top_y.value);

  return { family, model, ffs, fp, inliner, rimTop, plantBox, plantHalfWidth, conveyor, silo, kiosk, tank, bigBag, generator, ibcs, lane, vehicle, content, pad, maxHeight };
}
