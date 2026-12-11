import { useMemo, useRef, useState } from 'react';
import { useStore } from '../../state/store';
import { useT } from '../../i18n/useT';
import { Modal } from './Modal';
import { buildOrder, type OrderView } from '../../services/order';
import brand from '../../config/brand.json';

interface Form {
  name: string;
  company: string;
  locality: string;
  phone: string;
  email: string;
  message: string;
  consent: boolean;
  website: string; // honeypot
}
const EMPTY: Form = { name: '', company: '', locality: '', phone: '', email: '', message: '', consent: false, website: '' };
type Errors = Partial<Record<'name' | 'phone' | 'email' | 'consent', string>>;

export function validateOrder(f: Form): Errors {
  const e: Errors = {};
  if (!f.name.trim()) e.name = 'quote.required';
  const phone = f.phone.trim();
  const email = f.email.trim();
  if (!phone && !email) e.phone = 'quote.contactRequired';
  if (phone && !/^[+\d][\d\s().-]{5,39}$/.test(phone)) e.phone = 'quote.invalidPhone';
  if (email && !/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(email)) e.email = 'quote.invalidEmail';
  if (!f.consent) e.consent = 'quote.consentRequired';
  return e;
}

/** El pedido completo (lo que le llega a la fábrica). */
export function OrderTable({ order, compact = false }: { order: OrderView; compact?: boolean }) {
  const t = useT();
  return (
    <div className={`order${compact ? ' order-compact' : ''}`}>
      {order.sections.map((s) => (
        <section key={s.title} className="order-sec">
          <h3>{s.title}</h3>
          <dl>
            {s.rows.map((r) => (
              <div key={r.label + r.value} className="order-row">
                <dt>{r.label}</dt>
                <dd>{r.value}</dd>
                {r.price && <dd className="order-price">{r.price}</dd>}
              </div>
            ))}
          </dl>
        </section>
      ))}
      <div className="order-total">
        <span>{t('price.total')}</span>
        <strong>{order.totalText}</strong>
      </div>
      <p className="muted tiny">{t('price.legendLocal')}</p>
    </div>
  );
}

export default function QuoteModal() {
  const t = useT();
  const config = useStore((s) => s.config);
  const openModal = useStore((s) => s.openModal);
  const [f, setF] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<'idle' | 'sending' | 'error' | 'rate'>('idle');
  const [done, setDone] = useState<{ ref: string; contact: Form } | null>(null);
  const busy = useRef(false);
  const order = useMemo(() => buildOrder(config, t), [config, t]);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const send = async () => {
    if (busy.current) return;
    const e = validateOrder(f);
    setErrors(e);
    if (Object.keys(e).length) {
      document.getElementById(`q-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    busy.current = true;
    setState('sending');
    try {
      const r = await fetch('/api/pedido', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config,
          clientTotal: order.price.total,
          consent: f.consent,
          website: f.website,
          contact: { name: f.name, company: f.company, locality: f.locality, phone: f.phone, email: f.email, message: f.message },
        }),
      });
      if (r.status === 429) {
        setState('rate');
        return;
      }
      const j = (await r.json().catch(() => null)) as { ok?: boolean; ref?: string } | null;
      if (r.status !== 201 || !j?.ok || !j.ref) {
        setState('error');
        return;
      }
      setDone({ ref: j.ref, contact: f });
      setState('idle');
    } catch {
      setState('error');
    } finally {
      busy.current = false;
    }
  };

  if (done) {
    const c = done.contact;
    return (
      <Modal title={t('quote.successTitle')} onClose={() => openModal(null)} wide footer={<button type="button" className="btn btn-primary" onClick={() => openModal(null)}>{t('quote.newOrder')}</button>}>
        <div className="order-ok" role="status">
          <strong>{t('quote.successTitle')}</strong>
          <span>{t('quote.success', { ref: done.ref })}</span>
        </div>
        <p className="order-next">{t('quote.successNext')}</p>
        <div className="order-sheet">
          <div className="order-sheet-head">
            <img src={`${import.meta.env.BASE_URL}brand/piersanti-logo.png`} alt="Piersanti" width={119} height={24} />
            <span>{order.title} · <strong>{done.ref}</strong></span>
          </div>
          <OrderTable order={order} />
          <section className="order-sec">
            <h3>{t('quote.contact')}</h3>
            <dl>
              {[
                ['name', c.name],
                ['company', c.company],
                ['locality', c.locality],
                ['phone', c.phone],
                ['email', c.email],
                ['message', c.message],
              ]
                .filter(([, v]) => v.trim())
                .map(([k, v]) => (
                  <div key={k} className="order-row">
                    <dt>{t(`quote.${k}`).replace(/\s*\(.*\)\s*$/, '')}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
            </dl>
          </section>
        </div>
      </Modal>
    );
  }

  const field = (k: 'name' | 'company' | 'locality' | 'phone' | 'email', opts: { type?: string; auto?: string; required?: boolean; inputMode?: 'tel' | 'email'; max?: number } = {}) => (
    <label className="field">
      <span className="field-label">{t(`quote.${k}`)}{opts.required ? ' *' : ''}</span>
      <input
        id={`q-${k}`}
        className={`input${errors[k as keyof Errors] ? ' is-invalid' : ''}`}
        type={opts.type ?? 'text'}
        autoComplete={opts.auto}
        inputMode={opts.inputMode}
        maxLength={opts.max ?? 120}
        value={f[k]}
        onChange={set(k)}
        aria-invalid={!!errors[k as keyof Errors]}
        aria-describedby={errors[k as keyof Errors] ? `q-${k}-err` : undefined}
        required={opts.required}
      />
      {errors[k as keyof Errors] && <span className="error" id={`q-${k}-err`}>{t(errors[k as keyof Errors]!)}</span>}
    </label>
  );

  return (
    <Modal
      title={t('quote.title')}
      onClose={() => openModal(null)}
      wide
      footer={
        <button type="button" className="btn btn-accent" onClick={send} disabled={state === 'sending'} aria-busy={state === 'sending'}>
          {state === 'sending' ? t('quote.sending') : t('quote.submit')}
        </button>
      }
    >
      <p className="muted">{t('quote.intro')}</p>
      {brand.demo && <p className="demo-note" role="note">{t('quote.demoNote')}</p>}
      <div className="quote-layout">
        <div className="quote-order">
          <OrderTable order={order} compact />
        </div>
        <form className="form-grid quote-form" onSubmit={(e) => { e.preventDefault(); send(); }} noValidate>
          {field('name', { auto: 'name', required: true })}
          {field('company', { auto: 'organization', max: 160 })}
          {field('phone', { type: 'tel', auto: 'tel', inputMode: 'tel', max: 40 })}
          {field('email', { type: 'email', auto: 'email', inputMode: 'email', max: 160 })}
          <p className="muted tiny field-full">{t('quote.contactHint')}</p>
          {field('locality', { auto: 'address-level2' })}
          <label className="field field-full">
            <span className="field-label">{t('quote.message')}</span>
            <textarea className="input" rows={3} maxLength={2000} value={f.message} onChange={set('message')} />
          </label>
          <label className="hp-field" aria-hidden="true">
            Web
            <input tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} />
          </label>
          <label className={`check field-full${errors.consent ? ' is-invalid' : ''}`}>
            <input id="q-consent" type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} aria-invalid={!!errors.consent} aria-describedby={errors.consent ? 'q-consent-err' : undefined} />
            <span>{t('quote.consent')}</span>
          </label>
          {errors.consent && <span className="error field-full" id="q-consent-err">{t(errors.consent)}</span>}
          <button type="submit" hidden />
        </form>
      </div>
      <div aria-live="assertive">
        {state === 'error' && <p className="error" role="alert">{t('quote.error')}</p>}
        {state === 'rate' && <p className="error" role="alert">{t('quote.rateLimited')}</p>}
      </div>
      <p className="muted tiny">{t('quote.privacy')}</p>
    </Modal>
  );
}
