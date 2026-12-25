// Resumen del último paso, "para llevarse": número de configuración, fecha, tres vistas del armado,
// datos clave, desglose agrupado con "Included: …" por grupo y total, "Download PDF" y "Copy summary".
import type { KzConfig, Selection } from '../config/types';
import type { PriceResult } from '../core/price';
import { buildSummary, summaryText } from '../core/summary';
import { t } from '../core/text';
import { h } from './dom';
import { icon } from './icons';
import { copyText } from './modal';
import { pricesHidden } from './prices';
import { breakdown, keyData, summaryMeta, viewsBlock } from './summary-parts';

export function mountSummary(root: HTMLElement, cfg: KzConfig, toast: (msg: string) => void, handlers: { onPdf(): void; onVideo(opener: HTMLElement): void }) {
  const meta = h('div', { class: 'sum-meta-slot' });
  const views = viewsBlock(cfg);
  const data = h('div', { class: 'sum-data-slot' });
  const price = h('div', { class: 'sum-price-slot' });
  const pdf = h('button', { type: 'button', class: 'btn btn-primary', id: 'step-pdf' }) as HTMLButtonElement;
  pdf.innerHTML = `${icon('download', 18)}<span>${t(cfg, 'summary.download_pdf')}</span>`;
  const video = h('button', { type: 'button', class: 'btn btn-ghost', id: 'step-video', 'aria-haspopup': 'dialog' }) as HTMLButtonElement;
  video.innerHTML = `${icon('film', 18)}<span>${t(cfg, 'video.button')}</span>`;
  video.addEventListener('click', () => handlers.onVideo(video));
  const copy = h('button', { type: 'button', class: 'btn btn-ghost', id: 'step-copy', text: t(cfg, 'summary.copy') }) as HTMLButtonElement;
  root.replaceChildren(
    h('h2', { id: 'summary-heading', text: t(cfg, 'summary.heading') }),
    meta, views.el,
    h('h3', { class: 'sum-sub', text: t(cfg, 'summary.key_data') }), data,
    price,
    h('p', { class: 'base-note', text: t(cfg, 'price.base_includes') }),
    h('p', { class: 'base-note', text: t(cfg, 'app.demo_note') }),
    h('div', { class: 'sum-actions' }, pdf, video, copy));
  let text = '';
  pdf.addEventListener('click', () => handlers.onPdf());
  copy.addEventListener('click', async () => {
    await copyText(text);
    toast(t(cfg, 'summary.copied'));
  });
  return {
    update(sel: Selection, p: PriceResult, number: string, date: string, url: string) {
      meta.replaceChildren(summaryMeta(cfg, number, date));
      views.setModel(t(cfg, `models.${String(sel.model)}.label`));
      data.replaceChildren(keyData(cfg, sel, p));
      price.replaceChildren(breakdown(cfg, p, sel));
      text = summaryText(cfg, buildSummary(cfg, sel, p), p, { number, date, hidePrices: pricesHidden(), url });
    },
    /** null: dibujando · []: sin 3D · [...]: data URLs en el orden overview, side, rear. */
    setViews(urls: string[] | null) { views.set(urls); },
  };
}
