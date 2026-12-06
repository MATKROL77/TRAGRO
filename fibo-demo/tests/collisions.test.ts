import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { normalize } from '../src/core/rules';
import { collisionBoxes, collisions, computePlan } from '../src/three/plan';

const MODELS = CONFIG.models.map((m) => m.id);

describe('ninguna pieza atraviesa otra', () => {
  for (const model of MODELS) {
    for (const chute of [false, true]) {
      it(`${model}${chute ? ' + canaleta telescópica' : ''} con todos los opcionales de sitio`, () => {
        for (const silo of ['30', '57']) for (const length of [6, 10, 14]) for (const height of [1.4, 2.2, 4.6]) {
          const sel = normalize(CONFIG, {
            model, telescopic_chute: chute, generator: true, big_bag_silo: true, additive_pumps: 4,
            recycled_water_pump: true, ph_neutraliser: true, extra_water_storage: true, vibrators: 8,
            silo_size: silo, conveyor_length: length, discharge_height: height, inliner_config: '10x8',
          }).selection;
          const plan = computePlan(CONFIG, sel);
          expect(collisions(collisionBoxes(CONFIG, sel, plan)), `${model} silo ${silo} cinta ${length} m @ ${height} m`).toEqual([]);
        }
      });
    }
  }
});

describe('zonas de acceso', () => {
  it('F1200 por defecto: ≥1 m libre al pie de cada escalera, pasillo de 0,8 m en tanque y kiosco, carril libre', () => {
    const sel = normalize(CONFIG, {}).selection;
    const plan = computePlan(CONFIG, sel);
    const boxes = collisionBoxes(CONFIG, sel, plan);
    for (const z of ['acceso-escalera-+x', 'acceso-escalera--x', 'pasillo-tanque', 'pasillo-kiosco', 'carril']) expect(boxes.some((b) => b.name === z), z).toBe(true);
    const acc = boxes.filter((b) => b.name.startsWith('acceso-escalera'));
    for (const a of acc) expect(a.zMax - a.zMin).toBeGreaterThanOrEqual(CONFIG.visual_details.site.stair_access);
    expect(collisions(boxes)).toEqual([]);
    // el pie de la escalera −X no queda pegado al tanque
    const tank = boxes.find((b) => b.name === 'tanque')!;
    const stair = boxes.find((b) => b.name === 'escalera--x')!;
    const gapX = stair.xMin - tank.xMax, gapZ = Math.max(tank.zMin - stair.zMax, stair.zMin - tank.zMax);
    expect(Math.max(gapX, gapZ)).toBeGreaterThanOrEqual(CONFIG.visual_details.site.service_aisle - 1e-6);
  });
});
