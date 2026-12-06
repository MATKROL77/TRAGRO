// Caja de precio: desglose en vivo, total, disclaimer y botón de cotización.
import type { FiboConfig } from '../config/types';
import type { PriceLine, PriceResult } from '../core/price';
import { money, t } from '../core/text';
import { h } from './dom';

export interface PriceView {
  update(price: PriceResult): void;
  quoteButton: HTMLButtonElement;
}

export function mountPrice(root: HTMLElement, cfg: FiboConfig, live: HTMLElement): PriceView {
  const total = h('output', { class: 'price-total', id: 'price-total', 'aria-labelledby': 'price-heading' });
  const toggle = h('button', { type: 'button', class: 'price-toggle', 'aria-expanded': 'false', 'aria-controls': 'price-lines', text: t(cfg, 'price.show_details') });
  const lines = h('ul', { class: 'price-lines', id: 'price-lines' });
  const totalRow = h('div', { class: 'price-total-row' }, h('span', { text: t(cfg, 'price.total') }), h('span', { class: 'amt', id: 'price-total-line' }));
  const quoteButton = h('button', { type: 'button', class: 'btn btn-primary', id: 'quote-button', text: t(cfg, 'quote.button') });
  root.replaceChildren(
    h('div', { class: 'price-head' },
      h('h2', { id: 'price-heading', text: t(cfg, 'price.heading') }),
      toggle,
      total),
    lines,
    totalRow,
    h('p', { class: 'disclaimer', id: 'price-disclaimer', text: t(cfg, 'price.disclaimer') }),
    h('p', { class: 'terms', text: t(cfg, 'price.terms') }),
    quoteButton,
  );
  toggle.addEventListener('click', () => {
    const open = !root.classList.contains('is-open');
    root.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = t(cfg, open ? 'price.hide_details' : 'price.show_details');
    syncBarHeight();
  });

  const syncBarHeight = () => document.documentElement.style.setProperty('--pricebar-h', `${Math.ceil(root.getBoundingClientRect().height)}px`);
  new ResizeObserver(syncBarHeight).observe(root);

  let liveTimer = 0;
  let lastTotal: number | null = null;
  let showAll = false;
  const MAX_LINES = 4;
  let last: PriceResult | null = null;
  const render = (price: PriceResult) => {
    const frag = document.createDocumentFragment();
    const priced = price.lines.filter((l) => l.kind !== 'included');
    const base = priced[0];
    const rest = priced.slice(1);
    const visible = showAll ? rest : rest.slice(0, MAX_LINES);
    const lineEl = (l: PriceLine) => {
      const li = h('li', { class: l.kind, 'data-line': l.id }, h('span', { text: l.label }), h('span', { class: 'amt', text: money(cfg, l.amount) }));
      if (l.detail) li.append(h('span', { class: 'detail', text: l.detail }));
      return li;
    };
    frag.append(lineEl(base));
    for (const l of visible) frag.append(lineEl(l));
    if (rest.length > MAX_LINES) {
      const more = h('button', { type: 'button', class: 'more', 'aria-expanded': String(showAll), text: showAll ? t(cfg, 'price.show_less') : t(cfg, 'price.show_all', { count: rest.length }) });
      more.addEventListener('click', () => { showAll = !showAll; if (last) render(last); lines.querySelector<HTMLButtonElement>('button.more')?.focus(); });
      frag.append(h('li', { class: 'more-row' }, more));
    }
    const included = price.lines.filter((l) => l.kind === 'included').map((l) => l.label);
    if (included.length) frag.append(h('li', { class: 'inc', 'data-line': 'included' }, h('span', { class: 'inc-list', text: t(cfg, 'price.included_list', { items: included.join(', ') }) })));
    lines.replaceChildren(frag);
  };
  return {
    quoteButton,
    update(price) {
      last = price;
      render(price);
      const text = money(cfg, price.total);
      total.textContent = text;
      totalRow.lastElementChild!.textContent = text;
      if (lastTotal !== null && lastTotal !== price.total) {
        clearTimeout(liveTimer);
        liveTimer = window.setTimeout(() => { live.textContent = t(cfg, 'price.live_region_update', { total: text }); }, 500);
      }
      lastTotal = price.total;
    },
  };
}
