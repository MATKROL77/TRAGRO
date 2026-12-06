// Modales diferidos (chunk aparte): comparar modelos, resumen de configuración y compartir.
import type { FiboConfig, Model, Selection, Status } from '../config/types';
import { fromPrice, type PriceResult } from '../core/price';
import { inlinerNote } from './controls';
import { buildSummary, summaryText } from '../core/summary';
import { money, num, t } from '../core/text';
import { h } from './dom';
import { createModal, copyText, type Modal } from './modal';

type State = () => { sel: Selection; price: PriceResult };

// ---------- Comparar modelos ----------

let compare: Modal | null = null;
export function openCompare(cfg: FiboConfig, state: State, onSelect: (model: string) => void, opener: HTMLElement) {
  if (!compare) compare = createModal({ id: 'compare', title: t(cfg, 'compare.title'), intro: t(cfg, 'compare.intro'), closeLabel: t(cfg, 'compare.close'), cls: 'wide' });
  const m = compare;
  const current = String(state().sel.model);
  const C = (k: string, v?: Record<string, string | number>) => t(cfg, `compare.${k}`, v);
  const inl = cfg.inliner.configs;
  const inlMin = Math.min(...inl.map((c) => c.boxes)), inlMax = Math.max(...inl.map((c) => c.boxes));
  const volMin = Math.min(...inl.map((c) => c.total_m3)), volMax = Math.max(...inl.map((c) => c.total_m3));
  type Cell = { text: string; status?: Status; note?: string };
  const rows: [string, (mo: Model) => Cell][] = [
    ['hoppers', (mo) => ({ text: mo.family === 'FP' ? C('inliner_value', { min: inlMin, max: inlMax }) : C('hoppers_value', { count: mo.aggregate_hoppers.count }), status: mo.aggregate_hoppers.status })],
    ['storage', (mo) => ({ text: mo.family === 'FP' ? C('storage_inliner', { min: num(cfg, volMin), max: num(cfg, volMax) }) : C('storage_value', { value: num(cfg, mo.aggregate_hoppers.count * (mo.aggregate_hoppers.volume_m3 ?? 0), 1) }), status: mo.aggregate_hoppers.status })],
    ['mixer', (mo) => ({ text: C('mixer_value', { value: num(cfg, mo.mixer.gross_l) }), status: mo.mixer.status })],
    ['output', (mo) => ({ text: C('output_value', { min: num(cfg, mo.mixer.output_m3h[0]), max: num(cfg, mo.mixer.output_m3h[1]) }), status: mo.mixer.status })],
    ['dims', (mo) => ({ text: t(cfg, 'summary.dimensions_format', { w: num(cfg, mo.dimensions.working.w), h: num(cfg, mo.dimensions.working.h), l: num(cfg, mo.dimensions.working.l) }), status: mo.dimensions.working.status })],
    ['weight', (mo) => ({ text: C('weight_value', { value: num(cfg, mo.weight_kg.value) }), status: mo.weight_kg.status })],
    ['power', (mo) => ({ text: C('power_value', { value: num(cfg, mo.power.kva) }), status: mo.power.status })],
    ['site', (mo) => ({ text: C('site_value', { w: num(cfg, mo.min_site_m.w), l: num(cfg, mo.min_site_m.l) }), status: mo.min_site_m.status })],
    ['price', (mo) => { const f = fromPrice(cfg, mo.id); return { text: C('from', { price: money(cfg, f.total) }), note: f.inliner ? inlinerNote(cfg, f.inliner) : undefined, status: cfg.pricing.models[mo.id].status }; }],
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
    b.addEventListener('click', () => { onSelect(mo.id); m.close(); });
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
  m.body.replaceChildren(wrap,
    h('p', { class: 'cmp-legend' }, h('span', { class: 'est-dot', 'aria-hidden': 'true' }), ` ${C('legend')}`),
    h('p', { class: 'cmp-legend', text: t(cfg, 'price.disclaimer') }));
  requestAnimationFrame(edge);
  m.open(opener);
}

// ---------- Resumen ----------

let summary: Modal | null = null;
export function openSummary(cfg: FiboConfig, state: State, actions: { onQuote(o: HTMLElement): void; onShare(o: HTMLElement): void }, opener: HTMLElement, toast: (msg: string) => void) {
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
  for (const i of items.filter((x) => x.key !== 'total')) dl.append(h('dt', { text: i.label }), h('dd', { text: i.value, 'data-key': i.key }));
  const ul = h('ul', { class: 'price-lines' });
  for (const l of price.lines.filter((x) => x.kind !== 'included')) {
    const li = h('li', { class: l.kind }, h('span', { text: l.label }), h('span', { class: 'amt', text: money(cfg, l.amount) }));
    if (l.detail) li.append(h('span', { class: 'detail', text: l.detail }));
    ul.append(li);
  }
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
export function openShare(cfg: FiboConfig, url: string, opener: HTMLElement, toast: (msg: string) => void) {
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
export function openCredits(cfg: FiboConfig, opener: HTMLElement) {
  if (!credits) {
    credits = createModal({ id: 'credits-modal', title: t(cfg, 'credits.title'), intro: t(cfg, 'credits.intro'), closeLabel: t(cfg, 'credits.close') });
    const ul = h('ul', { class: 'credits-list' });
    for (const k of ['env', 'models', 'truck', 'tex', 'basis', 'font']) ul.append(h('li', { text: t(cfg, `credits.items.${k}`) }));
    credits.body.append(ul);
  }
  credits.open(opener);
}
