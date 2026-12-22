// Filas del comparador de configuraciones (Current | A | B): precio, características y opciones agrupadas
// por los pasos del configurador. Funciones puras: todo se recalcula con el config vigente.
import type { KzConfig, Selection } from '../config/types';
import { computePrice, type PriceLine, type PriceResult } from './price';
import { modelOf } from './rules';
import { plantFacts } from './summary';
import { money, num, t } from './text';

export interface CmpColumn { key: string; label: string; sel: Selection; price: PriceResult }
export interface CmpRow { key: string; label: string; cells: string[]; differs: boolean; included?: boolean[] }
export interface CmpSection { key: string; title: string; meta?: string; rows: CmpRow[] }

/** Pasos con opciones (sin modelo ni cierre). */
const OPTION_STEPS = ['rear_unit', 'body', 'running_gear'];

export function column(cfg: KzConfig, key: string, label: string, sel: Selection): CmpColumn {
  return { key, label, sel, price: computePrice(sel, cfg) };
}

const row = (key: string, label: string, cells: string[], extra: Partial<CmpRow> = {}): CmpRow =>
  ({ key, label, cells, differs: cells.some((c) => c !== cells[0]), ...extra });

export function priceSection(cfg: KzConfig, cols: CmpColumn[]): CmpSection {
  const C = (k: string) => t(cfg, `compare.mine.${k}`);
  const sum = (p: PriceResult, kinds: PriceLine['kind'][]) => p.lines.filter((l) => kinds.includes(l.kind)).reduce((s, l) => s + l.amount, 0);
  const rows = [
    row('base', C('base'), cols.map((c) => money(cfg, sum(c.price, ['base'])))),
  ];
  rows.push(row('options', C('options_subtotal'), cols.map((c) => money(cfg, sum(c.price, ['option', 'included'])))));
  rows.push(row('total', C('total'), cols.map((c) => money(cfg, c.price.total))));
  return { key: 'price', title: C('price'), rows };
}

export function specSection(cfg: KzConfig, cols: CmpColumn[]): CmpSection {
  const facts = cols.map((c) => plantFacts(cfg, c.sel));
  const rows = [row('model', t(cfg, 'compare.mine.model'), cols.map((c) => t(cfg, `models.${modelOf(cfg, c.sel).id}.label`)))];
  facts[0].forEach((f, i) => rows.push(row(f.key, f.label, facts.map((x) => x[i].value))));
  rows.push(row('weight', t(cfg, 'compare.rows.weight'), cols.map((c) => t(cfg, 'summary.kg_format', { value: num(cfg, modelOf(cfg, c.sel).own_kg) }))));
  return { key: 'specs', title: t(cfg, 'compare.mine.specs'), rows };
}

/** Una fila por opción elegida en al menos una columna (precio o "Included"); "—" donde no está. */
export function optionSections(cfg: KzConfig, cols: CmpColumn[], hidePrices = false): CmpSection[] {
  const out: CmpSection[] = [];
  for (const stepId of OPTION_STEPS) {
    const step = cfg.steps.find((s) => s.id === stepId);
    if (!step) continue;
    const ids = cfg.options.filter((o) => step.groups.includes(o.group)).map((o) => o.id);
    const rows: CmpRow[] = [];
    for (const id of ids) {
      const lines = cols.map((c) => c.price.lines.find((l) => l.id === id && (l.kind === 'option' || l.kind === 'included')) ?? null);
      if (!lines.some(Boolean)) continue;
      const first = lines.find(Boolean)!;
      const cells = lines.map((l) => (!l ? '—' : l.kind === 'included' ? t(cfg, 'compare.mine.included') : hidePrices ? '✓' : `✓ ${money(cfg, l.amount)}${l.qty && l.qty > 1 ? ` (× ${l.qty})` : ''}`));
      rows.push(row(id, t(cfg, `options.${id}.label`) || first.label, cells, { included: lines.map((l) => l?.kind === 'included') }));
    }
    if (!rows.length) continue;
    out.push({ key: stepId, title: t(cfg, `steps.${stepId}.label`), rows });
  }
  return out;
}

/** hidePrices (modo vendedor): sin la sección de precio ni importes en las opciones. */
export function compareSections(cfg: KzConfig, cols: CmpColumn[], hidePrices = false): CmpSection[] {
  return [...(hidePrices ? [] : [priceSection(cfg, cols)]), specSection(cfg, cols), ...optionSections(cfg, cols, hidePrices)];
}
