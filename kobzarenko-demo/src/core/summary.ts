// Resumen textual de la configuración (alternativa al 3D, email y "Copy summary").
import type { KzConfig, Selection } from '../config/types';
import type { PriceResult } from './price';
import { unitPriceOf, valueLabel } from './price';
import { availability, modelOf, optionById, volumeOf } from './rules';
import { fill, len, money, num, t } from './text';

export interface SummaryItem { key: string; label: string; value: string }

/** Largo × ancho × alto del remolque. Con suplementos el alto no está publicado: se suma su altura (supuesto). */
export function trailerDimensions(cfg: KzConfig, sel: Selection): { l: number; w: number; h: number; estimated: boolean } {
  const m = modelOf(cfg, sel);
  const ext = sel.extensions === true;
  return { l: m.length_m, w: m.width_m, h: m.height_m + (ext ? cfg.shared.extensions_height_m.value : 0), estimated: ext };
}

/** Datos clave en filas: modelo, uso, carga, volumen, ejes, ruedas, tractor, medidas. */
export function plantFacts(cfg: KzConfig, sel: Selection): SummaryItem[] {
  const m = modelOf(cfg, sel);
  const S = (k: string, v?: Record<string, string | number>) => t(cfg, `summary.${k}`, v);
  const out: SummaryItem[] = [];
  const add = (key: string, value: string) => out.push({ key, label: S(key), value });
  add('rear_unit', valueLabel(cfg, optionById(cfg, 'rear_unit')!, sel.rear_unit));
  add('payload', S('kg_format', { value: num(cfg, m.payload_kg) }));
  add('volume', S('m3_format', { value: num(cfg, volumeOf(cfg, sel)) }));
  add('axles', S('axles_format', { count: m.axles }));
  add('tyres', valueLabel(cfg, optionById(cfg, 'tyres')!, sel.tyres));
  add('tractor', S('hp_format', { min: m.tractor_hp[0], max: m.tractor_hp[1] }));
  const d = trailerDimensions(cfg, sel);
  add('dimensions', S('dimensions_format', { l: len(cfg, d.l), w: len(cfg, d.w), h: len(cfg, d.h) }) + (d.estimated ? ` ${t(cfg, 'view.dimension_estimated_suffix')}` : ''));
  return out;
}

const IN_OWN_ROW = new Set(['model', 'rear_unit', 'tyres']);

export function buildSummary(cfg: KzConfig, sel: Selection, price: PriceResult): SummaryItem[] {
  const m = modelOf(cfg, sel);
  const S = (k: string, v?: Record<string, string | number>) => t(cfg, `summary.${k}`, v);
  const items: SummaryItem[] = [{ key: 'model', label: S('model'), value: t(cfg, `models.${m.id}.label`) }, ...plantFacts(cfg, sel)];
  const chosen: string[] = [];
  for (const opt of cfg.options) {
    if (IN_OWN_ROW.has(opt.id)) continue;
    if (!availability(cfg, opt, sel).available) continue;
    const v = sel[opt.id];
    const label = t(cfg, `options.${opt.id}.label`);
    if (opt.type === 'boolean' && v === true) chosen.push(label);
    else if (opt.type === 'select' && v !== cfg.defaults[opt.id]) chosen.push(`${label}: ${valueLabel(cfg, opt, v)}`);
  }
  items.splice(items.length - 1, 0, { key: 'options', label: S('options'), value: chosen.length ? chosen.join(', ') : S('none') });
  items.push({ key: 'total', label: S('total'), value: money(cfg, price.total) });
  return items;
}

// ---------- Opciones agrupadas por paso del configurador ----------

export interface GroupLine { id: string; label: string; amount: number; detail?: string }
/** Opciones elegidas de un paso (Aggregates, Mixing & water…): solo líneas con precio, más los incluidos en una lista. */
export interface OptionGroup { id: string; label: string; lines: GroupLine[]; included: string[]; subtotal: number }

/**
 * Agrupa las líneas de opción de price.lines según cfg.steps (option.group → paso).
 * Devuelve todos los pasos con opciones salvo "model", en orden. Las opciones no elegidas no generan línea.
 */
export function groupOptions(cfg: KzConfig, price: PriceResult, sel?: Selection): OptionGroup[] {
  const stepOfGroup = new Map<string, string>();
  for (const st of cfg.steps) for (const g of st.groups) stepOfGroup.set(g, st.id);
  const groups = cfg.steps.filter((st) => st.id !== 'model' && st.groups.length).map((st): OptionGroup => ({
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
  // Con la selección a mano (resumen y PDF): lo elegido de serie, que no suma precio, va como "Included: …" del grupo.
  if (sel) {
    for (const opt of cfg.options) {
      const value = sel[opt.id];
      const pr = cfg.pricing.options[opt.id];
      // 'none' es "sin esto": no es algo incluido
      if (opt.id === 'model' || opt.type !== 'select' || !pr || value === undefined || String(value) === 'none') continue;
      if (!availability(cfg, opt, sel).available || unitPriceOf(pr, String(sel.model), value) !== 0) continue;
      const g = byId.get(stepOfGroup.get(opt.group) ?? '') ?? fallback;
      g.included.push(fill(t(cfg, 'price.option_value'), { label: t(cfg, `options.${opt.id}.label`), value: valueLabel(cfg, opt, value) }));
    }
  }
  return groups;
}

/** Cantidad de extras de un grupo: solo lo que suma (una opción que resta precio es un ajuste, no un extra). */
export function extrasCount(g: { lines: { amount: number }[] }): number { return g.lines.filter((l) => l.amount > 0).length; }

/** "4 extras" / "1 extra" / "No extras". */
export function extrasLabel(cfg: KzConfig, count: number): string {
  if (count === 0) return t(cfg, 'summary.no_extras');
  return count === 1 ? t(cfg, 'summary.extras_one') : t(cfg, 'summary.extras_many', { count });
}

/** Cabecera de grupo: "Mixing & water · 4 extras · €14,600". */
export function groupHeading(cfg: KzConfig, g: OptionGroup): string {
  return [g.label, extrasLabel(cfg, extrasCount(g)), g.lines.length ? money(cfg, g.subtotal) : ''].filter(Boolean).join(' · ');
}

export function includedLine(cfg: KzConfig, g: OptionGroup): string {
  return g.included.length ? t(cfg, 'price.included_list', { items: g.included.join(' · ') }) : '';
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
export function optionsText(cfg: KzConfig, groups: OptionGroup[], width = TEXT_WIDTH): string[] {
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

/** Texto plano para "Copy summary": número y fecha, datos del remolque, opciones agrupadas y precio (sin importes si están ocultos). */
export function summaryText(cfg: KzConfig, items: SummaryItem[], price: PriceResult, opts: { number?: string; date?: string; hidePrices?: boolean } = {}): string {
  const rows = items.filter((i) => i.key !== 'options' && i.key !== 'total').map((i) => `${i.label}: ${i.value}`);
  const groups = groupOptions(cfg, price);
  const head = price.lines.filter((l) => l.kind === 'base');
  const optSum = groups.reduce((s, g) => s + g.subtotal, 0);
  const meta = [opts.number ? `${t(cfg, 'summary.number')}: ${opts.number}` : '', opts.date ? `${t(cfg, 'summary.date')}: ${opts.date}` : ''].filter(Boolean);
  if (opts.hidePrices) {
    const lines: string[] = [];
    for (const g of groups) {
      lines.push(`${g.label} · ${extrasLabel(cfg, extrasCount(g))}`);
      for (const l of g.lines) lines.push(`  ${l.label}`);
      const inc = includedLine(cfg, g);
      if (inc) lines.push(...wrapText(`  ${inc}`, TEXT_WIDTH, '    '));
    }
    return [t(cfg, 'app.title'), ...meta, '', ...rows, '', `${t(cfg, 'quote.email_options_heading')}:`, ...lines, '', t(cfg, 'price.on_request'), t(cfg, 'app.demo_note')].join('\n');
  }
  return [
    t(cfg, 'app.title'),
    ...meta,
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
