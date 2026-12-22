// Piezas del resumen "para llevarse" que comparten el paso 5 y el diálogo "Summary": número y fecha,
// las tres vistas del armado y el desglose agrupado con el total.
import type { KzConfig, Selection } from '../config/types';
import type { PriceResult } from '../core/price';
import { buildSummary } from '../core/summary';
import { t } from '../core/text';
import { h } from './dom';
import { groupedPriceLines } from './grouped-lines';
import { pricesHidden, totalText } from './prices';

/** Fecha larga en inglés ("22 December 2026"). */
export function longDate(cfg: KzConfig, d = new Date()): string {
  return new Intl.DateTimeFormat(cfg.pricing.locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}

/** "Configuration no. KZ-…" y "Date …". */
export function summaryMeta(cfg: KzConfig, number: string, date: string): HTMLElement {
  return h('dl', { class: 'sum-meta' },
    h('div', {}, h('dt', { text: t(cfg, 'summary.number') }), h('dd', { class: 'sum-number', 'data-key': 'number', text: number })),
    h('div', {}, h('dt', { text: t(cfg, 'summary.date') }), h('dd', { 'data-key': 'date', text: date })));
}

/** Bloque de las tres vistas: una grande (3/4) y dos chicas (lateral y trasera). set(null) = se están dibujando. */
export function viewsBlock(cfg: KzConfig, presets: string[] = ['overview', 'side', 'rear']) {
  const status = h('p', { class: 'sum-views-status', role: 'status' });
  const grid = h('div', { class: 'sum-views-grid' });
  const el = h('figure', { class: 'sum-views', 'aria-label': t(cfg, 'summary.views') }, grid, status);
  const name = (p: string) => (p === 'rear' ? t(cfg, 'summary.view_rear') : t(cfg, `view.${p}`));
  let model = '';
  return {
    el,
    setModel(label: string) { model = label; },
    set(urls: string[] | null) {
      el.classList.toggle('is-empty', !urls?.length);
      if (urls === null) { if (!grid.childElementCount) status.textContent = t(cfg, 'summary.views_loading'); return; }
      if (!urls.length) { grid.replaceChildren(); status.textContent = t(cfg, 'summary.views_unavailable'); return; }
      status.textContent = '';
      grid.replaceChildren(...urls.map((src, i) => h('div', { class: 'sum-view', 'data-view': presets[i] },
        h('img', { src, width: 880, height: 550, alt: t(cfg, 'summary.view_alt', { view: name(presets[i]), model }), decoding: 'async' }),
        h('span', { class: 'sum-view-tag', 'aria-hidden': 'true', text: name(presets[i]) }))));
    },
  };
}

/** Datos clave (sin opciones ni total: van en el desglose). */
export function keyData(cfg: KzConfig, sel: Selection, price: PriceResult): HTMLElement {
  const dl = h('dl', { class: 'sum-dl' });
  for (const i of buildSummary(cfg, sel, price).filter((x) => x.key !== 'total' && x.key !== 'options')) dl.append(h('dt', { text: i.label }), h('dd', { text: i.value, 'data-key': i.key }));
  return dl;
}

/** Desglose agrupado por paso con "Included: …" por grupo, total y la nota de precio indicativo. */
export function breakdown(cfg: KzConfig, price: PriceResult, sel?: Selection): HTMLElement {
  const hide = pricesHidden();
  return h('div', { class: 'sum-price' },
    h('h3', { text: t(cfg, 'summary.breakdown') }),
    groupedPriceLines(cfg, price, sel),
    h('div', { class: 'price-total-row' }, h('span', { text: t(cfg, 'price.total_label') }), h('b', { class: 'amt', 'data-key': 'total', text: totalText(cfg, price.total) })),
    hide ? h('p', { class: 'terms', text: t(cfg, 'price.hidden_note') }) : h('p', { class: 'disclaimer', text: t(cfg, 'price.disclaimer') }),
    hide ? null : h('p', { class: 'terms', text: t(cfg, 'price.terms') }));
}
