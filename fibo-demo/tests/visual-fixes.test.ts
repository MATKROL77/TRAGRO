import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { normalize } from '../src/core/rules';
import { collisionBoxes, computePlan } from '../src/three/plan';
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
      const huella = b.find((x) => x.name === 'silo-huella')!;
      const carril = b.find((x) => x.name === 'carril')!;
      expect(huella.xMax, label).toBeLessThanOrEqual(carril.xMin - 0.44);
    }
  });
  it('V-003: el filtro de polvo no toca el tornillo de cemento ni lo demás de la tapa', () => {
    for (const { label, plan } of combos()) expect(dustFilterSpot(CONFIG, plan).clearance, label).toBeGreaterThanOrEqual(0.03);
  });
});
