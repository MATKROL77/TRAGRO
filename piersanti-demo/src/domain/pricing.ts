import pricingJson from '../config/pricing.json';
import { catalogOf, createDefaultConfig, familyOfModel, getModel, standardSelections, usesRows } from './catalog';
import { resolve } from './rules';
import type { Configuration, PriceEntry } from './types';

interface PricingDef {
  currency: string;
  exportFactor: number;
  localFactor: number;
  models: Record<string, { base: number; perRow: number }>;
  options: Record<string, PriceEntry>;
  customPaint: PriceEntry;
  customText: PriceEntry;
}
export const pricing = pricingJson as unknown as PricingDef;

/** Precios de la familia: los de la sembradora (pricing.json) o los del catálogo de cada máquina. */
function pricingFor(family: string): Pick<PricingDef, 'models' | 'options'> {
  const c = catalogOf(family);
  return c.family === 'seeder' || !c.pricing ? pricing : c.pricing;
}

export interface PriceLine { key: string; amount: number }
export interface PriceBreakdown { lines: PriceLine[]; total: number; currency: string }

export type Destination = 'local' | 'export';

const DEFAULT_COLORS = ['brand', 'brand-accent'];

export function optionPrice(cfg: Configuration, group: string, option: string): number {
  let sum = 0;
  for (const [key, e] of Object.entries(pricingFor(cfg.family).options)) {
    const [go] = key.split('@');
    if (go !== `${group}.${option}`) continue;
    if (e.ifSel && !Object.entries(e.ifSel).every(([g, v]) => cfg.selections[g] === v)) continue;
    if (e.ifModel && e.ifModel !== cfg.model) continue;
    sum += e.base + e.perRow * cfg.rows;
  }
  return sum;
}

export function computePrice(cfg: Configuration, destination: Destination = 'export'): PriceBreakdown {
  const model = getModel(cfg.model, cfg.family);
  const mp = pricingFor(cfg.family).models[model.id];
  const lines: PriceLine[] = [{ key: 'base', amount: mp.base }];
  if (usesRows(cfg.family)) lines.push({ key: 'rows', amount: mp.perRow * cfg.rows });
  for (const g of catalogOf(cfg).groups) {
    const opt = cfg.selections[g.id];
    const amount = optionPrice(cfg, g.id, opt);
    if (amount) lines.push({ key: `${g.id}.${opt}`, amount });
  }
  if (!DEFAULT_COLORS.includes(cfg.colors.mainRal) || !DEFAULT_COLORS.includes(cfg.colors.accentRal)) {
    lines.push({ key: 'customPaint', amount: pricing.customPaint.base });
  }
  if (cfg.text.trim()) lines.push({ key: 'customText', amount: pricing.customText.base });
  const factor = destination === 'export' ? pricing.exportFactor : pricing.localFactor;
  const total = Math.round(lines.reduce((a, l) => a + l.amount, 0) * factor);
  return { lines, total, currency: pricing.currency };
}

export function leadTimeDays(cfg: Configuration): number {
  const model = getModel(cfg.model, cfg.family);
  let extra = 0;
  for (const g of catalogOf(cfg).groups) {
    const o = g.options.find((x) => x.id === cfg.selections[g.id]);
    extra = Math.max(extra, o?.leadTimeDays ?? 0);
  }
  return model.leadTimeDays + extra;
}

/**
 * Precio "desde" real de un modelo: mínimo de surcos y todas las opciones en estándar
 * (las reglas duras, como el transporte longitudinal en anchos grandes, se respetan).
 */
export function fromPrice(modelId: string, destination: Destination = 'export'): number {
  const m = getModel(modelId);
  const family = familyOfModel(modelId) ?? 'seeder';
  const spacings = usesRows(family) ? catalogOf(family).spacingsCm : [0];
  let best = Infinity;
  for (const spacingCm of spacings) {
    const cfg = resolveBasic({ ...baseFor(modelId), rows: m.rowsMin, spacingCm });
    best = Math.min(best, computePrice(cfg, destination).total);
  }
  return best;
}

/** Precio de la configuración recomendada de fábrica para un modelo (surcos por defecto). */
export function recommendedPrice(modelId: string, destination: Destination = 'export'): number {
  const m = getModel(modelId);
  const r = resolve({ ...baseFor(modelId), rows: m.defaultRows, spacingCm: m.defaultSpacingCm, selections: createDefaultConfig(familyOfModel(modelId)).selections });
  return computePrice(r.config, destination).total;
}

function baseFor(modelId: string): Configuration {
  const d = createDefaultConfig(familyOfModel(modelId));
  const m = getModel(modelId);
  return { ...d, model: m.id, rows: m.defaultRows, spacingCm: m.defaultSpacingCm };
}

function resolveBasic(cfg: Configuration): Configuration {
  return resolve({ ...cfg, selections: standardSelections(cfg.family) }).config;
}
