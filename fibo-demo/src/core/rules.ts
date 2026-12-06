// Reglas de opciones leídas del JSON: applies_to, value_applies_to, requires, allowed_by, max_rule.
// Funciones puras, compartidas por la UI, la escena y el Worker.
import type { Family, FiboConfig, InlinerConfig, Model, OptionDef, OptionValue, Selection } from '../config/types';
import { t } from './text';

export function modelById(cfg: FiboConfig, id: string): Model {
  const m = cfg.models.find((x) => x.id === id);
  if (!m) throw new Error(`Modelo desconocido: ${id}`);
  return m;
}
export const modelOf = (cfg: FiboConfig, sel: Selection): Model => modelById(cfg, String(sel.model));
export const familyOf = (cfg: FiboConfig, sel: Selection): Family => modelOf(cfg, sel).family;
export const optionById = (cfg: FiboConfig, id: string): OptionDef | undefined => cfg.options.find((o) => o.id === id);

export function inlinerOf(cfg: FiboConfig, sel: Selection): InlinerConfig | null {
  if (!cfg.inliner.applies_to.includes(familyOf(cfg, sel))) return null;
  return cfg.inliner.configs.find((c) => c.id === String(sel.inliner_config)) ?? null;
}

/** Tolvas (FS/F) o cajas del Inliner (FP): base de per_hopper y de max_rule. */
export function hopperCount(cfg: FiboConfig, sel: Selection): number {
  const inl = inlinerOf(cfg, sel);
  return inl ? inl.boxes : modelOf(cfg, sel).aggregate_hoppers.count;
}

/** Máximo efectivo de una opción de cantidad. */
export function optionMax(cfg: FiboConfig, opt: OptionDef, sel: Selection): number {
  let max = opt.max ?? Number.POSITIVE_INFINITY;
  if (opt.max_rule) max = Math.min(max, hopperCount(cfg, sel));
  return Number.isFinite(max) ? max : 0;
}

export interface Availability {
  available: boolean;
  reason?: 'not_available' | 'requires';
  message?: string;
}

function requirementMessage(cfg: FiboConfig, opt: OptionDef): string {
  const specific = `messages.${opt.id.replace(/_kit$/, '')}_requires_${String(opt.requires?.[0]?.equals ?? '').replace(/_\d+$/, '')}`;
  try { return t(cfg, specific); } catch { /* genérico */ }
  const req = opt.requires?.[0];
  const reqLabel = req ? t(cfg, `options.${req.option}.values.${String(req.equals)}`) : '';
  return t(cfg, 'badges.requires', { option: reqLabel });
}

export function availability(cfg: FiboConfig, opt: OptionDef, sel: Selection): Availability {
  const fam = familyOf(cfg, sel);
  if (opt.applies_to && !opt.applies_to.includes(fam)) {
    return { available: false, reason: 'not_available', message: t(cfg, 'badges.not_available') };
  }
  for (const r of opt.requires ?? []) {
    if (String(sel[r.option]) !== String(r.equals)) {
      return { available: false, reason: 'requires', message: requirementMessage(cfg, opt) };
    }
  }
  return { available: true };
}

/** ¿El valor de un select está permitido (value_applies_to / allowed_by)? */
export function valueAllowed(cfg: FiboConfig, opt: OptionDef, value: OptionValue, sel: Selection): boolean {
  const fam = familyOf(cfg, sel);
  const fams = opt.value_applies_to?.[String(value)];
  if (fams && !fams.includes(fam)) return false;
  for (const [dep, map] of Object.entries(opt.allowed_by ?? {})) {
    const allowed = map[String(sel[dep])];
    if (allowed && !allowed.map(String).includes(String(value))) return false;
  }
  return true;
}

export interface Notice {
  optionId: string;
  message: string;
}

function coerce(opt: OptionDef, raw: OptionValue | undefined, fallback: OptionValue): OptionValue {
  if (raw === undefined || raw === null) return fallback;
  switch (opt.type) {
    case 'select': {
      const hit = (opt.values ?? []).find((v) => String(v) === String(raw));
      return hit ?? fallback;
    }
    case 'boolean': return raw === true || raw === 'true';
    case 'quantity': {
      const n = Math.round(Number(raw));
      return Number.isFinite(n) ? Math.max(opt.min ?? 0, n) : fallback;
    }
    case 'range': {
      const n = Number(raw);
      if (!Number.isFinite(n)) return fallback;
      const min = opt.min ?? n, max = opt.max ?? n, step = opt.step ?? 0;
      const clamped = Math.min(max, Math.max(min, n));
      return step ? Math.round(Math.round((clamped - min) / step) * step * 1e6 + min * 1e6) / 1e6 : clamped;
    }
    case 'color': return (opt.presets ?? []).includes(String(raw)) ? String(raw) : fallback;
    default: return fallback;
  }
}

function nearest(values: (string | number)[], target: number): string | number {
  let best = values[0];
  for (const v of values) {
    const d = Math.abs(Number(v) - target), bd = Math.abs(Number(best) - target);
    if (d < bd || (d === bd && Number(v) < Number(best))) best = v;
  }
  return best;
}

/** Altura de salida por defecto según tipo de cinta. */
export function defaultOutlet(cfg: FiboConfig, conveyorType: string): number {
  const c = cfg.parts.conveyor;
  return cfg.parts.conveyor.types[conveyorType]?.outlet_height_range ? c.default_outlet_y_hydraulic.value : c.default_outlet_y_fixed.value;
}

/**
 * Normaliza una selección: completa defaults, coerciona tipos y aplica todas las reglas.
 * `prev` (opcional) permite reglas de transición (cambio de tipo de cinta → altura por defecto).
 */
export function normalize(cfg: FiboConfig, input: Partial<Selection>, prev?: Selection): { selection: Selection; notices: Notice[] } {
  const notices: Notice[] = [];
  const sel: Selection = {};
  for (const opt of cfg.options) {
    if (opt.type === 'included') continue;
    sel[opt.id] = coerce(opt, input[opt.id], cfg.defaults[opt.id]);
  }
  if (!cfg.models.some((m) => m.id === sel.model)) sel.model = cfg.defaults.model;

  for (const opt of cfg.options) {
    if (opt.type === 'included') continue;
    const def = cfg.defaults[opt.id];
    const av = availability(cfg, opt, sel);
    if (!av.available) {
      if (av.reason === 'requires' && sel[opt.id] !== def && input[opt.id] !== undefined && input[opt.id] !== def && av.message) {
        notices.push({ optionId: opt.id, message: av.message });
      }
      sel[opt.id] = def;
      continue;
    }
    if (opt.type === 'select' && !valueAllowed(cfg, opt, sel[opt.id], sel)) {
      const allowed = (opt.values ?? []).filter((v) => valueAllowed(cfg, opt, v, sel));
      const before = sel[opt.id];
      const next = opt.allowed_by ? nearest(allowed, Number(before)) : (allowed.includes(def as string | number) ? def : allowed[0]);
      sel[opt.id] = next;
      if (opt.id === 'conveyor_length') {
        notices.push({ optionId: opt.id, message: t(cfg, 'messages.conveyor_length_adjusted', { value: String(next) }) });
      }
    }
    if (opt.type === 'quantity') {
      sel[opt.id] = Math.min(Number(sel[opt.id]), optionMax(cfg, opt, sel));
    }
  }

  // Altura de salida: mini mix la fija; un cambio de tipo de cinta vuelve al valor por defecto del tipo.
  const conv = cfg.parts.conveyor;
  if (sel.minimix_kit === true) {
    sel.discharge_height = conv.minimix_outlet_y.value;
  } else if (prev && (prev.conveyor_type !== sel.conveyor_type || prev.minimix_kit === true)) {
    sel.discharge_height = defaultOutlet(cfg, String(sel.conveyor_type));
  }
  const dh = optionById(cfg, 'discharge_height');
  if (dh) sel.discharge_height = coerce(dh, sel.discharge_height, cfg.defaults.discharge_height);
  return { selection: sel, notices };
}
