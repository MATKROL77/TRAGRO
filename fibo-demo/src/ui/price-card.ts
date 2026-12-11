// Tarjeta de precio flotante (arriba a la izquierda del visor) + detalle de precio (popover en desktop,
// hoja inferior en celular) + barra fija inferior en celular.
import type { FiboConfig, Selection } from '../config/types';
import type { PriceLine, PriceResult } from '../core/price';
import { inlinerOf, modelOf } from '../core/rules';
import { money, num, t } from '../core/text';
import { h } from './dom';
import { icon } from './icons';
import { createModal } from './modal';

export interface PriceCardHandlers {
  onSummary(opener: HTMLElement): void;
  onQuote(opener: HTMLElement): void;
  onBarPrimary(opener: HTMLElement): void;
  onSaveCompare(opener: HTMLElement): void;
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

/** Número animado (550 ms, ease-out cúbico). data-total guarda siempre el valor final. */
function animated(el: HTMLElement, cfg: FiboConfig) {
  let shown = 0, raf = 0, first = true;
  return (value: number) => {
    el.dataset.total = money(cfg, value);
    cancelAnimationFrame(raf);
    if (first || reduced.matches) { first = false; shown = value; el.textContent = money(cfg, value); return; }
    const from = shown, start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 550);
      shown = from + (value - from) * (1 - (1 - k) ** 3);
      el.textContent = money(cfg, Math.round(shown));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
}

export function storageM3(cfg: FiboConfig, sel: Selection): number {
  const inl = inlinerOf(cfg, sel);
  if (inl) return inl.total_m3;
  const m = modelOf(cfg, sel);
  const vol = sel.hopper_extended_sides === true ? m.aggregate_hoppers.extended_volume_m3 : m.aggregate_hoppers.volume_m3;
  return m.aggregate_hoppers.count * (vol ?? 0);
}

export function mountPriceCard(host: HTMLElement, cfg: FiboConfig, live: HTMLElement, handlers: PriceCardHandlers) {
  // ---- Tarjeta ----
  const amount = h('output', { class: 'pcard-amount', id: 'price-total', 'aria-describedby': 'price-disclaimer' });
  const collapse = h('button', { type: 'button', class: 'icon-btn pcard-collapse', 'aria-expanded': 'true', 'aria-controls': 'pcard-more', 'aria-label': t(cfg, 'price.collapse') }) as HTMLButtonElement;
  collapse.innerHTML = icon('chevronUp', 18);
  const kpi = (key: string) => {
    const v = h('b', { 'data-kpi': key });
    return { el: h('div', { class: 'kpi' }, h('span', { text: t(cfg, `kpis.${key}`) }), v), v };
  };
  const kMixer = kpi('mixer'), kOut = kpi('output'), kStore = kpi('storage');
  const detailsBtn = h('button', { type: 'button', class: 'link-btn', id: 'price-details-btn', 'aria-haspopup': 'dialog' }) as HTMLButtonElement;
  detailsBtn.innerHTML = `${icon('list', 16)}<span>${t(cfg, 'price.details')}</span>`;
  const saveCmp = h('button', { type: 'button', class: 'link-btn', id: 'save-compare-btn' }) as HTMLButtonElement;
  saveCmp.innerHTML = `${icon('compare', 16)}<span>${t(cfg, 'compare.save')}</span>`;
  saveCmp.addEventListener('click', () => handlers.onSaveCompare(saveCmp));
  const summaryBtn = h('button', { type: 'button', class: 'btn btn-ghost', id: 'summary-button', 'aria-haspopup': 'dialog', text: t(cfg, 'price.summary') }) as HTMLButtonElement;
  const quoteButton = h('button', { type: 'button', class: 'btn btn-primary', id: 'quote-button', 'aria-haspopup': 'dialog', text: t(cfg, 'quote.button') }) as HTMLButtonElement;
  const card = h('section', { class: 'pcard', id: 'pricebox', 'aria-labelledby': 'price-heading' },
    h('div', { class: 'pcard-top' },
      h('div', {}, h('h2', { class: 'pcard-label', id: 'price-heading', text: t(cfg, 'price.indicative') }), amount),
      collapse),
    h('p', { class: 'disclaimer', id: 'price-disclaimer', text: t(cfg, 'price.disclaimer') }),
    h('div', { class: 'pcard-more', id: 'pcard-more' },
      h('div', { class: 'pcard-kpis' }, kMixer.el, kOut.el, kStore.el),
      h('div', { class: 'pcard-links' }, detailsBtn, saveCmp),
      h('div', { class: 'pcard-actions' }, summaryBtn, quoteButton)));
  host.append(card);
  collapse.addEventListener('click', () => {
    const open = collapse.getAttribute('aria-expanded') !== 'true';
    collapse.setAttribute('aria-expanded', String(open));
    collapse.setAttribute('aria-label', t(cfg, open ? 'price.collapse' : 'price.expand'));
    collapse.innerHTML = icon(open ? 'chevronUp' : 'chevronDown', 18);
    card.classList.toggle('is-collapsed', !open);
  });
  summaryBtn.addEventListener('click', () => handlers.onSummary(summaryBtn));
  quoteButton.addEventListener('click', () => handlers.onQuote(quoteButton));

  // ---- Detalle de precio ----
  const details = createModal({ id: 'price-details', title: t(cfg, 'price.details'), closeLabel: t(cfg, 'price.close_details'), cls: 'sheet details' });
  const lines = h('ul', { class: 'price-lines', id: 'price-lines' });
  const totalRow = h('div', { class: 'price-total-row' }, h('span', { text: t(cfg, 'price.total_label') }), h('b', { class: 'amt' }));
  details.body.append(lines, totalRow,
    h('p', { class: 'disclaimer', text: t(cfg, 'price.disclaimer') }),
    h('p', { class: 'terms', text: t(cfg, 'price.terms') }),
    h('p', { class: 'terms', text: t(cfg, 'price.base_includes') }));
  const dSummary = h('button', { type: 'button', class: 'btn btn-ghost', id: 'details-summary', text: t(cfg, 'price.summary') }) as HTMLButtonElement;
  const dQuote = h('button', { type: 'button', class: 'btn btn-primary', id: 'details-quote', text: t(cfg, 'quote.button') }) as HTMLButtonElement;
  const dSave = h('button', { type: 'button', class: 'link-btn', id: 'details-save-compare' }) as HTMLButtonElement;
  dSave.innerHTML = `${icon('compare', 16)}<span>${t(cfg, 'compare.save')}</span>`;
  dSave.addEventListener('click', () => { details.close(); handlers.onSaveCompare(detailsOpener); });
  details.foot.append(dSave, dSummary, dQuote);
  // El foco vuelve al botón que abrió la hoja (tarjeta o barra) al cerrar el siguiente diálogo.
  let detailsOpener: HTMLElement = detailsBtn;
  dSummary.addEventListener('click', () => { details.close(); handlers.onSummary(detailsOpener); });
  dQuote.addEventListener('click', () => { details.close(); handlers.onQuote(detailsOpener); });
  detailsBtn.addEventListener('click', () => { detailsOpener = detailsBtn; details.open(detailsBtn); });

  // ---- Barra inferior (celular) ----
  const barAmount = h('span', { class: 'bar-amount', id: 'bar-total' });
  const barPrice = h('button', { type: 'button', class: 'bar-price', 'aria-haspopup': 'dialog', 'aria-label': t(cfg, 'price.details') },
    h('span', { class: 'bar-label', text: t(cfg, 'price.indicative') }), barAmount,
    h('span', { class: 'bar-disc', id: 'bar-disclaimer', text: t(cfg, 'price.disclaimer') })) as HTMLButtonElement;
  const barPrimary = h('button', { type: 'button', class: 'btn btn-primary', id: 'bar-primary' }) as HTMLButtonElement;
  const bar = h('div', { class: 'mbar', id: 'mbar' }, barPrice, barPrimary);
  document.body.append(bar);
  barPrice.addEventListener('click', () => { detailsOpener = barPrice; details.open(barPrice); });
  barPrimary.addEventListener('click', () => handlers.onBarPrimary(barPrimary));
  const syncBar = () => document.documentElement.style.setProperty('--mbar-h', `${Math.ceil(bar.getBoundingClientRect().height)}px`);
  new ResizeObserver(syncBar).observe(bar);

  const setAmount = animated(amount, cfg);
  const setBar = animated(barAmount, cfg);
  let liveTimer = 0;
  let lastTotal: number | null = null;

  const lineEl = (l: PriceLine) => {
    const li = h('li', { class: l.kind, 'data-line': l.id }, h('span', { text: l.label }), h('span', { class: 'amt', text: money(cfg, l.amount) }));
    if (l.detail) li.append(h('span', { class: 'detail', text: l.detail }));
    return li;
  };

  return {
    quoteButton,
    summaryButton: summaryBtn,
    /** Texto y acción del botón principal de la barra (Next / Request a quote). */
    setBarPrimary(label: string) { barPrimary.textContent = label; },
    /** notice: aviso de ajuste de reglas; el anuncio del total lo conserva delante (no lo pisa). */
    update(price: PriceResult, sel: Selection, notice = '') {
      setAmount(price.total);
      setBar(price.total);
      totalRow.lastElementChild!.textContent = money(cfg, price.total);
      const frag = document.createDocumentFragment();
      for (const l of price.lines.filter((x) => x.kind !== 'included')) frag.append(lineEl(l));
      const included = price.lines.filter((l) => l.kind === 'included').map((l) => l.label);
      if (included.length) frag.append(h('li', { class: 'inc', 'data-line': 'included' }, h('span', { class: 'inc-list', text: t(cfg, 'price.included_list', { items: included.join(', ') }) })));
      lines.replaceChildren(frag);
      const m = modelOf(cfg, sel);
      kMixer.v.textContent = `${num(cfg, m.mixer.gross_l)} ${t(cfg, 'units.l')}`;
      kOut.v.textContent = `${num(cfg, m.mixer.output_m3h[0])}–${num(cfg, m.mixer.output_m3h[1])} ${t(cfg, 'units.m3h')}`;
      kStore.v.textContent = `${num(cfg, storageM3(cfg, sel), 1)} ${t(cfg, 'units.m3')}`;
      if (lastTotal !== null && lastTotal !== price.total) {
        clearTimeout(liveTimer);
        const text = money(cfg, price.total);
        liveTimer = window.setTimeout(() => { live.textContent = `${notice ? `${notice} ` : ''}${t(cfg, 'price.live_region_update', { total: text })}`; }, 500);
      }
      lastTotal = price.total;
    },
  };
}
