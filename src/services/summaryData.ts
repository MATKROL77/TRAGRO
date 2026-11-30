import { catalogOf, getGroup, slugOf, usesRows, widthM } from '../domain/catalog';
import { machinePerf, machineWarnings, type Kpi, type Params } from '../domain/machines';
import { isGroupVisible } from '../domain/rules';
import { computePrice, leadTimeDays, optionPrice, type Destination } from '../domain/pricing';
import { computePerformance, getCrop, type FieldParams } from '../domain/agronomy';
import { checkTransport } from '../domain/transport';
import { configNumber } from '../domain/url';
import { formatMoney, formatNumber, formatQty, convert, unitLabel } from '../domain/units';
import { translate } from '../i18n';
import type { Configuration, Lang, UnitSystem } from '../domain/types';
import brand from '../config/brand.json';

export interface SummaryLine { label: string; value: string; amount: number | null }

export interface SummaryData {
  /** máquina (sembradora, cabezal, pulverizadora, tolva, mixer): viaja en el lead */
  machine: string;
  /** una línea con los datos clave de rendimiento (WhatsApp / email) */
  perfHeadline: string;
  warnings: string[];
  number: string;
  modelName: string;
  title: string;
  lines: SummaryLine[];
  perf: { label: string; value: string }[];
  transport: { label: string; value: string; level: string }[];
  transportMsg: string;
  transportLevel: string;
  total: number;
  totalText: string;
  legend: string;
  leadTime: string;
}

/** Datos del resumen en el idioma y unidades elegidos (comparten Resumen, PDF y WhatsApp). */
/** Texto de un dato de rendimiento (con unidades o con su sufijo traducido). */
export function formatKpi(k: Kpi, lang: Lang, units: UnitSystem): string {
  if (k.hp) return `${k.hp[0]}–${k.hp[1]} ${translate(lang, 'perf.hpUnit')}`;
  if (k.q) return formatQty(k.value, k.q, units, lang, k.digits ?? 1);
  return `${formatNumber(k.value, lang, k.digits ?? 0)}${k.unit ? ` ${translate(lang, k.unit)}` : ''}`;
}

export function buildSummary(cfg: Configuration, field: FieldParams, lang: Lang, units: UnitSystem, destination: Destination, profile?: string, hidePrices = false, params: Params = {}): SummaryData {
  const t = (k: string, v?: Record<string, string | number>) => translate(lang, k, v);
  const q = (v: number, k: Parameters<typeof formatQty>[1], d = 1) => formatQty(v, k, units, lang, d);
  const price = computePrice(cfg, destination);
  const chk = checkTransport(cfg, profile);
  const modelName = t(`models.${cfg.model}.name`);
  const seeder = cfg.family === 'seeder';
  const lines: SummaryLine[] = [
    { label: t('steps.model.name'), value: `${modelName} · ${t(`models.${cfg.model}.tier`)}`, amount: price.lines.find((l) => l.key === 'base')?.amount ?? null },
  ];
  if (usesRows(cfg.family)) lines.push({ label: t('rows.count'), value: `${cfg.rows} × ${q(cfg.spacingCm, 'lengthCm', 1)} = ${q(widthM(cfg), 'length', 2)}`, amount: price.lines.find((l) => l.key === 'rows')?.amount ?? null });
  for (const step of catalogOf(cfg).steps) {
    for (const gid of step.groups) {
      if (!isGroupVisible(gid, cfg)) continue;
      const g = getGroup(gid)!;
      const o = cfg.selections[gid];
      lines.push({ label: t(`groups.${g.id}.name`), value: t(`options.${g.id}.${o}.name`), amount: optionPrice(cfg, g.id, o) || null });
    }
  }
  const colorName = (code: string, hex: string) => (code.startsWith('brand') ? `${t('custom.brandColors')} (${hex})` : `${code} (${hex})`);
  lines.push({ label: t('custom.mainColor'), value: colorName(cfg.colors.mainRal, cfg.colors.main), amount: price.lines.find((l) => l.key === 'customPaint')?.amount ?? null });
  lines.push({ label: t('custom.accentColor'), value: colorName(cfg.colors.accentRal, cfg.colors.accent), amount: null });
  if (cfg.text.trim()) lines.push({ label: t('custom.text'), value: cfg.text, amount: price.lines.find((l) => l.key === 'customText')?.amount ?? null });
  if (hidePrices) lines.forEach((l) => (l.amount = null));
  const tLines = [
    { label: t('transport.width'), value: q(chk.width.value, 'length', 2), level: chk.width.level },
    { label: t('transport.height'), value: q(chk.height.value, 'length', 2), level: chk.height.level },
    { label: t(cfg.family === 'seeder' ? 'transport.machineLength' : 'transport.machineLengthAny'), value: q(chk.machineLength, 'length', 2), level: 'green' },
    { label: t('transport.length'), value: q(chk.length.value, 'length', 2), level: chk.length.level },
  ];
  const common = {
    number: configNumber(cfg, brand.short),
    modelName,
    title: `${brand.name} ${modelName}`,
    machine: slugOf(cfg.family),
    lines,
    transport: tLines,
    transportMsg: `${t(`transport.mode.${chk.mode}`)} — ${t(`transport.${chk.level}`)}`,
    transportLevel: chk.level,
    total: price.total,
    totalText: hidePrices ? t('price.hidden') : formatMoney(price.total, lang),
    legend: t(destination === 'export' ? 'price.legendExport' : 'price.legendLocal'),
    leadTime: t('price.leadTime', { days: leadTimeDays(cfg) }),
    warnings: machineWarnings(cfg).map((w) => t(`warnings.${w.id}`, w.vars)),
  };
  if (!seeder) {
    const mp = machinePerf(cfg, params);
    const all = [...mp.kpis, ...mp.results.filter((r) => !mp.kpis.some((k) => k.id === r.id))];
    const perf = all.map((k) => ({ label: t(`perf.k.${k.id}`), value: formatKpi(k, lang, units) }));
    return { ...common, perf, perfHeadline: mp.headline.map((k) => `${t(`perf.k.${k.id}`)}: ${formatKpi(k, lang, units)}`).join(' · ') };
  }
  const perf = computePerformance(cfg, field);
  const crop = getCrop(field.crop);
  const perfLines = [
    { label: t('perf.width'), value: q(perf.widthM, 'length', 2) },
    { label: `${t('perf.speed')} · ${t('perf.efficiency')}`, value: `${q(field.speedKmh, 'speed', 1)} · ${formatNumber(field.efficiency * 100, lang, 0)} %` },
    { label: t('perf.haH'), value: q(perf.haPerHour, 'areaRate', 2) },
    { label: `${t('perf.haDay')} (${field.hoursPerDay} h)`, value: q(perf.haPerDay, 'area', 0) },
    { label: `${t('perf.crop')}: ${t(`crops.${crop.id}`)}`, value: `${formatNumber(convert(field.seedsPerM, 'perLength', units), lang, 1)} ${unitLabel('perLength', units)} · ${formatNumber(convert(perf.seedsPerHa, 'perArea', units), lang, 0)} ${unitLabel('perArea', units)}` },
    { label: t('perf.seedAutonomy'), value: `${q(perf.seedAutonomyHa, 'area', 0)} ${t('perf.perLoad')}` },
    ...(perf.fertAutonomyHa !== null ? [{ label: `${t('perf.fertAutonomy')} (${q(field.fertKgHa, 'massPerArea', 0)})`, value: `${q(perf.fertAutonomyHa, 'area', 0)} ${t('perf.perLoad')}` }] : []),
    { label: `${t('perf.weightEmpty')} / ${t('perf.weightLoaded').toLowerCase()}`, value: `${q(perf.weight.emptyKg, 'mass', 0)} / ${q(perf.weight.loadedKg, 'mass', 0)}` },
    { label: t('perf.hp'), value: `${perf.hp.min}–${perf.hp.max} ${t('perf.hpUnit')}` },
  ];
  return {
    ...common,
    perf: perfLines,
    perfHeadline: `${t('perf.haH')}: ${perfLines[2].value} · ${perfLines[3].label}: ${perfLines[3].value} · ${t('perf.hp')}: ${perfLines[perfLines.length - 1].value}`,
  };
}

export function moneyOrDash(v: number | null, lang: Lang): string {
  return v ? formatMoney(v, lang) : '—';
}
