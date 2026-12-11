import { useState } from 'react';
import { useStore } from '../state/store';
import { useT } from '../i18n/useT';
import { useFmt } from './format';
import { useCountUpText, useMachinePerf, usePrice } from './hooks';
import { formatKpi } from '../services/summaryData';
import { catalogOf } from '../domain/catalog';
import { IconChevron, IconList } from './icons';

/** Va al paso de Transporte del configurador (desde el semáforo de la tarjeta). */
export function goToTransport() {
  const st = useStore.getState();
  st.setPanelTab('config');
  const steps = catalogOf(st.config).steps;
  // el paso donde se decide cómo viaja: "transport" o el primero con un grupo de ruta
  const road = steps.findIndex((x) => x.id === 'transport' || x.groups.some((g) => catalogOf(st.config).groups.find((d) => d.id === g)?.road));
  st.setStep(Math.max(0, road));
  st.focus('overview');
  window.setTimeout(() => document.getElementById('transport-check')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
}

/** Desglose del precio: una línea por concepto, suma exacta al total. */
export function PriceLines() {
  const t = useT();
  const f = useFmt();
  const price = usePrice();
  const config = useStore((s) => s.config);
  return (
    <div className="pd-lines">
      <ul>
        {price.lines.map((l) => (
          <li key={l.key}>
            <span>{l.key === 'base' ? t(`models.${config.model}.name`) : lineName(t, l.key)}</span>
            <strong>{f.money(l.amount)}</strong>
          </li>
        ))}
        <li className="pd-included">
          <span>{t('price.included')}</span>
        </li>
      </ul>
      <div className="pd-total"><span>{t('price.total')}</span><strong>{f.money(price.total)}</strong></div>
      <p className="pd-legend">{t('price.legendLocal')}</p>
    </div>
  );
}

function lineName(t: (k: string) => string, key: string): string {
  const [g, o] = key.split('.');
  return `${t(`groups.${g}.name`)}: ${t(`options.${g}.${o}.name`)}`;
}

/** Tarjeta de precio y datos clave (arriba a la izquierda del visor). */
export function PriceHeader() {
  const t = useT();
  const f = useFmt();
  const price = usePrice();
  const mperf = useMachinePerf();
  const lang = useStore((s) => s.lang);
  const units = useStore((s) => s.units);
  const hide = useStore((s) => s.hidePrices);
  const amountRef = useCountUpText<HTMLSpanElement>(price.total, (v) => (hide ? t('price.hidden') : f.money(Math.round(v / 10) * 10)));
  const openModal = useStore((s) => s.openModal);
  const [open, setOpen] = useState(true);
  const [details, setDetails] = useState(false);
  const legend = t('price.legendLocal');
  return (
    <div className={`price-head pcard${open ? '' : ' is-closed'}`} data-total={price.total}>
      <div className="pcard-head">
        <span className="pcard-label">{t('price.label')}</span>
        <button type="button" className="pcard-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span ref={amountRef} className="ph-amount bb-amount" aria-live="polite" aria-atomic="true" />
          <span className={`chev${open ? ' up' : ''}`} aria-hidden><IconChevron size={14} /></span>
          <span className="sr-only">{open ? t('price.collapse') : t('price.expand')}</span>
        </button>
      </div>
      <p className="pcard-legend">{legend}</p>
      {open && mperf && (
        <div className="pcard-kpis">
          {mperf.headline.map((k) => (
            <div key={k.id}><span>{t(`perf.k.${k.id}`)}</span><strong>{formatKpi(k, lang, units)}</strong></div>
          ))}
        </div>
      )}
      {open && (
        <div className="pcard-links">
          <button type="button" className="link small" aria-expanded={details} onClick={() => setDetails(!details)}>
            <IconList size={14} /> {t('price.breakdown')}
          </button>
        </div>
      )}
      {open && details && (
        <div className="pcard-details" role="region" aria-label={t('price.breakdown')}>
          <PriceLines />
        </div>
      )}
      <div className="ph-actions">
        <button type="button" className="btn btn-secondary btn-xs" onClick={() => openModal('summary')}>{t('actions.summary')}</button>
        <button type="button" className="btn btn-accent btn-xs" onClick={() => openModal('quote')}>{t('actions.quote')}</button>
      </div>
    </div>
  );
}
