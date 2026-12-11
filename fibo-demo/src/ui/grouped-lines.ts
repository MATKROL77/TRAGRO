// Desglose de precio agrupado por paso (mismo criterio que el email): base/Inliner, luego cada paso
// con sus opciones elegidas, subtotal y los incluidos colapsados en una línea.
import type { FiboConfig } from '../config/types';
import type { PriceResult } from '../core/price';
import { extrasCount, extrasLabel, groupOptions, includedLine } from '../core/summary';
import { money } from '../core/text';
import { h } from './dom';

export function groupedPriceLines(cfg: FiboConfig, price: PriceResult): HTMLElement {
  const ul = h('ul', { class: 'price-lines grouped' });
  for (const l of price.lines.filter((x) => x.kind === 'base' || x.kind === 'inliner')) {
    ul.append(h('li', { class: l.kind }, h('span', { text: l.label }), h('span', { class: 'amt', text: money(cfg, l.amount) })));
  }
  for (const g of groupOptions(cfg, price)) {
    const meta = g.lines.length ? `${extrasLabel(cfg, extrasCount(g))} · ${money(cfg, g.subtotal)}` : extrasLabel(cfg, 0);
    ul.append(h('li', { class: 'grp-head', 'data-group': g.id }, h('span', { text: g.label }), h('span', { class: 'amt', text: meta })));
    for (const l of g.lines) {
      const li = h('li', { class: 'option' }, h('span', { text: l.label }), h('span', { class: 'amt', text: money(cfg, l.amount) }));
      if (l.detail) li.append(h('span', { class: 'detail', text: l.detail }));
      ul.append(li);
    }
    const inc = includedLine(cfg, g);
    if (inc) ul.append(h('li', { class: 'inc' }, h('span', { class: 'inc-list', text: inc })));
  }
  return ul;
}
