import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { normalize } from '../src/core/rules';
import { videoPlan } from '../src/core/video-plan';

const sel = (i: Record<string, unknown>) => normalize(CONFIG, i as never).selection;

describe('guion del video de la configuración', () => {
  it('parte del modelo base y termina exactamente en la configuración elegida', () => {
    for (const final of [
      sel({ model: 'FS1200', hopper_extended_sides: true, vibrators: 2, bulk_bag_splitters: 2, hopper_cover: 'automated', conveyor_length: 14, discharge_height: 4, custom_color: 'ral_5010' }),
      sel({ model: 'FP2200', inliner_config: '25x6', dust_filter: true, generator: true, pivoting_conveyor: true, conveyor_length: 12 }),
      sel({ model: 'F1200', minimix_kit: true, conveyor_type: 'hydraulic_1000', conveyor_length: 10 }),
    ]) {
      const { base, steps } = videoPlan(CONFIG, final);
      expect(base.model).toBe(final.model);
      const last = steps.length ? steps[steps.length - 1].sel : base;
      for (const k of Object.keys(final)) expect(String(last[k]), `${final.model} ${k}`).toBe(String(final[k]));
    }
  });
  it('orden real: separadores de bolsas y vibradores antes que las tapas; tipo de cinta antes que el largo; color al final', () => {
    const final = sel({ model: 'F1200', hopper_cover: 'automated', bulk_bag_splitters: 4, vibrators: 4, hopper_extended_sides: true, conveyor_type: 'fixed_1000', conveyor_length: 12, custom_color: 'ral_3020' });
    const ids = videoPlan(CONFIG, final).steps.map((s) => s.id);
    expect(ids.indexOf('bulk_bag_splitters')).toBeLessThan(ids.indexOf('hopper_cover'));
    expect(ids.indexOf('vibrators')).toBeLessThan(ids.indexOf('hopper_cover'));
    expect(ids.indexOf('hopper_extended_sides')).toBeLessThan(ids.indexOf('hopper_cover'));
    expect(ids.indexOf('conveyor_type')).toBeLessThan(ids.indexOf('conveyor_length'));
    expect(ids[ids.length - 1]).toBe('custom_color');
  });
  it('la cinta se alarga de a un largo publicado: 10 → 12 → 14 m', () => {
    const final = sel({ model: 'FS1200', conveyor_length: 14 });
    const step = videoPlan(CONFIG, final).steps.find((s) => s.id === 'conveyor_length')!;
    expect(step.through.map((s) => s.conveyor_length)).toEqual([12]);
    expect(step.sel.conveyor_length).toBe(14);
    expect(step.title).toBeTruthy();
  });
  it('sin opciones agregadas: no hay pasos', () => {
    expect(videoPlan(CONFIG, sel({ model: 'FS1200' })).steps).toEqual([]);
  });
});
