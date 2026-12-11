// Validación del JSON de configuración. Se usa en build (vite.config.ts: falla el build),
// en tests y en runtime en el Worker. Sin dependencias para no engordar los bundles.
import type { FiboConfig } from './types';

type Json = unknown;

function at(root: Json, path: string): Json {
  let cur: Json = root;
  for (const key of path.split('.')) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, Json>)[key];
  }
  return cur;
}

const isNum = (v: Json): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: Json): v is string => typeof v === 'string' && v.length > 0;
const isObj = (v: Json): v is Record<string, Json> => !!v && typeof v === 'object' && !Array.isArray(v);
const HEX = /^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/;
const STATUSES = ['publicado', 'estimado', 'supuesto', 'no publicado'];
const OPTION_TYPES = ['select', 'boolean', 'quantity', 'range', 'color', 'included'];
const UNITS = ['per_hopper', 'each', 'fixed', 'included'];

export function validateConfig(json: Json): string[] {
  const errors: string[] = [];
  const need = (path: string, ok: (v: Json) => boolean, what: string, base: Json = json) => {
    if (!ok(at(base, path))) errors.push(`${path}: se esperaba ${what}`);
  };
  const num = (p: string, b?: Json) => need(p, isNum, 'número', b ?? json);
  const str = (p: string, b?: Json) => need(p, isStr, 'texto', b ?? json);
  const obj = (p: string, b?: Json) => need(p, isObj, 'objeto', b ?? json);
  const status = (p: string, b?: Json) => need(p, (v) => STATUSES.includes(v as string), 'status válido', b ?? json);

  if (!isObj(json)) return ['raíz: se esperaba objeto'];
  for (const k of ['meta', 'colors', 'parts', 'layouts', 'defaults', 'pricing', 'ui', 'inliner', 'visual_details']) obj(k);
  if (!Array.isArray(json.models)) errors.push('models: se esperaba lista');
  if (!Array.isArray(json.options)) errors.push('options: se esperaba lista');
  if (errors.length) return errors;
  const cfg = json as unknown as FiboConfig;

  // Colores
  for (const [k, c] of Object.entries(cfg.colors.brand)) need('hex', (v) => HEX.test(String(v)), `hex en colors.brand.${k}`, c);
  for (const [k, c] of Object.entries(cfg.colors.materials)) need('hex', (v) => HEX.test(String(v)), `hex en colors.materials.${k}`, c);
  for (const [k, c] of Object.entries(cfg.visual_details.colors ?? {})) if (!HEX.test(c)) errors.push(`visual_details.colors.${k}: hex inválido`);

  // Modelos
  const modelIds = new Set<string>();
  for (const m of cfg.models) {
    const p = `models[${m?.id ?? '?'}]`;
    if (!isStr(m.id)) { errors.push(`${p}.id`); continue; }
    modelIds.add(m.id);
    if (!['FS', 'F', 'FP'].includes(m.family)) errors.push(`${p}.family inválida`);
    for (const f of ['mixer_size', 'mixer.gross_l', 'mixer.net_l', 'mixer.motor_kw', 'aggregate_hoppers.count', 'dimensions.working.w', 'dimensions.working.h', 'dimensions.working.l', 'power.kva', 'power.amps', 'min_site_m.w', 'min_site_m.l', 'min_site_m.area_m2', 'recommended_generator_kva.value', 'geometry_3d.mixer_drum_diameter']) num(f, m);
    status('dimensions.working.status', m);
    need('mixer.output_m3h', (v) => Array.isArray(v) && v.length === 2 && v.every(isNum), 'par de números', m);
    if (m.family === 'FP') {
      num('geometry_3d.body_w_x', m); num('geometry_3d.body_l_z', m);
    } else {
      for (const f of ['hopper_units', 'hopper_unit_length', 'mixer_section_length', 'mixer_section_width', 'plant_frame_width', 'plant_z_min', 'plant_z_max', 'end_module_z_center']) num(`geometry_3d.${f}`, m);
      need('geometry_3d.hopper_unit_z_centers', (v) => Array.isArray(v) && v.every(isNum), 'lista de números', m);
      num('aggregate_hoppers.volume_m3', m); num('aggregate_hoppers.extended_volume_m3', m);
      if (!m.dimensions.extended_sides) errors.push(`${p}.dimensions.extended_sides falta`);
    }
    if (!isObj(cfg.pricing.models[m.id]) || !isNum(cfg.pricing.models[m.id].base)) errors.push(`pricing.models.${m.id}.base falta`);
    str(`models.${m.id}.label`, cfg.ui);
  }

  // Inliner
  for (const c of cfg.inliner.configs) {
    for (const f of ['boxes', 'box_volume_m3', 'total_m3', 'width', 'weighing_belt_length']) num(f, c);
    const pr = cfg.pricing.inliner_configs[c.id] as { price?: number } | undefined;
    if (!pr || !isNum(pr.price)) errors.push(`pricing.inliner_configs.${c.id}.price falta`);
    str(`inliner_configs.${c.id}`, cfg.ui);
  }
  for (const f of ['box_height.value', 'belt_height_y.value', 'start_z.value', 'feed_conveyor.from_z', 'feed_conveyor.to_z', 'feed_conveyor.outlet_y', 'feed_conveyor.width']) num(`inliner.${f}`);

  // Partes usadas por la geometría
  for (const f of [
    'plant_frame.underside_y.value', 'plant_frame.top_y.value', 'plant_frame.leg_section.value', 'plant_frame.legs_per_hopper_unit.value', 'plant_frame.access_stairs.width',
    'hopper_unit.rim_top_y.value', 'hopper_unit.rim_top_y_extended.value', 'hopper_unit.outlet_y.value', 'hopper_unit.rim_overhang.value', 'hopper_unit.hoppers_per_unit.value',
    'mixer.drum_top_y.value', 'mixer.drum_height.value', 'mixer.drive_top_y.value', 'mixer.drive_size.w', 'mixer.drive_size.d',
    'end_module.height.value', 'electrical_box.size.w', 'electrical_box.size.h', 'electrical_box.size.d', 'electrical_box.bottom_y.value',
    'conveyor.belt_speed_ms.value', 'conveyor.frame_width_extra.value', 'conveyor.inlet_y.value', 'conveyor.default_outlet_y_hydraulic.value', 'conveyor.default_outlet_y_fixed.value', 'conveyor.minimix_outlet_y.value', 'conveyor.support_position_ratio.value', 'conveyor.pivot_alt_angle_deg.value',
    'cement_silo.legs.value', 'cement_silo.roof_railing_height.value', 'cement_screw.diameter.value',
    'kiosk.screen.w', 'kiosk.screen.h', 'kiosk.body.w', 'kiosk.body.h', 'kiosk.body.d', 'kiosk.screen_center_y.value', 'kiosk.hood.w', 'kiosk.hood.d', 'kiosk.hood.top_y', 'kiosk.post_section.value',
    'recycling_tank.size.x', 'recycling_tank.size.z', 'recycling_tank.height.value', 'recycling_tank.chambers.value', 'recycling_tank.telescopic_chute_offset_x.value',
    'big_bag_silo.footprint.x', 'big_bag_silo.height.value', 'big_bag_silo.auger_diameter.value', 'cement_silo.diameter_30.value', 'cement_silo.diameter_57.value',
    'site.pad_margin.value', 'site.pad_thickness.value', 'site.lane_width.value', 'site.lane_length.value', 'site.reference_vehicle.l', 'site.reference_vehicle.w', 'site.reference_vehicle.h', 'site.reference_vehicle.bed_height',
  ]) num(`parts.${f}`);
  for (const [k, v] of Object.entries(cfg.parts.cement_silo.variants)) {
    for (const f of ['diameter', 'cone_height', 'cone_outlet_diameter', 'cone_tip_y', 'cylinder_height', 'roof_y']) num(f, v);
    if (k !== String(v.volume_m3)) errors.push(`parts.cement_silo.variants.${k}: volumen no coincide`);
  }
  for (const [k, t] of Object.entries(cfg.parts.conveyor.types)) {
    num('belt_width', t);
    if (!Array.isArray(t.lengths) || !t.lengths.every(isNum)) errors.push(`parts.conveyor.types.${k}.lengths`);
  }

  // Layouts
  for (const fam of ['F', 'FS', 'FP']) {
    for (const f of ['conveyor_inlet.x', 'conveyor_inlet.z', 'silo.x', 'silo.z', 'kiosk.dx_from_conveyor_end', 'kiosk.z', 'recycling_tank.x', 'recycling_tank.z', 'big_bag_silo.x', 'big_bag_silo.z', 'generator.x', 'generator.z', 'additive_ibc_row.x', 'additive_ibc_row.z', 'additive_ibc_row.step_z']) num(`layouts.${fam}.${f}`);
  }

  // Opciones, defaults, precios y textos
  const groups = at(cfg.ui, 'groups');
  const optionIds = new Set<string>();
  for (const o of cfg.options) {
    const p = `options[${o?.id ?? '?'}]`;
    if (!isStr(o.id)) { errors.push(`${p}.id`); continue; }
    if (optionIds.has(o.id)) errors.push(`${p}: id duplicado`);
    optionIds.add(o.id);
    if (!OPTION_TYPES.includes(o.type)) errors.push(`${p}.type inválido`);
    if (!isObj(groups) || !isStr(groups[o.group])) errors.push(`${p}.group sin texto en ui.groups`);
    if (o.type === 'select' && !(Array.isArray(o.values) && o.values.length)) errors.push(`${p}.values falta`);
    if (o.type === 'color' && !(o.presets ?? []).every((id) => cfg.colors.custom_color_presets.some((c) => c.id === id))) errors.push(`${p}.presets sin color`);
    if (o.type === 'range') { num('min', o); num('max', o); num('step', o); }
    if (o.type !== 'included' && !(o.id in cfg.defaults)) errors.push(`defaults.${o.id} falta`);
    if (o.id !== 'model' && o.id !== 'inliner_config') {
      if (o.id === 'fs_application' || o.id === 'discharge_height') { /* sin precio */ }
      else {
        const pr = cfg.pricing.options[o.id];
        if (!pr) errors.push(`pricing.options.${o.id} falta`);
        else {
          if (!UNITS.includes(pr.unit)) errors.push(`pricing.options.${o.id}.unit inválida`);
          if (pr.values) for (const v of o.values ?? []) if (!isNum(pr.values[String(v)])) errors.push(`pricing.options.${o.id}.values.${v} falta`);
          if (!pr.values && !pr.values_by_kva && !isNum(pr.price)) errors.push(`pricing.options.${o.id}.price falta`);
        }
      }
      if (o.id !== 'inliner_config' && !isStr(at(cfg.ui, `options.${o.id}.label`))) errors.push(`ui.options.${o.id}.label falta`);
      if (o.type === 'select' && o.id !== 'conveyor_length') for (const v of o.values ?? []) str(`options.${o.id}.values.${v}`, cfg.ui);
      if (o.type === 'color') for (const v of o.presets ?? []) str(`options.${o.id}.values.${v}`, cfg.ui);
    }
    for (const r of o.requires ?? []) if (!optionIds.has(r.option) && !cfg.options.some((x) => x.id === r.option)) errors.push(`${p}.requires: ${r.option} no existe`);
  }
  if (!optionIds.has('model')) errors.push('options: falta model');
  if (!modelIds.has(String(cfg.defaults.model))) errors.push('defaults.model no es un modelo');
  const gen = cfg.options.find((o) => o.id === 'generator');
  if (gen?.size_by_mixer) for (const kva of Object.values(gen.size_by_mixer)) {
    if (!isNum(cfg.pricing.options.generator?.values_by_kva?.[String(kva)])) errors.push(`pricing.options.generator.values_by_kva.${kva} falta`);
    if (!cfg.parts.generator.size_by_kva[String(kva)]) errors.push(`parts.generator.size_by_kva.${kva} falta`);
  }
  for (const k of ['app.title', 'app.subtitle', 'app.demo_note', 'app.loading', 'app.webgl_fallback', 'app.skip_to_options', 'app.skip_to_summary', 'price.disclaimer', 'price.terms', 'price.base', 'price.inliner', 'price.total', 'price.included', 'price.line_quantity', 'price.per_hopper', 'price.option_value', 'price.live_region_update', 'quote.button', 'quote.success', 'quote.error', 'quote.sending', 'view.canvas_label', 'view.dimension_estimated_suffix', 'footer.sources', 'footer.privacy', 'badges.included', 'badges.not_available', 'messages.conveyor_length_adjusted', 'messages.minimix_requires_hydraulic']) str(k, cfg.ui);
  for (const k of ['button', 'stop', 'replay', 'phase_batching', 'phase_mixing', 'phase_conveying', 'phase_discharging', 'phase_finishing', 'phase_done', 'batch', 'illustrative', 'live_start', 'live_done', 'live_stopped', 'live_reduced']) str(`action.${k}`, cfg.ui);
  if (!(isStr(cfg.pricing.locale) && cfg.pricing.currency === 'EUR')) errors.push('pricing.locale/currency');
  return errors;
}

/** Lanza si el JSON no es válido; devuelve el JSON tipado. */
export function assertConfig(json: unknown): FiboConfig {
  const errors = validateConfig(json);
  if (errors.length) throw new Error(`fibo-collect-config.json inválido:\n- ${errors.join('\n- ')}`);
  return json as FiboConfig;
}
