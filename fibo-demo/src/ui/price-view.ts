// Caja de precio: desglose en vivo, total, disclaimer y botón de cotización.
import type { FiboConfig } from '../config/types';
import type { PriceResult } from '../core/price';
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
  return {
    quoteButton,
    update(price) {
      const frag = document.createDocumentFragment();
      for (const l of price.lines) {
        const li = h('li', { class: l.kind === 'included' ? 'inc' : l.kind, 'data-line': l.id },
          h('span', { text: l.label }),
          h('span', { class: 'amt', text: l.kind === 'included' ? t(cfg, 'price.included') : money(cfg, l.amount) }));
        if (l.detail) li.append(h('span', { class: 'detail', text: l.detail }));
        if (l.kind === 'base') li.append(h('span', { class: 'base-note', text: t(cfg, 'price.base_includes') }));
        frag.append(li);
      }
      lines.replaceChildren(frag);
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
