// Resumen textual de la configuración (alternativa al 3D, email y "Copy summary").
import type { FiboConfig, Selection } from '../config/types';
import type { PriceResult } from './price';
import { valueLabel } from './price';
import { availability, familyOf, inlinerOf, modelOf } from './rules';
import { len, money, num, t } from './text';

export interface SummaryItem { key: string; label: string; value: string }

const IN_OWN_ROW = new Set(['model', 'inliner_config', 'fs_application', 'conveyor_type', 'conveyor_length', 'discharge_height', 'silo_size', 'payment_rfid', 'payment_pos_barcode', 'custom_color']);

export function plantDimensions(cfg: FiboConfig, sel: Selection) {
  const m = modelOf(cfg, sel);
  return sel.hopper_extended_sides === true && m.dimensions.extended_sides && familyOf(cfg, sel) !== 'FP'
    ? m.dimensions.extended_sides
    : m.dimensions.working;
}

export function buildSummary(cfg: FiboConfig, sel: Selection, price: PriceResult): SummaryItem[] {
  const m = modelOf(cfg, sel);
  const S = (k: string, v?: Record<string, string | number>) => t(cfg, `summary.${k}`, v);
  const items: SummaryItem[] = [];
  const add = (key: string, value: string) => items.push({ key, label: S(key), value });

  add('model', t(cfg, `models.${m.id}.label`));
  if (familyOf(cfg, sel) === 'FS') add('application', t(cfg, `options.fs_application.values.${String(sel.fs_application)}`));
  add('mixer', S('mixer_format', { gross: num(cfg, m.mixer.gross_l), net: num(cfg, m.mixer.net_l) }));
  add('output', S('output_format', { min: num(cfg, m.mixer.output_m3h[0]), max: num(cfg, m.mixer.output_m3h[1]) }));

  const inl = inlinerOf(cfg, sel);
  if (inl) add('hoppers', `${t(cfg, 'inliner_configs.label')}: ${t(cfg, `inliner_configs.${inl.id}`)}`);
  else {
    const vol = sel.hopper_extended_sides === true ? m.aggregate_hoppers.extended_volume_m3 : m.aggregate_hoppers.volume_m3;
    add('hoppers', S('hoppers_format', { count: m.aggregate_hoppers.count, volume: num(cfg, vol ?? 0) }));
  }

  const ct = cfg.options.find((o) => o.id === 'conveyor_type')!;
  add('conveyor', S('conveyor_format', {
    type: valueLabel(cfg, ct, sel.conveyor_type),
    length: num(cfg, Number(sel.conveyor_length)),
    height: len(cfg, Number(sel.discharge_height)),
  }));
  add('silo', t(cfg, `options.silo_size.values.${String(sel.silo_size)}`));

  const pay = [t(cfg, 'options.payment_card.label')];
  if (sel.payment_rfid === true) pay.push(t(cfg, 'options.payment_rfid.label'));
  if (sel.payment_pos_barcode === true) pay.push(t(cfg, 'options.payment_pos_barcode.label'));
  add('payment', pay.join(', '));

  const chosen: string[] = [];
  for (const opt of cfg.options) {
    if (IN_OWN_ROW.has(opt.id) || opt.type === 'included' || opt.type === 'range') continue;
    if (!availability(cfg, opt, sel).available) continue;
    const v = sel[opt.id];
    const label = t(cfg, `options.${opt.id}.label`);
    if (opt.type === 'boolean' && v === true) chosen.push(label);
    else if (opt.type === 'quantity' && Number(v) > 0) chosen.push(`${label} × ${v}`);
    else if (opt.type === 'select' && v !== cfg.defaults[opt.id]) chosen.push(`${label}: ${valueLabel(cfg, opt, v)}`);
  }
  if (sel.custom_color !== cfg.defaults.custom_color) chosen.push(`${t(cfg, 'options.custom_color.label')}: ${t(cfg, `options.custom_color.values.${String(sel.custom_color)}`)}`);
  add('options', chosen.length ? chosen.join(', ') : S('none'));

  const d = plantDimensions(cfg, sel);
  add('plant_dimensions', S('dimensions_format', { w: len(cfg, d.w), h: len(cfg, d.h), l: len(cfg, d.l) }));
  add('power', S('power_format', { kva: num(cfg, m.power.kva), amps: num(cfg, m.power.amps), voltage: m.power.voltage }));
  add('footprint', S('footprint_format', { w: num(cfg, m.min_site_m.w), l: num(cfg, m.min_site_m.l), area: num(cfg, m.min_site_m.area_m2) }));
  add('total', money(cfg, price.total));
  return items;
}

/** Texto plano para copiar o enviar por email. */
export function summaryText(cfg: FiboConfig, items: SummaryItem[], price: PriceResult): string {
  const rows = items.map((i) => `${i.label}: ${i.value}`);
  const lines = price.lines.map((l) => `- ${l.label}${l.detail ? ` (${l.detail})` : ''}: ${l.kind === 'included' ? t(cfg, 'price.included') : money(cfg, l.amount)}`);
  return [
    t(cfg, 'app.title'),
    '',
    ...rows,
    '',
    `${t(cfg, 'price.heading')}:`,
    ...lines,
    `${t(cfg, 'price.total')}: ${money(cfg, price.total)}`,
    t(cfg, 'price.disclaimer'),
    t(cfg, 'price.terms'),
  ].join('\n');
}
