// Filas del comparador de configuraciones (Current | A | B): precio, características y opciones agrupadas
// por los pasos del configurador. Funciones puras: todo se recalcula con el config vigente.
import type { FiboConfig, Selection } from '../config/types';
import { computePrice, valueLabel, type PriceLine, type PriceResult } from './price';
import { familyOf, inlinerOf, modelOf } from './rules';
import { plantDimensions } from './summary';
import { len, money, num, t } from './text';

export interface CmpColumn { key: string; label: string; sel: Selection; price: PriceResult }
export interface CmpRow { key: string; label: string; cells: string[]; differs: boolean; included?: boolean[] }
export interface CmpSection { key: string; title: string; meta?: string; rows: CmpRow[] }

/** Pasos con opciones (sin modelo ni terminación: el color va en características). */
const OPTION_STEPS = ['aggregates', 'mixing', 'cement', 'payment'];

export function column(cfg: FiboConfig, key: string, label: string, sel: Selection): CmpColumn {
  return { key, label, sel, price: computePrice(sel, cfg) };
}

const row = (key: string, label: string, cells: string[], extra: Partial<CmpRow> = {}): CmpRow =>
  ({ key, label, cells, differs: cells.some((c) => c !== cells[0]), ...extra });

export function priceSection(cfg: FiboConfig, cols: CmpColumn[]): CmpSection {
  const C = (k: string) => t(cfg, `compare.mine.${k}`);
  const sum = (p: PriceResult, kinds: PriceLine['kind'][]) => p.lines.filter((l) => kinds.includes(l.kind)).reduce((s, l) => s + l.amount, 0);
  const rows = [
    row('base', C('base'), cols.map((c) => money(cfg, sum(c.price, ['base'])))),
  ];
  if (cols.some((c) => c.price.lines.some((l) => l.kind === 'inliner'))) {
    rows.push(row('inliner', C('inliner'), cols.map((c) => { const v = sum(c.price, ['inliner']); return v ? money(cfg, v) : '—'; })));
  }
  rows.push(row('options', C('options_subtotal'), cols.map((c) => money(cfg, sum(c.price, ['option', 'included'])))));
  rows.push(row('total', C('total'), cols.map((c) => money(cfg, c.price.total))));
  return { key: 'price', title: C('price'), rows };
}

export function specSection(cfg: FiboConfig, cols: CmpColumn[]): CmpSection {
  const C = (k: string, v?: Record<string, string | number>) => t(cfg, `compare.${k}`, v);
  const ct = cfg.options.find((o) => o.id === 'conveyor_type')!;
  const specs: [string, (s: Selection) => string][] = [
    ['model', (s) => t(cfg, `models.${modelOf(cfg, s).id}.label`)],
    ['hoppers', (s) => { const inl = inlinerOf(cfg, s); return inl ? t(cfg, `inliner_configs.${inl.id}`) : C('hoppers_value', { count: modelOf(cfg, s).aggregate_hoppers.count }); }],
    ['storage', (s) => {
      const inl = inlinerOf(cfg, s);
      if (inl) return C('storage_value', { value: num(cfg, inl.total_m3, 1) });
      const m = modelOf(cfg, s);
      const vol = s.hopper_extended_sides === true ? m.aggregate_hoppers.extended_volume_m3 : m.aggregate_hoppers.volume_m3;
      return C('storage_value', { value: num(cfg, m.aggregate_hoppers.count * (vol ?? 0), 1) });
    }],
    ['mixer', (s) => C('mixer_value', { value: num(cfg, modelOf(cfg, s).mixer.gross_l) })],
    ['output', (s) => { const m = modelOf(cfg, s); return C('output_value', { min: num(cfg, m.mixer.output_m3h[0]), max: num(cfg, m.mixer.output_m3h[1]) }); }],
    ['dims', (s) => { const d = plantDimensions(cfg, s); return t(cfg, 'summary.dimensions_format', { w: len(cfg, d.w), h: len(cfg, d.h), l: len(cfg, d.l) }); }],
    ['weight', (s) => C('weight_value', { value: num(cfg, modelOf(cfg, s).weight_kg.value) })],
    ['power', (s) => C('power_value', { value: num(cfg, modelOf(cfg, s).power.kva) })],
    ['site', (s) => { const m = modelOf(cfg, s); return C('site_value', { w: num(cfg, m.min_site_m.w), l: num(cfg, m.min_site_m.l) }); }],
    ['silo', (s) => t(cfg, `options.silo_size.values.${String(s.silo_size)}`)],
    ['conveyor', (s) => `${valueLabel(cfg, ct, s.conveyor_type)} · ${num(cfg, Number(s.conveyor_length))} m`],
    ['color', (s) => t(cfg, `options.custom_color.values.${String(s.custom_color)}`)],
  ];
  if (cols.some((c) => familyOf(cfg, c.sel) === 'FS')) {
    specs.splice(1, 0, ['application', (s) => (familyOf(cfg, s) === 'FS' ? t(cfg, `options.fs_application.values.${String(s.fs_application)}`) : '—')]);
  }
  return {
    key: 'specs',
    title: t(cfg, 'compare.mine.specs'),
    rows: specs.map(([k, fn]) => row(k, k === 'model' ? t(cfg, 'compare.mine.model') : k === 'silo' ? t(cfg, 'compare.mine.silo') : k === 'conveyor' ? t(cfg, 'compare.mine.conveyor') : k === 'color' ? t(cfg, 'compare.mine.color') : k === 'application' ? t(cfg, 'compare.mine.application') : C(`rows.${k}`), cols.map((c) => fn(c.sel)))),
  };
}

/** Una fila por opción elegida en al menos una columna (precio o "Included"); "—" donde no está. */
export function optionSections(cfg: FiboConfig, cols: CmpColumn[]): CmpSection[] {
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
      const cells = lines.map((l) => (!l ? '—' : l.kind === 'included' ? t(cfg, 'compare.mine.included') : `✓ ${money(cfg, l.amount)}${l.qty && l.qty > 1 ? ` (× ${l.qty})` : ''}`));
      rows.push(row(id, t(cfg, `options.${id}.label`) || first.label, cells, { included: lines.map((l) => l?.kind === 'included') }));
    }
    if (!rows.length) continue;
    out.push({ key: stepId, title: t(cfg, `steps.${stepId}.label`), rows });
  }
  return out;
}

export function compareSections(cfg: FiboConfig, cols: CmpColumn[]): CmpSection[] {
  return [priceSection(cfg, cols), specSection(cfg, cols), ...optionSections(cfg, cols)];
}
