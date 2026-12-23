// Reglas de opciones leídas del JSON: applies_to, value_applies_to y rules (una opción fija otra).
// Funciones puras, compartidas por la UI, la escena y el Worker.
import type { KzConfig, Model, OptionDef, OptionValue, Rule, Selection } from '../config/types';
import { t } from './text';

export function modelById(cfg: KzConfig, id: string): Model {
  const m = cfg.models.find((x) => x.id === id);
  if (!m) throw new Error(`Modelo desconocido: ${id}`);
  return m;
}
export const modelOf = (cfg: KzConfig, sel: Selection): Model => modelById(cfg, String(sel.model));
export const optionById = (cfg: KzConfig, id: string): OptionDef | undefined => cfg.options.find((o) => o.id === id);
export const valueIds = (opt: OptionDef): string[] => (opt.values ?? []).map((v) => v.id);

/** Ruedas del modelo (2 por eje): base del precio por rueda. */
export const wheelCount = (cfg: KzConfig, sel: Selection): number => modelOf(cfg, sel).axles * 2;

/** Volumen de caja según lleve o no suplementos. */
export const volumeOf = (cfg: KzConfig, sel: Selection): number => {
  const m = modelOf(cfg, sel);
  return sel.extensions === true ? m.volume_ext_m3 : m.volume_m3;
};

export interface Availability {
  available: boolean;
  reason?: 'not_available';
  message?: string;
}

export function availability(cfg: KzConfig, opt: OptionDef, sel: Selection): Availability {
  if (opt.applies_to && !opt.applies_to.includes(String(sel.model))) {
    // dice en qué modelos sí está y qué hacer (dato del JSON: applies_to)
    const model = t(cfg, `models.${String(sel.model)}.label`);
    return { available: false, reason: 'not_available', message: t(cfg, 'messages.option_only_on', { model, models: modelList(cfg, opt.applies_to) }) };
  }
  return { available: true };
}

/** "TZP-22, TZP-27 and TZP-35": lista corta de modelos (por id) en el idioma de la demo. */
export function modelList(cfg: KzConfig, ids: readonly string[]): string {
  const known = cfg.models.map((m) => m.id).filter((id) => ids.includes(id));
  try { return new Intl.ListFormat(cfg.pricing.locale, { style: 'long', type: 'conjunction' }).format(known); } catch { return known.join(', '); }
}

/** Modelos que ofrecen un valor de un select (todos si el JSON no lo restringe). */
export function modelsWithValue(cfg: KzConfig, opt: OptionDef, value: OptionValue): string[] {
  const all = opt.applies_to ?? cfg.models.map((m) => m.id);
  const only = opt.value_applies_to?.[String(value)];
  return only ? all.filter((id) => only.includes(id)) : [...all];
}

/** ¿El valor de un select existe en el modelo elegido (value_applies_to)? */
export function valueAllowed(_cfg: KzConfig, opt: OptionDef, value: OptionValue, sel: Selection): boolean {
  const models = opt.value_applies_to?.[String(value)];
  return !models || models.includes(String(sel.model));
}

/** Regla que deja fijada una opción con la selección actual (p. ej. el juego de cardanes con el sinfín). */
export function forcedBy(cfg: KzConfig, optionId: string, sel: Selection): Rule | null {
  for (const r of cfg.rules) {
    if (!(optionId in r.set)) continue;
    if (Object.entries(r.when).every(([k, vals]) => vals.includes(String(sel[k])))) return r;
  }
  return null;
}

export interface Notice {
  optionId: string;
  message: string;
  /** Opción cuyo cambio provocó el ajuste (el modelo o la que dispara una regla): la nota de la fila vale mientras no cambie. */
  cause: string;
}

function coerce(opt: OptionDef, raw: OptionValue | undefined, fallback: OptionValue): OptionValue {
  if (raw === undefined || raw === null) return fallback;
  if (opt.type === 'boolean') return raw === true || raw === 'true' || raw === '1';
  return valueIds(opt).find((v) => v === String(raw)) ?? fallback;
}

/**
 * Normaliza una selección: completa defaults, coerciona tipos y aplica todas las reglas.
 * `prev` (opcional) es la selección anterior: con ella se avisa lo que cambió solo (un valor que el
 * modelo nuevo no tiene, una opción que quedó fijada por otra).
 */
export function normalize(cfg: KzConfig, input: Partial<Selection>, prev?: Selection, opts: { keep?: ReadonlySet<string> } = {}): { selection: Selection; notices: Notice[] } {
  const notices: Notice[] = [];
  const sel: Selection = {};
  for (const opt of cfg.options) sel[opt.id] = coerce(opt, input[opt.id], cfg.defaults[opt.id]);
  if (!cfg.models.some((m) => m.id === sel.model)) sel.model = cfg.defaults.model;
  // Lo pedido, antes de corregir lo que el modelo no admite (para los links: ver reglas más abajo).
  const asked: Selection = { ...sel };
  const modelLabel = t(cfg, `models.${String(sel.model)}.label`);

  for (const opt of cfg.options) {
    if (opt.id === 'model') continue;
    const def = cfg.defaults[opt.id];
    const label = t(cfg, `options.${opt.id}.label`);
    if (!availability(cfg, opt, sel).available) {
      if (prev && sel[opt.id] !== def) {
        // Dice qué se quitó y qué quedó: el valor elegido (no "la suspensión") y la vuelta al estándar del modelo.
        const message = opt.type === 'select'
          ? t(cfg, 'messages.select_unavailable_for_model', { option: label, option_lower: label.toLowerCase(), value: t(cfg, `options.${opt.id}.values.${String(sel[opt.id])}`), model: modelLabel })
          : t(cfg, 'messages.option_unavailable_for_model', { option: label, model: modelLabel });
        notices.push({ optionId: opt.id, message, cause: 'model' });
      }
      sel[opt.id] = def;
      continue;
    }
    if (opt.type === 'select' && !valueAllowed(cfg, opt, sel[opt.id], sel)) {
      const before = t(cfg, `options.${opt.id}.values.${String(sel[opt.id])}`);
      sel[opt.id] = def;
      if (prev) notices.push({ optionId: opt.id, cause: 'model', message: t(cfg, 'messages.value_unavailable_for_model', { option: label, value: before, model: modelLabel, fallback: t(cfg, `options.${opt.id}.values.${String(def)}`) }) });
    }
  }

  // Reglas: una opción fija otra. Avisa cuando el cambio lo provoca la regla y no el usuario.
  for (const r of cfg.rules) {
    const applies = (x: Selection) => Object.entries(r.when).every(([k, vals]) => vals.includes(String(x[k])));
    if (!applies(sel)) {
      // La regla dejó de aplicar con este cambio: lo que había fijado vuelve al estándar, con aviso (nunca queda cobrado en silencio).
      // Solo se quita lo que la regla agregó: lo que la persona había elegido a mano antes (opts.keep) se respeta.
      if (prev && r.release_message && applies(prev)) {
        for (const [id, value] of Object.entries(r.set)) {
          if (sel[id] !== value || value === cfg.defaults[id] || opts.keep?.has(id)) continue;
          sel[id] = cfg.defaults[id];
          notices.push({ optionId: id, cause: Object.keys(r.when)[0], message: t(cfg, `messages.${r.release_message}`) });
        }
      } else if (!prev && applies(asked)) {
        // Link con un equipo que el modelo no admite: lo que ese equipo habría fijado tampoco queda (ni cobrado).
        for (const [id, value] of Object.entries(r.set)) if (sel[id] === value) sel[id] = cfg.defaults[id];
      }
      continue;
    }
    for (const [id, value] of Object.entries(r.set)) {
      const was = prev ? prev[id] : value;
      const asked = sel[id];
      sel[id] = value;
      if (prev && (was !== value || asked !== value)) notices.push({ optionId: id, cause: Object.keys(r.when)[0], message: t(cfg, `messages.${r.message}`) });
    }
  }
  return { selection: sel, notices };
}

/**
 * Opciones que una regla fija y que hoy están puestas sin que ninguna regla las pida: las eligió la persona.
 * Se recalcula después de cada cambio (con el conjunto anterior) y se pasa a normalize como `keep`.
 */
export function chosenByHand(cfg: KzConfig, sel: Selection, before: ReadonlySet<string> = new Set()): Set<string> {
  const out = new Set<string>();
  for (const r of cfg.rules) {
    const applies = Object.entries(r.when).every(([k, vals]) => vals.includes(String(sel[k])));
    for (const [id, value] of Object.entries(r.set)) {
      if (sel[id] !== value || value === cfg.defaults[id]) continue;
      // Sin regla activa, la eligió la persona; con regla activa, vale lo que ya se sabía.
      if (!applies || before.has(id)) out.add(id);
    }
  }
  return out;
}
