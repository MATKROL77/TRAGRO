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

// ---------- Opciones agrupadas por paso del configurador ----------

export interface GroupLine { id: string; label: string; amount: number; detail?: string }
/** Opciones elegidas de un paso (Aggregates, Mixing & water…): solo líneas con precio, más los incluidos en una lista. */
export interface OptionGroup { id: string; label: string; lines: GroupLine[]; included: string[]; subtotal: number }

/**
 * Agrupa las líneas de opción de price.lines según cfg.steps (option.group → paso).
 * Devuelve todos los pasos salvo "model", en orden. Las opciones no elegidas no generan línea.
 */
export function groupOptions(cfg: FiboConfig, price: PriceResult): OptionGroup[] {
  const stepOfGroup = new Map<string, string>();
  for (const st of cfg.steps) for (const g of st.groups) stepOfGroup.set(g, st.id);
  const groups = cfg.steps.filter((st) => st.id !== 'model').map((st): OptionGroup => ({
    id: st.id, label: t(cfg, `steps.${st.id}.label`), lines: [], included: [], subtotal: 0,
  }));
  const byId = new Map(groups.map((g) => [g.id, g]));
  const fallback = groups[groups.length - 1];
  for (const l of price.lines) {
    if (l.kind !== 'option' && l.kind !== 'included') continue;
    const opt = cfg.options.find((o) => o.id === l.id);
    const g = (opt && byId.get(stepOfGroup.get(opt.group) ?? '')) || fallback;
    if (l.kind === 'included') g.included.push(l.label);
    else {
      g.lines.push({ id: l.id, label: l.label, amount: l.amount, ...(l.detail ? { detail: l.detail } : {}) });
      g.subtotal += l.amount;
    }
  }
  return groups;
}

/** Cantidad de extras de un grupo: solo lo que suma (una opción que resta precio es un ajuste, no un extra). */
export function extrasCount(g: { lines: { amount: number }[] }): number { return g.lines.filter((l) => l.amount > 0).length; }

/** "4 extras" / "1 extra" / "No extras". */
export function extrasLabel(cfg: FiboConfig, count: number): string {
  if (count === 0) return t(cfg, 'summary.no_extras');
  return count === 1 ? t(cfg, 'summary.extras_one') : t(cfg, 'summary.extras_many', { count });
}

/** Cabecera de grupo: "Mixing & water · 4 extras · €14,600". */
export function groupHeading(cfg: FiboConfig, g: OptionGroup): string {
  return [g.label, extrasLabel(cfg, extrasCount(g)), g.lines.length ? money(cfg, g.subtotal) : ''].filter(Boolean).join(' · ');
}

export function includedLine(cfg: FiboConfig, g: OptionGroup): string {
  return g.included.length ? t(cfg, 'price.included_list', { items: g.included.join(' · ') }) : '';
}

/** Datos clave de la planta en una línea: mezclador, producción, áridos, silo, cinta, color. */
export function plantFacts(cfg: FiboConfig, sel: Selection): SummaryItem[] {
  const m = modelOf(cfg, sel);
  const S = (k: string, v?: Record<string, string | number>) => t(cfg, `summary.${k}`, v);
  const out: SummaryItem[] = [];
  if (familyOf(cfg, sel) === 'FS') out.push({ key: 'application', label: S('application'), value: t(cfg, `options.fs_application.values.${String(sel.fs_application)}`) });
  out.push({ key: 'mixer', label: S('mixer'), value: S('mixer_format', { gross: num(cfg, m.mixer.gross_l), net: num(cfg, m.mixer.net_l) }) });
  out.push({ key: 'output', label: S('output'), value: S('output_format', { min: num(cfg, m.mixer.output_m3h[0]), max: num(cfg, m.mixer.output_m3h[1]) }) });
  const inl = inlinerOf(cfg, sel);
  const vol = sel.hopper_extended_sides === true ? m.aggregate_hoppers.extended_volume_m3 : m.aggregate_hoppers.volume_m3;
  out.push({ key: 'hoppers', label: S('hoppers'), value: inl ? `${t(cfg, 'inliner_configs.label')}: ${t(cfg, `inliner_configs.${inl.id}`)}` : S('hoppers_format', { count: m.aggregate_hoppers.count, volume: num(cfg, vol ?? 0) }) });
  out.push({ key: 'silo', label: S('silo'), value: t(cfg, `options.silo_size.values.${String(sel.silo_size)}`) });
  const ct = cfg.options.find((o) => o.id === 'conveyor_type')!;
  out.push({ key: 'conveyor', label: S('conveyor'), value: S('conveyor_short', { type: valueLabel(cfg, ct, sel.conveyor_type), length: num(cfg, Number(sel.conveyor_length)) }) });
  out.push({ key: 'color', label: t(cfg, 'options.custom_color.label'), value: t(cfg, `options.custom_color.values.${String(sel.custom_color)}`) });
  return out;
}

// ---------- Texto plano (copiar resumen y email) ----------

export const TEXT_WIDTH = 76;

/** Corta en palabras a `width` columnas; las líneas de continuación (y los párrafos siguientes) llevan `indent`. */
export function wrapText(text: string, width: number, indent = ''): string[] {
  const out: string[] = [];
  text.split(/\r?\n/).forEach((para, i) => {
    let line = i === 0 ? (/^\s*/.exec(para)?.[0] ?? '') : indent;
    let has = false;
    for (const word of para.trim().split(/\s+/).filter(Boolean)) {
      const cand = has ? `${line} ${word}` : `${line}${word}`;
      if (cand.length > width && has) {
        out.push(line);
        line = `${indent}${word}`;
      } else line = cand;
      has = true;
      while (line.length > width) { out.push(line.slice(0, width)); line = indent + line.slice(width); }
    }
    out.push(line);
  });
  return out;
}

/** Fila de dos columnas: texto a la izquierda, importe alineado a la derecha en `width`. */
export function textRow(left: string, right: string, width = TEXT_WIDTH, indent = ''): string[] {
  const room = width - right.length - 2;
  const lines = wrapText(left, room, `${indent}  `);
  if (!right) return lines;
  const last = lines.length - 1;
  lines[last] = lines[last].padEnd(width - right.length) + right;
  return lines;
}

/** Bloque de opciones agrupadas en texto plano (columnas alineadas, ≤ width). */
export function optionsText(cfg: FiboConfig, groups: OptionGroup[], width = TEXT_WIDTH): string[] {
  const out: string[] = [];
  groups.forEach((g, i) => {
    if (i && (g.lines.length || includedLine(cfg, g) || groups[i - 1].lines.length || includedLine(cfg, groups[i - 1]))) out.push('');
    out.push(...textRow(`${g.label} · ${extrasLabel(cfg, extrasCount(g))}`, g.lines.length ? money(cfg, g.subtotal) : '', width));
    const inc = includedLine(cfg, g);
    if (g.lines.length || inc) out.push('-'.repeat(width));
    for (const l of g.lines) {
      out.push(...textRow(`  ${l.label}`, money(cfg, l.amount), width, '  '));
      if (l.detail) out.push(...wrapText(`    ${l.detail}`, width, '    '));
    }
    if (inc) out.push(...wrapText(`  ${inc}`, width, '    '));
  });
  return out;
}

/** Texto plano para "Copy summary": datos de la planta, opciones agrupadas y precio. */
export function summaryText(cfg: FiboConfig, items: SummaryItem[], price: PriceResult): string {
  const rows = items.filter((i) => i.key !== 'options' && i.key !== 'total').map((i) => `${i.label}: ${i.value}`);
  const groups = groupOptions(cfg, price);
  const head = price.lines.filter((l) => l.kind === 'base' || l.kind === 'inliner');
  const optSum = groups.reduce((s, g) => s + g.subtotal, 0);
  return [
    t(cfg, 'app.title'),
    '',
    ...rows,
    '',
    `${t(cfg, 'quote.email_options_heading')}:`,
    ...optionsText(cfg, groups),
    '',
    `${t(cfg, 'price.heading')}:`,
    ...head.flatMap((l) => textRow(l.label, money(cfg, l.amount))),
    ...textRow(t(cfg, 'summary.options_subtotal'), money(cfg, optSum)),
    ...textRow(t(cfg, 'price.total_label'), money(cfg, price.total)),
    t(cfg, 'price.disclaimer'),
    t(cfg, 'price.terms'),
  ].join('\n');
}
