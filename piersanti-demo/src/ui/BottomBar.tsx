import { useEffect, useState } from 'react';
import { useStore } from '../state/store';
import { useT } from '../i18n/useT';
import { useFmt } from './format';
import { useCountUpText, useMachinePerf, usePrice } from './hooks';
import { formatKpi } from '../services/summaryData';
import { catalogOf } from '../domain/catalog';
import { forgetSaved } from '../state/bootstrap';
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
  // vistas de detalle en pantallas medianas: la tarjeta se pliega sola para no tapar el acople o las lonas
  const camRequest = useStore((s) => s.camRequest);
  useEffect(() => {
    if (camRequest && (camRequest.preset === 'coupling' || camRequest.preset === 'belts') && window.innerWidth < 1366) setOpen(false);
  }, [camRequest]);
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
          <button
            type="button"
            className="link small"
            aria-expanded={details}
            onClick={() => setDetails(!details)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && details) {
                e.stopPropagation();
                setDetails(false);
              }
            }}
          >
            <IconList size={14} /> {t('price.breakdown')}
          </button>
        </div>
      )}
      {open && details && (
        <div
          className="pcard-details"
          role="region"
          aria-label={t('price.breakdown')}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              setDetails(false);
              (e.currentTarget.previousElementSibling?.querySelector('button') as HTMLButtonElement | null)?.focus();
            }
          }}
        >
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

/** Celular: barra fija abajo con precio, la línea "sin IVA" y el botón principal (Siguiente / Enviar pedido). */
export function MobileBar() {
  const t = useT();
  const f = useFmt();
  const price = usePrice();
  const hide = useStore((s) => s.hidePrices);
  const step = useStore((s) => s.step);
  const family = useStore((s) => s.config.family);
  const steps = catalogOf(family).steps;
  const last = step >= steps.length - 1;
  const [sheet, setSheet] = useState(false);
  useEffect(() => {
    if (!sheet) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setSheet(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [sheet]);
  const amountRef = useCountUpText<HTMLSpanElement>(price.total, (v) => (hide ? t('price.hidden') : f.money(Math.round(v / 10) * 10)));
  const next = () => {
    const st = useStore.getState();
    if (last) {
      st.openModal('quote');
      return;
    }
    st.setPanelTab('config');
    st.setStep(step + 1);
    const fz = steps[step + 1].focus;
    if (fz) st.focus(fz);
    document.getElementById('config-panel')?.scrollTo?.({ top: 0 });
  };
  return (
    <>
      <div className="mbar" data-total={price.total}>
        <button type="button" className="mbar-price" aria-expanded={sheet} aria-haspopup="dialog" onClick={() => setSheet(true)}>
          <span className="mbar-label">{t('price.label')}</span>
          <span ref={amountRef} className="mbar-amount" aria-live="polite" aria-atomic="true" />
          <span className="mbar-legend">{t('price.legendLocal')}</span>
        </button>
        <button type="button" className={`btn ${last ? 'btn-accent' : 'btn-primary'} mbar-cta`} onClick={next}>
          {last ? t('actions.quote') : t('nav.next')}
          <IconChevron size={16} />
        </button>
      </div>
      {sheet && (
        <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && setSheet(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label={t('price.breakdown')}>
            <div className="sheet-head">
              <strong>{t('price.breakdown')}</strong>
              <button type="button" className="btn-icon" aria-label={t('actions.close')} onClick={() => setSheet(false)} autoFocus>
                ✕
              </button>
            </div>
            <PriceLines />
            <div className="sheet-actions">
              <button type="button" className="btn btn-secondary" onClick={() => { setSheet(false); useStore.getState().openModal('summary'); }}>{t('actions.summary')}</button>
              <button type="button" className="btn btn-accent" onClick={() => { setSheet(false); useStore.getState().openModal('quote'); }}>{t('actions.quote')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Aviso: se recuperó la última configuración de este navegador, con «Empezar de nuevo». */
export function RestoredToast() {
  const t = useT();
  const restored = useStore((s) => s.restored);
  const ready = useStore((s) => s.viewerReady);
  // el aviso dura 15 s desde que la máquina se ve (con carga lenta no se vence antes de mostrarse);
  // sin 3D (o si nunca termina de cargar) se vence a los 45 s
  useEffect(() => {
    if (!restored) return;
    const id = window.setTimeout(() => useStore.setState({ restored: false }), ready ? 15000 : 45000);
    return () => window.clearTimeout(id);
  }, [restored, ready]);
  if (!restored) return null;
  return (
    <div className="restored" role="status">
      <span>{t('app.restored')}</span>
      <button
        type="button"
        className="link small"
        onClick={() => {
          forgetSaved();
          useStore.getState().reset();
          useStore.setState({ restored: false });
          useStore.getState().requestCam('front34');
        }}
      >
        {t('app.startNew')}
      </button>
      <button type="button" className="restored-x" aria-label={t('actions.close')} onClick={() => useStore.setState({ restored: false })}>✕</button>
    </div>
  );
}
