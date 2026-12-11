// Resumen de configuración (lista de definiciones) con "Copy summary".
import type { FiboConfig, Selection } from '../config/types';
import type { PriceResult } from '../core/price';
import { buildSummary, summaryText } from '../core/summary';
import { t } from '../core/text';
import { h } from './dom';

export function mountSummary(root: HTMLElement, cfg: FiboConfig, toast: (msg: string) => void) {
  const dl = h('dl');
  const copy = h('button', { type: 'button', class: 'btn', text: t(cfg, 'summary.copy') });
  root.replaceChildren(h('h2', { id: 'summary-heading', text: t(cfg, 'summary.heading') }), dl, h('p', { class: 'base-note', text: t(cfg, 'price.base_includes') }), copy);
  let text = '';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = h('textarea', { class: 'sr-only' }) as HTMLTextAreaElement;
      ta.value = text;
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    toast(t(cfg, 'summary.copied'));
  });
  return {
    update(sel: Selection, price: PriceResult) {
      const items = buildSummary(cfg, sel, price);
      const frag = document.createDocumentFragment();
      for (const i of items) {
        frag.append(h('dt', { text: i.label, class: i.key === 'total' ? 'total-row' : null }), h('dd', { text: i.value, class: i.key === 'total' ? 'total-row' : null, 'data-key': i.key }));
      }
      dl.replaceChildren(frag);
      text = summaryText(cfg, items, price);
    },
  };
}
