// computePrice: función pura compartida por la UI y el Worker. Todo valor sale del JSON.
import type { KzConfig, OptionDef, OptionPrice, Selection } from '../config/types';
import { availability, modelOf, normalize, wheelCount } from './rules';
import { fill, money, t } from './text';

export type LineKind = 'base' | 'option' | 'included';

export interface PriceLine {
  id: string;
  kind: LineKind;
  label: string;
  /** "6 × €500 per wheel" cuando hay cantidad. */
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

export function valueLabel(cfg: KzConfig, opt: OptionDef, value: string | number | boolean): string {
  return t(cfg, `options.${opt.id}.values.${String(value)}`);
}

/** Precio unitario de un valor de una opción en un modelo (0 si no tiene). */
export function unitPriceOf(pr: OptionPrice | undefined, modelId: string, value: string | number | boolean): number {
  if (!pr) return 0;
  if (pr.values_by_model) return pr.values_by_model[modelId]?.[String(value)] ?? 0;
  if (pr.values) return pr.values[String(value)] ?? 0;
  if (value !== true) return 0;
  if (pr.by_model) return pr.by_model[modelId] ?? 0;
  return pr.price ?? 0;
}

/** Diferencia de precio de elegir `value` (ya multiplicada por las ruedas si corresponde). */
export function valueAmount(cfg: KzConfig, opt: OptionDef, value: string | number | boolean, sel: Selection): number {
  const pr = cfg.pricing.options[opt.id];
  const unit = unitPriceOf(pr, String(sel.model), value);
  return pr?.unit === 'per_wheel' ? unit * wheelCount(cfg, sel) : unit;
}

function optionLine(cfg: KzConfig, opt: OptionDef, pr: OptionPrice, sel: Selection): PriceLine | null {
  const label = t(cfg, `options.${opt.id}.label`);
  const value = sel[opt.id];
  if (opt.type === 'boolean' && value !== true) return null;
  const unitPrice = unitPriceOf(pr, String(sel.model), value);
  const perWheel = pr.unit === 'per_wheel';
  const qty = perWheel ? wheelCount(cfg, sel) : 1;
  const amount = unitPrice * qty;
  if (amount === 0) return null;
  const lineLabel = opt.type === 'select' ? fill(t(cfg, 'price.option_value'), { label, value: valueLabel(cfg, opt, value) }) : label;
  const line: PriceLine = { id: opt.id, kind: 'option', label: lineLabel, amount };
  if (perWheel) {
    line.qty = qty;
    line.unitPrice = unitPrice;
    line.detail = t(cfg, 'price.line_quantity', { qty, unit: `${money(cfg, unitPrice)} ${t(cfg, 'price.per_wheel')}` });
  }
  return line;
}

/** Calcula el precio indicativo. Normaliza la selección antes (las reglas valen también en el servidor). */
export function computePrice(config: Partial<Selection>, json: KzConfig): PriceResult {
  const sel = normalize(json, config).selection;
  const model = modelOf(json, sel);
  const lines: PriceLine[] = [];
  lines.push({ id: 'base', kind: 'base', label: t(json, 'price.base', { model: t(json, `models.${model.id}.label`) }), amount: json.pricing.models[model.id].base });
  for (const opt of json.options) {
    if (opt.id === 'model') continue;
    if (!availability(json, opt, sel).available) continue;
    const pr = json.pricing.options[opt.id];
    if (!pr) continue;
    const line = optionLine(json, opt, pr, sel);
    if (line) lines.push(line);
  }
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return { model: model.id, lines, total };
}

/** Precio "desde" de un modelo: el total de computePrice con la configuración por defecto. */
export function fromPrice(json: KzConfig, modelId: string): { total: number } {
  return { total: computePrice({ model: modelId }, json).total };
}
