import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { normalize } from '../src/core/rules';
import { computePlan } from '../src/three/plan';

const plan = (input: Record<string, unknown>) => computePlan(CONFIG, normalize(CONFIG, input as never).selection);

describe('plan de la escena', () => {
  it('cinta: largo en planta = √(L² − Δh²) y kiosco relativo al fin de la cinta', () => {
    const p = plan({});
    const dh = 2.2 - 0.6;
    expect(p.conveyor.planLength).toBeCloseTo(Math.sqrt(100 - dh * dh), 6);
    // la cinta nace bajo la compuerta del mezclador (conveyor_inlet.x = 0, supuesto de demo-additions)
    expect(p.conveyor.endX).toBeCloseTo(0.0 + Math.sqrt(100 - dh * dh), 6);
    expect(p.kiosk.x).toBeCloseTo(p.conveyor.endX - 3.52, 6);
    expect(p.kiosk.z).toBe(5.0);
    expect(p.lane.x).toBeCloseTo(p.conveyor.endX, 6);
  });

  it('la caja de carga del vehículo queda bajo la salida', () => {
    for (const model of ['F1200', 'FP1200']) {
      const p = plan({ model });
      const v = CONFIG.parts.site.reference_vehicle;
      const bed = CONFIG.visual_details.pickup.bed_length;
      const rear = p.vehicle.z - p.vehicle.dir * v.l / 2;
      const bedCenter = rear + p.vehicle.dir * bed / 2;
      expect(bedCenter).toBeCloseTo(p.conveyor.inlet.z, 6);
      // la salida (fin de la cinta, en X) cae centrada a lo ancho de la caja
      expect(p.vehicle.x).toBeCloseTo(p.conveyor.endX, 6);
    }
  });

  it('mini mix: salida a 3,6 m', () => {
    expect(plan({ minimix_kit: true }).conveyor.outletY).toBe(3.6);
  });

  it('laterales extendidos: borde a 3,1 m solo en F/FS', () => {
    expect(plan({ hopper_extended_sides: true }).rimTop).toBe(3.1);
    expect(plan({ model: 'FP1200', hopper_extended_sides: true }).rimTop).toBe(2.6);
  });

  it('canaleta telescópica: el tanque se corre 2 m en −X', () => {
    expect(plan({ telescopic_chute: true }).tank.x).toBeCloseTo(plan({}).tank.x - 2, 6);
  });

  it('el tanque nunca invade la planta (F2200, FP2200)', () => {
    for (const model of ['F2200', 'FP2200', 'FS1200']) {
      const p = plan({ model });
      expect(p.tank.x + p.tank.sizeX / 2).toBeLessThanOrEqual(-p.plantHalfWidth);
    }
  });

  it('Inliner: largo de caja = cinta ÷ cajas, desde start_z', () => {
    const p = plan({ model: 'FP1800', inliner_config: '10x8' });
    expect(p.inliner!.boxLength).toBeCloseTo(23.5 / 8, 6);
    expect(p.inliner!.startZ).toBe(5.2);
    expect(p.content.zMax).toBeGreaterThanOrEqual(5.2 + 23.5);
  });

  it('losa = envolvente + 1,5 m y silo según variante', () => {
    const p = plan({ silo_size: '57' });
    expect(p.pad.xMin).toBeCloseTo(p.content.xMin - 1.5, 6);
    expect(p.silo.variant.diameter).toBe(2.75);
    expect(p.maxHeight).toBeCloseTo(13.3 + 1.1, 6);
  });

  it('generador por kVA según mezclador e IBC por bomba', () => {
    const p = plan({ model: 'F1800', generator: true, additive_pumps: 3 });
    expect(p.generator!.kva).toBe(100);
    expect(p.ibcs).toHaveLength(3);
    expect(p.ibcs[1].z - p.ibcs[0].z).toBeCloseTo(1.3, 6);
  });
});
