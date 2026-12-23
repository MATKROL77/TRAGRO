// Tarjeta de precio flotante (arriba a la izquierda del visor) + detalle de precio (popover en desktop,
// hoja inferior en celular) + barra fija inferior en celular.
import type { KzConfig, Selection } from '../config/types';
import type { PriceLine, PriceResult } from '../core/price';
import { modelOf, volumeOf } from '../core/rules';
import { money, num, t } from '../core/text';
import { h } from './dom';
import { icon } from './icons';
import { createModal } from './modal';
import { pricesHidden, shownMoney, totalText } from './prices';

export interface PriceCardHandlers {
  onSummary(opener: HTMLElement): void;
  onQuote(opener: HTMLElement): void;
  onBarPrimary(opener: HTMLElement): void;
  onSaveCompare(opener: HTMLElement): void;
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

/** Número animado (550 ms, ease-out cúbico). data-total guarda siempre el valor final. */
function animated(el: HTMLElement, cfg: KzConfig) {
  let shown = 0, raf = 0, first = true;
  return (value: number) => {
    cancelAnimationFrame(raf);
    // Precios ocultos: "Price on request" en lugar del importe (tampoco queda en data-total).
    el.classList.toggle('is-request', pricesHidden());
    if (pricesHidden()) { first = true; el.dataset.total = el.textContent = totalText(cfg, value); return; }
    el.dataset.total = money(cfg, value);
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

export function mountPriceCard(host: HTMLElement, cfg: KzConfig, live: HTMLElement, handlers: PriceCardHandlers) {
  // ---- Tarjeta ----
  // aria-live apagado: el número se anima y no debe leerse a medio camino; el total final se anuncia por #live
  // (y data-total lo tiene desde el primer instante).
  const amount = h('output', { class: 'pcard-amount', id: 'price-total', 'aria-live': 'off', 'aria-describedby': 'price-disclaimer' });
  const collapse = h('button', { type: 'button', class: 'icon-btn pcard-collapse', 'aria-expanded': 'true', 'aria-controls': 'pcard-more', 'aria-label': t(cfg, 'price.collapse') }) as HTMLButtonElement;
  collapse.innerHTML = icon('chevronUp', 18);
  const kpi = (key: string) => {
    const v = h('b', { 'data-kpi': key });
    return { el: h('div', { class: 'kpi' }, h('span', { text: t(cfg, `kpis.${key}`) }), v), v };
  };
  const kPayload = kpi('payload'), kVolume = kpi('volume'), kTractor = kpi('tractor');
  const detailsBtn = h('button', { type: 'button', class: 'link-btn', id: 'price-details-btn', 'aria-haspopup': 'dialog' }) as HTMLButtonElement;
  detailsBtn.innerHTML = `${icon('list', 16)}<span>${t(cfg, 'price.details')}</span>`;
  const saveCmp = h('button', { type: 'button', class: 'link-btn', id: 'save-compare-btn' }) as HTMLButtonElement;
  saveCmp.innerHTML = `${icon('compare', 16)}<span>${t(cfg, 'compare.save')}</span>`;
  saveCmp.addEventListener('click', () => handlers.onSaveCompare(saveCmp));
  const summaryBtn = h('button', { type: 'button', class: 'btn btn-ghost', id: 'summary-button', 'aria-haspopup': 'dialog', text: t(cfg, 'price.summary') }) as HTMLButtonElement;
  const quoteButton = h('button', { type: 'button', class: 'btn btn-primary', id: 'quote-button', 'aria-haspopup': 'dialog', text: t(cfg, 'quote.button') }) as HTMLButtonElement;
  // Arriba va el modelo elegido; "Indicative price, excl. VAT" queda una sola vez, debajo del importe.
  const heading = h('h2', { class: 'pcard-label', id: 'price-heading' });
  const disclaimer = h('p', { class: 'disclaimer', id: 'price-disclaimer', text: t(cfg, 'price.disclaimer') });
  const card = h('section', { class: 'pcard', id: 'pricebox', 'aria-labelledby': 'price-heading' },
    h('div', { class: 'pcard-top' },
      h('div', {}, heading, amount),
      collapse),
    disclaimer,
    h('div', { class: 'pcard-more', id: 'pcard-more' },
      h('div', { class: 'pcard-kpis' }, kPayload.el, kVolume.el, kTractor.el),
      h('div', { class: 'pcard-links' }, detailsBtn, saveCmp),
      h('div', { class: 'pcard-actions' }, summaryBtn, quoteButton)));
  host.append(card);
  const setOpen = (open: boolean) => {
    collapse.setAttribute('aria-expanded', String(open));
    collapse.setAttribute('aria-label', t(cfg, open ? 'price.collapse' : 'price.expand'));
    collapse.innerHTML = icon(open ? 'chevronUp' : 'chevronDown', 18);
    card.classList.toggle('is-collapsed', !open);
  };
  // Ventanas chicas o bajas: la tarjeta arranca compacta (importe y botones) y deja el visor a la máquina.
  // Sigue al tamaño de la ventana hasta que la persona la pliega o despliega a mano.
  const small = matchMedia('(max-width: 1180px), (max-height: 760px)');
  let manual = false;
  if (small.matches) setOpen(false);
  small.addEventListener('change', () => { if (!manual) setOpen(!small.matches); });
  collapse.addEventListener('click', () => { manual = true; setOpen(collapse.getAttribute('aria-expanded') !== 'true'); });
  summaryBtn.addEventListener('click', () => handlers.onSummary(summaryBtn));
  quoteButton.addEventListener('click', () => handlers.onQuote(quoteButton));

  // ---- Detalle de precio ----
  const details = createModal({ id: 'price-details', title: t(cfg, 'price.details'), closeLabel: t(cfg, 'price.close_details'), cls: 'sheet details' });
  const lines = h('ul', { class: 'price-lines', id: 'price-lines' });
  const totalRow = h('div', { class: 'price-total-row' }, h('span', { text: t(cfg, 'price.total_label') }), h('b', { class: 'amt' }));
  const dDisc = h('p', { class: 'disclaimer', text: t(cfg, 'price.disclaimer') });
  const dTerms = h('p', { class: 'terms', text: t(cfg, 'price.terms') });
  details.body.append(lines, totalRow, dDisc, dTerms,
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
  const barLabel = h('span', { class: 'bar-label' });
  const barDisc = h('span', { class: 'bar-disc', id: 'bar-disclaimer', text: t(cfg, 'price.disclaimer') });
  // El nombre accesible sale de lo que se ve (modelo, importe y nota) más "Price details".
  const barPrice = h('button', { type: 'button', class: 'bar-price', 'aria-haspopup': 'dialog' },
    barLabel, barAmount, barDisc, h('span', { class: 'sr-only', text: t(cfg, 'price.details') })) as HTMLButtonElement;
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
    const li = h('li', { class: l.kind, 'data-line': l.id }, h('span', { text: l.label }), h('span', { class: 'amt', text: shownMoney(cfg, l.amount) }));
    if (l.detail && !pricesHidden()) li.append(h('span', { class: 'detail', text: l.detail }));
    return li;
  };

  return {
    quoteButton,
    summaryButton: summaryBtn,
    /** Texto y acción del botón principal de la barra (Next / Request a quote). */
    setBarPrimary(label: string) { barPrimary.textContent = label; },
    /** notice: aviso de ajuste de reglas; el anuncio del total lo conserva delante (no lo pisa). */
    update(price: PriceResult, sel: Selection, notice = '') {
      const hide = pricesHidden();
      const model = t(cfg, `models.${String(sel.model)}.label`);
      heading.textContent = model;
      barLabel.textContent = model;
      setAmount(price.total);
      setBar(price.total);
      totalRow.lastElementChild!.textContent = totalText(cfg, price.total);
      for (const el of [disclaimer, barDisc, dDisc, dTerms]) el.hidden = hide;
      card.classList.toggle('is-noprice', hide);
      const frag = document.createDocumentFragment();
      for (const l of price.lines.filter((x) => x.kind !== 'included')) frag.append(lineEl(l));
      const included = price.lines.filter((l) => l.kind === 'included').map((l) => l.label);
      if (included.length) frag.append(h('li', { class: 'inc', 'data-line': 'included' }, h('span', { class: 'inc-list', text: t(cfg, 'price.included_list', { items: included.join(', ') }) })));
      lines.replaceChildren(frag);
      const m = modelOf(cfg, sel);
      kPayload.v.textContent = t(cfg, 'kpi_values.payload', { value: num(cfg, m.payload_kg / 1000, 1) });
      kVolume.v.textContent = t(cfg, 'kpi_values.volume', { value: num(cfg, volumeOf(cfg, sel)) });
      kTractor.v.textContent = t(cfg, 'kpi_values.tractor', { min: m.tractor_hp[0], max: m.tractor_hp[1] });
      if (lastTotal !== null && lastTotal !== price.total && !hide) {
        clearTimeout(liveTimer);
        const text = money(cfg, price.total);
        liveTimer = window.setTimeout(() => { live.textContent = `${notice ? `${notice} ` : ''}${t(cfg, 'price.live_region_update', { total: text })}`; }, 500);
      }
      lastTotal = price.total;
    },
  };
}
