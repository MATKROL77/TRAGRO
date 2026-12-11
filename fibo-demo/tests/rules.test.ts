import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { availability, hopperCount, normalize, optionById, optionMax } from '../src/core/rules';

const opt = (id: string) => optionById(CONFIG, id)!;

describe('reglas de opciones', () => {
  it('completa defaults', () => {
    const { selection } = normalize(CONFIG, {});
    expect(selection.model).toBe('F1200');
    expect(selection.conveyor_length).toBe(10);
    expect(selection.discharge_height).toBe(2.2);
    expect(selection.custom_color).toBe('fibo_yellow');
  });

  it('applies_to: fs_application solo en FS, inliner solo en FP, bypass solo en FP', () => {
    const f = normalize(CONFIG, { model: 'F1200' }).selection;
    expect(availability(CONFIG, opt('fs_application'), f).available).toBe(false);
    expect(availability(CONFIG, opt('inliner_config'), f).reason).toBe('not_available');
    const fs = normalize(CONFIG, { model: 'FS1200' }).selection;
    expect(availability(CONFIG, opt('fs_application'), fs).available).toBe(true);
    expect(availability(CONFIG, opt('hopper_extended_sides'), normalize(CONFIG, { model: 'FP1200' }).selection).available).toBe(false);
  });

  it('opción no aplicable vuelve al default', () => {
    const { selection } = normalize(CONFIG, { model: 'FP1200', hopper_extended_sides: true, aggregate_bypass_conveyor: true });
    expect(selection.hopper_extended_sides).toBe(false);
    expect(selection.aggregate_bypass_conveyor).toBe(true);
    expect(normalize(CONFIG, { model: 'F1200', aggregate_bypass_conveyor: true }).selection.aggregate_bypass_conveyor).toBe(false);
  });

  it('value_applies_to: PVC no está en FP y vuelve a none', () => {
    expect(normalize(CONFIG, { model: 'FP1200', hopper_cover: 'pvc_manual' }).selection.hopper_cover).toBe('none');
    expect(normalize(CONFIG, { model: 'FP1200', hopper_cover: 'automated' }).selection.hopper_cover).toBe('automated');
  });

  it('requires: mini mix necesita cinta hidráulica y avisa', () => {
    const r = normalize(CONFIG, { conveyor_type: 'fixed_1000', minimix_kit: true });
    expect(r.selection.minimix_kit).toBe(false);
    expect(r.notices[0].message).toBe('Mini mix truck loading needs the hydraulic conveyor.');
    const fixed = normalize(CONFIG, { conveyor_type: 'fixed_1000' }).selection;
    const av = availability(CONFIG, opt('minimix_kit'), fixed);
    expect(av.available).toBe(false);
    expect(av.reason).toBe('requires');
  });

  it('mini mix fija la salida en 3,6 m', () => {
    expect(normalize(CONFIG, { minimix_kit: true, discharge_height: 1.5 }).selection.discharge_height).toBe(3.6);
  });

  it('cambio de tipo de cinta: altura por defecto del tipo', () => {
    const prev = normalize(CONFIG, {}).selection;
    const next = normalize(CONFIG, { ...prev, conveyor_type: 'fixed_1000' }, prev).selection;
    expect(next.discharge_height).toBe(3.0);
  });

  it('allowed_by: elige el largo permitido más cercano', () => {
    expect(normalize(CONFIG, { conveyor_type: 'fixed_800', conveyor_length: 14 }).selection.conveyor_length).toBe(12);
    expect(normalize(CONFIG, { conveyor_type: 'fixed_800', conveyor_length: 8 }).notices).toHaveLength(0);
  });

  it('max_rule: vibradores y rompe-bolsas ≤ tolvas o cajas; sondas ≤ min(5, …)', () => {
    const fs = normalize(CONFIG, { model: 'FS1200', vibrators: 9, bulk_bag_splitters: 9, moisture_probes: 9 }).selection;
    expect(fs.vibrators).toBe(2);
    expect(fs.bulk_bag_splitters).toBe(2);
    expect(fs.moisture_probes).toBe(2);
    const f = normalize(CONFIG, { model: 'F1200', moisture_probes: 9 }).selection;
    expect(f.moisture_probes).toBe(4);
    const fp = normalize(CONFIG, { model: 'FP1200', inliner_config: '10x8', vibrators: 9, moisture_probes: 9 }).selection;
    expect(hopperCount(CONFIG, fp)).toBe(8);
    expect(fp.vibrators).toBe(8);
    expect(fp.moisture_probes).toBe(5);
    expect(optionMax(CONFIG, opt('additive_pumps'), fp)).toBe(4);
  });

  it('coerciona y acota valores', () => {
    const { selection } = normalize(CONFIG, { discharge_height: 9, additive_pumps: -3, model: 'X', silo_size: 57 as never, custom_color: 'neon' });
    expect(selection.discharge_height).toBe(4.6);
    expect(selection.additive_pumps).toBe(0);
    expect(selection.model).toBe('F1200');
    expect(selection.silo_size).toBe('57');
    expect(selection.custom_color).toBe('fibo_yellow');
  });
});
