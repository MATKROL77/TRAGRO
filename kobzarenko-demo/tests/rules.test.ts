import { describe, expect, it } from 'vitest';
import raw from '../src/config/kobzarenko-config.json';
import type { KzConfig } from '../src/config/types';
import { availability, forcedBy, normalize, optionById, valueAllowed, volumeOf, wheelCount } from '../src/core/rules';

const cfg = raw as unknown as KzConfig;
const base = () => normalize(cfg, {}).selection;

describe('reglas', () => {
  it('la selección vacía da los valores por defecto', () => {
    expect(base()).toEqual(cfg.defaults);
  });

  it('descarta valores desconocidos y modelos inexistentes', () => {
    const s = normalize(cfg, { model: 'TZP-99', rear_unit: 'rocket', tyres: 12, extensions: 'true', cover: null as unknown as string }).selection;
    expect(s.model).toBe('TZP-39');
    expect(s.rear_unit).toBe('tailgate');
    expect(s.tyres).toBe('560_60_r22_5');
    expect(s.extensions).toBe(true);
    expect(s.cover).toBe('none');
  });

  it('el sinfín y los esparcidores agregan el juego de cardanes y avisan', () => {
    for (const unit of ['reloading_auger', 'manure_spreader', 'manure_spreader_discs']) {
      const r = normalize(cfg, { ...base(), rear_unit: unit }, base());
      expect(r.selection.shaft_set, unit).toBe(true);
      expect(r.notices.map((n) => n.optionId)).toEqual(['shaft_set']);
      expect(forcedBy(cfg, 'shaft_set', r.selection)?.id).toBe('pto_units_add_shaft_set');
    }
  });

  it('con una unidad a toma de fuerza no se puede quitar el juego de cardanes', () => {
    const prev = normalize(cfg, { rear_unit: 'reloading_auger' }).selection;
    const r = normalize(cfg, { ...prev, shaft_set: false }, prev);
    expect(r.selection.shaft_set).toBe(true);
    expect(r.notices).toHaveLength(1);
  });

  it('sin cambios no repite el aviso; con equipos hidráulicos no fuerza nada', () => {
    const prev = normalize(cfg, { rear_unit: 'reloading_auger' }).selection;
    expect(normalize(cfg, { ...prev, extensions: true }, prev).notices).toHaveLength(0);
    for (const unit of ['tailgate', 'beet_clamp', 'beet_reloader']) {
      const s = normalize(cfg, { rear_unit: unit }).selection;
      expect(s.shaft_set, unit).toBe(false);
      expect(forcedBy(cfg, 'shaft_set', s)).toBeNull();
    }
  });

  it('al volver a un equipo sin toma de fuerza los cardanes se quitan con aviso y se pueden volver a agregar', () => {
    const prev = normalize(cfg, { rear_unit: 'reloading_auger' }).selection;
    const back = normalize(cfg, { ...prev, rear_unit: 'tailgate' }, prev);
    expect(back.selection.shaft_set).toBe(false);
    expect(back.notices.map((n) => n.optionId)).toEqual(['shaft_set']);
    expect(back.notices[0].message).toContain('Shaft set removed');
    const again = normalize(cfg, { ...back.selection, shaft_set: true }, back.selection);
    expect(again.selection.shaft_set).toBe(true);
    expect(again.notices).toHaveLength(0);
    // Entre dos unidades a toma de fuerza no cambia nada ni avisa.
    expect(normalize(cfg, { ...prev, rear_unit: 'manure_spreader' }, prev).notices).toHaveLength(0);
  });

  it('cada modelo ofrece solo sus equipos traseros y ruedas', () => {
    const rear = optionById(cfg, 'rear_unit')!, tyres = optionById(cfg, 'tyres')!;
    const allowed = (model: string, opt: typeof rear) => opt.values!.map((v) => v.id).filter((v) => valueAllowed(cfg, opt, v, { ...base(), model }));
    expect(allowed('TZP-22', rear)).toEqual(['tailgate', 'reloading_auger', 'manure_spreader']);
    expect(allowed('TZP-27', rear)).toHaveLength(6);
    expect(allowed('TZP-35', rear)).toEqual(['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp']);
    expect(allowed('TZP-39', rear)).toHaveLength(6);
    expect(allowed('TZP-46', rear)).toEqual(['tailgate', 'reloading_auger', 'manure_spreader', 'beet_clamp']);
    expect(allowed('TZP-22', tyres)).toEqual(['560_60_r22_5', '850_40_r26_5']);
    expect(allowed('TZP-39', tyres)).toEqual(['560_60_r22_5', '650_50_r22_5', '650_55_r26_5']);
    expect(allowed('TZP-46', tyres)).toEqual(['560_60_r22_5', '650_50_r22_5']);
  });

  it('al cambiar de modelo lo que no existe vuelve al estándar con aviso', () => {
    const prev = normalize(cfg, { model: 'TZP-39', rear_unit: 'beet_reloader', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true }).selection;
    const r = normalize(cfg, { ...prev, model: 'TZP-46' }, prev);
    expect(r.selection).toMatchObject({ model: 'TZP-46', rear_unit: 'tailgate', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false });
    expect(r.notices.map((n) => n.optionId).sort()).toEqual(['rear_unit', 'steering_axle', 'suspension', 'tyres']);
    for (const n of r.notices) expect(n.message).toContain('ATLANT TZP-46');
  });

  it('suspensión solo en TZP-39; eje direccional solo donde está publicado', () => {
    const av = (id: string, model: string) => availability(cfg, optionById(cfg, id)!, { ...base(), model }).available;
    for (const m of cfg.models) {
      expect(av('suspension', m.id), m.id).toBe(m.id === 'TZP-39');
      expect(av('steering_axle', m.id), m.id).toBe(!['TZP-22', 'TZP-46'].includes(m.id));
      for (const id of ['extensions', 'cover', 'tyres', 'rear_unit', 'shaft_set']) expect(av(id, m.id)).toBe(true);
    }
  });

  it('ruedas y volumen salen del modelo', () => {
    expect(wheelCount(cfg, { ...base(), model: 'TZP-22' })).toBe(4);
    expect(wheelCount(cfg, { ...base(), model: 'TZP-27-3' })).toBe(6);
    expect(wheelCount(cfg, { ...base(), model: 'TZP-46' })).toBe(8);
    expect(volumeOf(cfg, base())).toBe(40);
    expect(volumeOf(cfg, { ...base(), extensions: true })).toBe(47);
  });

  it('normalizar es idempotente', () => {
    for (const m of cfg.models) for (const v of optionById(cfg, 'rear_unit')!.values!) {
      const a = normalize(cfg, { model: m.id, rear_unit: v.id, tyres: '850_40_r26_5', steering_axle: true }).selection;
      expect(normalize(cfg, a).selection).toEqual(a);
    }
  });
});

describe('avisos de cambios automáticos', () => {
  it('cada aviso dice qué lo causó, para dejar la nota en la fila hasta que cambie', () => {
    const prev = base();
    const a = normalize(cfg, { ...prev, rear_unit: 'reloading_auger' }, prev);
    expect(a.notices).toHaveLength(1);
    expect(a.notices[0]).toMatchObject({ optionId: 'shaft_set', cause: 'rear_unit' });
    const full = normalize(cfg, { model: 'TZP-39', suspension: 'hydraulic', tyres: '650_55_r26_5' }).selection;
    const b = normalize(cfg, { ...full, model: 'TZP-46' }, full);
    expect(b.notices.length).toBeGreaterThan(0);
    for (const n of b.notices) expect(n.cause).toBe('model');
  });

  it('el aviso de recorte dice qué quedó, con los textos del JSON', () => {
    const full = normalize(cfg, { model: 'TZP-39', suspension: 'hydraulic', tyres: '650_55_r26_5', steering_axle: true }).selection;
    const r = normalize(cfg, { ...full, model: 'TZP-46' }, full);
    const by = (id: string) => r.notices.find((n) => n.optionId === id)!.message;
    const o = cfg.ui.options as Record<string, { label: string; values?: Record<string, { label: string } | string> }>;
    const label = (id: string, v: string) => { const x = o[id].values![v]; return typeof x === 'string' ? x : x.label; };
    // valor que no existe en el modelo nuevo: nombra el que se quitó y el que quedó
    expect(by('tyres')).toContain(label('tyres', '650_55_r26_5'));
    expect(by('tyres')).toContain(label('tyres', '560_60_r22_5'));
    // opción entera que no aplica al modelo nuevo: nombra lo que se quitó y el modelo
    expect(by('suspension')).toContain(label('suspension', 'hydraulic'));
    expect(by('suspension')).toContain('ATLANT TZP-46');
    expect(by('steering_axle')).toContain(o.steering_axle.label);
    for (const n of r.notices) expect(n.message).not.toMatch(/[{}]/);
  });
});

