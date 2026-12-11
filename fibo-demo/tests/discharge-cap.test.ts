import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { availability, maxDischargeHeight, normalize } from '../src/core/rules';
import { collisionBoxes, computePlan } from '../src/three/plan';
import { pivotVehicleClearance } from '../src/three/scene-constants';

const opt = (id: string) => CONFIG.options.find((o) => o.id === id)!;

describe('altura de salida según el largo de la cinta (pendiente ≤ 24°, supuesto)', () => {
  it('tope por largo: 6 m → 3,0; 8 m → 3,8; 10–14 m → 4,6', () => {
    const cap = (L: number) => maxDischargeHeight(CONFIG, normalize(CONFIG, { conveyor_length: L }).selection);
    expect([6, 8, 10, 12, 14].map(cap)).toEqual([3, 3.8, 4.6, 4.6, 4.6]);
  });

  it('ninguna combinación normalizada queda demasiado empinada (todos los modelos, largos y alturas)', () => {
    for (const model of CONFIG.models.map((m) => m.id)) for (const L of [6, 8, 10, 12, 14]) for (let h = 1.4; h <= 4.61; h += 0.4) {
      const sel = normalize(CONFIG, { model, conveyor_length: L, discharge_height: Math.round(h * 10) / 10, pivoting_conveyor: true }).selection;
      expect(computePlan(CONFIG, sel).conveyor.tooSteep, `${model} ${L} m @ ${h}`).toBe(false);
    }
  });

  it('al acortar la cinta con una altura mayor, se baja al tope y se avisa; por enlace se normaliza en silencio', () => {
    const prev = normalize(CONFIG, { conveyor_length: 12, discharge_height: 4.4 }).selection;
    const r = normalize(CONFIG, { ...prev, conveyor_length: 6 }, prev);
    expect(r.selection.discharge_height).toBe(3);
    expect(r.notices.some((n) => n.optionId === 'discharge_height')).toBe(true);
    const link = normalize(CONFIG, { conveyor_length: 8, discharge_height: 4.6 });
    expect(link.selection.discharge_height).toBe(3.8);
    expect(link.notices).toEqual([]);
  });

  it('mini mix (3,6 m) necesita cinta de 8 m o más', () => {
    const s6 = normalize(CONFIG, { conveyor_type: 'hydraulic_1000', conveyor_length: 6 }).selection;
    const s8 = normalize(CONFIG, { conveyor_type: 'hydraulic_1000', conveyor_length: 8 }).selection;
    expect(availability(CONFIG, opt('minimix_kit'), s6).available).toBe(false);
    expect(availability(CONFIG, opt('minimix_kit'), s6).message).toMatch(/longer conveyor/);
    expect(availability(CONFIG, opt('minimix_kit'), s8).available).toBe(true);
    expect(normalize(CONFIG, { conveyor_type: 'hydraulic_1000', conveyor_length: 6, minimix_kit: true }).selection.minimix_kit).toBe(false);
  });

  it('pivotante: la regla existe (sin cinta suficiente queda deshabilitada con motivo)', () => {
    const steep = { ...normalize(CONFIG, { conveyor_length: 6 }).selection, discharge_height: 4.0 };
    const av = availability(CONFIG, opt('pivoting_conveyor'), steep);
    expect(av.available).toBe(false);
    expect(av.message).toMatch(/longer conveyor/);
  });

  it('pivotante: el vehículo apartado no queda en la zona barrida (modelos × largos × alturas)', () => {
    const ref = CONFIG.parts.site.reference_vehicle;
    for (const model of CONFIG.models.map((m) => m.id)) for (const L of [6, 8, 10, 14]) for (const h of [1.4, 3.0, 4.6]) {
      const sel = normalize(CONFIG, { model, conveyor_length: L, discharge_height: h, pivoting_conveyor: true }).selection;
      const p = computePlan(CONFIG, sel);
      if (!p.conveyor.pivot || Math.abs(p.conveyor.pivotAngle) < 0.02) continue;
      const dz = pivotVehicleClearance(CONFIG, sel, p);
      expect(Math.abs(dz)).toBeLessThan(30);
      const v = { xMin: p.vehicle.x - ref.w / 2, xMax: p.vehicle.x + ref.w / 2, zMin: p.vehicle.z + dz - ref.l / 2, zMax: p.vehicle.z + dz + ref.l / 2, yMax: ref.h };
      for (const b of collisionBoxes(CONFIG, sel, p).filter((x) => /^barrido-\d/.test(x.name))) {
        const hit = v.xMin < b.xMax && v.xMax > b.xMin && v.zMin < b.zMax && v.zMax > b.zMin && b.yMin < v.yMax;
        expect(hit, `${model} ${L} m @ ${h} m: vehículo apartado × ${b.name}`).toBe(false);
      }
    }
  });
});
