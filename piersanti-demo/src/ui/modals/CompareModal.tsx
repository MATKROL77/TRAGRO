import { useStore } from '../../state/store';
import { useT } from '../../i18n/useT';
import { useFmt } from '../format';
import { Modal } from './Modal';
import { computePrice } from '../../domain/pricing';
import { perfSummary, selectedCombine } from '../../domain/machines';
import { catalogOf, usesRows } from '../../domain/catalog';
import { checkTransport } from '../../domain/transport';
import { configNumber, encodeConfig } from '../../domain/url';
import type { Configuration } from '../../domain/types';

export default function CompareModal() {
  const t = useT();
  const f = useFmt();
  const s = useStore();
  // sólo columnas con datos; "Actual" no se repite si es igual a A o a B
  const same = (a?: Configuration, b?: Configuration) => !!a && !!b && encodeConfig(a) === encodeConfig(b);
  const curIs = same(s.config, s.slots.A) ? 'A' : same(s.config, s.slots.B) ? 'B' : null;
  const all: { key: string; label: string; cfg?: Configuration }[] = [
    { key: 'A', label: curIs === 'A' ? `${t('compare.slotA')} (${t('compare.current').toLowerCase()})` : t('compare.slotA'), cfg: s.slots.A },
    { key: 'B', label: curIs === 'B' ? `${t('compare.slotB')} (${t('compare.current').toLowerCase()})` : t('compare.slotB'), cfg: s.slots.B },
    { key: 'C', label: t('compare.current'), cfg: curIs ? undefined : s.config },
  ];
  const cols = all.filter((c) => c.cfg);
  const data = cols.map((c) => {
    if (!c.cfg) return null;
    const price = computePrice(c.cfg, s.destination).total;
    const p = perfSummary(c.cfg, s.field, s.machineParams[c.cfg.family]);
    const tr = checkTransport(c.cfg, s.transportProfile);
    const cfg = c.cfg;
    const sc = selectedCombine(cfg);
    const combine = `${t(`options.combineBrand.${sc.brand}.name`)} ${t(`options.combine_${sc.brand}.${sc.model}.name`)}`;
    const options = catalogOf(cfg).groups.filter((g) => !g.id.startsWith('combine') && !g.options.find((o) => o.id === cfg.selections[g.id])?.standard).map((g) => t(`options.${g.id}.${cfg.selections[g.id]}.name`)).join(' · ') || t('compare.noExtras');
    void tr;
    return { price, width: p.width, haH: p.haH ?? NaN, weight: p.weight, hp: p.hp, tr, number: configNumber(c.cfg), combine, options };
  });
  const best = (k: 'price' | 'weight' | 'haH' | 'width', higher: boolean) => {
    const vals = data.map((d) => (d ? d[k] : NaN)).filter((v) => !Number.isNaN(v));
    // máquinas distintas no se comparan entre sí
    if (new Set(cols.map((c) => c.cfg?.family)).size > 1) return NaN;
    // si todas son iguales no hay "mejor"
    if (vals.length < 2 || vals.every((v) => Math.abs(v - vals[0]) < 1e-6)) return NaN;
    return higher ? Math.max(...vals) : Math.min(...vals);
  };
  const cell = (v: number, k: 'price' | 'weight' | 'haH' | 'width', higher: boolean, text: string) => (
    <span className={Math.abs(v - best(k, higher)) < 1e-6 ? 'is-best' : ''}>{text}</span>
  );
  return (
    <Modal title={t('compare.title')} onClose={() => s.openModal(null)} wide footer={
      <>
        <button type="button" className="btn btn-secondary" onClick={() => s.saveSlot('A')}>{t('actions.saveA')}</button>
        <button type="button" className="btn btn-secondary" onClick={() => s.saveSlot('B')}>{t('actions.saveB')}</button>
      </>
    }>
      {!s.slots.A && !s.slots.B && <p className="muted">{t('compare.empty')}</p>}
      {s.slots.A && !s.slots.B && <p className="cmp-hint">{curIs === 'A' ? t('compare.hintSame') : t('compare.hint')}</p>}
      <div className="cmp-wrap">
        <table className="cmp">
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">{t('compare.feature')}</span></th>
              {cols.map((c, i) => (
                <th key={c.key} scope="col">
                  {c.label}
                  {c.cfg && <span className="muted tiny block">{t(`families.${c.cfg.family}.short`)} · {t(`models.${c.cfg.model}.name`)}{usesRows(c.cfg.family) ? ` · ${c.cfg.rows}×${f.q(c.cfg.spacingCm, 'lengthCm', 1)}` : ''} · {data[i]?.number}</span>}
                  {c.cfg && c.key !== 'C' && <button type="button" className="link small" onClick={() => { s.loadConfig(c.cfg!); s.openModal(null); }}>{t('actions.loadThis')}</button>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!s.hidePrices && (
              <tr><th scope="row">{t('compare.price')}</th>{data.map((d, i) => <td key={i}>{d ? cell(d.price, 'price', false, f.money(d.price)) : '—'}</td>)}</tr>
            )}
            <tr><th scope="row">{t('compare.width')}</th>{data.map((d, i) => <td key={i}>{d && !Number.isNaN(d.width) ? cell(d.width, 'width', true, f.q(d.width, 'length', 2)) : '—'}</td>)}</tr>
            <tr><th scope="row">{t('compare.haH')}</th>{data.map((d, i) => <td key={i}>{d && !Number.isNaN(d.haH) ? cell(d.haH, 'haH', true, f.q(d.haH, 'areaRate', 2)) : '—'}</td>)}</tr>
            <tr><th scope="row">{t('compare.weight')}</th>{data.map((d, i) => <td key={i}>{d ? cell(d.weight, 'weight', false, f.q(d.weight, 'mass', 0)) : '—'}</td>)}</tr>
            <tr><th scope="row">{t('compare.hp')}</th>{data.map((d, i) => <td key={i}>{d ? d.combine : '—'}</td>)}</tr>
            <tr><th scope="row">{t('compare.transport')}</th>{data.map((d, i) => <td key={i}>{d ? d.options : '—'}</td>)}</tr>
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
