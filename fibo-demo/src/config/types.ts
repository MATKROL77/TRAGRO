// Tipos de src/config/fibo-collect-config.json (solo los bloques que usa el demo).
// La validación en runtime/build está en ./validate.ts y garantiza que el JSON cumple estos tipos.

export type Status = 'publicado' | 'estimado' | 'supuesto' | 'no publicado';
export type Family = 'FS' | 'F' | 'FP';

export interface Dim3 { w: number; h: number; l: number; status: Status }

export interface ModelGeometryFFS {
  hopper_units: number;
  hopper_unit_length: number;
  mixer_section_length: number;
  mixer_section_width: number;
  plant_frame_width: number;
  plant_z_min: number;
  plant_z_max: number;
  hopper_unit_z_centers: number[];
  end_module_z_center: number;
  mixer_drum_diameter: number;
  status: Status;
}
export interface ModelGeometryFP {
  body_w_x: number;
  body_l_z: number;
  mixer_drum_diameter: number;
  status: Status;
}

export interface Model {
  id: string;
  family: Family;
  mixer_size: number;
  mixer: { gross_l: number; net_l: number; output_m3h: [number, number]; motor_kw: number; status: Status };
  aggregate_hoppers: { count: number; volume_m3?: number; extended_volume_m3?: number; status: Status };
  water_tank_l: { value: number; status: Status };
  dimensions: { working: Dim3; extended_sides?: Dim3; transport?: Dim3 };
  weight_kg: { value: number; status: Status };
  power: { amps: number; kva: number; voltage: string; status: Status };
  recommended_generator_kva: { value: number; status: Status };
  min_site_m: { w: number; l: number; area_m2: number; status: Status };
  geometry_3d: ModelGeometryFFS | ModelGeometryFP;
}

export interface InlinerConfig {
  id: string;
  box_volume_m3: number;
  boxes: number;
  total_m3: number;
  width: number;
  transport_height: number;
  weighing_belt_length: number;
}

export interface Inliner {
  applies_to: Family[];
  configs: InlinerConfig[];
  box_height: { value: number; status: Status };
  belt_height_y: { value: number; status: Status };
  start_z: { value: number; status: Status };
  feed_conveyor: { from_z: number; to_z: number; outlet_y: number; width: number; status: Status };
}

export interface V { value: number; status: Status }
export interface Size3 { w: number; h: number; d: number }

export interface ConveyorType {
  belt_width: number;
  lengths: number[];
  outlet_height_range: [number, number] | null;
  drum_motor_kw: number;
  status: Status;
}

export interface SiloVariant {
  volume_m3: number;
  diameter: number;
  cone_height: number;
  cone_outlet_diameter: number;
  cone_tip_y: number;
  cylinder_height: number;
  roof_y: number;
}

export interface Parts {
  plant_frame: {
    frame_width_x: V; underside_y: V; top_y: V; legs_per_hopper_unit: V; leg_section: V;
    access_stairs: { count: number; width: number };
  };
  hopper_unit: {
    hoppers_per_unit: V; rim_top_y: V; rim_top_y_extended: V; outlet_y: V; rim_overhang: V;
  };
  mixer: {
    drum_top_y: V; drum_height: V; drive_top_y: V; drive_size: Size3;
  };
  end_module: { size_by_family: Record<'F' | 'FS', { x: number; z: number }>; height: V; applies_to: Family[] };
  electrical_box: { size: Size3; bottom_y: V };
  conveyor: {
    types: Record<string, ConveyorType>;
    belt_speed_ms: V;
    frame_width_extra: V;
    inlet_y: V;
    default_outlet_y_hydraulic: V;
    default_outlet_y_fixed: V;
    minimix_outlet_y: V;
    support_position_ratio: V;
    pivot_alt_angle_deg: V;
  };
  cement_silo: {
    variants: Record<string, SiloVariant>;
    diameter_30: V;
    diameter_57: V;
    legs: V;
    roof_railing_height: V;
    auger_diameter: V;
  };
  cement_screw: { diameter: V };
  kiosk: {
    screen: { diagonal_in: number; w: number; h: number; status: Status };
    body: { w: number; h: number; d: number; status: Status };
    screen_center_y: V;
    hood: { w: number; d: number; top_y: number; status: Status };
    post_section: V;
    footprint: { x: number; z: number };
  };
  recycling_tank: {
    size: { x: number; z: number; status: Status };
    height: V;
    chambers: V;
    telescopic_chute_offset_x: V;
  };
  big_bag_silo: { footprint: { x: number; z: number }; height: V; auger_diameter: V };
  generator: { size_by_kva: Record<string, { x: number; z: number; h: number }> };
  small_equipment: {
    vibrator: Size3;
    dust_filter: { diameter: number; h: number };
    fibre_dispenser: Size3;
    additive_ibc: Size3;
    ph_neutraliser: Size3;
    extra_water_tank: { x: number; z: number; h: number };
    recycled_water_pump: Size3;
  };
  site: {
    pad_margin: V; pad_thickness: V; lane_width: V; lane_length: V;
    reference_vehicle: { l: number; w: number; h: number; bed_height: number };
  };
}

export interface XZ { x: number; z: number }
export interface Layout {
  conveyor_inlet: XZ;
  silo: XZ;
  kiosk: { dx_from_conveyor_end: number; z: number };
  recycling_tank: XZ & { rotated?: boolean };
  big_bag_silo: XZ;
  generator: XZ;
  additive_ibc_row: XZ & { step_z: number };
  status: Status;
}

export type OptionType = 'select' | 'boolean' | 'quantity' | 'range' | 'color' | 'included';
export type OptionValue = string | number | boolean;

export interface OptionDef {
  id: string;
  group: string;
  type: OptionType;
  values?: (string | number)[];
  applies_to?: Family[];
  required_for?: Family[];
  value_applies_to?: Record<string, Family[]>;
  requires?: { option: string; equals: OptionValue }[];
  allowed_by?: Record<string, Record<string, (string | number)[]>>;
  min?: number;
  max?: number;
  max_rule?: string;
  step?: number;
  unit?: string;
  presets?: string[];
  size_by_mixer?: Record<string, number>;
  size_status?: Record<string, Status>;
  status: Status;
}

export type PriceUnit = 'per_hopper' | 'each' | 'fixed' | 'included';
export interface OptionPrice {
  price?: number;
  values?: Record<string, number>;
  values_by_kva?: Record<string, number>;
  unit: PriceUnit;
  status: Status;
}

export interface Pricing {
  currency: string;
  locale: string;
  status: Status;
  models: Record<string, { base: number; status: Status }>;
  inliner_configs: Record<string, { price: number; status: Status } | Record<string, unknown>>;
  options: Record<string, OptionPrice>;
}

export interface ColorToken { hex: string; status: Status }

export interface VisualDetails {
  logo_word: string;
  hopper: { straight_wall_height: number; outlet_size: number; fill_below_rim: number; logo_plate_w: number; logo_plate_h: number; corner_radius: number; rim_lip: number };
  frame: { brace_section: number; beam_depth: number; corner_radius: number };
  mixer: { drum_support_y: number; platform_thickness: number; railing_height: number; railing_post_spacing: number; rail_tube_d: number; stair_rung_spacing: number; stair_run_ratio: number; drive_offset_ratio: number; gate_size: number };
  conveyor: { roller_spacing: number; roller_d: number; frame_depth: number; belt_thickness: number; pattern_period: number; funnel_inlet: { w: number; h: number; l: number }; funnel_outlet: { w: number; h: number; l: number }; cylinder_d: number; rod_d: number; leg_section: number; base_plate: number; drum_d: number };
  silo: { leg_section: number; railing_post_spacing: number; ladder_width: number; ladder_rung_spacing: number; cage_hoop_spacing: number; cage_radius: number; cage_start_y: number; rest_platform_ratio: number; rest_platform_size: number; roof_dome_height: number; brace_section: number; outlet_valve_h: number };
  screw: { outlet_y: number; inlet_y: number; inlet_offset_ratio: number };
  kiosk: { card_reader: Size3; rfid_reader: Size3; barcode_scanner: Size3; base_size: number };
  recycling_tank: { wall: number; water_below_top: number; chute_width: number; chute_drop: number };
  pickup: { bed_length: number; bed_inner_width: number; bed_rim_y: number; bed_floor_y: number; hood_y: number; wheelbase: number; front_axle_from_front: number; wheel_d: number; wheel_w: number; ground_clearance: number; windshield_base_from_front: number; roof_front_from_front: number; roof_rear_from_front: number; cab_rear_from_front: number; panel_thickness: number };
  site: { stair_access: number; service_aisle: number; ground_size: number; lane_marking_width: number; dash_length: number; dash_gap: number; stop_line_width: number; contact_shadow_opacity: number; piece_clearance: number };
  bypass_conveyor: { length: number; outlet_y: number; belt_width: number; from_inliner_ratio: number };
  big_bag: { frame_section: number; bag_top_ratio: number; cone_height: number };
  ibc: { cage_tube: number; pallet_h: number };
  generator: { base_h: number };
  dimensions: { offset: number; tick: number; label_lift: number };
  camera: { fov: number; min_distance: number; max_distance: number; azimuth_deg: number; azimuth_deg_fp: number; portrait_extra_elevation_deg: number; kiosk_fill: number; elevation_deg: number; fit_margin: number; min_polar_margin_deg: number };
  colors: Record<string, string>;
}

/** Textos de interfaz. Se accede por ruta; el validador garantiza que existen. */
export type UiTree = { [k: string]: string | UiTree };

export interface FiboConfig {
  meta: { version: string; generated: string };
  colors: {
    brand: Record<string, ColorToken>;
    materials: Record<string, ColorToken>;
    custom_color_presets: { id: string; hex: string; status: Status }[];
  };
  models: Model[];
  inliner: Inliner;
  parts: Parts;
  layouts: Record<Family, Layout>;
  options: OptionDef[];
  defaults: Record<string, OptionValue> & {
    view: { show_vehicle: boolean; show_dimensions: boolean; auto_rotate: boolean; quality: string; camera: string };
  };
  pricing: Pricing;
  visual_details: VisualDetails;
  /** Pasos del panel (interfaz v2). */
  steps: { id: string; groups: string[]; camera: string }[];
  ui: UiTree;
}

/** Configuración elegida por el usuario: id de opción → valor. */
export type Selection = Record<string, OptionValue>;
