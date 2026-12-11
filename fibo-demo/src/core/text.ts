// Acceso a textos de ui y formato de números/moneda. Todo texto visible sale de cfg.ui.
import type { FiboConfig, UiTree } from '../config/types';

let strict = true;
const warned = new Set<string>();
/** En producción (cliente) un texto faltante no rompe el render: se avisa una vez y se devuelve ''. Tests y build siguen siendo estrictos. */
export function setStrictText(value: boolean): void { strict = value; }

export function t(cfg: FiboConfig, path: string, vars?: Record<string, string | number>): string {
  let cur: string | UiTree | undefined = cfg.ui;
  for (const k of path.split('.')) cur = typeof cur === 'object' ? cur[k] : undefined;
  if (typeof cur !== 'string') {
    if (strict) throw new Error(`Texto faltante en ui: ${path}`);
    if (!warned.has(path)) { warned.add(path); console.warn(`Texto faltante en ui: ${path}`); }
    return '';
  }
  return vars ? fill(cur, vars) : cur;
}

export function has(cfg: FiboConfig, path: string): boolean {
  let cur: string | UiTree | undefined = cfg.ui;
  for (const k of path.split('.')) cur = typeof cur === 'object' ? cur[k] : undefined;
  return typeof cur === 'string';
}

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

const fmtCache = new Map<string, Intl.NumberFormat>();
function nf(locale: string, opts: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = locale + JSON.stringify(opts);
  let f = fmtCache.get(key);
  if (!f) { f = new Intl.NumberFormat(locale, opts); fmtCache.set(key, f); }
  return f;
}

export function money(cfg: FiboConfig, value: number): string {
  return nf(cfg.pricing.locale, { style: 'currency', currency: cfg.pricing.currency, maximumFractionDigits: 0 }).format(value);
}

/** Diferencia de precio con signo (+€1,800 · −€11,000). */
export function moneyDelta(cfg: FiboConfig, value: number): string {
  return nf(cfg.pricing.locale, { style: 'currency', currency: cfg.pricing.currency, maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(value);
}

/** Número con separadores del locale de precios (1,200 · 2.4). */
export function num(cfg: FiboConfig, value: number, maxDecimals = 2): string {
  return nf(cfg.pricing.locale, { maximumFractionDigits: maxDecimals }).format(value);
}

/** Medida con 1 decimal fijo (3.0 · 2.6). */
export function len(cfg: FiboConfig, value: number): string {
  return nf(cfg.pricing.locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(value);
}
