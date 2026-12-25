// Modales diferidos (chunk aparte): comparar modelos, resumen de configuración y compartir.
import type { KzConfig, Model, Selection, Status } from '../config/types';
import { fromPrice, type PriceResult } from '../core/price';
import { buildSummary, summaryText } from '../core/summary';
import { len, num, t } from '../core/text';
import { h } from './dom';
import { icon } from './icons';
import { createModal, copyText, type Modal } from './modal';
import { pricesHidden, shownMoney } from './prices';
import { breakdown, keyData, summaryMeta, viewsBlock } from './summary-parts';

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
  ];
  if (!pricesHidden()) rows.push(['price', (mo) => ({ text: C('from', { price: shownMoney(cfg, fromPrice(cfg, mo.id).total) }), status: cfg.pricing.models[mo.id].status })]);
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
    // el nombre accesible incluye lo que se ve ("Current" en la columna del modelo elegido)
    b.setAttribute('aria-label', mo.id === current ? `${C('current')}: ${t(cfg, `models.${mo.id}.label`)}` : `${C('select')}: ${t(cfg, `models.${mo.id}.label`)}`);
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
    h('p', { class: 'cmp-legend', text: t(cfg, pricesHidden() ? 'price.hidden_note' : 'price.disclaimer') })];
}

// ---------- Resumen ----------

export interface SummaryActions {
  onQuote(o: HTMLElement): void;
  onShare(o: HTMLElement): void;
  onPdf(): void | Promise<void>;
  onVideo(opener: HTMLElement): void;
  /** Tres vistas del armado (data URLs) o [] sin 3D. */
  views(): Promise<string[]>;
  number(): string;
  date(): string;
  /** Link de la configuración (va en el texto de "Copy summary"). */
  url(): string;
}

let summary: Modal | null = null;
let summaryRun = 0;
export function openSummary(cfg: KzConfig, state: State, actions: SummaryActions, opener: HTMLElement, toast: (msg: string) => void) {
  if (!summary) {
    summary = createModal({ id: 'summary-modal', title: t(cfg, 'summary.heading'), closeLabel: t(cfg, 'summary.close'), cls: 'wide-sm summary-modal' });
    const copy = h('button', { type: 'button', class: 'btn btn-ghost', id: 'summary-copy', text: t(cfg, 'summary.copy') }) as HTMLButtonElement;
    const share = h('button', { type: 'button', class: 'btn btn-ghost', id: 'summary-share', text: t(cfg, 'summary.share') }) as HTMLButtonElement;
    const pdf = h('button', { type: 'button', class: 'btn btn-ghost', id: 'summary-pdf' }) as HTMLButtonElement;
    pdf.innerHTML = `${icon('download', 18)}<span>${t(cfg, 'summary.download_pdf')}</span>`;
    const quote = h('button', { type: 'button', class: 'btn btn-primary', id: 'summary-quote', text: t(cfg, 'quote.button') }) as HTMLButtonElement;
    copy.addEventListener('click', async () => {
      const { sel, price } = state();
      const ok = await copyText(summaryText(cfg, buildSummary(cfg, sel, price), price, { number: actions.number(), date: actions.date(), hidePrices: pricesHidden(), url: actions.url() }));
      toast(t(cfg, ok ? 'summary.copied' : 'summary.copy_failed'));
    });
    share.addEventListener('click', () => { summary!.close(); actions.onShare(opener); });
    pdf.addEventListener('click', () => void actions.onPdf());
    const video = h('button', { type: 'button', class: 'btn btn-ghost', id: 'summary-video' }) as HTMLButtonElement;
    video.innerHTML = `${icon('film', 18)}<span>${t(cfg, 'video.button')}</span>`;
    video.addEventListener('click', () => { summary!.close(); actions.onVideo(opener); });
    quote.addEventListener('click', () => { summary!.close(); actions.onQuote(opener); });
    summary.foot.append(copy, share, pdf, video, quote);
  }
  const { sel, price } = state();
  const views = viewsBlock(cfg);
  views.setModel(t(cfg, `models.${String(sel.model)}.label`));
  views.set(null);
  const run = ++summaryRun;
  void actions.views().then((urls) => { if (run === summaryRun) views.set(urls); });
  // Izquierda: número, fecha y vistas. Derecha: datos clave y desglose agrupado (con "Included: …" por grupo).
  summary.body.replaceChildren(
    h('div', { class: 'sum-grid' },
      h('div', { class: 'sum-left' }, summaryMeta(cfg, actions.number(), actions.date()), views.el,
        h('p', { class: 'terms', text: t(cfg, 'app.demo_note') })),
      h('div', { class: 'sum-right' },
        h('h3', { class: 'sum-sub', text: t(cfg, 'summary.key_data') }), keyData(cfg, sel, price),
        breakdown(cfg, price, sel),
        h('p', { class: 'terms', text: t(cfg, 'price.base_includes') }))));
  summary.open(opener);
}

// ---------- Compartir ----------

let share: Modal | null = null;
let shareData = { url: '', number: '', model: '' };
export function openShare(cfg: KzConfig, data: { url: string; number: string; model: string }, opener: HTMLElement, toast: (msg: string) => void) {
  shareData = data;
  if (!share) {
    share = createModal({ id: 'share-modal', title: t(cfg, 'share.title'), intro: t(cfg, 'share.intro'), closeLabel: t(cfg, 'share.close') });
    const input = h('input', { type: 'text', id: 'share-url', readonly: true, 'aria-label': t(cfg, 'share.link_label') }) as HTMLInputElement;
    const copy = h('button', { type: 'button', class: 'btn btn-primary', id: 'share-copy', text: t(cfg, 'share.copy') }) as HTMLButtonElement;
    copy.addEventListener('click', async () => {
      // Solo se confirma lo que el navegador copió de verdad; si no, el link queda seleccionado para copiarlo a mano.
      const ok = await copyText(input.value);
      if (!ok) { input.focus(); input.select(); }
      toast(t(cfg, ok ? 'share.copied' : 'share.copy_failed'));
    });
    input.addEventListener('focus', () => input.select());
    // "Send by email": mailto con asunto y cuerpo (link + número). Es un enlace: lo abre el programa de correo del usuario.
    const mail = h('a', { class: 'btn btn-ghost', id: 'share-email', href: 'mailto:' }) as HTMLAnchorElement;
    mail.innerHTML = `${icon('mail', 18)}<span>${t(cfg, 'share.email')}</span>`;
    const more = h('div', { class: 'share-more' }, mail);
    // "Share…": hoja nativa del sistema, solo donde existe.
    if (typeof navigator.share === 'function') {
      const native = h('button', { type: 'button', class: 'btn btn-ghost', id: 'share-native' }) as HTMLButtonElement;
      native.innerHTML = `${icon('share', 18)}<span>${t(cfg, 'share.native')}</span>`;
      native.addEventListener('click', () => {
        const v = { model: shareData.model, number: shareData.number, url: shareData.url };
        void navigator.share({ title: t(cfg, 'share.email_subject', v), text: t(cfg, 'share.native_text', v), url: shareData.url }).catch(() => undefined);
      });
      more.append(native);
    }
    share.body.append(
      h('p', { class: 'share-number' }, h('span', { text: `${t(cfg, 'share.number')} ` }), h('b', { id: 'share-number' })),
      h('div', { class: 'share-row' }, input, copy), more);
  }
  const v = { model: data.model, number: data.number, url: data.url };
  share.body.querySelector<HTMLInputElement>('#share-url')!.value = data.url;
  share.body.querySelector<HTMLElement>('#share-number')!.textContent = data.number;
  share.body.querySelector<HTMLAnchorElement>('#share-email')!.href =
    `mailto:?subject=${encodeURIComponent(t(cfg, 'share.email_subject', v))}&body=${encodeURIComponent(t(cfg, 'share.email_body', v))}`;
  share.open(opener);
}

// ---------- Atajos de teclado ----------

let shortcuts: Modal | null = null;
export function openShortcuts(cfg: KzConfig, opener: HTMLElement) {
  if (!shortcuts) {
    shortcuts = createModal({ id: 'shortcuts-modal', title: t(cfg, 'shortcuts.title'), intro: t(cfg, 'shortcuts.intro'), closeLabel: t(cfg, 'shortcuts.close') });
    const dl = h('dl', { class: 'keys-list' });
    const count = Math.min(9, cfg.cameras.length);
    for (const k of Object.keys((cfg.ui.shortcuts as Record<string, Record<string, string>>).items)) {
      const dt = h('dt');
      // "A / Space" → dos teclas; "1 – 5" → rango
      for (const part of t(cfg, `shortcuts.keys.${k}`, { count }).split(/( \/ | – )/)) dt.append(/^ . $/.test(part) ? h('span', { class: 'keys-sep', text: part.trim() }) : h('kbd', { text: part }));
      dl.append(h('div', {}, dt, h('dd', { text: t(cfg, `shortcuts.items.${k}`) })));
    }
    shortcuts.body.append(dl);
  }
  shortcuts.open(opener);
}

// ---------- Privacidad ----------

let privacy: Modal | null = null;
export function openPrivacy(cfg: KzConfig, opener: HTMLElement) {
  if (!privacy) {
    privacy = createModal({ id: 'privacy-modal', title: t(cfg, 'privacy.title'), intro: t(cfg, 'privacy.intro'), closeLabel: t(cfg, 'privacy.close') });
    const ul = h('ul', { class: 'credits-list' });
    for (const k of Object.keys((cfg.ui.privacy as Record<string, Record<string, string>>).items)) ul.append(h('li', { text: t(cfg, `privacy.items.${k}`) }));
    privacy.body.append(ul);
  }
  privacy.open(opener);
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
