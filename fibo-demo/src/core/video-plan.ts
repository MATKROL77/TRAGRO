// Guion del video automático de una configuración: parte del modelo base con todo estándar y agrega cada opción
// elegida en el orden en que se armaría la planta real (lo que después queda tapado va antes: separadores de bolsas
// antes que las tapas de las tolvas). Puro (sin three) para testear el orden.
import type { FiboConfig, OptionDef, OptionValue, Selection } from '../config/types';
import { t } from './text';
import { valueLabel } from './price';
import { normalize } from './rules';

export interface VideoStep {
  id: string;
  /** Selección completa después de este paso (ya normalizada). */
  sel: Selection;
  /** Valores intermedios para que el cambio se vea (largo de la cinta: 10 → 12 → 14 m). */
  through: Selection[];
  camera: string;
  title: string;
  value: string;
}

/** Orden de armado: por grupo como en los pasos del configurador; dentro de las tolvas, las tapas al final. */
const GROUP_ORDER = ['model', 'hoppers', 'dosing', 'mixer', 'water', 'winter', 'cement', 'conveyor', 'payment', 'power', 'appearance'];
const LAST_IN_GROUP = new Set(['hopper_cover']);

const CAMERA_BY_GROUP: Record<string, string> = {
  model: 'plant', hoppers: 'plant', dosing: 'plant', mixer: 'mixing', water: 'plant', winter: 'mixing',
  cement: 'silo', conveyor: 'conveyor', payment: 'kiosk', power: 'overview', appearance: 'overview',
};
const CAMERA_BY_OPTION: Record<string, string> = {
  bulk_bag_splitters: 'hoppers', hopper_cover: 'hoppers', silo_weighing_cells: 'silo', cement_preweighing: 'mixing', aggregate_bypass_conveyor: 'plant',
  discharge_height: 'conveyor', minimix_kit: 'conveyor', pivoting_conveyor: 'overview', generator: 'overview',
};

export function videoOrder(cfg: FiboConfig): OptionDef[] {
  const rank = (o: OptionDef) => {
    const g = GROUP_ORDER.indexOf(o.group);
    return (g < 0 ? GROUP_ORDER.length : g) * 1000 + (LAST_IN_GROUP.has(o.id) ? 500 : 0) + cfg.options.indexOf(o);
  };
  return cfg.options.filter((o) => o.id !== 'model' && o.type !== 'included').sort((a, b) => rank(a) - rank(b));
}

function caption(cfg: FiboConfig, opt: OptionDef, v: OptionValue): { title: string; value: string } {
  if (opt.id === 'inliner_config') return { title: t(cfg, 'inliner_configs.label'), value: t(cfg, `inliner_configs.${String(v)}`) };
  const title = t(cfg, `options.${opt.id}.label`);
  if (opt.type === 'boolean') return { title, value: '' };
  if (opt.type === 'quantity') return { title, value: `× ${v}` };
  if (opt.type === 'range') return { title, value: `${Number(v).toFixed(1)} ${opt.unit ?? ''}`.trim() };
  if (opt.type === 'color') return { title, value: t(cfg, `options.${opt.id}.values.${String(v)}`) };
  return { title, value: valueLabel(cfg, opt, v) };
}

export function videoPlan(cfg: FiboConfig, final: Selection): { base: Selection; steps: VideoStep[] } {
  const base = normalize(cfg, { model: final.model }).selection;
  const steps: VideoStep[] = [];
  let cur = base;
  for (const opt of videoOrder(cfg)) {
    const target = final[opt.id];
    if (target === undefined || String(cur[opt.id]) === String(target)) continue;
    const through: Selection[] = [];
    // la cinta se alarga (o acorta) de a un largo publicado por vez
    if (opt.id === 'conveyor_length' && opt.values) {
      const vals = opt.values.map(Number), from = Number(cur[opt.id]), to = Number(target);
      const mid = vals.filter((x) => (from < to ? x > from && x < to : x < from && x > to));
      if (from > to) mid.reverse();
      let s = cur;
      for (const m of mid) { s = normalize(cfg, { ...s, [opt.id]: m }, s).selection; if (Number(s[opt.id]) === m) through.push(s); }
    }
    const next = normalize(cfg, { ...cur, [opt.id]: target }, cur).selection;
    if (String(next[opt.id]) === String(cur[opt.id])) continue; // lo fija otra opción (por ejemplo la altura con mini mix)
    const c = caption(cfg, opt, next[opt.id]);
    steps.push({ id: opt.id, sel: next, through, camera: CAMERA_BY_OPTION[opt.id] ?? CAMERA_BY_GROUP[opt.group] ?? 'overview', title: c.title, value: c.value });
    cur = next;
  }
  // si el orden dejó algo distinto (dependencias entre opciones), un último paso deja exactamente la configuración elegida
  const rest = videoOrder(cfg).filter((o) => final[o.id] !== undefined && String(cur[o.id]) !== String(final[o.id]));
  if (rest.length) {
    const fix = normalize(cfg, final).selection;
    const o = rest[0], c = caption(cfg, o, fix[o.id]);
    steps.push({ id: o.id, sel: fix, through: [], camera: CAMERA_BY_OPTION[o.id] ?? CAMERA_BY_GROUP[o.group] ?? 'overview', title: c.title, value: c.value });
  }
  return { base, steps };
}
