import { describe, expect, it } from 'vitest';
import raw from '../src/config/fibo-collect-config.json';
import { validateConfig, assertConfig } from '../src/config/validate';

const clone = () => JSON.parse(JSON.stringify(raw));

describe('validación del JSON', () => {
  it('la copia del demo es válida', () => {
    expect(validateConfig(raw)).toEqual([]);
  });
  it('detecta precio faltante', () => {
    const j = clone(); delete j.pricing.models.F1200;
    expect(validateConfig(j).join()).toMatch(/pricing\.models\.F1200/);
  });
  it('detecta texto de ui faltante', () => {
    const j = clone(); delete j.ui.price.disclaimer;
    expect(() => assertConfig(j)).toThrow(/price\.disclaimer/);
  });
  it('detecta color inválido y opción sin default', () => {
    const j = clone(); j.colors.brand.primary.hex = 'verde'; delete j.defaults.silo_size;
    const e = validateConfig(j).join('\n');
    expect(e).toMatch(/colors\.brand\.primary/);
    expect(e).toMatch(/defaults\.silo_size/);
  });
  it('el texto del disclaimer es exacto', () => {
    expect(raw.ui.price.disclaimer).toBe('Indicative price, subject to confirmation by fibo');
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
