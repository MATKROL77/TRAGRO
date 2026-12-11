import { describe, expect, it } from 'vitest';
import esAR from '../src/i18n/locales/es-AR.json';
import draperJson from '../src/config/families/draper.json';
import datos from '../docs/piersanti/datos-df2100.json';
import { catalog, createDefaultConfig, getGroup, sanitizeConfig } from '../src/domain/catalog';
import { allRules, applySelection, isGroupVisible, isValid, optionStatus, resolve } from '../src/domain/rules';
import { computePrice } from '../src/domain/pricing';
import { machinePerf, selectedCombine } from '../src/domain/machines';
import { decodeConfig, encodeConfig } from '../src/domain/url';
import { draperLayout, WIDTHS } from '../src/machines/draper/layout';
import { buildOrder } from '../src/services/order';
import { parseOrder } from '../src/worker/index';
import type { Configuration } from '../src/domain/types';

const T = (k: string, v?: Record<string, string | number>) => {
  let x: unknown = esAR;
  for (const p of k.split('.')) x = (x as Record<string, unknown> | undefined)?.[p];
  if (typeof x !== 'string') throw new Error(`falta el texto ${k}`);
  return x.replace(/\{(\w+)\}/g, (_, n) => String(v?.[n] ?? `{${n}}`));
};
const def = () => createDefaultConfig('draper');
const withModel = (cfg: Configuration, model: string) => resolve({ ...cfg, model }).config;
const pick = (cfg: Configuration, g: string, o: string) => applySelection(cfg, g, o).config;

/** Generador pseudoaleatorio con semilla fija (pruebas reproducibles). */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

describe('catálogo del DF2100', () => {
  it('tiene los 6 anchos publicados, con las medidas del folleto', () => {
    expect(catalog.models.map((m) => m.id)).toEqual(['df2130', 'df2135', 'df2137', 'df2140', 'df2142', 'df2145']);
    for (const m of catalog.models) {
      const w = WIDTHS[m.id as keyof typeof WIDTHS];
      expect(m.baseWeightKg).toBe(w.weightKg);
      expect(m.maxWidthM).toBeCloseTo(w.cutMm / 1000, 6);
    }
    expect(draperLayout(def()).cutWidth).toBeCloseTo(12.04, 6);
  });
  it('las reglas apuntan a grupos y opciones que existen', () => {
    for (const r of allRules()) {
      const g = getGroup(r.then.group);
      expect(g, r.id).toBeTruthy();
      for (const o of r.then.allowed) expect(g!.options.some((x) => x.id === o), `${r.id} ${o}`).toBe(true);
      for (const m of r.if.model ?? []) expect(catalog.models.some((x) => x.id === m)).toBe(true);
      for (const [sg, vals] of Object.entries(r.if.sel ?? {})) for (const v of vals) expect(getGroup(sg)!.options.some((x) => x.id === v)).toBe(true);
    }
  });
  it('el default es válido y en cada ancho el default se resuelve a algo válido', () => {
    expect(isValid(def())).toBe(true);
    for (const m of catalog.models) expect(isValid(withModel(def(), m.id))).toBe(true);
  });
  it('todos los textos existen (anchos, grupos, opciones, reglas, pasos)', () => {
    for (const m of catalog.models) for (const k of ['name', 'tier', 'desc']) T(`models.${m.id}.${k}`);
    for (const g of catalog.groups) {
      T(`groups.${g.id}.name`);
      for (const o of g.options) T(`options.${g.id}.${o.id}.name`);
    }
    for (const r of allRules()) T(`rules.${r.id}`);
    for (const s of catalog.steps) T(`steps.${s.id}.name`);
    for (const k of machinePerf(def(), {}).headline) T(`perf.k.${k.id}`);
  });
  it('el JSON de la app es el que genera el script (no se editó a mano sin regenerar)', () => {
    expect(draperJson.models.length).toBe(datos.widths.length);
    for (const w of datos.widths) expect(draperJson.pricing.models[w.id as keyof typeof draperJson.pricing.models].base).toBe(w.priceUsd);
  });
});

describe('precio', () => {
  it('default (DF2140 con Case IH 7150) = precio de referencia del DF2140', () => {
    const p = computePrice(def(), 'local');
    expect(p.total).toBe(129580);
    expect(p.lines.reduce((a, l) => a + l.amount, 0)).toBe(p.total);
  });
  it('ruedas de apoyo: se cobran en 30/35/37 y son de serie (sin costo) en 40/42/45', () => {
    const c30 = pick(withModel(def(), 'df2130'), 'gaugeWheels', 'on');
    expect(computePrice(c30, 'local').total).toBe(100580 + 4800);
    expect(computePrice(withModel(def(), 'df2145'), 'local').total).toBe(144080);
  });
  it('todas las opciones pagas suman línea por línea', () => {
    let c = withModel(def(), 'df2137');
    for (const [g, o] of [['reel', 'camSteel'], ['knifeDrive', 'schumacher'], ['dividers', 'verticalKnife'], ['crossAuger', 'on'], ['heightSensor', 'on'], ['gaugeWheels', 'on']]) c = pick(c, g, o);
    const p = computePrice(c, 'local');
    expect(p.total).toBe(120880 + 9800 + 6900 + 7800 + 5900 + 1900 + 4800);
    expect(p.lines.reduce((a, l) => a + l.amount, 0)).toBe(p.total);
  });
});

describe('reglas', () => {
  it('ruedas de apoyo: no se pueden quitar en 40, 42 y 45 pies', () => {
    for (const m of ['df2140', 'df2142', 'df2145']) {
      const c = withModel(def(), m);
      expect(c.selections.gaugeWheels).toBe('on');
      expect(optionStatus(c, 'gaugeWheels', 'off').state).toBe('disabled');
    }
    for (const m of ['df2130', 'df2135', 'df2137']) expect(optionStatus(withModel(def(), m), 'gaugeWheels', 'off').state).not.toBe('disabled');
  });
  it('al bajar de 40 a 37 pies las ruedas quedan (opcionales) y al subir vuelven a ser de serie', () => {
    const c = withModel(pick(withModel(def(), 'df2137'), 'gaugeWheels', 'off'), 'df2145');
    expect(c.selections.gaugeWheels).toBe('on');
  });
  it('cosechadoras clase 4 nunca se pueden elegir (el DF2100 es para clase 5 o más)', () => {
    let c = pick(def(), 'combineBrand', 'deere');
    expect(optionStatus(c, 'combine_deere', 's440').state).toBe('disabled');
    c = pick(withModel(def(), 'df2130'), 'combineBrand', 'vassalli');
    expect(optionStatus(c, 'combine_vassalli', 'rv125m').state).toBe('disabled');
    expect(optionStatus(c, 'combine_vassalli', 'rv150').state).not.toBe('disabled');
  });
  it('un ancho grande con una cosechadora chica se ajusta a una más grande (con aviso)', () => {
    let c = pick(withModel(def(), 'df2130'), 'combine_caseih', 'af4150');
    expect(c.selections.combine_caseih).toBe('af4150');
    const r = resolve({ ...c, model: 'df2145' });
    expect(selectedCombine(r.config).cls).toBeGreaterThanOrEqual(8);
    expect(r.notices.some((n) => n.group === 'combine_caseih')).toBe(true);
    c = r.config;
    expect(optionStatus(c, 'combine_caseih', 'af4150').state).toBe('disabled');
    expect(optionStatus(c, 'combine_caseih', 'af7150').state).toBe('disabled');
  });
  it('solo se ve el grupo de modelos de la marca elegida', () => {
    const c = pick(def(), 'combineBrand', 'claas');
    expect(isGroupVisible('combine_claas', c)).toBe(true);
    expect(isGroupVisible('combine_deere', c)).toBe(false);
  });
  it('500 cambios al azar nunca dejan una configuración inválida ni una cosechadora de clase insuficiente', () => {
    const rand = rng(20261211);
    let c = def();
    const min = datos.combines.minClassByWidth as Record<string, number>;
    for (let i = 0; i < 500; i++) {
      if (rand() < 0.2) c = withModel(c, catalog.models[Math.floor(rand() * catalog.models.length)].id);
      else {
        const g = catalog.groups[Math.floor(rand() * catalog.groups.length)];
        const o = g.options[Math.floor(rand() * g.options.length)];
        if (optionStatus(c, g.id, o.id).state !== 'disabled') c = pick(c, g.id, o.id);
      }
      expect(isValid(c)).toBe(true);
      const cls = selectedCombine(c).cls;
      expect(cls).toBeGreaterThanOrEqual(Math.max(5, min[String(WIDTHS[c.model as keyof typeof WIDTHS].ft)]));
      const p = computePrice(c, 'local');
      expect(p.lines.reduce((a, l) => a + l.amount, 0)).toBe(p.total);
    }
  });
});

describe('link y pedido', () => {
  it('el link reproduce la configuración y el total', () => {
    const c = pick(pick(withModel(def(), 'df2142'), 'combineBrand', 'mf'), 'reel', 'cam');
    const back = decodeConfig(encodeConfig(c))!;
    expect(back.model).toBe('df2142');
    expect(back.selections).toEqual(c.selections);
    expect(computePrice(back, 'local').total).toBe(computePrice(c, 'local').total);
  });
  it('links inválidos se corrigen solos', () => {
    expect(decodeConfig('basura')).toBeNull();
    const bad = sanitizeConfig({ family: 'draper', model: '<script>', selections: { reel: 'x', gaugeWheels: 'off' } } as unknown as Configuration);
    expect(isValid(resolve(bad).config)).toBe(true);
  });
  it('el pedido lleva ancho, cosechadora, acople, opciones y el total', () => {
    const c = pick(def(), 'crossAuger', 'on');
    const o = buildOrder(c, T);
    const text = JSON.stringify(o);
    expect(text).toContain('DF2140');
    expect(text).toContain('Case IH');
    expect(text).toContain('Axial-Flow 7150');
    expect(text).toContain('Sinfín transversal');
    expect(o.price.total).toBe(129580 + 5900);
  });
  it('el Worker valida el pedido y recalcula con las mismas reglas', () => {
    const contact = { name: 'Ana', phone: '+54 9 3472 55 0000' };
    expect('error' in parseOrder({ config: def(), contact, consent: true })).toBe(false);
    expect(parseOrder({ config: def(), contact: { name: '' }, consent: true })).toEqual({ error: 'name-required' });
    expect(parseOrder({ config: def(), contact: { name: 'Ana' }, consent: true })).toEqual({ error: 'contact-required' });
    expect(parseOrder({ config: def(), contact: { name: 'Ana', email: 'no' }, consent: true })).toEqual({ error: 'bad-email' });
    expect(parseOrder({ config: def(), contact, consent: false })).toEqual({ error: 'consent-required' });
    expect(parseOrder({ config: { family: 'seeder' }, contact, consent: true })).toEqual({ error: 'bad-config' });
    // configuración incompatible enviada a mano: el servidor la corrige
    const p = parseOrder({ config: { ...def(), model: 'df2145', selections: { ...def().selections, gaugeWheels: 'off', combine_caseih: 'af4150' } }, contact, consent: true });
    if ('error' in p) throw new Error(p.error);
    expect(p.config.selections.gaugeWheels).toBe('on');
    expect(selectedCombine(p.config).cls).toBeGreaterThanOrEqual(8);
  });
});
