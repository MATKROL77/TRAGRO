// Modales diferidos (chunk aparte): comparar modelos, resumen de configuración y compartir.
import type { KzConfig, Model, Selection, Status } from '../config/types';
import { fromPrice, type PriceResult } from '../core/price';
import { buildSummary, summaryText } from '../core/summary';
import { len, money, num, t } from '../core/text';
import { h } from './dom';
import { groupedPriceLines } from './grouped-lines';
import { createModal, copyText, type Modal } from './modal';

type State = () => { sel: Selection; price: PriceResult };

// ---------- Comparar modelos ----------

/** Tabla de los 7 modelos base (pestaña "All models" del comparador). `onSelect` elige el modelo y cierra. */
export function modelsTable(cfg: KzConfig, state: State, onSelect: (model: string) => void): HTMLElement[] {
  const current = String(state().sel.model);
  const C = (k: string, v?: Record<string, string | number>) => t(cfg, `compare.${k}`, v);
  const S = (k: string, v: Record<string, string | number>) => t(cfg, `summary.${k}`, v);
  type Cell = { text: string; status?: Status; note?: string };
  const rows: [string, (mo: Model) => Cell][] = [
    ['axles', (mo) => ({ text: String(mo.axles), status: mo.status })],
    ['payload', (mo) => ({ text: S('kg_format', { value: num(cfg, mo.payload_kg) }), status: mo.status })],
    ['gross', (mo) => ({ text: S('kg_format', { value: num(cfg, mo.gross_kg) }), status: mo.status })],
    ['weight', (mo) => ({ text: S('kg_format', { value: num(cfg, mo.own_kg) }), status: mo.status })],
    ['volume', (mo) => ({ text: S('m3_format', { value: num(cfg, mo.volume_m3) }), status: mo.status })],
    ['volume_ext', (mo) => ({ text: S('m3_format', { value: num(cfg, mo.volume_ext_m3) }), status: mo.status })],
    ['dims', (mo) => ({ text: S('dimensions_format', { l: len(cfg, mo.length_m), w: len(cfg, mo.width_m), h: len(cfg, mo.height_m) }), status: mo.status })],
    ['tractor', (mo) => ({ text: S('hp_format', { min: mo.tractor_hp[0], max: mo.tractor_hp[1] }), status: mo.status })],
    ['price', (mo) => ({ text: C('from', { price: money(cfg, fromPrice(cfg, mo.id).total) }), status: cfg.pricing.models[mo.id].status })],
  ];
  // Modelo actual como primera columna de datos.
  const models = [...cfg.models].sort((a, b) => Number(b.id === current) - Number(a.id === current));
  const cur = models.find((x) => x.id === current)!;
  const thead = h('tr', {}, h('th', { scope: 'col', class: 'sticky', text: C('feature') }));
  for (const mo of models) {
    thead.append(h('th', { scope: 'col', class: mo.id === current ? 'is-current' : null },
      h('span', { class: 'cmp-model', text: t(cfg, `models.${mo.id}.label`) }),
      mo.id === current ? h('span', { class: 'cmp-current', text: C('current') }) : null));
  }
  const tbody = h('tbody');
  for (const [key, fn] of rows) {
    const curText = fn(cur).text;
    const tr = h('tr', {}, h('th', { scope: 'row', class: 'sticky', text: C(`rows.${key}`) }));
    for (const mo of models) {
      const c = fn(mo);
      const est = c.status && c.status !== 'publicado';
      tr.append(h('td', { class: [mo.id === current ? 'is-current' : '', c.text !== curText ? 'is-diff' : ''].filter(Boolean).join(' ') || null },
        c.text, est ? h('span', { class: 'est-dot', title: C('estimated'), 'aria-label': C('estimated'), role: 'img' }) : null, c.note ? h('small', { class: 'cmp-note', text: c.note }) : null));
    }
    tbody.append(tr);
  }
  const actions = h('tr', { class: 'cmp-actions' }, h('th', { scope: 'row', class: 'sticky' }, h('span', { class: 'sr-only', text: C('select') })));
  for (const mo of models) {
    const b = h('button', { type: 'button', class: `btn ${mo.id === current ? 'btn-ghost' : 'btn-primary'} btn-sm`, 'data-select-model': mo.id, disabled: mo.id === current, text: mo.id === current ? C('current') : C('select') }) as HTMLButtonElement;
    b.setAttribute('aria-label', `${C('select')}: ${t(cfg, `models.${mo.id}.label`)}`);
    b.addEventListener('click', () => onSelect(mo.id));
    actions.append(h('td', { class: mo.id === current ? 'is-current' : null }, b));
  }
  tbody.append(actions);
  const scroller = h('div', { class: 'cmp-scroll', tabindex: 0, role: 'region', 'aria-label': C('title') },
    h('table', { class: 'cmp' }, h('thead', {}, thead), tbody));
  const wrap = h('div', { class: 'cmp-wrap' }, scroller);
  const edge = () => {
    wrap.classList.toggle('more-right', scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 4);
    wrap.classList.toggle('more-left', scroller.scrollLeft > 4);
  };
  scroller.addEventListener('scroll', edge, { passive: true });
  requestAnimationFrame(edge);
  return [wrap,
    h('p', { class: 'cmp-legend' }, h('span', { class: 'est-dot', 'aria-hidden': 'true' }), ` ${C('legend')}`),
    h('p', { class: 'cmp-legend', text: t(cfg, 'price.disclaimer') })];
}

// ---------- Resumen ----------

let summary: Modal | null = null;
export function openSummary(cfg: KzConfig, state: State, actions: { onQuote(o: HTMLElement): void; onShare(o: HTMLElement): void }, opener: HTMLElement, toast: (msg: string) => void) {
  if (!summary) {
    summary = createModal({ id: 'summary-modal', title: t(cfg, 'summary.heading'), closeLabel: t(cfg, 'summary.close'), cls: 'wide-sm' });
    const copy = h('button', { type: 'button', class: 'btn btn-ghost', id: 'summary-copy', text: t(cfg, 'summary.copy') }) as HTMLButtonElement;
    const share = h('button', { type: 'button', class: 'btn btn-ghost', id: 'summary-share', text: t(cfg, 'summary.share') }) as HTMLButtonElement;
    const quote = h('button', { type: 'button', class: 'btn btn-primary', id: 'summary-quote', text: t(cfg, 'quote.button') }) as HTMLButtonElement;
    copy.addEventListener('click', async () => {
      const { sel, price } = state();
      await copyText(summaryText(cfg, buildSummary(cfg, sel, price), price));
      toast(t(cfg, 'summary.copied'));
    });
    share.addEventListener('click', () => { summary!.close(); actions.onShare(opener); });
    quote.addEventListener('click', () => { summary!.close(); actions.onQuote(opener); });
    summary.foot.append(copy, share, quote);
  }
  const { sel, price } = state();
  const items = buildSummary(cfg, sel, price);
  const dl = h('dl', { class: 'sum-dl' });
  // Las opciones van agrupadas por paso en el desglose (groupedPriceLines), no como fila del resumen.
  for (const i of items.filter((x) => x.key !== 'total' && x.key !== 'options')) dl.append(h('dt', { text: i.label }), h('dd', { text: i.value, 'data-key': i.key }));
  const ul = groupedPriceLines(cfg, price);
  summary.body.replaceChildren(
    h('div', { class: 'sum-grid' },
      h('div', {}, dl),
      h('div', { class: 'sum-price' },
        h('h3', { text: t(cfg, 'summary.breakdown') }), ul,
        h('div', { class: 'price-total-row' }, h('span', { text: t(cfg, 'price.total_label') }), h('b', { class: 'amt', text: money(cfg, price.total) })),
        h('p', { class: 'disclaimer', text: t(cfg, 'price.disclaimer') }),
        h('p', { class: 'terms', text: t(cfg, 'price.terms') }))));
  summary.open(opener);
}

// ---------- Compartir ----------

let share: Modal | null = null;
export function openShare(cfg: KzConfig, url: string, opener: HTMLElement, toast: (msg: string) => void) {
  if (!share) {
    share = createModal({ id: 'share-modal', title: t(cfg, 'share.title'), intro: t(cfg, 'share.intro'), closeLabel: t(cfg, 'share.close') });
    const input = h('input', { type: 'text', id: 'share-url', readonly: true, 'aria-label': t(cfg, 'share.link_label') }) as HTMLInputElement;
    const copy = h('button', { type: 'button', class: 'btn btn-primary', id: 'share-copy', text: t(cfg, 'share.copy') }) as HTMLButtonElement;
    copy.addEventListener('click', async () => {
      await copyText(input.value);
      toast(t(cfg, 'share.copied'));
    });
    input.addEventListener('focus', () => input.select());
    share.body.append(h('div', { class: 'share-row' }, input, copy));
  }
  share.body.querySelector<HTMLInputElement>('#share-url')!.value = url;
  share.open(opener);
}

// ---------- Créditos ----------

let credits: Modal | null = null;
export function openCredits(cfg: KzConfig, opener: HTMLElement) {
  if (!credits) {
    credits = createModal({ id: 'credits-modal', title: t(cfg, 'credits.title'), intro: t(cfg, 'credits.intro'), closeLabel: t(cfg, 'credits.close') });
    const ul = h('ul', { class: 'credits-list' });
    for (const k of Object.keys((cfg.ui.credits as Record<string, Record<string, string>>).items)) ul.append(h('li', { text: t(cfg, `credits.items.${k}`) }));
    credits.body.append(ul);
  }
  credits.open(opener);
}
