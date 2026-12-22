import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { column, compareSections } from '../src/core/compare-rows';
import { canonicalSelection, CONFIG_NUMBER_RE, configNumber } from '../src/core/config-id';
import { computePrice } from '../src/core/price';
import { normalize } from '../src/core/rules';
import { buildSummary, summaryText } from '../src/core/summary';
import { money, t } from '../src/core/text';

const sel = (input: Record<string, unknown>) => normalize(CONFIG, input as never).selection;

describe('número de configuración', () => {
  it('formato KZ- + 7 símbolos sin caracteres ambiguos', () => {
    for (const m of CONFIG.models) expect(configNumber(CONFIG, { model: m.id })).toMatch(CONFIG_NUMBER_RE);
    expect(configNumber(CONFIG, {}).slice(3)).not.toMatch(/[01ILOU]/);
  });

  it('mismo armado, mismo número: no depende del orden ni de escribir los valores por defecto', () => {
    const a = configNumber(CONFIG, { model: 'TZP-39', rear_unit: 'reloading_auger', extensions: true });
    const b = configNumber(CONFIG, { extensions: true, rear_unit: 'reloading_auger', model: 'TZP-39' });
    expect(a).toBe(b);
    const full = sel({ model: 'TZP-39', rear_unit: 'reloading_auger', extensions: true });
    expect(configNumber(CONFIG, full)).toBe(a);
    expect(configNumber(CONFIG, sel({}))).toBe(configNumber(CONFIG, {}));
    // el número es de la configuración normalizada (las reglas ya aplicadas)
    expect(canonicalSelection(CONFIG, { model: 'TZP-39', rear_unit: 'reloading_auger' })).toContain('shaft_set');
  });

  it('armados distintos, números distintos', () => {
    const seen = new Set<string>();
    const inputs: Record<string, unknown>[] = CONFIG.models.map((m) => ({ model: m.id }));
    for (const m of CONFIG.models) inputs.push({ model: m.id, extensions: true }, { model: m.id, tarpaulin: true }, { model: m.id, extensions: true, tarpaulin: true });
    const canon = new Set(inputs.map((i) => canonicalSelection(CONFIG, i as never)));
    for (const i of inputs) seen.add(configNumber(CONFIG, i as never));
    expect(seen.size).toBe(canon.size);
    expect(canon.size).toBeGreaterThan(CONFIG.models.length);
  });
});

describe('resumen en texto y comparador con precios ocultos', () => {
  const s = sel({ model: 'TZP-39', rear_unit: 'reloading_auger', extensions: true });
  const price = computePrice(s, CONFIG);

  it('el texto lleva número y fecha', () => {
    const text = summaryText(CONFIG, buildSummary(CONFIG, s, price), price, { number: 'KZ-2345678', date: '22 December 2026' });
    expect(text).toContain('KZ-2345678');
    expect(text).toContain('22 December 2026');
    expect(text).toContain(money(CONFIG, price.total));
  });

  it('con precios ocultos no sale ningún importe', () => {
    const text = summaryText(CONFIG, buildSummary(CONFIG, s, price), price, { number: 'KZ-2345678', hidePrices: true });
    expect(text).not.toContain('€');
    expect(text).not.toContain(money(CONFIG, price.total));
    expect(text).toContain(t(CONFIG, 'price.on_request'));
    expect(text).toContain('KZ-2345678');
    const cols = [column(CONFIG, 'current', 'Current', s), column(CONFIG, 'a', 'A', sel({ model: 'TZP-22' }))];
    const hidden = JSON.stringify(compareSections(CONFIG, cols, true));
    expect(hidden).not.toContain('€');
    expect(JSON.stringify(compareSections(CONFIG, cols))).toContain('€');
  });
});
