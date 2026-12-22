import { describe, expect, it } from 'vitest';
import raw from '../src/config/kobzarenko-config.json';
import type { KzConfig, Selection } from '../src/config/types';
import { computePrice, fromPrice } from '../src/core/price';
import { normalize } from '../src/core/rules';

const cfg = raw as unknown as KzConfig;

/** Oráculo independiente: suma a mano desde el JSON, sin usar computePrice. */
function oracle(sel: Selection): number {
  const model = String(sel.model);
  const m = cfg.models.find((x) => x.id === model)!;
  const P = cfg.pricing.options;
  let total = cfg.pricing.models[model].base;
  total += P.rear_unit.values![String(sel.rear_unit)];
  if (sel.shaft_set === true) total += P.shaft_set.price!;
  if (sel.extensions === true) total += P.extensions.by_model![model];
  total += P.cover.values_by_model![model][String(sel.cover)];
  total += P.tyres.values![String(sel.tyres)] * m.axles * 2;
  if (model === 'TZP-39') total += P.suspension.values![String(sel.suspension)];
  if (sel.steering_axle === true) total += P.steering_axle.price!;
  return total;
}

describe('precio', () => {
  it('cumple los precios de control del archivo de datos', () => {
    for (const c of cfg.pricing.checks) expect(computePrice(c.config, cfg).total, c.name).toBe(c.total);
  });

  it('el precio "desde" de cada modelo es su base', () => {
    for (const m of cfg.models) expect(fromPrice(cfg, m.id).total).toBe(cfg.pricing.models[m.id].base);
  });

  it('coincide con el oráculo en todas las combinaciones de modelo × equipo trasero × ruedas × extras', () => {
    let n = 0;
    const opt = (id: string) => cfg.options.find((o) => o.id === id)!.values!.map((v) => v.id);
    for (const model of opt('model')) for (const rear_unit of opt('rear_unit')) for (const tyres of opt('tyres')) for (const cover of opt('cover')) {
      for (const flags of [0, 1, 2, 3, 4, 5, 6, 7]) {
        const input = { model, rear_unit, tyres, cover, extensions: !!(flags & 1), steering_axle: !!(flags & 2), suspension: flags & 4 ? 'hydraulic' : 'leaf' };
        const sel = normalize(cfg, input).selection;
        expect(computePrice(input, cfg).total, JSON.stringify(input)).toBe(oracle(sel));
        n++;
      }
    }
    expect(n).toBe(7 * 6 * 5 * 3 * 8);
  });

  it('las ruedas se cobran por rueda según los ejes', () => {
    const per = cfg.pricing.options.tyres.values!['650_50_r22_5'];
    const line = (model: string) => computePrice({ model, tyres: '650_50_r22_5' }, cfg).lines.find((l) => l.id === 'tyres')!;
    expect(line('TZP-27').amount).toBe(per * 4);
    expect(line('TZP-39').amount).toBe(per * 6);
    expect(line('TZP-46').amount).toBe(per * 8);
    expect(line('TZP-46').detail).toContain('8 ×');
  });

  it('una opción que el modelo no tiene no suma', () => {
    expect(computePrice({ model: 'TZP-22', suspension: 'hydraulic', steering_axle: true, rear_unit: 'beet_reloader' }, cfg).total).toBe(cfg.pricing.models['TZP-22'].base);
  });

  it('todas las líneas suman el total y ninguna es negativa', () => {
    const r = computePrice({ model: 'TZP-39', rear_unit: 'manure_spreader_discs', extensions: true, cover: 'platform', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true }, cfg);
    expect(r.lines.reduce((s, l) => s + l.amount, 0)).toBe(r.total);
    expect(r.lines.every((l) => l.amount > 0)).toBe(true);
    expect(r.lines.map((l) => l.id)).toEqual(['base', 'rear_unit', 'shaft_set', 'extensions', 'cover', 'tyres', 'suspension', 'steering_axle']);
  });
});
