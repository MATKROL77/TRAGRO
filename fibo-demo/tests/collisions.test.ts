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
  it('F1200 por defecto: ≥1 m libre al pie de la escalera (única, lado −X, opuesto a la cinta), pasillo de 0,8 m en tanque y kiosco, carril libre', () => {
    const sel = normalize(CONFIG, {}).selection;
    const plan = computePlan(CONFIG, sel);
    const boxes = collisionBoxes(CONFIG, sel, plan);
    for (const z of ['acceso-escalera--x', 'plataforma', 'pasillo-tanque', 'pasillo-kiosco', 'carril']) expect(boxes.some((b) => b.name === z), z).toBe(true);
    // una sola escalera, del lado del tanque (como en la foto oficial); del lado +X sale la cinta
    expect(boxes.some((b) => b.name === 'escalera-+x')).toBe(false);
    // la escalera arranca fuera del pasillo del tanque y termina en la plataforma
    const st = plan.stairs[0], tank = boxes.find((b) => b.name === 'pasillo-tanque')!;
    const foot = st.zTop - st.dir * st.run;
    expect(Math.min(st.zTop, foot) >= tank.zMax || Math.max(st.zTop, foot) <= tank.zMin).toBe(true);
    expect(Math.abs(st.zTop)).toBeGreaterThanOrEqual(plan.mixerSection.l / 2);
    expect(Math.abs(st.zTop)).toBeLessThanOrEqual(Math.max(Math.abs(plan.service.zMin), Math.abs(plan.service.zMax)) + 1e-9);
    expect(st.topY).toBeCloseTo(plan.service.deckY);
    const acc = boxes.filter((b) => b.name.startsWith('acceso-escalera'));
    for (const a of acc) expect(a.zMax - a.zMin).toBeGreaterThanOrEqual(CONFIG.visual_details.site.stair_access);
    expect(collisions(boxes)).toEqual([]);
  });
});

describe('cinta pivotante', () => {
  it('8 modelos × largos: el giro efectivo deja libre el bastidor, el punto 2 cae sobre el carril y nada sólido queda en la zona barrida', () => {
    for (const model of MODELS) for (const length of [6, 10, 14]) for (const type of ['hydraulic_1000', 'fixed_1000']) {
      const sel = normalize(CONFIG, { model, pivoting_conveyor: true, conveyor_type: type, conveyor_length: length, generator: true, big_bag_silo: true, additive_pumps: 4, inliner_config: '10x8' }).selection;
      const plan = computePlan(CONFIG, sel), c = plan.conveyor;
      const name = `${model} ${type} ${length} m`;
      expect(Math.abs(c.pivotAngle), name).toBeLessThanOrEqual(Math.abs(CONFIG.parts.conveyor.pivot_alt_angle_deg.value) * Math.PI / 180 + 1e-9);
      expect(Math.abs(c.pivotAngle), name).toBeGreaterThan(0.1);
      // punto 2 dentro del carril, con lugar para la caja del vehículo
      const hx = c.inlet.x + c.planLength * Math.cos(c.pivotAngle);
      expect(hx, name).toBeGreaterThan(c.laneEdgeX + CONFIG.visual_details.pickup.bed_inner_width / 2);
      // la cinta girada no toca la columna +X del lado del giro
      const ls = CONFIG.parts.plant_frame.leg_section.value, side = Math.sign(c.pivotAngle);
      const colX = plan.mixerSection.w / 2 - ls / 2 - c.inlet.x, colZ = -side * (plan.mixerSection.l / 2 - 0.04) - c.inlet.z;
      const dist = Math.abs(colX * Math.sin(Math.abs(c.pivotAngle)) - Math.abs(colZ) * Math.cos(Math.abs(c.pivotAngle)));
      expect(dist, name).toBeGreaterThanOrEqual(c.frameWidth / 2 + ls / 2 + 0.02);
      const boxes = collisionBoxes(CONFIG, sel, plan);
      expect(boxes.some((b) => b.name.startsWith('barrido')), name).toBe(true);
      expect(collisions(boxes), name).toEqual([]);
    }
  });
});

describe('cinta bypass de áridos (FP)', () => {
  it('sale por el lado opuesto al carril y no choca con nada, en todos los FP e Inliner', () => {
    for (const model of MODELS.filter((m) => m.startsWith('FP'))) for (const inl of CONFIG.inliner.configs.map((c) => c.id)) for (const length of [6, 10, 14]) {
      const sel = normalize(CONFIG, { model, inliner_config: inl, aggregate_bypass_conveyor: true, conveyor_length: length, generator: true, big_bag_silo: true, additive_pumps: 4, recycled_water_pump: true, ph_neutraliser: true, extra_water_storage: true, pivoting_conveyor: true }).selection;
      const plan = computePlan(CONFIG, sel);
      const boxes = collisionBoxes(CONFIG, sel, plan);
      const bp = boxes.find((b) => b.name === 'bypass')!;
      expect(bp, `${model} ${inl}`).toBeTruthy();
      expect(bp.xMax, `${model} ${inl}`).toBeLessThan(0);
      expect(collisions(boxes), `${model} ${inl} ${length} m`).toEqual([]);
      // la losa cubre el punto de retiro
      expect(plan.pad.xMin, `${model} ${inl}`).toBeLessThan(bp.xMin);
    }
  });
});
