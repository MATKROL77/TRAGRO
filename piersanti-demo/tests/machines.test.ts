import { describe, expect, it } from 'vitest';
import { createDefaultConfig, FAMILIES, catalogOf, getModel, sanitizeConfig, widthM } from '../src/domain/catalog';
import { applySelection, isValid, optionStatus, resolve } from '../src/domain/rules';
import { computePrice } from '../src/domain/pricing';
import { checkTransport } from '../src/domain/transport';
import { machinePerf, machineWarnings, haPerHour } from '../src/domain/machines';
import { buildShareUrl, decodeConfig, encodeConfig, parseShareUrl } from '../src/domain/url';
import { sprayerLayout } from '../src/machines/sprayer/layout';
import { headerLayout } from '../src/machines/header/layout';
import { buildSummary } from '../src/services/summaryData';
import { defaultFieldParams } from '../src/domain/agronomy';
import type { Configuration } from '../src/domain/types';

const sel = (c: Configuration, s: Record<string, string>) => resolve({ ...c, selections: { ...c.selections, ...s } }).config;

describe('todas las familias', () => {
  for (const f of FAMILIES) {
    it(`${f}: config por defecto válida, con precio y resumen`, () => {
      const c = createDefaultConfig(f);
      expect(c.family).toBe(f);
      expect(isValid(c)).toBe(true);
      const p = computePrice(c, 'local');
      expect(p.total).toBeGreaterThan(0);
      const s = buildSummary(c, defaultFieldParams(), 'es-AR', 'metric', 'local');
      expect(s.perf.length).toBeGreaterThan(3);
      expect(s.machine).toBe(f === 'seeder' ? 'sembradora' : catalogOf(f).slug);
    });
    it(`${f}: todos los modelos con su default válido`, () => {
      for (const m of catalogOf(f).models) {
        const c = resolve({ ...createDefaultConfig(f), model: m.id, rows: m.defaultRows }).config;
        expect(isValid(c)).toBe(true);
        expect(getModel(c.model, f).id).toBe(m.id);
      }
    });
  }
  it('URL ?maquina= abre la máquina pedida y el código de configuración la conserva', () => {
    for (const [slug, fam] of [['cabezal', 'header'], ['pulverizadora', 'sprayer'], ['tolva', 'cart'], ['mixer', 'mixer']]) {
      expect(parseShareUrl(`https://x.test/?maquina=${slug}`).config?.family).toBe(fam);
      const cfg = createDefaultConfig(fam);
      const back = decodeConfig(encodeConfig(cfg));
      expect(back?.family).toBe(fam);
      const url = buildShareUrl('https://x.test/', { config: cfg });
      expect(url).toContain(`maquina=${slug}`);
      expect(parseShareUrl(url).config?.family).toBe(fam);
    }
    // ?maquina= manda sobre una cfg de otra máquina
    const mixed = buildShareUrl('https://x.test/', { config: createDefaultConfig('mixer') }).replace('maquina=mixer', 'maquina=tolva');
    expect(parseShareUrl(mixed).config?.family).toBe('cart');
    const seed = buildShareUrl('https://x.test/', { config: createDefaultConfig() });
    expect(seed).not.toContain('maquina=');
  });
  it('sanitize de una configuración de otra familia no se mezcla', () => {
    const c = sanitizeConfig({ family: 'mixer', model: 'mxl', selections: { mixVolume: 'v30', mixType: 'v1' } } as Partial<Configuration>);
    expect(c.family).toBe('mixer');
    expect(c.spacingCm).toBe(0);
  });
});

describe('cabezal', () => {
  it('ancho = surcos × distancia; ha/h = ancho × vel × 0,7 / 10', () => {
    const c = resolve({ ...createDefaultConfig('header'), model: 'ch16m', rows: 12, spacingCm: 52.5 }).config;
    expect(widthM(c)).toBeCloseTo(6.3);
    const p = machinePerf(c, { speedKmh: 6, efficiency: 0.7, hoursPerDay: 10 });
    expect(p.haPerHour).toBeCloseTo(haPerHour(6.3, 6, 0.7));
    expect(p.haPerHour).toBeCloseTo(2.646, 3);
    expect(p.haPerDay).toBeCloseTo(26.46, 2);
  });
  it('plegable sólo desde 12 surcos', () => {
    const c8 = resolve({ ...createDefaultConfig('header'), model: 'ch16m', rows: 8, spacingCm: 52.5 }).config;
    expect(optionStatus(c8, 'headerFold', 'fold').state).toBe('disabled');
    const c12 = resolve({ ...c8, rows: 12 }).config;
    expect(optionStatus(c12, 'headerFold', 'fold').state).not.toBe('disabled');
  });
  it('caso límite: 24 surcos a 70 cm rígido avisa transporte y el plegado lo resuelve', () => {
    const c = sel({ ...createDefaultConfig('header'), model: 'ch24g', rows: 24, spacingCm: 70 }, { headerFold: 'rigid' });
    expect(widthM(c)).toBeCloseTo(16.8);
    const chk = checkTransport(c);
    expect(chk.level).not.toBe('green');
    const folded = sel(c, { headerFold: 'fold' });
    const chk2 = checkTransport(folded);
    expect(chk2.length.value).toBeLessThan(chk.length.value);
    expect(headerLayout(folded).foldedWidth).toBeLessThan(headerLayout(c).foldedWidth);
  });
  it('girasol suma precio por surco', () => {
    const c = createDefaultConfig('header');
    const g = sel(c, { headerCrop: 'sunflower' });
    expect(computePrice(g, 'local').total).toBeGreaterThan(computePrice(sel(c, { headerCrop: 'maize' }), 'local').total);
  });
});

describe('pulverizadora', () => {
  it('picos y ha por tanque', () => {
    const c = sel(createDefaultConfig('sprayer'), { sprayBoom: 'b24', sprayNozzle: 'n52', sprayTank: 't3000' });
    const L = sprayerLayout(c);
    expect(L.nozzles).toBe(Math.floor(2400 / 52.5) + 1);
    const p = machinePerf(c, { rateLHa: 80, speedKmh: 18, efficiency: 0.7, hoursPerDay: 10 });
    expect(p.kpis.find((k) => k.id === 'haTank')?.value).toBeCloseTo(37.5);
    expect(p.haPerHour).toBeCloseTo((24 * 18 * 0.7) / 10);
  });
  it('caso límite: 36 m con 5.000 L es válido, pliega en 5 tramos y muestra la potencia', () => {
    const c = sel({ ...createDefaultConfig('sprayer'), model: 'px36' }, { sprayTank: 't5000', sprayBoom: 'b36' });
    expect(isValid(c)).toBe(true);
    expect(c.selections.sprayTank).toBe('t5000');
    expect(c.selections.sprayBoom).toBe('b36');
    expect(c.selections.sprayFold).toBe('f5');
    expect(machineWarnings(c).map((w) => w.id)).toContain('sprayMax');
    expect(checkTransport(c).width.value).toBeLessThanOrEqual(3);
  });
  it('pico a pico exige computadora con GPS', () => {
    const c = sel(createDefaultConfig('sprayer'), { sprayComputer: 'basic', spraySections: 's5' });
    const r = applySelection(c, 'spraySections', 'nozzle');
    expect(r.config.selections.sprayComputer).toBe('gps');
  });
});

describe('tolva', () => {
  it('caso límite: 36 t en 1 eje se bloquea y fuerza tándem', () => {
    const c = sel({ ...createDefaultConfig('cart'), model: 'tvl' }, { cartCapacity: 'c36' });
    expect(c.selections.cartAxle).toBe('tandem');
    expect(optionStatus(c, 'cartAxle', 'single').state).toBe('disabled');
    const forced = resolve({ ...c, selections: { ...c.selections, cartAxle: 'single' } }).config;
    expect(forced.selections.cartAxle).toBe('tandem');
  });
  it('viajes por hora bajan con la distancia', () => {
    const c = createDefaultConfig('cart');
    const near = machinePerf(c, { distanceKm: 0.5 }).kpis[0].value;
    const far = machinePerf(c, { distanceKm: 3 }).kpis[0].value;
    expect(far).toBeLessThan(near);
  });
});

describe('mixer', () => {
  it('caso límite: 30 m³ vertical de 1 sinfín avisa y sugiere 2 sinfines', () => {
    const c = sel({ ...createDefaultConfig('mixer'), model: 'mxl' }, { mixVolume: 'v30', mixType: 'v1' });
    expect(c.selections.mixVolume).toBe('v30');
    const w = machineWarnings(c);
    expect(w[0]?.id).toBe('mixOneAugerLarge');
    expect(w[0]?.suggest).toEqual({ group: 'mixType', option: 'v2' });
  });
  it('cabezas por carga = kg de carga / kg por cabeza', () => {
    const c = sel({ ...createDefaultConfig('mixer'), model: 'mxs' }, { mixVolume: 'v10' });
    const p = machinePerf(c, { kgPerHead: 25, densityKgM3: 300 });
    expect(p.kpis[0].value).toBeCloseTo(10 * 300 * 0.8);
    expect(p.kpis[1].value).toBe(Math.floor(2400 / 25));
  });
});
