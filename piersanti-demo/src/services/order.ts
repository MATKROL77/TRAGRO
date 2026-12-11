/**
 * El pedido completo, tal como le llega a Piersanti: plataforma (ancho), cosechadora y acople, opciones
 * elegidas, precio línea por línea y contacto. Lo usan el formulario de pedido, el resumen y las pruebas.
 */
import { catalogOf, getModel } from '../domain/catalog';
import { computePrice, type PriceBreakdown } from '../domain/pricing';
import { selectedCombine } from '../domain/machines';
import { draperLayout } from '../machines/draper/layout';
import type { Configuration } from '../domain/types';

export interface OrderSection {
  title: string;
  rows: { label: string; value: string; price?: string }[];
}

export interface OrderView {
  title: string;
  sections: OrderSection[];
  price: PriceBreakdown;
  totalText: string;
}

type T = (k: string, v?: Record<string, string | number>) => string;

export function money(n: number): string {
  return `USD ${Math.round(n).toLocaleString('es-AR')}`;
}

/** Opciones que no son la de serie (o todas, si `all`). */
function optionRows(cfg: Configuration, t: T, price: PriceBreakdown, all: boolean) {
  const rows: OrderSection['rows'] = [];
  const byKey = new Map(price.lines.map((l) => [l.key, l.amount]));
  for (const g of catalogOf(cfg).groups) {
    if (g.id === 'combineBrand' || g.id.startsWith('combine_')) continue;
    const o = cfg.selections[g.id];
    const def = g.options.find((x) => x.id === o);
    if (!def) continue;
    const amount = byKey.get(`${g.id}.${o}`);
    if (!all && def.standard && !amount) continue;
    rows.push({ label: t(`groups.${g.id}.name`), value: t(`options.${g.id}.${o}.name`), price: amount ? money(amount) : t('status.included') });
  }
  return rows;
}

export function buildOrder(cfg: Configuration, t: T, all = true): OrderView {
  const price = computePrice(cfg, 'local');
  const L = draperLayout(cfg);
  const m = getModel(cfg.model, cfg.family);
  const c = selectedCombine(cfg);
  const fmtM = (v: number) => `${v.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
  const base = price.lines.find((l) => l.key === 'base')?.amount ?? 0;
  return {
    title: t('quote.orderTitle'),
    price,
    totalText: money(price.total),
    sections: [
      {
        title: t('quote.machine'),
        rows: [
          { label: t('steps.model.name'), value: `${t(`models.${m.id}.name`)} · ${fmtM(L.cutWidth)} de corte`, price: money(base) },
          { label: t('perf.k.totalWidth'), value: fmtM(L.totalWidth) },
          { label: t('perf.k.weightEmpty'), value: `${m.baseWeightKg.toLocaleString('es-AR')} kg` },
        ],
      },
      {
        title: t('quote.combine'),
        rows: [
          { label: t('groups.combineBrand.name'), value: t(`options.combineBrand.${c.brand}.name`) },
          { label: t('steps.combine.name'), value: `${t(`options.combine_${c.brand}.${c.model}.name`)} · ${t(`options.combine_${c.brand}.${c.model}.desc`).replace(/\.$/, '')}` },
          { label: t('summary.coupling'), value: t('summary.couplingValue', { brand: t(`options.combineBrand.${c.brand}.name`) }), price: t('status.included') },
        ],
      },
      { title: t('quote.options'), rows: optionRows(cfg, t, price, all) },
    ],
  };
}

/** Texto plano del pedido (para copiar o para el registro). */
export function orderText(o: OrderView, t: T, extra: string[] = []): string {
  const lines: string[] = [o.title];
  for (const s of o.sections) {
    lines.push('', s.title.toUpperCase());
    for (const r of s.rows) lines.push(`• ${r.label}: ${r.value}${r.price ? ` — ${r.price}` : ''}`);
  }
  lines.push('', `${t('price.total')}: ${o.totalText} (${t('price.legendLocal')})`, ...extra);
  return lines.join('\n');
}
