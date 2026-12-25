import { capacityHaH } from '../domain/agronomy';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useProgress } from '@react-three/drei';
import { useStore, type CamPreset, type SceneId } from '../state/store';
import { useT } from '../i18n/useT';
import { useFmt } from './format';
import { runtime, touchInteraction } from '../three/runtime';
import { captureHiRes, captureState } from '../three/capture';
import { refineState } from '../render-kit/refine';
import { configNumber } from '../domain/url';
import { IconCamera, IconClose, IconFold, IconFull, IconInfo, IconMore, IconPause, IconPlay, IconShare, IconShot, IconUnit, IconVideo } from './icons';
import { canShareVideo, cancelVideo, closeVideo, recordConfigVideo, shareVideo, useVideo } from '../three/video';
import { usePerformance } from './hooks';
import { getCrop } from '../domain/agronomy';
import { catalogOf, getModel, rowsRange, slugOf } from '../domain/catalog';
import { hotspotStep } from '../machines/hotspots';
import { isSeederModel } from '../three/runtime';
import { useMachinePerf } from './hooks';
import { formatKpi } from '../services/summaryData';
import type { CartModel } from '../machines/cart/CartModel';
import type { SprayerModel } from '../machines/sprayer/SprayerModel';
import type { Notice } from '../domain/types';

const PRESETS: CamPreset[] = ['front34', 'side', 'rear', 'top', 'rowUnit', 'hoppers', 'ground'];

export function ViewerToolbar() {
  const t = useT();
  const scene = useStore((s) => s.scene);
  const pose = useStore((s) => s.pose);
  const sowing = useStore((s) => s.sowing);
  const detail = useStore((s) => s.detail);
  const showTractor = useStore((s) => s.showTractor);
  const showHotspots = useStore((s) => s.showHotspots);
  const showDims = useStore((s) => s.showDims);
  const autoFocus = useStore((s) => s.autoFocus);
  const family = useStore((s) => s.config.family);
  const seeder = family === 'seeder';
  const st = useStore.getState;
  const [camOpen, setCamOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [fs, setFs] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  useEffect(() => {
    if (!camOpen && !moreOpen) return;
    const off = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) {
        setCamOpen(false);
        setMoreOpen(false);
      }
    };
    window.addEventListener('pointerdown', off);
    return () => window.removeEventListener('pointerdown', off);
  }, [camOpen, moreOpen]);

  const fold = () => {
    const next = pose === 'work' ? 'transport' : 'work';
    st().setPoseManual(next);
    if (scene === 'field' && next === 'transport') st().setScene('studio');
    touchInteraction();
    // encuadra las dos posiciones mientras se mueve y reencuadra al terminar
    st().requestCam('front34');
  };
  const fullscreen = () => {
    const el = document.querySelector('.viewer') as HTMLElement | null;
    if (!document.fullscreenElement) el?.requestFullscreen?.();
    else document.exitFullscreen?.();
  };
  const shot = async () => {
    const url = await captureHiRes(2);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${configNumber(st().config)}.png`;
    a.click();
  };
  const scenes: SceneId[] = ['studio', 'field', 'road'];
  const isRoad = scene === 'road';
  const workLabel = seeder ? t('toolbar.sow') : t(`families.${family}.play`);
  const playLabel = sowing ? t('toolbar.stopSow') : isRoad ? t('toolbar.drive') : workLabel;
  const foldLabel = pose === 'work' ? t('toolbar.fold') : t('toolbar.unfold');
  const detailLabel = detail ? t('toolbar.exitDetail') : t('toolbar.detail');
  return (
    <div className="topbar" ref={wrap} role="toolbar" aria-label={t('toolbar.cameras')}>
      <div className="pop-wrap">
        <button type="button" className="tb-btn" aria-haspopup="menu" aria-expanded={camOpen} aria-label={t('toolbar.cameras')} title={t('toolbar.cameras')} onClick={() => { setCamOpen(!camOpen); setMoreOpen(false); }}>
          <IconCamera size={17} />
          <span className="tb-label">{t('toolbar.cameras')}</span>
        </button>
        {camOpen && (
          <div className="pop pop-up" role="menu">
            {PRESETS.filter((p) => (p !== 'ground' || scene === 'field') && (seeder || (p !== 'rowUnit' && p !== 'hoppers'))).map((p) => (
              <button key={p} role="menuitem" type="button" onClick={() => { st().requestCam(p); setCamOpen(false); touchInteraction(); }}>
                {t(`toolbar.cam.${p}`)}
              </button>
            ))}
          </div>
        )}
      </div>
      <span className="tb-sep" aria-hidden />
      <div className="tb-scenes" role="radiogroup" aria-label={t('toolbar.scenes')}>
        {scenes.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={scene === s && !detail} className={`tb-btn${scene === s && !detail ? ' is-sel' : ''}`} onClick={() => { st().setDetail(false); st().setScene(s); }}>
            {t(`toolbar.env.${s}`)}
          </button>
        ))}
      </div>
      <button
        type="button"
        className={`tb-btn tb-primary${sowing ? ' is-on' : ''}`}
        onClick={() => st().setSowing(!sowing)}
        disabled={isRoad ? pose !== 'transport' : pose === 'transport'}
        aria-label={playLabel}
        title={playLabel}
      >
        {sowing ? <IconPause size={16} /> : <IconPlay size={16} />}
        <StableLabel className="tb-label" current={playLabel} all={[t('toolbar.stopSow'), t('toolbar.drive'), workLabel]} />
      </button>
      {family !== 'mixer' && (
        <button type="button" className={`tb-btn${pose === 'transport' ? ' is-sel' : ''}`} onClick={fold} title={foldLabel} aria-label={foldLabel}>
          <IconFold size={17} />
          <StableLabel className="tb-label tb-label-wide" current={foldLabel} all={[t('toolbar.fold'), t('toolbar.unfold')]} />
        </button>
      )}
      {seeder && (
        <button type="button" className={`tb-btn${detail ? ' is-sel' : ''}`} onClick={() => st().setDetail(!detail)} title={detailLabel} aria-label={detailLabel}>
          <IconUnit size={17} />
          <StableLabel className="tb-label tb-label-wide" current={detailLabel} all={[t('toolbar.detail'), t('toolbar.exitDetail')]} />
        </button>
      )}
      <span className="tb-sep" aria-hidden />
      <div className="pop-wrap">
        <button type="button" className="tb-btn tb-icon" aria-haspopup="menu" aria-expanded={moreOpen} aria-label={t('toolbar.more')} title={t('toolbar.more')} onClick={() => { setMoreOpen(!moreOpen); setCamOpen(false); }}>
          <IconMore size={17} />
        </button>
        {moreOpen && (
          <div className="pop pop-up pop-right" role="menu">
            <label className="pop-check"><input type="checkbox" checked={showTractor} onChange={() => st().toggle('showTractor')} /> {t('toolbar.tractor')}</label>
            <label className="pop-check"><input type="checkbox" checked={showHotspots} onChange={() => st().toggle('showHotspots')} /> {t('toolbar.hotspots')}</label>
            <label className="pop-check"><input type="checkbox" checked={showDims} onChange={() => st().toggle('showDims')} data-testid="dims-toggle" /> {t('toolbar.dims')}</label>
            <label className="pop-check"><input type="checkbox" checked={autoFocus} onChange={() => st().toggle('autoFocus')} /> {t('toolbar.autoFocus')}</label>
            <button type="button" role="menuitem" className="pop-item" onClick={() => { setMoreOpen(false); void recordConfigVideo(); }}>
              <IconVideo size={16} /> {t('toolbar.video')}
            </button>
          </div>
        )}
      </div>
      <button type="button" className="tb-btn tb-icon hide-sm" aria-label={t('toolbar.screenshot')} title={t('toolbar.screenshot')} onClick={shot}>
        <IconShot size={17} />
      </button>
      <button type="button" className="tb-btn tb-icon hide-sm" aria-label={t('toolbar.video')} title={t('toolbar.video')} onClick={() => void recordConfigVideo()} data-testid="video-btn">
        <IconVideo size={17} />
      </button>
      <button type="button" className="tb-btn tb-icon hide-sm" aria-label={fs ? t('toolbar.exitFullscreen') : t('toolbar.fullscreen')} title={fs ? t('toolbar.exitFullscreen') : t('toolbar.fullscreen')} onClick={fullscreen}>
        <IconFull size={17} />
      </button>
      <PoseBadge />
    </div>
  );
}

export function NoticeToast() {
  const t = useT();
  const notice = useStore((s) => s.notice);
  const dismiss = useStore((s) => s.dismissNotice);
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(dismiss, 7000);
    return () => window.clearTimeout(id);
  }, [notice, dismiss]);
  const f = useFmt();
  const config = useStore((s) => s.config);
  const label = (g: string, o: string) => (g === 'rows' ? o : t(`options.${g}.${o}.name`));
  const why = (n: Notice) => {
    if (n.ruleId !== 'rowsRange') return t(`rules.${n.ruleId}`);
    const m = getModel(config.model, config.family);
    const r = rowsRange(m, config.spacingCm);
    if (Number(n.to) === r.max && r.max < m.rowsMax) {
      return t('rules.rowsRangeWidth', { spacing: f.q(config.spacingCm, 'lengthCm', 1), max: r.max, model: t(`models.${m.id}.name`), width: f.q(m.maxWidthM, 'length', 1) });
    }
    return t('rules.rowsRange');
  };
  return (
    <div className="toast-zone" aria-live="polite">
      <AnimatePresence>
        {notice && (
          <motion.div key={notice.id} className="toast" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
            <div className="toast-head">
              <IconInfo size={18} /> <strong>{t('rules.noticeTitle')}</strong>
              <button type="button" className="btn-icon btn-icon-sm" aria-label={t('actions.close')} onClick={dismiss}><IconClose size={16} /></button>
            </div>
            <ul>
              {notice.items.map((n, i) => (
                <li key={i}>
                  <span>{why(n)}</span>
                  <span className="toast-change">{t('rules.changed', { group: n.group === 'rows' ? t('rows.count') : t(`groups.${n.group}.name`), from: label(n.group, n.from), to: label(n.group, n.to) })}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const ROW_UNIT_PARTS = ['coulter', 'discs', 'gauge', 'meter', 'closing'] as const;
function goToStep(stepId: string, setHotspot: (id: string | null) => void) {
  const st = useStore.getState();
  const steps = catalogOf(st.config).steps;
  const i = Math.max(0, steps.findIndex((s) => s.id === stepId));
  setHotspot(null);
  st.setPanelTab('config');
  st.setStep(i);
  const f = steps[i].focus;
  if (f) st.focus(f);
}

export function HotspotCard() {
  const t = useT();
  const id = useStore((s) => s.hotspot);
  const setHotspot = useStore((s) => s.setHotspot);
  return (
    <AnimatePresence>
      {id && (
        <motion.aside key={id} className="hs-card" role="dialog" aria-label={t(`hotspots.${id}.title`)} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}>
          <button type="button" className="btn-icon btn-icon-sm hs-close" aria-label={t('actions.close')} onClick={() => setHotspot(null)}><IconClose size={16} /></button>
          <h3>{t(`hotspots.${id}.title`)}</h3>
          {id === 'rowUnit' ? (
            <dl className="hs-list">
              {ROW_UNIT_PARTS.map((p) => (
                <div key={p}>
                  <dt>{t(`hotspots.${p}.title`)}</dt>
                  <dd>{t(`hotspots.${p}.body`)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>{t(`hotspots.${id}.body`)}</p>
          )}
          <div className="hs-actions">
            {id === 'rowUnit' && (
              <button type="button" className="btn btn-secondary btn-xs" onClick={() => { setHotspot(null); useStore.getState().setDetail(true); }}>{t('toolbar.detail')}</button>
            )}
            <button type="button" className="btn btn-accent btn-xs" onClick={() => goToStep(hotspotStep(id), setHotspot)}>
              {t('hotspots.configure', { step: t(`steps.${hotspotStep(id)}.name`) })}
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

/** Panel en vivo de las máquinas nuevas (cosechando, pulverizando, descargando, mezclando). */
function MachineSimPanel() {
  const t = useT();
  const f = useFmt();
  const sowing = useStore((s) => s.sowing);
  const scene = useStore((s) => s.scene);
  const config = useStore((s) => s.config);
  const lang = useStore((s) => s.lang);
  const units = useStore((s) => s.units);
  const params = useStore((s) => s.machineParams[s.config.family]) ?? {};
  const mp = useMachinePerf();
  const [, force] = useState(0);
  useEffect(() => {
    if (scene !== 'field') return;
    const id = window.setInterval(() => force((x) => x + 1), 250);
    return () => window.clearInterval(id);
  }, [scene]);
  if (scene !== 'field' || !mp) return null;
  const m = runtime.model;
  const live = runtime.speed * 3.6;
  const kpis: { k: string; v: string }[] = [];
  if (config.family === 'header' || config.family === 'sprayer') {
    const speed = !sowing ? (live < 0.5 ? 0 : live) : Math.abs(live - (params.speedKmh ?? 0)) < 0.15 ? params.speedKmh : live;
    const haH = (mp.haPerHour ?? 0) * (params.speedKmh ? speed / params.speedKmh : 0);
    kpis.push({ k: t('sim.speed'), v: f.q(speed, 'speed', 1) }, { k: t('sim.haH'), v: f.q(haH, 'areaRate', config.family === 'header' ? 2 : 1) });
    if (config.family === 'header') {
      kpis.push({ k: t('perf.k.harvestTH'), v: f.q(haH * (params.yieldTHa ?? 9), 'massRate', 1) }, { k: t('rows.count'), v: String(config.rows) });
    } else {
      const sm = m && !isSeederModel(m) ? (m as SprayerModel) : null;
      kpis.push({ k: t('perf.k.nozzles'), v: String(sm?.nozzleX.length ?? 0) }, { k: t('params.rateLHa'), v: f.q(params.rateLHa ?? 80, 'flowPerArea', 0) });
    }
  } else if (config.family === 'cart') {
    const cm = m && !isSeederModel(m) ? (m as CartModel) : null;
    const cap = cm?.L.capacity ?? 0;
    kpis.push(
      { k: t('sim.inCart'), v: f.q(cap * (cm?.fill ?? 0), 'massT', 1) },
      { k: t('sim.inTruck'), v: f.q(cap * 0.85 * (cm?.truckFill ?? 0), 'massT', 1) },
      { k: t('sim.augerRate'), v: `${f.n(cm?.L.auger.tpm ?? 0, 1)} t/min` },
      ...mp.kpis.slice(0, 1).map((k) => ({ k: t(`perf.k.${k.id}`), v: formatKpi(k, lang, units) })),
    );
  } else {
    kpis.push(...mp.kpis.slice(0, 3).map((k) => ({ k: t(`perf.k.${k.id}`), v: formatKpi(k, lang, units) })), { k: t('sim.mixing'), v: sowing ? t('sim.on') : t('sim.off') });
  }
  return (
    <div className={`sim${sowing ? '' : ' is-paused'}`}>
      <div className="sim-kpis">
        {kpis.map((x, i) => (
          <div key={x.k} className={i >= 3 ? 'sim-k-extra' : undefined}><span>{x.k}</span><strong>{x.v}</strong></div>
        ))}
      </div>
      {!sowing && <div className="sim-section ok"><span>{t(`families.${config.family}.play`)} ▶</span></div>}
    </div>
  );
}

/** Panel flotante en vivo durante la siembra (lee el estado por frame cada 250 ms). */
export function SimPanel() {
  const family = useStore((s) => s.config.family);
  return family === 'seeder' ? <SeederSimPanel /> : <MachineSimPanel />;
}

function SeederSimPanel() {
  const t = useT();
  const f = useFmt();
  const sowing = useStore((s) => s.sowing);
  const scene = useStore((s) => s.scene);
  const config = useStore((s) => s.config);
  const field = useStore((s) => s.field);
  const perf = usePerformance();
  const [, force] = useState(0);
  useEffect(() => {
    if (scene !== 'field') return;
    const id = window.setInterval(() => force((x) => x + 1), 250);
    return () => window.clearInterval(id);
  }, [scene]);
  if (scene !== 'field') return null;
  // velocidad en vivo: detenido = 0 (sin arrastre de la desaceleración); en régimen = la elegida, así la
  // capacidad usa la misma fórmula y el mismo redondeo que la tarjeta de rendimiento
  const live = runtime.speed * 3.6;
  const speedKmh = !sowing ? (live < 0.5 ? 0 : live) : Math.abs(live - field.speedKmh) < 0.15 ? field.speedKmh : live;
  const haH = speedKmh === field.speedKmh ? perf.haPerHour : capacityHaH(perf.widthM, speedKmh, field.efficiency);
  const sc = config.selections.sectionControl === 'on';
  const rows = config.rows;
  const crop = getCrop(field.crop);
  const saving = runtime.sim.headlandPct;
  const seedsSaved = (runtime.sim.savedM2 * perf.seedsPerHa) / 10000;
  const overlapHa = runtime.sim.overlapM2 / 10000;
  return (
    <div className={`sim${sowing ? '' : ' is-paused'}`}>
      <div className="sim-kpis">
        <div><span>{t('sim.speed')}</span><strong>{f.q(speedKmh, 'speed', 1)}</strong></div>
        <div><span>{t('sim.haH')}</span><strong>{f.q(haH, 'areaRate', 2)}</strong></div>
        <div className="sim-k-extra"><span>{t('sim.seedsPerM')}</span><strong><span className="seed-dot" style={{ background: crop.color }} aria-hidden /> {f.n(f.conv(field.seedsPerM, 'perLength'), 1)}</strong></div>
        <div><span>{t('sim.rowsActive')}</span><strong>{runtime.sim.activeRows || rows}/{rows}</strong></div>
      </div>
      <div className="sim-rows" aria-hidden>
        {Array.from({ length: rows }, (_, i) => (
          <span key={i} className={runtime.rowOn[i] ? 'on' : 'off'} />
        ))}
      </div>
      {/* detenido: sin avisos; la superposición sólo se muestra si es mayor que cero (con el redondeo visible) */}
      {(sowing || speedKmh > 0) && (
      <div className={`sim-section ${sc ? 'ok' : 'warn'}`}>
        {runtime.sim.headlandActive && <strong>{t('sim.headland')} · </strong>}
        {sc ? (
          <span>
            {t('sim.sectionOn')}
            {runtime.sim.headlandActive && (
              <>
                {' · '}
                {t('sim.saving')}: <strong>{f.n(saving * 100, 0)} %</strong>
              </>
            )}
            {seedsSaved > 0 && <> · <strong>{f.n(seedsSaved, 0)}</strong> {t('perf.seedsPerHa').split(' ')[0].toLowerCase()} ✓</>}
          </span>
        ) : (
          <span>
            {overlapHa >= 0.005 ? `${t('sim.sectionOff')} · ${t('sim.overlap')}: ${f.q(overlapHa, 'area', 2)}` : t('sim.tryIt')}
          </span>
        )}
      </div>
      )}
    </div>
  );
}

export function DetailLegend() {
  const t = useT();
  const detail = useStore((s) => s.detail);
  const exploded = useStore((s) => s.exploded);
  const setExploded = useStore((s) => s.setExploded);
  if (!detail) return null;
  return (
    <div className="detail-legend">
      <strong>{t('detail.title')}</strong>
      <span className="muted small">{t('detail.subtitle')}</span>
      <button type="button" className={`btn btn-secondary btn-xs${exploded ? ' is-sel' : ''}`} aria-pressed={exploded} onClick={() => setExploded(!exploded)}>
        {exploded ? t('toolbar.assemble') : t('toolbar.explode')}
      </button>
    </div>
  );
}

/** Texto de botón con el ancho del más largo de sus estados (la barra no se mueve al cambiar). */
function StableLabel({ current, all, className }: { current: string; all: string[]; className?: string }) {
  return (
    <span className={`stable ${className ?? ''}`}>
      {all.map((x) => (
        <span key={x} className="stable-ghost" aria-hidden>{x}</span>
      ))}
      <span className="stable-cur">{current}</span>
    </span>
  );
}

/** Barra de progreso mientras una captura espera la imagen refinada (tope 4 s). */
export function CaptureProgress() {
  const t = useT();
  const [p, setP] = useState<number | null>(null);
  useEffect(() => {
    const id = window.setInterval(() => {
      setP(captureState.busy && (refineState.active || refineState.force) ? Math.min(1, refineState.samples / Math.max(1, refineState.target)) : null);
    }, 120);
    return () => window.clearInterval(id);
  }, []);
  if (p === null) return null;
  return (
    <div className="capture-progress" role="progressbar" aria-label={t('toolbar.refining')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}>
      <span>{t('toolbar.refining')}</span>
      <div className="capture-progress-bar"><i style={{ width: `${p * 100}%` }} /></div>
    </div>
  );
}

/** Indicador mientras la máquina se pliega/despliega (la animación tarda unos segundos). */
export function PoseBadge() {
  const t = useT();
  const pose = useStore((s) => s.pose);
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => {
      const p = runtime.model?.state.poseT ?? (pose === 'transport' ? 1 : 0);
      const target = pose === 'transport' ? 1 : 0;
      setMoving(Math.abs(p - target) > 0.01);
    }, 150);
    return () => window.clearInterval(id);
  }, [pose]);
  if (!moving) return null;
  return (
    <div className="pose-badge" role="status">
      <span className="spinner" aria-hidden /> {t(pose === 'transport' ? 'toolbar.folding' : 'toolbar.unfolding')}
    </div>
  );
}

/** Pantalla de carga con silueta y progreso real (descarga de HDRI y texturas). */
export function LoadingScreen() {
  const t = useT();
  const family = useStore((s) => s.config.family);
  // imagen de carga renderizada desde el LOD0 de cada máquina (tools/report/posters.mjs, en models:build)
  const poster = `posters/${slugOf(family)}.jpg`;
  const ready = useStore((s) => s.viewerReady);
  const { progress, active } = useProgress();
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (ready) {
      const id = window.setTimeout(() => setGone(true), 600);
      return () => window.clearTimeout(id);
    }
  }, [ready]);
  if (gone) return null;
  const pct = ready ? 100 : Math.max(8, Math.min(96, active ? progress : 60));
  return (
    <div className={`loader${ready ? ' is-done' : ''}`} role="status" aria-live="polite">
      <img className="loader-poster" src={`${import.meta.env.BASE_URL}${poster}`} alt="" aria-hidden decoding="async" onLoad={(e) => e.currentTarget.setAttribute('data-ok', '')} onError={(e) => (e.currentTarget.style.display = 'none')} />
      <svg className="loader-svg" viewBox="0 0 320 120" aria-hidden>
        <defs>
          <clipPath id="fillclip">
            <rect x="0" y="0" width={(320 * pct) / 100} height="120" />
          </clipPath>
        </defs>
        <g className="loader-sil">
          <Silhouette family={family} />
        </g>
        <g className="loader-fill" clipPath="url(#fillclip)">
          <Silhouette family={family} />
        </g>
      </svg>
      <div className="loader-bar"><span style={{ width: `${pct}%` }} /></div>
      <span className="loader-text">{family === 'seeder' ? t('app.loading') : t(`families.${family}.loading`)} {Math.round(pct)} %</span>
    </div>
  );
}

/** Silueta de carga de cada máquina. */
function Silhouette({ family }: { family: string }) {
  switch (family) {
    case 'header':
      return (
        <g fill="currentColor">
          <rect x="24" y="44" width="272" height="34" rx="4" />
          {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${26 + i * 22.6} 78 l11.3 34 l11.3 -34z`} />)}
          <rect x="138" y="18" width="44" height="28" rx="3" opacity="0.8" />
        </g>
      );
    case 'sprayer':
      return (
        <g fill="currentColor">
          <rect x="6" y="64" width="308" height="5" rx="2" />
          <rect x="112" y="22" width="96" height="48" rx="22" />
          <circle cx="128" cy="92" r="20" />
          <circle cx="192" cy="92" r="20" />
          {Array.from({ length: 24 }, (_, i) => <path key={i} d={`M${12 + i * 12.6} 69 l-6 26 h12z`} opacity="0.45" />)}
          <path d="M208 60 h70 l10 6 h-80z" opacity="0.8" />
        </g>
      );
    case 'cart':
      return (
        <g fill="currentColor">
          <path d="M92 20 h136 l-22 52 h-92z" />
          <rect x="52" y="6" width="58" height="10" rx="5" transform="rotate(-24 100 16)" />
          <rect x="96" y="24" width="10" height="56" rx="4" />
          <circle cx="138" cy="94" r="22" />
          <circle cx="186" cy="94" r="22" />
          <path d="M228 66 l64 12 v6 l-64 -8z" opacity="0.8" />
        </g>
      );
    case 'mixer':
      return (
        <g fill="currentColor">
          <path d="M78 18 h82 l-10 64 h-62z" />
          <path d="M162 18 h82 l-10 64 h-62z" />
          <rect x="70" y="82" width="182" height="8" rx="3" />
          <circle cx="160" cy="102" r="14" />
          <path d="M252 84 l52 10 v6 l-52 -8z" opacity="0.8" />
        </g>
      );
    default:
      return <SeederSilhouette />;
  }
}

function SeederSilhouette() {
  return (
    <g fill="currentColor">
      <rect x="110" y="18" width="100" height="34" rx="6" />
      <path d="M118 52h84l-20 16h-44z" />
      <rect x="20" y="70" width="280" height="9" rx="3" />
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i}>
          <rect x={27 + i * 23} y="79" width="6" height="18" rx="2" />
          <circle cx={30 + i * 23} cy="104" r="9" />
        </g>
      ))}
      <path d="M150 74l-110 -2 -24 6 2 4 22 -4z" opacity="0.8" />
    </g>
  );
}

export function NoWebGL() {
  const t = useT();
  const family = useStore((s) => s.config.family);
  const poster = `posters/${slugOf(family)}.jpg`;
  return (
    <div className="nowebgl" role="note">
      {poster ? (
        <img className="nowebgl-img" src={`${import.meta.env.BASE_URL}${poster}`} alt={t(`families.${family}.name`)} onError={(e) => (e.currentTarget.style.display = 'none')} />
      ) : (
        <svg viewBox="0 0 320 120" className="loader-svg" aria-hidden>
          <g className="loader-fill"><SeederSilhouette /></g>
        </svg>
      )}
      <h2>{t('app.noWebglTitle')}</h2>
      <p>{t('app.noWebglBody')}</p>
    </div>
  );
}

/** Grabación del video de la configuración: progreso (con cancelar) y, al terminar, descargar o compartir. */
export function VideoOverlay() {
  const t = useT();
  const v = useVideo();
  if (v.phase === 'idle') return null;
  if (v.phase === 'recording') {
    const pct = v.total ? Math.round((v.step / (v.total + 1)) * 100) : 0;
    return (
      <div className="video-veil" role="dialog" aria-modal="true" aria-label={t('video.recording')}>
        <div className="video-card">
          <div className="video-head"><span className="video-dot" aria-hidden /> <strong>{t('video.recording')}</strong></div>
          <div className="video-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>
          <p className="video-sub">{v.total ? t('video.step', { n: Math.max(1, v.step), total: v.total }) : t('video.standard')} · {t('video.hint')}</p>
          <button type="button" className="btn btn-ghost btn-xs" onClick={cancelVideo}>{t('video.cancel')}</button>
        </div>
      </div>
    );
  }
  const err = v.phase === 'error';
  return (
    <div className="video-veil" role="dialog" aria-modal="true" aria-label={err ? t('video.failed') : t('video.ready')}>
      <div className="video-card">
        <div className="video-head"><strong>{err ? (v.error === 'unsupported' ? t('video.unsupported') : t('video.failed')) : t('video.ready')}</strong></div>
        {!err && <video className="video-preview" src={v.url} controls playsInline muted />}
        {!err && <p className="video-sub">{t('video.readyHint', { file: v.filename })}</p>}
        <div className="video-actions">
          {!err && canShareVideo() && (
            <button type="button" className="btn btn-accent btn-xs" onClick={() => void shareVideo(v.filename)}><IconShare size={15} /> {t('video.share')}</button>
          )}
          {!err && <a className="btn btn-ghost btn-xs" href={v.url} download={v.filename}>{t('video.download')}</a>}
          <button type="button" className="btn btn-ghost btn-xs" onClick={closeVideo}>{t('video.close')}</button>
        </div>
      </div>
    </div>
  );
}
