// Diálogo "Request a quote" (chunk diferido: se carga al abrirlo).
import type { FiboConfig, Selection } from '../config/types';
import type { PriceResult } from '../core/price';
import { money, t } from '../core/text';
import { h } from './dom';

type FieldKey = 'name' | 'company' | 'email' | 'phone' | 'country' | 'message';
const REQUIRED: FieldKey[] = ['name', 'company', 'email', 'country'];
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;

let dialog: HTMLDialogElement | null = null;
let returnTo: HTMLElement | null = null;

export function openQuote(cfg: FiboConfig, state: () => { sel: Selection; price: PriceResult }, opener: HTMLElement): HTMLDialogElement {
  returnTo = opener;
  if (!dialog) dialog = build(cfg, state);
  const { sel, price } = state();
  const summary = dialog.querySelector<HTMLElement>('.quote-summary')!;
  summary.replaceChildren(
    h('b', { text: `${t(cfg, 'quote.summary_heading')}: ` }),
    `${t(cfg, `models.${String(sel.model)}.label`)} · ${t(cfg, 'price.total')} ${money(cfg, price.total)} · ${t(cfg, 'price.disclaimer')}`,
  );
  const status = dialog.querySelector<HTMLElement>('.quote-status')!;
  const form = dialog.querySelector('form')!;
  if (form.dataset.sent === 'true') {
    form.reset();
    form.querySelectorAll<HTMLElement>('.field-error').forEach((e) => { e.hidden = true; e.textContent = ''; });
    form.dataset.sent = '';
    status.textContent = '';
    status.className = 'quote-status';
    form.querySelector<HTMLButtonElement>('button[type=submit]')!.hidden = false;
    form.querySelector<HTMLButtonElement>('button[value=cancel]')!.textContent = t(cfg, 'quote.cancel');
  }
  dialog.showModal();
  dialog.querySelector<HTMLInputElement>('#q-name')?.focus();
  return dialog;
}

function build(cfg: FiboConfig, state: () => { sel: Selection; price: PriceResult }): HTMLDialogElement {
  const field = (key: FieldKey, type: string, autocomplete: string) => {
    const id = `q-${key}`;
    const required = REQUIRED.includes(key);
    const input = (key === 'message'
      ? h('textarea', { id, name: key, rows: 3, maxlength: 2000 })
      : h('input', { id, name: key, type, autocomplete, required, maxlength: key === 'phone' ? 40 : 200, 'aria-required': required ? 'true' : null })) as HTMLInputElement;
    const err = h('p', { class: 'field-error', id: `${id}-err`, hidden: true });
    return h('div', { class: 'field' }, h('label', { for: id, text: t(cfg, `quote.fields.${key}`) }), input, err);
  };
  const consent = h('input', { type: 'checkbox', id: 'q-consent', name: 'consent', required: true, 'aria-required': 'true' }) as HTMLInputElement;
  const consentErr = h('p', { class: 'field-error', id: 'q-consent-err', hidden: true });
  const status = h('p', { class: 'quote-status', role: 'status', 'aria-live': 'polite' });
  const submit = h('button', { type: 'submit', class: 'btn btn-primary', text: t(cfg, 'quote.submit') }) as HTMLButtonElement;
  const cancel = h('button', { type: 'button', class: 'btn', value: 'cancel', text: t(cfg, 'quote.cancel') }) as HTMLButtonElement;
  const form = h('form', { method: 'dialog', novalidate: true, class: 'quote-inner' },
    h('h2', { id: 'quote-title', text: t(cfg, 'quote.dialog_title') }),
    h('p', { class: 'quote-intro', text: t(cfg, 'quote.intro') }),
    h('p', { class: 'quote-summary' }),
    h('div', { class: 'field-row' }, field('name', 'text', 'name'), field('company', 'text', 'organization')),
    h('div', { class: 'field-row' }, field('email', 'email', 'email'), field('phone', 'tel', 'tel')),
    field('country', 'text', 'country-name'),
    field('message', 'text', 'off'),
    h('div', { class: 'hp', 'aria-hidden': 'true' },
      h('label', { for: 'q-website', text: t(cfg, 'quote.honeypot_label') }),
      h('input', { id: 'q-website', name: 'website', type: 'text', tabindex: -1, autocomplete: 'off' })),
    h('div', { class: 'field' },
      h('label', { class: 'check', for: 'q-consent' }, consent, h('span', { class: 'check-text', text: t(cfg, 'quote.consent') })),
      consentErr),
    status,
    h('div', { class: 'quote-actions' }, cancel, submit),
  ) as HTMLFormElement;
  const dlg = h('dialog', { class: 'quote', 'aria-labelledby': 'quote-title' }, form) as HTMLDialogElement;
  document.body.append(dlg);

  cancel.addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => returnTo?.focus());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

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

  const KEYS: FieldKey[] = ['name', 'company', 'email', 'phone', 'country', 'message'];
  /** Valida un campo; devuelve true si está bien. */
  const validateField = (key: FieldKey): boolean => {
    const input = form.querySelector<HTMLInputElement>(`#q-${key}`)!;
    const err = form.querySelector<HTMLElement>(`#q-${key}-err`)!;
    const v = input.value.trim();
    let m = '';
    if (REQUIRED.includes(key) && !v) m = t(cfg, 'quote.validation.required');
    else if (key === 'email' && v && !EMAIL_RE.test(v)) m = t(cfg, 'quote.validation.email');
    setError(input, err, m);
    return !m;
  };
  const validateConsent = (): boolean => {
    setError(consent, consentErr, consent.checked ? '' : t(cfg, 'quote.validation.consent'));
    return consent.checked;
  };
  const validate = (): HTMLElement | null => {
    let first: HTMLElement | null = null;
    for (const key of KEYS) if (!validateField(key) && !first) first = form.querySelector<HTMLElement>(`#q-${key}`);
    if (!validateConsent() && !first) first = consent;
    return first;
  };
  // Revalidación en vivo de los campos ya marcados (después del primer intento de envío o al salir del campo).
  const touched = new Set<string>();
  for (const key of KEYS) {
    const input = form.querySelector<HTMLInputElement>(`#q-${key}`)!;
    input.addEventListener('input', () => { if (touched.has(key)) validateField(key); });
    input.addEventListener('blur', () => { if (input.value.trim()) { touched.add(key); validateField(key); } });
  }
  consent.addEventListener('change', () => { if (touched.has('consent') || !consentErr.hidden) validateConsent(); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.dataset.sent === 'true') { dlg.close(); return; }
    const invalid = validate();
    for (const key of KEYS) touched.add(key);
    touched.add('consent');
    if (invalid) { invalid.focus(); return; }
    const { sel, price } = state();
    const val = (k: string) => (form.querySelector<HTMLInputElement>(`#q-${k}`)?.value ?? '').trim();
    submit.disabled = true;
    status.className = 'quote-status';
    status.textContent = t(cfg, 'quote.sending');
    try {
      const res = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: sel,
          contact: { name: val('name'), company: val('company'), email: val('email'), phone: val('phone'), country: val('country'), message: val('message'), consent: consent.checked, website: val('website') },
          clientTotal: price.total,
          locale: navigator.language,
          userAgent: navigator.userAgent.slice(0, 200),
        }),
      });
      if (res.status !== 201 && res.status !== 200) throw new Error(String(res.status));
      const data = (await res.json()) as { id?: string };
      status.className = 'quote-status ok';
      status.textContent = t(cfg, 'quote.success', { id: data.id ?? '' });
      form.dataset.sent = 'true';
      submit.hidden = true;
      cancel.textContent = t(cfg, 'quote.close');
      cancel.focus();
    } catch {
      status.className = 'quote-status err';
      status.textContent = t(cfg, 'quote.error');
    } finally {
      submit.disabled = false;
    }
  });
  return dlg;
}
