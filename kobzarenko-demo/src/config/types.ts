// Tipos de src/config/kobzarenko-config.json (lo genera scripts/sync-config.mjs a partir de
// docs/kobzarenko/kobzarenko-tzp-config.json + demo-additions.json + visual-details.json).
// La validación en runtime/build está en ./validate.ts y garantiza que el JSON cumple estos tipos.
import type { VisualDetails } from './visual';

export type Status = 'publicado' | 'estimado' | 'supuesto' | 'no publicado';

export interface Model {
  id: string;
  name: string;
  source: string;
  status: Status;
  axles: 2 | 3 | 4;
  gross_kg: number;
  own_kg: number;
  payload_kg: number;
  volume_m3: number;
  volume_ext_m3: number;
  length_m: number;
  width_m: number;
  height_m: number;
  body: { length_m: number; width_m: number; height_m: number };
  axle_spacing_m: { value: number; status: Status };
  oil_l: number;
  tractor_hp: [number, number];
  tyres_in_table: string[];
  homologation?: { gross: string; payload: string };
  steering_std?: string;
  suspension_std?: string;
}

export interface TyreSpec { label: string; width_m: number; diameter_m: number; load: string | null; status: Status }

export interface Shared {
  type_label: string;
  family: string;
  how_it_works: { text: string; status: Status };
  sheet_mm: { floor: number; sides: number; sliding_wall: number; tailgate: number; status: Status };
  paint: Record<'body' | 'frame_tailgate', { ral: string; name: string; screen: string; status: Status }>;
  included: { id: string; label: string; status: Status }[];
  extensions_height_m: { value: number; status: Status };
  auger: { diameter: number; length: number; unloading_height: number; status: Status };
  beet_conveyor: { belt_width: number; clamp_height: number; reloader_height: number; reloader_nose: number; status: Status };
  spreading_width_m: { standard: number; max: number; status: Status };
  low_building_m: { value: number; status: Status };
  tyres: Record<string, TyreSpec>;
}

export type OptionType = 'select' | 'boolean';
export type OptionValue = string | number | boolean;

export interface OptionValueDef { id: string; label: string; detail?: string; needs_pto?: boolean }

export interface OptionDef {
  id: string;
  group: string;
  type: OptionType;
  label: string;
  detail?: string;
  values?: OptionValueDef[];
  /** Modelos en los que existe la opción (sin lista: todos). */
  applies_to?: string[];
  /** Modelos en los que existe cada valor (sin lista: todos). */
  value_applies_to?: Record<string, string[]>;
  status: Status;
}

/** Regla "si la opción vale X, otra opción queda fijada". */
export interface Rule {
  id: string;
  when: Record<string, string[]>;
  set: Record<string, OptionValue>;
  /** Clave en ui.messages. */
  message: string; release_message?: string;
  status: Status;
}

export type PriceUnit = 'fixed' | 'per_wheel';
export interface OptionPrice {
  unit: PriceUnit;
  price?: number;
  values?: Record<string, number>;
  by_model?: Record<string, number>;
  values_by_model?: Record<string, Record<string, number>>;
  status?: Status;
  status_by_value?: Record<string, Status>;
}

export interface Pricing {
  currency: string;
  locale: string;
  status: Status;
  models: Record<string, { base: number; status: Status }>;
  options: Record<string, OptionPrice>;
  checks: { name: string; config: Record<string, OptionValue>; total: number }[];
}

export interface ColorToken { value: string; status: Status }

/** Textos de interfaz. Se accede por ruta; el validador garantiza que existen. */
export type UiTree = { [k: string]: string | UiTree };

export interface KzConfig {
  meta: { version: number; researched_on: string; sources: Record<string, string> };
  brand: { name: string; colors: Record<string, ColorToken> };
  models: Model[];
  shared: Shared;
  options: OptionDef[];
  defaults: Record<string, OptionValue>;
  rules: Rule[];
  pricing: Pricing;
  /** Vista por defecto del visor. */
  view_defaults: { show_vehicle: boolean; show_dimensions: boolean; auto_rotate: boolean; quality: string; camera: string };
  visual_details: VisualDetails;
  /** Cámaras de la barra del visor, en orden (nombres en ui.view). */
  cameras: string[];
  /** Colores de la interfaz: nombre de la variable CSS (--c-<nombre>) → color. */
  theme: Record<string, string>;
  /** Pasos del panel. */
  steps: { id: string; groups: string[]; camera: string }[];
  ui: UiTree;
}

/** Configuración elegida por el usuario: id de opción → valor. */
export type Selection = Record<string, OptionValue>;
