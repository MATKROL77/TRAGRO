import { describe, expect, it } from 'vitest';
import raw from '../src/config/kobzarenko-config.json';
import { validateConfig, assertConfig } from '../src/config/validate';

const clone = () => JSON.parse(JSON.stringify(raw));

describe('validación del JSON', () => {
  it('la copia del demo es válida', () => {
    expect(validateConfig(raw)).toEqual([]);
  });
  it('detecta precio faltante', () => {
    const j = clone(); delete j.pricing.models['TZP-27'];
    expect(validateConfig(j).join()).toMatch(/pricing\.models\.TZP-27/);
  });
  it('detecta texto de ui faltante', () => {
    const j = clone(); delete j.ui.price.disclaimer;
    expect(() => assertConfig(j)).toThrow(/price\.disclaimer/);
  });
  it('detecta color inválido, opción sin default y valor sin precio', () => {
    const j = clone(); j.theme.primary = 'verde'; delete j.defaults.tyres; delete j.pricing.options.rear_unit.values.beet_clamp;
    const e = validateConfig(j).join('\n');
    expect(e).toMatch(/theme\.primary/);
    expect(e).toMatch(/defaults\.tyres/);
    expect(e).toMatch(/pricing\.options\.rear_unit\.values\.beet_clamp/);
  });
  it('detecta modelos mal referenciados y reglas sobre opciones inexistentes', () => {
    const j = clone(); j.options.find((o: { id: string }) => o.id === 'suspension').applies_to = ['TZP-99']; j.rules[0].set = { nada: true };
    const e = validateConfig(j).join('\n');
    expect(e).toMatch(/TZP-99 no es un modelo/);
    expect(e).toMatch(/nada no es una opción/);
  });
  it('el texto bajo el precio es exacto', () => {
    expect(raw.ui.price.disclaimer).toBe('Indicative price, excl. VAT');
    expect(raw.ui.quote.button).toBe('Order');
    expect(raw.ui.quote.submit).toBe('Send order');
  });
  it('los datos de cada modelo coinciden con los publicados', () => {
    const pub: Record<string, [number, number, number, number, number]> = {
      'TZP-22': [2, 16500, 22, 26, 7.626], 'TZP-27': [2, 18800, 30, 36, 9.1], 'TZP-27-3': [3, 29500, 30, 36, 9.1], 'TZP-35': [2, 18400, 35, 41, 10.08],
      'TZP-35-3': [3, 29200, 35, 41, 10.08], 'TZP-39': [3, 30000, 40, 47, 11.6], 'TZP-46': [4, 37000, 46, 55, 12.865],
    };
    expect(raw.models.map((m) => m.id)).toEqual(Object.keys(pub));
    for (const m of raw.models) expect([m.axles, m.payload_kg, m.volume_m3, m.volume_ext_m3, m.length_m], m.id).toEqual(pub[m.id]);
  });
});

import { CONFIG } from '../src/config';
import { setStrictText, t } from '../src/core/text';
describe('textos faltantes', () => {
  it('estricto por defecto; en producción devuelve vacío sin excepción', () => {
    expect(() => t(CONFIG, 'price.nope')).toThrow(/price\.nope/);
    setStrictText(false);
    expect(t(CONFIG, 'price.nope')).toBe('');
    setStrictText(true);
  });
});
