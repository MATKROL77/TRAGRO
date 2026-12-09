import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { clearLast, LAST_KEY, loadLast, saveLast, urlHasConfig } from '../src/core/last-config';
import { normalize } from '../src/core/rules';

function mem(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, map: m };
}
const N = CONFIG.steps.length;

describe('última configuración en este navegador', () => {
  it('guarda y recupera la selección (como el enlace) y el paso', () => {
    const st = mem();
    const sel = normalize(CONFIG, { model: 'FP2200', inliner_config: '25x6', wattmeter: true, custom_color: CONFIG.options.find((o) => o.id === 'custom_color')?.presets?.[2] }).selection;
    saveLast(CONFIG, st, sel, 3);
    const r = loadLast(CONFIG, st, N)!;
    expect(r.selection).toEqual(sel);
    expect(r.step).toBe(3);
    // solo selección y paso: nada más en lo guardado
    expect(Object.keys(JSON.parse(st.map.get(LAST_KEY)!)).sort()).toEqual(['query', 'step', 'v']);
  });
  it('esquema viejo, JSON roto o valores inválidos: se ignora y se borra; opciones desconocidas se recortan', () => {
    for (const bad of ['{no', JSON.stringify({ v: 0, query: '?model=F1800', step: 1 }), JSON.stringify({ v: 1, query: 42 }), JSON.stringify({ v: 1, query: 'javascript:x' })]) {
      const st = mem({ [LAST_KEY]: bad });
      expect(loadLast(CONFIG, st, N)).toBeNull();
      expect(st.map.has(LAST_KEY)).toBe(false);
    }
    const st = mem({ [LAST_KEY]: JSON.stringify({ v: 1, query: '?model=F1800&nope=1&silo_size=999', step: 99 }) });
    const r = loadLast(CONFIG, st, N)!;
    expect(r.selection.model).toBe('F1800');
    expect(r.query).not.toContain('nope');
    expect(r.query).not.toContain('999');
    expect(r.step).toBe(0);
  });
  it('almacenamiento bloqueado: no rompe', () => {
    const blocked = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); }, removeItem: () => { throw new Error('SecurityError'); } };
    expect(loadLast(CONFIG, blocked, N)).toBeNull();
    expect(() => saveLast(CONFIG, blocked, normalize(CONFIG, {}).selection, 0)).not.toThrow();
    expect(() => clearLast(blocked)).not.toThrow();
    expect(loadLast(CONFIG, null, N)).toBeNull();
  });
  it('la URL con configuración manda', () => {
    expect(urlHasConfig(CONFIG, '?model=FP1200')).toBe(true);
    expect(urlHasConfig(CONFIG, '?wattmeter=1')).toBe(true);
    expect(urlHasConfig(CONFIG, '')).toBe(false);
    expect(urlHasConfig(CONFIG, '?utm_source=x')).toBe(false);
  });
});
