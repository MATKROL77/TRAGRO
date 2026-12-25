import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { normalize } from '../src/core/rules';
import { collisionBoxes, collisions, computePlan } from '../src/three/plan';
import { screwAxis, screwSupport } from '../src/three/pipes';
import { dustFilterSpot } from '../src/three/scene-constants';

const MODELS = CONFIG.models.map((m) => m.id);
const combos = function* () {
  for (const model of MODELS) for (const silo of ['30', '57']) for (const length of [6, 10, 14]) for (const extras of [false, true]) {
    const sel = normalize(CONFIG, {
      model, silo_size: silo, conveyor_length: length, discharge_height: 1.4, dust_filter: true,
      ...(extras ? { generator: true, big_bag_silo: true, additive_pumps: 4, recycled_water_pump: true, ph_neutraliser: true, extra_water_storage: true, telescopic_chute: true } : {}),
    }).selection;
    yield { label: `${model} silo ${silo} cinta ${length} m${extras ? ' + todo' : ''}`, sel, plan: computePlan(CONFIG, sel) };
  }
};

describe('hallazgos visuales ronda 1', () => {
  it('V-001: el silo (patas, escalera con jaula, caño de carga) queda fuera del carril con cordón y margen', () => {
    for (const { label, sel, plan } of combos()) {
      const b = collisionBoxes(CONFIG, sel, plan);
      const huella = b.find((x) => x.name === 'silo-huella');
      if (!huella) throw new Error(label);
      const carril = b.find((x) => x.name === 'carril')!;
      expect(huella.xMax, label).toBeLessThanOrEqual(carril.xMin - 0.44);
    }
  });
  it('V-003: el filtro de polvo no toca el tornillo de cemento ni lo demás de la tapa', () => {
    for (const { label, plan } of combos()) expect(dustFilterSpot(CONFIG, plan).clearance, label).toBeGreaterThanOrEqual(0.03);
  });
});

describe('F-001: mini mix que se cae por el largo', () => {
  it('FS1200, mini mix y cinta de 6 m: la altura queda en el tope real (3,0 m) y el aviso dice eso', () => {
    const prev = normalize(CONFIG, { model: 'FS1200', minimix_kit: true }).selection;
    expect(prev.minimix_kit).toBe(true);
    const r = normalize(CONFIG, { ...prev, conveyor_length: 6 }, prev);
    expect(r.selection.minimix_kit).toBe(false);
    expect(r.selection.discharge_height).toBe(3);
    const n = r.notices.find((x) => x.optionId === 'discharge_height');
    expect(n?.message).toMatch(/3(\.0)? m: a 6 m conveyor/);
    // destildar a mano sigue volviendo al valor por defecto del tipo, sin aviso de altura
    const off = normalize(CONFIG, { ...prev, minimix_kit: false }, prev);
    expect(off.selection.discharge_height).not.toBe(3.6);
    expect(off.notices.some((x) => x.optionId === 'discharge_height')).toBe(false);
  });
});

describe('V-016/V-017: F/FS con cinta de 6 m', () => {
  it('F y FS: silo del otro lado de la planta, sin choques, tornillo libre de tolvas, plataforma y escalera, poste en piso libre', () => {
    for (const model of ['F1200', 'F1800', 'F2200', 'FS1200', 'FS1800']) for (const silo of ['30', '57']) for (const extras of [false, true]) {
      const sel = normalize(CONFIG, { model, silo_size: silo, conveyor_length: 6, discharge_height: 1.4, ...(extras ? { generator: true, big_bag_silo: true, additive_pumps: 4, recycled_water_pump: true, ph_neutraliser: true, extra_water_storage: true, telescopic_chute: true } : {}) }).selection;
      const plan = computePlan(CONFIG, sel);
      const label = `${model} ${silo}${extras ? ' + todo' : ''}`;
      expect(plan.silo.x, label).toBeLessThan(0);
      const boxes = collisionBoxes(CONFIG, sel, plan);
      expect(collisions(boxes), label).toEqual([]);
      const sc = screwAxis(CONFIG, plan), a = sc.seg.a, c = sc.seg.b, r = sc.seg.r + 0.08;
      for (const q of boxes.filter((x) => /^(tolvas|plataforma|escalera|modulo|kiosco)/.test(x.name))) {
        for (let t = 0.04; t <= 0.96; t += 0.02) {
          const X = a[0] + (c[0] - a[0]) * t, Y = a[1] + (c[1] - a[1]) * t, Z = a[2] + (c[2] - a[2]) * t;
          const inside = X > q.xMin - r && X < q.xMax + r && Z > q.zMin - r && Z < q.zMax + r && Y - r < q.yMax && Y + r > q.yMin;
          expect(inside, `${label}: tornillo sobre ${q.name}`).toBe(false);
        }
      }
      const sp = screwSupport(CONFIG, plan);
      const under = boxes.filter((q) => !/huella|^carril/.test(q.name) && sp.base[0] > q.xMin - 0.05 && sp.base[0] < q.xMax + 0.05 && sp.base[2] > q.zMin - 0.05 && sp.base[2] < q.zMax + 0.05).map((q) => q.name);
      expect(under, `${label}: poste del tornillo`).toEqual([]);
      const huella = boxes.find((x) => x.name === 'silo-huella')!, carril = boxes.find((x) => x.name === 'carril')!;
      expect(huella.xMax, label).toBeLessThanOrEqual(carril.xMin - 0.44);
    }
  });
});
