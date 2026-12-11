import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { computePrice } from '../src/core/price';
import { normalize } from '../src/core/rules';

const total = (sel: Record<string, unknown>) => computePrice(sel as never, CONFIG).total;

describe('computePrice', () => {
  it('default (F1200) = 275.000', () => {
    expect(total({})).toBe(275000);
    expect(total(CONFIG.defaults)).toBe(275000);
  });

  it('FP1200 + Inliner 15x3 = 278.500', () => {
    const r = computePrice({ model: 'FP1200', inliner_config: '15x3' }, CONFIG);
    expect(r.total).toBe(278500);
    expect(r.lines.find((l) => l.kind === 'inliner')?.amount).toBe(53500);
  });

  it('F1200 + laterales extendidos = 282.200 (4 tolvas × 1.800)', () => {
    const r = computePrice({ model: 'F1200', hopper_extended_sides: true }, CONFIG);
    expect(r.total).toBe(282200);
    const l = r.lines.find((x) => x.id === 'hopper_extended_sides')!;
    expect(l.qty).toBe(4);
    expect(l.unitPrice).toBe(1800);
  });

  it('fixed_800 con largo 14 se ajusta a 12: −11.000 + 2.500', () => {
    const { selection, notices } = normalize(CONFIG, { conveyor_type: 'fixed_800', conveyor_length: 14 });
    expect(selection.conveyor_length).toBe(12);
    expect(notices.some((n) => n.optionId === 'conveyor_length')).toBe(true);
    const r = computePrice({ conveyor_type: 'fixed_800', conveyor_length: 14 }, CONFIG);
    expect(r.lines.find((l) => l.id === 'conveyor_type')?.amount).toBe(-11000);
    expect(r.lines.find((l) => l.id === 'conveyor_length')?.amount).toBe(2500);
    expect(r.total).toBe(275000 - 11000 + 2500);
  });

  it('per_hopper en FP usa las cajas del Inliner', () => {
    const r = computePrice({ model: 'FP1800', inliner_config: '10x6', hopper_cover: 'automated' }, CONFIG);
    expect(r.lines.find((l) => l.id === 'hopper_cover')?.amount).toBe(6 * 3500);
    expect(r.total).toBe(240000 + 89000 + 21000);
  });

  it('cantidades "each" y generador por kVA según mezclador', () => {
    const r = computePrice({ model: 'F1800', vibrators: 3, additive_pumps: 2, generator: true }, CONFIG);
    expect(r.lines.find((l) => l.id === 'vibrators')?.amount).toBe(3600);
    expect(r.lines.find((l) => l.id === 'additive_pumps')?.amount).toBe(9000);
    expect(r.lines.find((l) => l.id === 'generator')?.amount).toBe(24000);
    expect(r.total).toBe(300000 + 3600 + 9000 + 24000);
    expect(computePrice({ model: 'FP2200', generator: true }, CONFIG).lines.find((l) => l.id === 'generator')?.amount).toBe(32000);
  });

  it('custom_color solo se cobra si no es fibo_yellow', () => {
    expect(total({ custom_color: 'fibo_yellow' })).toBe(275000);
    expect(total({ custom_color: 'ral_7016' })).toBe(278500);
  });

  it('las opciones incluidas aparecen como líneas de 0', () => {
    const r = computePrice({}, CONFIG);
    const inc = r.lines.filter((l) => l.kind === 'included').map((l) => l.id);
    expect(inc).toEqual(expect.arrayContaining(['payment_card', 'fibo_link', 'self_cleaning', 'water_recycling']));
    expect(r.lines.filter((l) => l.kind === 'included').every((l) => l.amount === 0)).toBe(true);
  });

  it('opciones que no aplican al modelo no suman', () => {
    // aggregate_bypass_conveyor es solo FP; pvc_manual no aplica a FP
    expect(total({ model: 'F1200', aggregate_bypass_conveyor: true })).toBe(275000);
    expect(computePrice({ model: 'FP1200', hopper_cover: 'pvc_manual' }, CONFIG).lines.some((l) => l.id === 'hopper_cover')).toBe(false);
  });

  it('total = suma de líneas en todas las combinaciones de modelo e Inliner', () => {
    for (const m of CONFIG.models) for (const c of CONFIG.inliner.configs) {
      const r = computePrice({ model: m.id, inliner_config: c.id, hopper_extended_sides: true, silo_size: '57' }, CONFIG);
      expect(r.total).toBe(r.lines.reduce((s, l) => s + l.amount, 0));
      expect(r.total).toBeGreaterThan(0);
    }
  });
});

describe('precio "from" (tarjetas de modelo y comparador)', () => {
  it('es el total de computePrice de la configuración mínima de cada modelo', async () => {
    const { fromPrice } = await import('../src/core/price');
    for (const m of CONFIG.models) {
      const f = fromPrice(CONFIG, m.id);
      const options = m.family === 'FP' ? CONFIG.inliner.configs.map((c) => computePrice({ model: m.id, inliner_config: c.id }, CONFIG).total) : [computePrice({ model: m.id }, CONFIG).total];
      expect(f.total).toBe(Math.min(...options));
      if (m.family !== 'FP') expect(f.total).toBe(CONFIG.pricing.models[m.id].base);
      else expect(f.inliner).not.toBeNull();
    }
    expect(fromPrice(CONFIG, 'FP1200')).toEqual({ total: 278500, inliner: '15x3' });
  });
});
