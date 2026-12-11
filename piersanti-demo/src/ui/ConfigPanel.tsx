import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../state/store';
import { useT } from '../i18n/useT';
import { useFmt } from './format';
import { catalogOf, getGroup, getModel, rowsRange, usesRows, widthM } from '../domain/catalog';
import { isGroupVisible, optionStatus } from '../domain/rules';
import { fromPrice, optionPrice, recommendedPrice } from '../domain/pricing';
import { checkTransport } from '../domain/transport';
import { useMachineWarnings, useTransportCheck } from './hooks';
import { IconBack, IconChevron, IconInfo, IconWarn, IconCheck } from './icons';
import brand from '../config/brand.json';
import ral from '../config/ral.json';
import type { Lang } from '../domain/types';

function PriceTag({ amount, standard }: { amount: number; standard: boolean }) {
  const t = useT();
  const f = useFmt();
  const hide = useStore((s) => s.hidePrices);
  if (hide) return standard ? <span className="tag tag-std">{t('status.standard')}</span> : null;
  if (amount === 0) return <span className="tag tag-std">{standard ? t('status.standard') : t('status.included')}</span>;
  return <span className="tag tag-price">+{f.money(amount)}</span>;
}

function OptionCard({ group, option }: { group: string; option: string }) {
  const t = useT();
  const config = useStore((s) => s.config);
  const select = useStore((s) => s.select);
  const g = getGroup(group)!;
  const def = g.options.find((o) => o.id === option)!;
  const selected = config.selections[group] === option;
  const status = optionStatus(config, group, option);
  const price = optionPrice(config, group, option);
  const disabled = status.state === 'disabled';
  const reason = disabled ? status.ruleIds.map((r) => t(`rules.${r}`)).join(' ') : '';
  const adjusts =
    status.state === 'adjusts'
      ? status.notices.map((n) => `${t(`groups.${n.group}.name`)}: ${t(`options.${n.group}.${n.to}.name`)}`).join(' · ')
      : '';
  const desc = t(`options.${group}.${option}.desc`);
  const road = (group === 'transport' || g.road) && !disabled ? <RoadWarning group={group} option={option} /> : null;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-disabled={disabled}
      className={`opt${selected ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}`}
      onClick={() => !disabled && select(group, option)}
      title={disabled ? `${t('status.disabled')}: ${reason}` : adjusts ? `${t('status.adjusts')} ${adjusts}` : undefined}
    >
      <span className="opt-radio" aria-hidden>{selected && <IconCheck size={14} />}</span>
      <span className="opt-body">
        <span className="opt-name">{t(`options.${group}.${option}.name`)}</span>
        {desc && <span className="opt-desc">{desc}</span>}
        {disabled && (
          <span className="opt-why">
            <IconInfo size={14} /> {reason}
          </span>
        )}
        {!disabled && adjusts && (
          <span className="opt-adjust">
            <IconWarn size={14} /> {t('status.adjusts')} {adjusts}
          </span>
        )}
        {road}
        {def.leadTimeDays ? <span className="opt-lead">{t('status.leadTime', { days: def.leadTimeDays })}</span> : null}
      </span>
      <span className="opt-price">
        <PriceTag amount={price} standard={def.standard} />
      </span>
    </button>
  );
}

/** Aviso en la tarjeta de transporte: cómo queda la máquina en ruta con esa opción. */
function RoadWarning({ group, option }: { group: string; option: string }) {
  const t = useT();
  const f = useFmt();
  const config = useStore((s) => s.config);
  const profile = useStore((s) => s.transportProfile);
  const chk = useMemo(() => checkTransport({ ...config, selections: { ...config.selections, [group]: option } }, profile), [config, group, option, profile]);
  if (chk.level === 'green') return <span className="opt-road ok"><IconCheck size={14} /> {t('transport.optOk', { w: f.q(chk.width.value, 'length', 2), h: f.q(chk.height.value, 'length', 2) })}</span>;
  // máquinas nuevas: si lo que pasa del límite es el largo del conjunto (carro, cosechadora), decirlo
  const rank = { green: 0, yellow: 1, red: 2 };
  if (config.family !== 'seeder' && rank[chk.length.level] >= rank[chk.width.level] && rank[chk.length.level] >= rank[chk.height.level]) {
    return (
      <span className={`opt-road ${chk.level}`}>
        <IconWarn size={14} /> {t(`transport.optLen.${chk.level}`, { w: f.q(chk.width.value, 'length', 2), h: f.q(chk.height.value, 'length', 2), l: f.q(chk.length.value, 'length', 1) })}
      </span>
    );
  }
  return (
    <span className={`opt-road ${chk.level}`}>
      <IconWarn size={14} /> {t(`transport.opt.${chk.level}`, { width: f.q(widthM(config), 'length', 2), w: f.q(chk.width.value, 'length', 2), h: f.q(chk.height.value, 'length', 2) })}
    </span>
  );
}

/** Resumen del chequeo de ruta, arriba del paso donde se decide cómo viaja (con la opción que lo mejora). */
function TransportCheckCard({ groups }: { groups: string[] }) {
  const t = useT();
  const f = useFmt();
  const chk = useTransportCheck();
  const config = useStore((s) => s.config);
  const profile = useStore((s) => s.transportProfile);
  const select = useStore((s) => s.select);
  const order = { green: 0, yellow: 1, red: 2 };
  // la mejor alternativa (una sola opción distinta) dentro de los grupos de ruta del paso
  const alt = useMemo(() => {
    let best: { group: string; option: string; level: number } | null = null;
    for (const g of groups) {
      const def = getGroup(g);
      if (!def) continue;
      for (const o of def.options) {
        if (o.id === config.selections[g] || optionStatus(config, g, o.id).state === 'disabled') continue;
        const lv = order[checkTransport({ ...config, selections: { ...config.selections, [g]: o.id } }, profile).level];
        if (lv < order[chk.level] && (!best || lv < best.level)) best = { group: g, option: o.id, level: lv };
      }
    }
    return best;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, profile, chk.level, groups.join()]);
  const other = alt?.option ?? '';
  const better = !!alt;
  return (
    <div id="transport-check" className={`tr-card tr-${chk.level}`} role={chk.level === 'red' ? 'alert' : 'status'}>
      <div className="tr-card-head">
        <span className={`light light-${chk.level}`} aria-hidden />
        <strong>{t(`price.road.${chk.level}`)}</strong>
        <span className="tr-dims">{f.q(chk.width.value, 'length', 2)} × {f.q(chk.height.value, 'length', 2)}</span>
      </div>
      <p>{t(`transport.${chk.level}`)}</p>
      {better && (
        <button type="button" className="btn btn-secondary btn-xs" onClick={() => select(alt!.group, other)}>
          {t('transport.switchTo', { mode: t(`options.${alt!.group}.${other}.name`) })}
        </button>
      )}
    </div>
  );
}

function GroupBlock({ id }: { id: string }) {
  const t = useT();
  const config = useStore((s) => s.config);
  const g = getGroup(id);
  if (!g) return null;
  if (!isGroupVisible(id, config) && g.collapse) return null;
  if (!isGroupVisible(id, config)) {
    // se mantiene el lugar (el panel no salta) con las opciones deshabilitadas
    return (
      <fieldset className="group is-na" disabled>
        <legend className="group-title">{t(`groups.${id}.name`)}</legend>
        <p className="muted small na-note">{t(`groups.${id}.na`)}</p>
        <div className={`opts${g.type === 'toggle' ? ' opts-toggle' : ''}`} aria-hidden>
          {g.options.map((o) => (
            <div key={o.id} className="opt is-disabled">
              <span className="opt-radio" aria-hidden />
              <span className="opt-body"><span className="opt-name">{t(`options.${id}.${o.id}.name`)}</span></span>
            </div>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <fieldset className="group">
      <legend className="group-title">{t(`groups.${id}.name`)}</legend>
      <div className={`opts${g.type === 'toggle' ? ' opts-toggle' : ''}`} role="radiogroup" aria-label={t(`groups.${id}.name`)}>
        {g.options.map((o) => (
          <OptionCard key={o.id} group={id} option={o.id} />
        ))}
      </div>
    </fieldset>
  );
}

function StepModel() {
  const t = useT();
  const f = useFmt();
  const config = useStore((s) => s.config);
  const setModel = useStore((s) => s.setModel);
  const hide = useStore((s) => s.hidePrices);
  const destination = useStore((s) => s.destination);
  const cat = catalogOf(config);
  const rowsFam = usesRows(config.family);
  return (
    <div className="models" role="radiogroup" aria-label={t('steps.model.name')}>
      {cat.models.map((m) => {
        const from = fromPrice(m.id, destination);
        const rec = recommendedPrice(m.id, destination);
        const sel = config.model === m.id;
        const range = rowsRange(m, config.spacingCm);
        return (
          <button key={m.id} type="button" role="radio" aria-checked={sel} className={`model${sel ? ' is-selected' : ''}`} onClick={() => setModel(m.id)}>
            <span className="model-tier">{t(`models.${m.id}.tier`)}</span>
            <span className="model-name">{t(`models.${m.id}.name`)}</span>
            {rowsFam && <span className="model-rows">{t('models.rowsRange', { min: range.min, max: range.max })}</span>}
            <span className="model-desc">{t(`models.${m.id}.desc`)}</span>
            {!hide && (
              <span className="model-from">
                {t('models.from')} <strong>{f.money(from)}</strong>
                <span className="model-rec">{t('models.recommended')}: {f.money(rec)}</span>
              </span>
            )}
            <ModelGlyph tier={m.tier} family={config.family} />
          </button>
        );
      })}
    </div>
  );
}

function ModelGlyph({ tier, family }: { tier: string; family: string }) {
  const n = { compact: 5, medium: 8, large: 11, xl: 15 }[tier] ?? 8;
  if (family !== 'seeder') return <FamilyGlyph family={family} scale={0.6 + n / 25} />;
  return (
    <svg className="model-glyph" viewBox="0 0 160 26" aria-hidden>
      <rect x={80 - n * 5} y="6" width={n * 10} height="4" rx="1.5" fill="currentColor" />
      {Array.from({ length: n }, (_, i) => (
        <circle key={i} cx={80 - n * 5 + 5 + i * 10} cy="18" r="3.2" fill="currentColor" opacity="0.65" />
      ))}
    </svg>
  );
}

function StepRows() {
  const t = useT();
  const f = useFmt();
  const config = useStore((s) => s.config);
  const setRows = useStore((s) => s.setRows);
  const setSpacing = useStore((s) => s.setSpacing);
  const model = getModel(config.model, config.family);
  const range = rowsRange(model, config.spacingCm);
  const w = widthM(config);
  const cat = catalogOf(config);
  return (
    <div className="rows-step">
      <div className="field">
        <label className="field-label" htmlFor="rows-range">{t('rows.count')}</label>
        <div className="stepper">
          <button type="button" className="btn-icon" aria-label={t('rows.decrease')} onClick={() => setRows(config.rows - 1)} disabled={config.rows <= range.min}>−</button>
          <output className="stepper-value" aria-live="polite">{config.rows}</output>
          <button type="button" className="btn-icon" aria-label={t('rows.increase')} onClick={() => setRows(config.rows + 1)} disabled={config.rows >= range.max}>+</button>
        </div>
        <input id="rows-range" type="range" min={range.min} max={range.max} step={1} value={config.rows} onChange={(e) => setRows(+e.target.value)} />
        <div className="range-ends"><span>{range.min}</span><span>{range.max}</span></div>
      </div>
      <fieldset className="group">
        <legend className="group-title">{t('rows.spacing')}</legend>
        <div className="chips" role="radiogroup" aria-label={t('rows.spacing')}>
          {cat.spacingsCm.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={config.spacingCm === s} className={`chip${config.spacingCm === s ? ' is-selected' : ''}`} onClick={() => setSpacing(s)}>
              {f.q(s, 'lengthCm', s % 1 ? 1 : f.units === 'imperial' ? 1 : 0)}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="width-card">
        <span className="width-label">{t('rows.width')}</span>
        <span className="width-value">{f.q(w, 'length', 2)}</span>
        <span className="width-formula">{t('rows.formula', { rows: config.rows, spacing: f.q(config.spacingCm, 'lengthCm', 1) })}</span>
      </div>
    </div>
  );
}

/** Avisos de la configuración (no bloquean) con la opción sugerida, en el paso del grupo involucrado. */
function WarningsCard({ groups }: { groups: string[] }) {
  const t = useT();
  const warnings = useMachineWarnings();
  const select = useStore((s) => s.select);
  const list = warnings.filter((w) => groups.includes(w.group));
  if (!list.length) return null;
  return (
    <>
      {list.map((w) => (
        <div key={w.id} className={`tr-card tr-${w.level === 'warn' ? 'yellow' : 'green'} warn-card`} role={w.level === 'warn' ? 'alert' : 'status'} data-testid={`warning-${w.id}`}>
          <div className="tr-card-head">
            {w.level === 'warn' ? <IconWarn size={16} /> : <IconInfo size={16} />}
            <strong>{t(w.level === 'warn' ? 'warnings.title' : 'warnings.info')}</strong>
          </div>
          <p>{t(`warnings.${w.id}`, w.vars)}</p>
          {w.suggest && (
            <button type="button" className="btn btn-secondary btn-xs" onClick={() => select(w.suggest!.group, w.suggest!.option)}>
              {t('transport.switchTo', { mode: t(`options.${w.suggest.group}.${w.suggest.option}.name`) })}
            </button>
          )}
        </div>
      ))}
    </>
  );
}

/** Ícono simple de cada máquina (selector y tarjetas de modelo). */
export function FamilyGlyph({ family, scale = 1 }: { family: string; scale?: number }) {
  const k = Math.max(0.6, Math.min(1.25, scale));
  const tr = `translate(80 13) scale(${k}) translate(-80 -13)`;
  return (
    <svg className="model-glyph" viewBox="0 0 160 26" aria-hidden>
      <g transform={tr} fill="currentColor">
        {family === 'header' && (
          <>
            <rect x="22" y="13" width="116" height="7" rx="2" />
            {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${24 + i * 11.6} 13 l5.8 -9 l5.8 9z`} opacity="0.75" />)}
          </>
        )}
        {family === 'sprayer' && (
          <>
            <rect x="6" y="9" width="148" height="2.5" rx="1" />
            <rect x="62" y="3" width="36" height="14" rx="6" />
            <circle cx="68" cy="21" r="4" /><circle cx="92" cy="21" r="4" />
            {Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${10 + i * 10.4} 12 l-2.5 6 h5z`} opacity="0.55" />)}
          </>
        )}
        {family === 'cart' && (
          <>
            <path d="M48 3 h56 l-8 14 h-40z" />
            <rect x="100" y="2" width="38" height="3" rx="1.5" transform="rotate(-18 100 4)" />
            <circle cx="66" cy="21" r="4.5" /><circle cx="86" cy="21" r="4.5" />
          </>
        )}
        {family === 'mixer' && (
          <>
            <path d="M52 3 h56 l-6 15 h-44z" />
            <rect x="46" y="17" width="68" height="3" rx="1.5" />
            <circle cx="80" cy="22" r="3.5" />
            <path d="M70 6 q10 6 20 0" fill="none" stroke="var(--bg, #fff)" strokeWidth="1.6" />
          </>
        )}
        {family === 'seeder' && (
          <>
            <rect x="20" y="6" width="120" height="4" rx="1.5" />
            {Array.from({ length: 10 }, (_, i) => <circle key={i} cx={26 + i * 12} cy="18" r="3.2" opacity="0.65" />)}
          </>
        )}
      </g>
    </svg>
  );
}

function ColorPicker({ which }: { which: 'main' | 'accent' }) {
  const t = useT();
  const lang = useStore((s) => s.lang) as Lang;
  const config = useStore((s) => s.config);
  const setColors = useStore((s) => s.setColors);
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const current = which === 'main' ? config.colors.main : config.colors.accent;
  const currentRal = which === 'main' ? config.colors.mainRal : config.colors.accentRal;
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return ral.colors.filter((c) => !s || c.ral.toLowerCase().includes(s) || (c.names as Record<string, string>)[lang].toLowerCase().includes(s) || c.names.en.toLowerCase().includes(s));
  }, [q, lang]);
  const pick = (hex: string, code: string) => setColors(which === 'main' ? { main: hex, mainRal: code } : { accent: hex, accentRal: code });
  const brandSwatch = which === 'main' ? brand.machinePalette[0] : brand.machinePalette[1];
  return (
    <fieldset className="group">
      <legend className="group-title">{t(which === 'main' ? 'custom.mainColor' : 'custom.accentColor')}</legend>
      <div className="swatches">
        <button type="button" className={`swatch swatch-brand${currentRal.startsWith('brand') ? ' is-selected' : ''}`} style={{ background: brandSwatch.hex }} onClick={() => pick(brandSwatch.hex, brandSwatch.ral)} aria-label={`${t('custom.brandColors')}: ${brandSwatch.name}`} title={brandSwatch.name} />
        <span className="swatch-current" style={{ background: current }} aria-hidden />
        <span className="swatch-code">{currentRal.startsWith('brand') ? t('custom.brandColors') : currentRal}</span>
      </div>
      <input className="input" type="search" placeholder={t('custom.ralSearch')} aria-label={t('custom.ralSearch')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="ral-grid" role="listbox" aria-label={t('custom.ralSearch')}>
        {list.length === 0 && <span className="muted">{t('custom.noResults')}</span>}
        {(all || q.trim() ? list : collapsed(list, currentRal)).map((c) => (
          <button key={c.ral} type="button" role="option" aria-selected={currentRal === c.ral} className={`ral${currentRal === c.ral ? ' is-selected' : ''}`} onClick={() => pick(c.hex, c.ral)} title={`${c.ral} · ${(c.names as Record<string, string>)[lang]}`}>
            <span className="ral-chip" style={{ background: c.hex }} />
            <span className="ral-code">{c.ral.replace('RAL ', '')}</span>
          </button>
        ))}
      </div>
      {!q.trim() && list.length > COLLAPSED && (
        <button type="button" className="link small ral-more" onClick={() => setAll(!all)} aria-expanded={all}>
          {all ? t('custom.fewerColors') : t('custom.allColors', { n: list.length })}
        </button>
      )}
    </fieldset>
  );
}

const COLLAPSED = 14;
/** Primeras dos filas de colores (y el elegido, si no está entre ellas). */
function collapsed<T extends { ral: string }>(list: T[], currentRal: string): T[] {
  const head = list.slice(0, COLLAPSED);
  const cur = list.find((c) => c.ral === currentRal);
  if (cur && !head.includes(cur)) head[head.length - 1] = cur;
  return head;
}

function StepCustom() {
  const t = useT();
  const config = useStore((s) => s.config);
  const setText = useStore((s) => s.setText);
  const logoUrl = useStore((s) => s.logoUrl);
  const setLogo = useStore((s) => s.setLogo);
  const [err, setErr] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const onFile = (file?: File) => {
    setErr('');
    if (!file) return;
    if (file.size > 2 * 1024 * 1024 || !/image\/(png|svg\+xml)/.test(file.type)) {
      setErr(t('custom.logoError'));
      return;
    }
    const r = new FileReader();
    r.onload = () => setLogo(String(r.result));
    r.onerror = () => setErr(t('custom.logoError'));
    r.readAsDataURL(file);
  };
  return (
    <div>
      <ColorPicker which="main" />
      <ColorPicker which="accent" />
      <p className="note">{t('custom.customPaintNote')}</p>
      <fieldset className="group">
        <legend className="group-title">{t('custom.logo')}</legend>
        <p className="muted small">{t('custom.logoHint')}</p>
        <div className="logo-row">
          {logoUrl && <img className="logo-preview" src={logoUrl} alt="" />}
          <button type="button" className="btn btn-secondary" onClick={() => input.current?.click()}>{t('custom.uploadLogo')}</button>
          {logoUrl && <button type="button" className="btn btn-ghost" onClick={() => setLogo(null)}>{t('custom.removeLogo')}</button>}
          <input ref={input} type="file" accept="image/png,image/svg+xml" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
        {err && <p className="error" role="alert">{err}</p>}
        {logoUrl && <p className="muted small">{t('custom.logoNotShared')}</p>}
      </fieldset>
      <div className="field">
        <label className="field-label" htmlFor="custom-text">{t('custom.text')}</label>
        <input id="custom-text" className="input" maxLength={28} placeholder={t('custom.textPlaceholder')} value={config.text} onChange={(e) => setText(e.target.value)} />
      </div>
    </div>
  );
}

export function ConfigPanel() {
  const t = useT();
  const step = useStore((s) => s.step);
  const setStep = useStore((s) => s.setStep);
  const focus = useStore((s) => s.focus);
  const family = useStore((s) => s.config.family);
  const steps = catalogOf(family).steps;
  const cur = steps[Math.min(step, steps.length - 1)];
  const roadGroups = cur.groups.filter((g) => g === 'transport' || getGroup(g)?.road);
  const go = (i: number) => {
    setStep(i);
    const f = steps[i].focus;
    if (f) focus(f);
  };
  return (
    <section className="config" aria-label={t('a11y.panel')} id="config-panel">
      <nav className="stepper-nav" aria-label={t('nav.step', { n: step + 1, total: steps.length })}>
        <ol>
          {steps.map((s, i) => (
            <li key={s.id}>
              <button type="button" className={`step-tab${i === step ? ' is-active' : ''}${i < step ? ' is-done' : ''}`} aria-current={i === step ? 'step' : undefined} onClick={() => go(i)}>
                <span className="step-num">{i + 1}</span>
                <span className="step-name">{t(`steps.${s.id}.name`)}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div className="step-head">
        <span className="step-kicker">{t('nav.step', { n: step + 1, total: steps.length })}</span>
        <h2 className="step-title">{t(`steps.${cur.id}.name`)}</h2>
        <p className="step-hint">{t(cur.id === 'model' && family !== 'seeder' ? 'steps.model.hintMachine' : `steps.${cur.id}.hint`)}</p>
      </div>
      <div className="step-body">
        <motion.div key={cur.id} initial={{ opacity: 0.35, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.14, ease: 'easeOut' }}>
          {cur.id === 'model' && <StepModel />}
          {cur.id === 'rows' && <StepRows />}
          {(cur.id === 'transport' || roadGroups.length > 0) && <TransportCheckCard groups={roadGroups} />}
          <WarningsCard groups={cur.groups} />
          {cur.id === 'custom' && <StepCustom />}
          {cur.groups.map((g) => (
            <GroupBlock key={g} id={g} />
          ))}
        </motion.div>
      </div>
      <div className="step-nav">
        <button type="button" className="btn btn-ghost" onClick={() => go(Math.max(0, step - 1))} disabled={step === 0}>
          <IconBack size={18} /> {t('nav.back')}
        </button>
        {step < steps.length - 1 ? (
          <button type="button" className="btn btn-next" onClick={() => go(step + 1)}>
            {t('nav.next')}: {t(`steps.${steps[step + 1].id}.name`)} <IconChevron size={16} />
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => useStore.getState().openModal('summary')}>
            {t('actions.summary')} <IconChevron size={18} />
          </button>
        )}
      </div>
    </section>
  );
}
