// Validación del JSON de configuración. Se usa en build (vite.config.ts: falla el build),
// en tests y en runtime en el Worker. Sin dependencias para no engordar los bundles.
import type { KzConfig } from './types';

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
const UNITS = ['fixed', 'per_wheel'];

export function validateConfig(json: Json): string[] {
  const errors: string[] = [];
  const need = (path: string, ok: (v: Json) => boolean, what: string, base: Json = json) => {
    if (!ok(at(base, path))) errors.push(`${path}: se esperaba ${what}`);
  };
  const num = (p: string, b?: Json) => need(p, isNum, 'número', b ?? json);
  const str = (p: string, b?: Json) => need(p, isStr, 'texto', b ?? json);

  if (!isObj(json)) return ['raíz: se esperaba objeto'];
  for (const k of ['meta', 'brand', 'shared', 'defaults', 'pricing', 'ui', 'visual_details', 'view_defaults', 'theme']) need(k, isObj, 'objeto');
  for (const k of ['models', 'options', 'rules', 'steps', 'cameras']) need(k, Array.isArray, 'lista');
  if (errors.length) return errors;
  const cfg = json as unknown as KzConfig;
  const ui = cfg.ui;

  // Colores
  for (const [k, c] of Object.entries(cfg.theme)) if (!HEX.test(c)) errors.push(`theme.${k}: hex inválido`);
  for (const [k, c] of Object.entries(cfg.visual_details.colors ?? {})) if (!HEX.test(c)) errors.push(`visual_details.colors.${k}: hex inválido`);
  for (const k of ['body', 'frame_tailgate']) need(`shared.paint.${k}.screen`, (v) => HEX.test(String(v)), 'hex');

  // Modelos
  const modelIds = new Set<string>();
  for (const m of cfg.models) {
    const p = `models[${m?.id ?? '?'}]`;
    if (!isStr(m.id)) { errors.push(`${p}.id`); continue; }
    if (modelIds.has(m.id)) errors.push(`${p}: id duplicado`);
    modelIds.add(m.id);
    if (![2, 3, 4].includes(m.axles)) errors.push(`${p}.axles inválido`);
    for (const f of ['gross_kg', 'own_kg', 'payload_kg', 'volume_m3', 'volume_ext_m3', 'length_m', 'width_m', 'height_m', 'body.length_m', 'body.width_m', 'body.height_m', 'axle_spacing_m.value', 'oil_l']) num(f, m);
    need('tractor_hp', (v) => Array.isArray(v) && v.length === 2 && v.every(isNum), 'par de números', m);
    need('status', (v) => STATUSES.includes(v as string), 'status válido', m);
    if (m.volume_ext_m3 <= m.volume_m3) errors.push(`${p}: el volumen con suplementos tiene que ser mayor`);
    if (!isObj(cfg.pricing.models[m.id]) || !isNum(cfg.pricing.models[m.id].base)) errors.push(`pricing.models.${m.id}.base falta`);
    str(`models.${m.id}.label`, ui);
    str(`models.${m.id}.description`, ui);
    str(`model_groups.${m.axles}`, ui);
  }

  // Datos compartidos
  for (const f of ['extensions_height_m.value', 'auger.diameter', 'auger.length', 'auger.unloading_height', 'beet_conveyor.belt_width', 'beet_conveyor.clamp_height', 'beet_conveyor.reloader_height', 'low_building_m.value', 'sheet_mm.floor']) num(`shared.${f}`);

  // Opciones, defaults, precios y textos
  const optionIds = new Set<string>();
  const stepGroups = new Set(cfg.steps.flatMap((s) => s.groups));
  for (const o of cfg.options) {
    const p = `options[${o?.id ?? '?'}]`;
    if (!isStr(o.id)) { errors.push(`${p}.id`); continue; }
    if (optionIds.has(o.id)) errors.push(`${p}: id duplicado`);
    optionIds.add(o.id);
    if (!['select', 'boolean'].includes(o.type)) errors.push(`${p}.type inválido`);
    if (!isStr(at(ui, `groups.${o.group}`))) errors.push(`${p}.group sin texto en ui.groups`);
    if (!stepGroups.has(o.group)) errors.push(`${p}.group no está en ningún paso`);
    if (!(o.id in cfg.defaults)) errors.push(`defaults.${o.id} falta`);
    for (const id of o.applies_to ?? []) if (!modelIds.has(id)) errors.push(`${p}.applies_to: ${id} no es un modelo`);
    const vals = (o.values ?? []).map((v) => v.id);
    if (o.type === 'select') {
      if (!vals.length) errors.push(`${p}.values falta`);
      if (!vals.includes(String(cfg.defaults[o.id]))) errors.push(`defaults.${o.id} no es un valor de la opción`);
      for (const [v, ms] of Object.entries(o.value_applies_to ?? {})) {
        if (!vals.includes(v)) errors.push(`${p}.value_applies_to: ${v} no es un valor`);
        if (v === String(cfg.defaults[o.id])) errors.push(`${p}.value_applies_to: el valor por defecto tiene que existir en todos los modelos`);
        for (const id of ms) if (!modelIds.has(id)) errors.push(`${p}.value_applies_to.${v}: ${id} no es un modelo`);
      }
    } else if (typeof cfg.defaults[o.id] !== 'boolean') errors.push(`defaults.${o.id} tiene que ser booleano`);
    if (o.id === 'model') {
      for (const v of vals) if (!modelIds.has(v)) errors.push(`${p}: ${v} no es un modelo`);
      continue;
    }
    str(`options.${o.id}.label`, ui);
    for (const v of vals) str(`options.${o.id}.values.${v}`, ui);
    const pr = cfg.pricing.options[o.id];
    if (!pr) { errors.push(`pricing.options.${o.id} falta`); continue; }
    if (!UNITS.includes(pr.unit)) errors.push(`pricing.options.${o.id}.unit inválida`);
    if (o.type === 'select') {
      if (pr.values_by_model) {
        for (const id of modelIds) for (const v of vals) if (!isNum(pr.values_by_model[id]?.[v])) errors.push(`pricing.options.${o.id}.values_by_model.${id}.${v} falta`);
      } else for (const v of vals) if (!isNum(pr.values?.[v])) errors.push(`pricing.options.${o.id}.values.${v} falta`);
    } else if (pr.by_model) {
      for (const id of modelIds) if (!isNum(pr.by_model[id])) errors.push(`pricing.options.${o.id}.by_model.${id} falta`);
    } else if (!isNum(pr.price)) errors.push(`pricing.options.${o.id}.price falta`);
  }
  if (!optionIds.has('model')) errors.push('options: falta model');
  if (!modelIds.has(String(cfg.defaults.model))) errors.push('defaults.model no es un modelo');
  for (const id of Object.keys(cfg.shared.tyres)) for (const f of ['width_m', 'diameter_m']) num(`shared.tyres.${id}.${f}`);
  for (const v of cfg.options.find((o) => o.id === 'tyres')?.values ?? []) if (!cfg.shared.tyres[v.id]) errors.push(`shared.tyres.${v.id} falta`);

  // Reglas
  for (const r of cfg.rules) {
    for (const k of [...Object.keys(r.when), ...Object.keys(r.set)]) if (!optionIds.has(k)) errors.push(`rules.${r.id}: ${k} no es una opción`);
    str(`messages.${r.message}`, ui);
    if (r.release_message) str(`messages.${r.release_message}`, ui);
  }

  // Pasos y cámaras
  for (const s of cfg.steps) for (const k of ['label', 'title', 'sub']) str(`steps.${s.id}.${k}`, ui);
  for (const c of cfg.cameras) str(`view.${c}`, ui);
  for (const s of cfg.steps) if (!cfg.cameras.includes(s.camera)) errors.push(`steps.${s.id}.camera: ${s.camera} no es una cámara`);

  for (const k of ['app.title', 'app.subtitle', 'app.demo_note', 'app.loading', 'app.webgl_fallback', 'app.skip_to_options', 'app.skip_to_summary', 'price.disclaimer', 'price.terms', 'price.base', 'price.total', 'price.included', 'price.line_quantity', 'price.per_wheel', 'price.option_value', 'price.live_region_update', 'quote.button', 'quote.success', 'quote.error', 'quote.sending', 'view.canvas_label', 'view.dimension_estimated_suffix', 'footer.sources', 'footer.privacy', 'badges.included', 'badges.not_available', 'messages.option_unavailable_for_model', 'messages.select_unavailable_for_model', 'messages.value_unavailable_for_model', 'quote.errors.rate_limited', 'quote.errors.server', 'quote.errors.offline', 'quote.errors.invalid']) str(k, ui);
  for (const k of ['button', 'stop', 'replay', 'phase_opening', 'phase_stage1', 'phase_stage2', 'phase_returning', 'phase_done', 'load', 'illustrative', 'live_start', 'live_done', 'live_stopped', 'live_reduced']) str(`action.${k}`, ui);
  if (!(isStr(cfg.pricing.locale) && cfg.pricing.currency === 'EUR')) errors.push('pricing.locale/currency');
  return errors;
}

/** Lanza si el JSON no es válido; devuelve el JSON tipado. */
export function assertConfig(json: unknown): KzConfig {
  const errors = validateConfig(json);
  if (errors.length) throw new Error(`kobzarenko-config.json inválido:\n- ${errors.join('\n- ')}`);
  return json as KzConfig;
}
