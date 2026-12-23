import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { column, compareSections } from '../src/core/compare-rows';
import { COMPARE_KEY, createCompareStore, sanitize } from '../src/core/compare-store';
import { computePrice } from '../src/core/price';
import { normalize } from '../src/core/rules';

function memStorage(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, map: m };
}
const sel = (input: Record<string, unknown>) => normalize(CONFIG, input as never).selection;

describe('almacén de configuraciones para comparar', () => {
  it('guarda en A y después en B, persiste y relee con el config vigente', () => {
    const st = memStorage();
    const s = createCompareStore(CONFIG, st);
    expect(s.persistent).toBe(true);
    expect(s.firstFree()).toBe('A');
    s.save('A', sel({ model: 'TZP-22' }), null);
    expect(s.firstFree()).toBe('B');
    s.save('B', sel({ model: 'TZP-46', rear_unit: 'reloading_auger', extensions: true }), null);
    expect(s.firstFree()).toBeNull();
    expect(s.count()).toBe(2);
    const again = createCompareStore(CONFIG, st);
    expect(again.count()).toBe(2);
    expect(again.selection('A')!.model).toBe('TZP-22');
    expect(again.selection('B')!.extensions).toBe(true);
    expect(again.list().A!.name).toBe('Configuration A');
  });

  it('reemplazo explícito, renombrar y quitar', () => {
    const s = createCompareStore(CONFIG, memStorage());
    s.save('A', sel({ model: 'TZP-27' }), null);
    s.save('B', sel({ model: 'TZP-35' }), null);
    s.rename('A', '  Yard north  ');
    s.save('A', sel({ model: 'TZP-46' }), null);
    expect(s.list().A!.name).toBe('Yard north');
    expect(s.selection('A')!.model).toBe('TZP-46');
    s.remove('B');
    expect(s.firstFree()).toBe('B');
  });

  it('migración: opciones que ya no existen o valores inválidos se descartan sin romper', () => {
    const raw = { A: { slot: 'A', name: 'Old', query: '?model=TZP-35&no_such_option=1&tyres=999', savedAt: 1, thumb: 'javascript:alert(1)' }, Z: { query: '?model=TZP-27' }, B: 'basura' };
    const out = sanitize(CONFIG, raw);
    expect(Object.keys(out)).toEqual(['A']);
    expect(out.A!.query).not.toContain('no_such_option');
    expect(out.A!.query).not.toContain('999');
    expect(out.A!.thumb).toBeNull();
    const s = createCompareStore(CONFIG, memStorage({ [COMPARE_KEY]: '{no es json' }));
    expect(s.count()).toBe(0);
  });

  it('almacenamiento bloqueado: funciona en memoria y lo informa', () => {
    const blocked = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); }, removeItem: () => undefined };
    const s = createCompareStore(CONFIG, blocked);
    expect(s.persistent).toBe(false);
    s.save('A', sel({ model: 'TZP-27' }), null);
    expect(s.count()).toBe(1);
    const lleno = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); }, removeItem: () => undefined };
    const s2 = createCompareStore(CONFIG, lleno);
    s2.save('A', sel({ model: 'TZP-27' }), null);
    expect(s2.persistent).toBe(false);
    expect(s2.count()).toBe(1);
    expect(createCompareStore(CONFIG, null).persistent).toBe(false);
  });
});

describe('filas del comparador', () => {
  it('totales por columna = computePrice y opciones agrupadas por paso, "—" donde no está', () => {
    const a = sel({ model: 'TZP-22' });
    const b = sel({ model: 'TZP-46', rear_unit: 'reloading_auger', extensions: true, cover: 'guides' });
    const cols = [column(CONFIG, 'current', 'Current', a), column(CONFIG, 'B', 'B', b)];
    const secs = compareSections(CONFIG, cols);
    const total = secs[0].rows.find((r) => r.key === 'total')!;
    expect(total.cells).toEqual([computePrice(a, CONFIG).total, computePrice(b, CONFIG).total].map((v) => new Intl.NumberFormat(CONFIG.pricing.locale, { style: 'currency', currency: CONFIG.pricing.currency, maximumFractionDigits: 0 }).format(v)));
    expect(total.differs).toBe(true);
    expect(secs[0].rows.map((r) => r.key)).toEqual(['base', 'options', 'total']);
    const mixing = secs.find((s) => s.key === 'body')!;
    const watt = mixing.rows.find((r) => r.key === 'cover')!;
    expect(watt.cells[0]).toBe('—');
    expect(watt.cells[1].startsWith('✓')).toBe(true);
    expect(secs.find((s) => s.key === 'specs')!.rows.find((r) => r.key === 'model')!.differs).toBe(true);
  });
});

describe('almacén: deshacer, otra pestaña y almacenamiento que falla', () => {
  it('restore vuelve a poner la configuración quitada (Undo)', () => {
    const s = createCompareStore(CONFIG, memStorage());
    const a = s.save('A', sel({ model: 'TZP-22' }), null, 'Mine');
    s.remove('A');
    expect(s.count()).toBe(0);
    s.restore(a);
    expect(s.list().A).toMatchObject({ name: 'Mine', query: a.query });
  });

  it('reload toma lo que guardó otra pestaña: el primer hueco libre deja de ser A y no se pisa', () => {
    const st = memStorage();
    const tab1 = createCompareStore(CONFIG, st);
    const tab2 = createCompareStore(CONFIG, st);
    tab1.save('A', sel({ model: 'TZP-22' }), null);
    expect(tab2.firstFree()).toBe('A'); // todavía no se enteró
    tab2.reload();
    expect(tab2.firstFree()).toBe('B');
    tab2.save('B', sel({ model: 'TZP-46' }), null);
    tab1.reload();
    expect(Object.keys(tab1.list()).sort()).toEqual(['A', 'B']);
  });

  it('si escribir falla (almacenamiento lleno o bloqueado) deja de declararse persistente', () => {
    const st = memStorage();
    const full = { ...st, setItem: () => { throw new Error('QuotaExceededError'); } };
    const s = createCompareStore(CONFIG, full);
    s.save('A', sel({ model: 'TZP-22' }), null);
    expect(s.persistent).toBe(false);
    expect(s.count()).toBe(1); // queda en memoria durante la sesión
    expect(createCompareStore(CONFIG, null).persistent).toBe(false);
  });
});
