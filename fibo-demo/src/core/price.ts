// computePrice: función pura compartida por la UI y el Worker. Todo valor sale del JSON.
import type { FiboConfig, OptionDef, OptionPrice, Selection } from '../config/types';
import { availability, hopperCount, inlinerOf, modelOf, normalize } from './rules';
import { fill, money, t } from './text';

export type LineKind = 'base' | 'inliner' | 'option' | 'included';

export interface PriceLine {
  id: string;
  kind: LineKind;
  label: string;
  /** "4 × €1,800 per hopper" cuando hay cantidad. */
  detail?: string;
  qty?: number;
  unitPrice?: number;
  amount: number;
}

export interface PriceResult {
  model: string;
  lines: PriceLine[];
  total: number;
}

const NO_PRICE = new Set(['model', 'inliner_config', 'fs_application', 'discharge_height']);

export function valueLabel(cfg: FiboConfig, opt: OptionDef, value: string | number | boolean): string {
  if (opt.id === 'conveyor_length') return t(cfg, 'options.conveyor_length.value_format', { value: String(value) });
  return t(cfg, `options.${opt.id}.values.${String(value)}`);
}

function generatorKva(cfg: FiboConfig, opt: OptionDef, sel: Selection): number {
  const size = opt.size_by_mixer?.[String(modelOf(cfg, sel).mixer_size)];
  if (size === undefined) throw new Error('Generador sin tamaño para el mezclador');
  return size;
}

function quantityDetail(cfg: FiboConfig, qty: number, unitPrice: number, perHopper: boolean): string {
  const unit = perHopper ? `${money(cfg, unitPrice)} ${t(cfg, 'price.per_hopper')}` : money(cfg, unitPrice);
  return t(cfg, 'price.line_quantity', { qty, unit });
}

function optionLine(cfg: FiboConfig, opt: OptionDef, pr: OptionPrice, sel: Selection): PriceLine | null {
  const label = t(cfg, `options.${opt.id}.label`);
  const value = sel[opt.id];
  const perHopper = pr.unit === 'per_hopper';
  const hoppers = perHopper ? hopperCount(cfg, sel) : 1;

  if (opt.type === 'included' || pr.unit === 'included') {
    return opt.type === 'included' ? { id: opt.id, kind: 'included', label, amount: 0 } : null;
  }

  let unitPrice = 0;
  let qty = 1;
  let lineLabel = label;
  switch (opt.type) {
    case 'boolean':
      if (value !== true) return null;
      if (pr.values_by_kva) {
        const kva = generatorKva(cfg, opt, sel);
        unitPrice = pr.values_by_kva[String(kva)];
        lineLabel = fill(t(cfg, 'price.option_value'), { label, value: t(cfg, `options.${opt.id}.value_format`, { kva }) });
      } else unitPrice = pr.price ?? 0;
      break;
    case 'quantity':
      qty = Number(value);
      if (!qty) return null;
      unitPrice = pr.price ?? 0;
      break;
    case 'select':
      unitPrice = pr.values ? pr.values[String(value)] : pr.price ?? 0;
      lineLabel = fill(t(cfg, 'price.option_value'), { label, value: valueLabel(cfg, opt, value) });
      break;
    case 'color':
      if (String(value) === String(cfg.defaults[opt.id])) return null;
      unitPrice = pr.price ?? 0;
      lineLabel = fill(t(cfg, 'price.option_value'), { label, value: valueLabel(cfg, opt, value) });
      break;
    default:
      return null;
  }
  if (perHopper) qty = (opt.type === 'quantity' ? qty : 1) * hoppers;
  const amount = unitPrice * qty;
  if (amount === 0) return null;
  const line: PriceLine = { id: opt.id, kind: 'option', label: lineLabel, amount };
  if (qty !== 1 || perHopper) {
    line.qty = qty;
    line.unitPrice = unitPrice;
    line.detail = quantityDetail(cfg, qty, unitPrice, perHopper);
  }
  return line;
}

/** Calcula el precio indicativo. Normaliza la selección antes (las reglas valen también en el servidor). */
export function computePrice(config: Partial<Selection>, json: FiboConfig): PriceResult {
  const sel = normalize(json, config).selection;
  const model = modelOf(json, sel);
  const lines: PriceLine[] = [];
  const base = json.pricing.models[model.id].base;
  lines.push({ id: 'base', kind: 'base', label: t(json, 'price.base', { model: t(json, `models.${model.id}.label`) }), amount: base });

  const inl = inlinerOf(json, sel);
  if (inl) {
    const p = json.pricing.inliner_configs[inl.id] as { price: number };
    lines.push({ id: 'inliner', kind: 'inliner', label: t(json, 'price.inliner', { config: t(json, `inliner_configs.${inl.id}`) }), amount: p.price });
  }

  for (const opt of json.options) {
    if (NO_PRICE.has(opt.id)) continue;
    if (!availability(json, opt, sel).available) continue;
    const pr = json.pricing.options[opt.id];
    if (!pr) continue;
    const line = optionLine(json, opt, pr, sel);
    if (line) lines.push(line);
  }
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return { model: model.id, lines, total };
}

/**
 * Precio "desde" de un modelo: el total de computePrice con la configuración por defecto
 * y, en FP, el Inliner que da el menor total (queda incluido en ese precio).
 */
export function fromPrice(json: FiboConfig, modelId: string): { total: number; inliner: string | null } {
  const fam = json.models.find((m) => m.id === modelId)?.family;
  const configs = fam === 'FP' ? json.inliner.configs.map((c) => c.id) : [null];
  let best = { total: Infinity, inliner: null as string | null };
  for (const inl of configs) {
    const total = computePrice(inl ? { model: modelId, inliner_config: inl } : { model: modelId }, json).total;
    if (total < best.total) best = { total, inliner: inl };
  }
  return best;
}
