// Diálogo "Order" (chunk diferido: se carga al abrirlo). Formulario → panel de confirmación con la referencia.
// Errores distintos según lo que contesta el Worker: límite de pedidos (429), validación por campo (400),
// servidor (5xx) y sin conexión.
import type { KzConfig, Selection } from '../config/types';
import type { PriceResult } from '../core/price';
import { EMAIL_RE } from '../core/contact';
import { money, t } from '../core/text';
import { h } from './dom';
import { groupedPriceLines } from './grouped-lines';
import { CHECK_SVG, icon } from './icons';
import { copyText } from './modal';
import { pricesHidden, totalText } from './prices';

type FieldKey = 'name' | 'company' | 'email' | 'phone' | 'country' | 'message';
// Obligatorios: nombre y email. Empresa, teléfono, país y mensaje son opcionales.
const REQUIRED: FieldKey[] = ['name', 'email'];
const KEYS: FieldKey[] = ['name', 'company', 'email', 'phone', 'country', 'message'];
/** Sin respuesta del servidor en este tiempo, se corta la espera con un mensaje (no queda en "Sending…"). */
const SEND_TIMEOUT_MS = 20000;

export interface QuoteExtras {
  /** Número de configuración (KZ-…) que acompaña al pedido. */
  number: string;
  /** "Download PDF" de la configuración enviada. */
  onPdf(): void | Promise<void>;
}

interface Ui {
  dialog: HTMLDialogElement;
  form: HTMLFormElement;
  done: HTMLElement;
  reset(): void;
  /** En celular la lista del pedido va plegada arriba del formulario; en escritorio está siempre a la vista. */
  setReviewOpen(open: boolean): void;
}

let ui: Ui | null = null;
let returnTo: HTMLElement | null = null;
let extras: QuoteExtras = { number: '', onPdf: () => undefined };

export function openQuote(cfg: KzConfig, state: () => { sel: Selection; price: PriceResult }, opener: HTMLElement, more: QuoteExtras): HTMLDialogElement {
  returnTo = opener;
  extras = more;
  if (!ui) ui = build(cfg, state);
  const { sel, price } = state();
  // "Your configuration": modelo, número y (si no están ocultos) total y nota de precio indicativo.
  const parts = [t(cfg, `models.${String(sel.model)}.label`), `${t(cfg, 'quote.number')} ${more.number}`];
  if (!pricesHidden()) parts.push(`${t(cfg, 'price.total')} ${money(cfg, price.total)}`, t(cfg, 'price.disclaimer'));
  ui.dialog.querySelector<HTMLElement>('.quote-summary')!.replaceChildren(h('b', { text: `${t(cfg, 'quote.summary_heading')}: ` }), parts.join(' · '));
  // Lista completa de lo que se pide (base, unidad trasera, extras por grupo, incluidos de serie) con su total.
  const hide = pricesHidden();
  ui.dialog.querySelector<HTMLElement>('.qr-body')!.replaceChildren(
    groupedPriceLines(cfg, price, sel),
    h('div', { class: 'price-total-row' }, h('span', { text: t(cfg, 'price.total_label') }), h('b', { class: 'amt', 'data-key': 'total', text: totalText(cfg, price.total) })),
    h('p', { class: hide ? 'terms' : 'disclaimer', text: t(cfg, hide ? 'price.hidden_note' : 'price.disclaimer') }),
    h('p', { class: 'terms', text: t(cfg, 'price.base_includes') }));
  ui.setReviewOpen(false);
  if (ui.form.dataset.sent === 'true') ui.reset();
  ui.dialog.showModal();
  ui.dialog.querySelector<HTMLInputElement>('#q-name')?.focus();
  return ui.dialog;
}

function build(cfg: KzConfig, state: () => { sel: Selection; price: PriceResult }): Ui {
  const Q = (k: string, v?: Record<string, string | number>) => t(cfg, `quote.${k}`, v);
  const field = (key: FieldKey, type: string, autocomplete: string) => {
    const id = `q-${key}`;
    const required = REQUIRED.includes(key);
    const input = (key === 'message'
      ? h('textarea', { id, name: key, rows: 3, maxlength: 2000 })
      : h('input', { id, name: key, type, autocomplete, required, maxlength: key === 'phone' ? 40 : 200, 'aria-required': required ? 'true' : null })) as HTMLInputElement;
    const err = h('p', { class: 'field-error', id: `${id}-err`, hidden: true });
    return h('div', { class: 'field' }, h('label', { for: id, text: Q(`fields.${key}`) }), input, err);
  };
  // Consentimiento: casilla nativa oculta + el mismo tilde propio de las filas sí/no (objetivo ≥ 44 px, texto en la misma línea).
  const consent = h('input', { type: 'checkbox', id: 'q-consent', name: 'consent', class: 'vh', required: true, 'aria-required': 'true' }) as HTMLInputElement;
  const box = h('span', { class: 'check-box', 'aria-hidden': 'true' });
  box.innerHTML = CHECK_SVG;
  const consentErr = h('p', { class: 'field-error', id: 'q-consent-err', hidden: true });
  const status = h('p', { class: 'quote-status', role: 'status', 'aria-live': 'polite' });
  const submit = h('button', { type: 'submit', class: 'btn btn-primary', text: Q('submit') }) as HTMLButtonElement;
  const cancel = h('button', { type: 'button', class: 'btn', value: 'cancel', text: Q('cancel') }) as HTMLButtonElement;
  // Revisión del pedido: la línea de siempre (modelo, número, total) y debajo la lista completa.
  const reviewBody = h('div', { class: 'qr-body', id: 'quote-review-body' });
  const reviewToggle = h('button', { type: 'button', class: 'link-btn qr-toggle', id: 'quote-review-toggle', 'aria-expanded': 'false', 'aria-controls': 'quote-review-body' }) as HTMLButtonElement;
  const review = h('section', { class: 'quote-review is-collapsed', 'aria-label': Q('review_label') }, h('p', { class: 'quote-summary' }), reviewToggle, reviewBody);
  const setReviewOpen = (open: boolean) => {
    review.classList.toggle('is-collapsed', !open);
    reviewToggle.setAttribute('aria-expanded', String(open));
    reviewToggle.innerHTML = `<span>${Q(open ? 'review_hide' : 'review_show')}</span>${icon(open ? 'chevronUp' : 'chevronDown', 16)}`;
  };
  reviewToggle.addEventListener('click', () => setReviewOpen(review.classList.contains('is-collapsed')));
  setReviewOpen(false);
  const form = h('form', { method: 'dialog', novalidate: true, class: 'quote-inner quote-form' },
    h('h2', { id: 'quote-title', text: Q('dialog_title') }),
    h('p', { class: 'quote-intro', text: Q('intro') }),
    review,
    h('div', { class: 'field-row' }, field('name', 'text', 'name'), field('company', 'text', 'organization')),
    h('div', { class: 'field-row' }, field('email', 'email', 'email'), field('phone', 'tel', 'tel')),
    field('country', 'text', 'country-name'),
    field('message', 'text', 'off'),
    h('div', { class: 'hp', 'aria-hidden': 'true' },
      h('label', { for: 'q-website', text: Q('honeypot_label') }),
      h('input', { id: 'q-website', name: 'website', type: 'text', tabindex: -1, autocomplete: 'off' })),
    h('div', { class: 'field' },
      h('label', { class: 'check consent', for: 'q-consent' }, consent, box, h('span', { class: 'check-text', text: Q('consent') })),
      consentErr),
    status,
    h('div', { class: 'quote-actions' }, cancel, submit),
  ) as HTMLFormElement;

  // Panel de confirmación (reemplaza al formulario cuando el pedido salió).
  const ref = h('b', { class: 'quote-ref-id', id: 'quote-ref' });
  const refNumber = h('span', { class: 'quote-ref-number' });
  // total que quedó registrado con el pedido (no se muestra con los precios ocultos)
  const refTotal = h('span', { class: 'quote-ref-total' });
  const steps = h('ol', { class: 'quote-next' });
  const copyRef = h('button', { type: 'button', class: 'btn btn-ghost', id: 'quote-copy-ref' }) as HTMLButtonElement;
  copyRef.innerHTML = `${icon('copy', 18)}<span>${Q('copy_reference')}</span>`;
  const copied = h('span', { class: 'sr-only', role: 'status' });
  const pdf = h('button', { type: 'button', class: 'btn btn-ghost', id: 'quote-pdf' }) as HTMLButtonElement;
  pdf.innerHTML = `${icon('download', 18)}<span>${t(cfg, 'summary.download_pdf')}</span>`;
  const close = h('button', { type: 'button', class: 'btn btn-primary', id: 'quote-close', text: Q('close') }) as HTMLButtonElement;
  const badge = h('span', { class: 'quote-done-ico', 'aria-hidden': 'true' });
  badge.innerHTML = icon('check', 26);
  const doneTitle = h('h2', { id: 'quote-done-title', tabindex: -1, text: Q('done_title') });
  const done = h('div', { class: 'quote-inner quote-done', hidden: true },
    badge, doneTitle,
    h('p', { class: 'quote-intro', text: Q('done_lead') }),
    // .quote-status.ok lleva la referencia (el identificador del pedido), bien visible.
    h('p', { class: 'quote-status ok quote-ref', role: 'status' }, h('span', { class: 'quote-ref-label', text: Q('reference') }), ref, refNumber, refTotal),
    h('h3', { class: 'quote-next-title', text: Q('next_title') }), steps,
    h('div', { class: 'quote-actions' }, copyRef, pdf, close), copied);

  const dlg = h('dialog', { class: 'quote', 'aria-labelledby': 'quote-title' }, form, done) as HTMLDialogElement;
  document.body.append(dlg);

  cancel.addEventListener('click', () => dlg.close());
  close.addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => returnTo?.focus());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  copyRef.addEventListener('click', async () => {
    await copyText(ref.textContent ?? '');
    copied.textContent = Q('reference_copied');
    copyRef.lastElementChild!.textContent = Q('reference_copied');
    setTimeout(() => { copyRef.lastElementChild!.textContent = Q('copy_reference'); copied.textContent = ''; }, 2500);
  });
  pdf.addEventListener('click', () => void extras.onPdf());

  const setError = (input: HTMLElement, err: HTMLElement, message: string) => {
    err.textContent = message;
    err.hidden = !message;
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', err.id);
    } else {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
  };
  const inputOf = (key: string) => form.querySelector<HTMLInputElement>(`#q-${key}`)!;
  const errOf = (key: string) => form.querySelector<HTMLElement>(`#q-${key}-err`)!;

  /** Valida un campo; devuelve true si está bien. */
  const validateField = (key: FieldKey): boolean => {
    const v = inputOf(key).value.trim();
    let m = '';
    if (REQUIRED.includes(key) && !v) m = Q('validation.required');
    else if (key === 'email' && v && !EMAIL_RE.test(v)) m = Q('validation.email');
    setError(inputOf(key), errOf(key), m);
    return !m;
  };
  const validateConsent = (): boolean => {
    setError(consent, consentErr, consent.checked ? '' : Q('validation.consent'));
    return consent.checked;
  };
  const validate = (): HTMLElement | null => {
    let first: HTMLElement | null = null;
    for (const key of KEYS) if (!validateField(key) && !first) first = inputOf(key);
    if (!validateConsent() && !first) first = consent;
    return first;
  };
  // Revalidación en vivo de los campos ya marcados (después del primer intento de envío o al salir del campo).
  const touched = new Set<string>();
  for (const key of KEYS) {
    const input = inputOf(key);
    input.addEventListener('input', () => { if (touched.has(key)) validateField(key); });
    input.addEventListener('blur', () => { if (input.value.trim()) { touched.add(key); validateField(key); } });
  }
  consent.addEventListener('change', () => { if (touched.has('consent') || !consentErr.hidden) validateConsent(); });

  // Error de envío: el mensaje se anuncia (alert) y recibe el foco, así el Tab siguiente sigue desde ahí
  // (el botón de envío estuvo deshabilitado mientras se enviaba y el foco había quedado en el cuerpo).
  const fail = (key: string) => {
    status.className = 'quote-status err';
    status.setAttribute('role', 'alert');
    status.tabIndex = -1;
    status.textContent = Q(key);
    status.focus();
  };
  const calm = (text: string) => {
    status.className = 'quote-status';
    status.setAttribute('role', 'status');
    status.removeAttribute('tabindex');
    status.textContent = text;
  };

  let sending = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending) return; // doble clic: un solo envío
    const invalid = validate();
    for (const key of KEYS) touched.add(key);
    touched.add('consent');
    if (invalid) { invalid.focus(); return; }
    const { sel, price } = state();
    const val = (k: string) => (form.querySelector<HTMLInputElement>(`#q-${k}`)?.value ?? '').trim();
    sending = true;
    submit.disabled = true;
    calm(Q('sending'));
    try {
      let res: Response;
      const abort = new AbortController();
      const timer = window.setTimeout(() => abort.abort(), SEND_TIMEOUT_MS);
      try {
        res = await fetch('/api/quote', {
          signal: abort.signal,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            config: sel,
            configNumber: extras.number,
            contact: { name: val('name'), company: val('company'), email: val('email'), phone: val('phone'), country: val('country'), message: val('message'), consent: consent.checked, website: val('website') },
            clientTotal: price.total,
          }),
        });
      } catch {
        // cortada por tiempo, o la petición no llegó a salir o no volvió (sin conexión)
        fail(abort.signal.aborted ? 'errors.timeout' : 'errors.offline');
        return;
      } finally {
        clearTimeout(timer);
      }
      if (res.status === 200 || res.status === 201) {
        // Éxito solo con una referencia real: un 200 sin id (o con ok:false) es un error del servidor.
        const data = (await res.json().catch(() => ({}))) as { id?: unknown; ok?: unknown; configNumber?: string; total?: unknown };
        if (typeof data.id !== 'string' || !data.id || data.ok === false) { fail('errors.server'); return; }
        // número y total: los que registró el servidor (los recalcula); si no vienen, los que se enviaron
        showDone(data.id, data.configNumber ?? extras.number, val('email'), typeof data.total === 'number' ? data.total : price.total);
        return;
      }
      if (res.status === 429) { fail('errors.rate_limited'); return; }
      if (res.status === 400) {
        const data = (await res.json().catch(() => ({}))) as { error?: string; fields?: string[] };
        const fields = Array.isArray(data.fields) ? data.fields : [];
        // Validación del servidor por campo: se marca cada uno y el foco va al primero.
        let first: HTMLElement | null = null;
        for (const key of [...KEYS, 'consent']) {
          if (!fields.includes(key)) continue;
          const input = key === 'consent' ? consent : inputOf(key);
          setError(input, key === 'consent' ? consentErr : errOf(key), key === 'consent' ? Q('validation.consent') : key === 'email' ? Q('validation.email') : Q('errors.field'));
          first ??= input;
        }
        if (first) { fail('errors.invalid'); first.focus(); } else fail('errors.config');
        return;
      }
      fail(res.status >= 500 ? 'errors.server' : 'error');
    } finally {
      sending = false;
      submit.disabled = false;
    }
  });

  function showDone(id: string, number: string, email: string, total: number) {
    ref.textContent = id;
    refNumber.textContent = number ? `${Q('number')} ${number}` : '';
    refTotal.textContent = pricesHidden() ? '' : Q('done_total', { total: money(cfg, total) });
    steps.replaceChildren(h('li', { text: Q('next_1') }), h('li', { text: Q('next_2', { email }) }), h('li', { text: Q('next_3') }));
    form.dataset.sent = 'true';
    form.hidden = true;
    done.hidden = false;
    dlg.setAttribute('aria-labelledby', 'quote-done-title');
    doneTitle.focus();
  }

  return {
    dialog: dlg, form, done, setReviewOpen,
    /** Pedido nuevo después de uno enviado: formulario limpio otra vez. */
    reset() {
      form.reset();
      form.querySelectorAll<HTMLElement>('.field-error').forEach((e) => { e.hidden = true; e.textContent = ''; });
      form.querySelectorAll<HTMLElement>('[aria-invalid]').forEach((e) => { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); });
      touched.clear();
      form.dataset.sent = '';
      calm('');
      form.hidden = false;
      done.hidden = true;
      dlg.setAttribute('aria-labelledby', 'quote-title');
    },
  };
}
