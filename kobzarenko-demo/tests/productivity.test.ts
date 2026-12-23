import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { clampField, productivity, productivityDefaults, productivityFor, PRODUCTIVITY_FIELDS, PRODUCTIVITY_MATERIALS } from '../src/core/productivity';
import { normalize } from '../src/core/rules';
import { has } from '../src/core/text';

const base = { distance_km: 3, speed_kmh: 20, load_min: 6, unload_min: 3, density_kg_m3: 700, hours: 10 };

describe('productividad: cuenta del acarreo', () => {
  it('ciclo = carga + ida y vuelta + descarga; viajes por hora = 60 / ciclo', () => {
    const r = productivity(40, 30000, base);
    expect(r.travel_min).toBeCloseTo(18, 6); // 2 × 3 km a 20 km/h
    expect(r.cycle_min).toBeCloseTo(27, 6);
    expect(r.trips_per_hour).toBeCloseTo(60 / 27, 6);
  });

  it('limitada por volumen: la caja llena pesa menos que la carga útil', () => {
    const r = productivity(40, 30000, base); // 40 m³ × 0,7 t/m³ = 28 t < 30 t
    expect(r.limit).toBe('volume');
    expect(r.t_per_trip).toBeCloseTo(28, 6);
    expect(r.m3_per_trip).toBe(40);
    expect(r.fill).toBe(1);
    expect(r.t_per_hour).toBeCloseTo(28 * 60 / 27, 6);
    expect(r.m3_per_hour).toBeCloseTo(40 * 60 / 27, 6);
  });

  it('limitada por carga útil: las toneladas por viaje nunca pasan la carga útil y la caja no va llena', () => {
    const r = productivity(40, 30000, { ...base, density_kg_m3: 1000 }); // 40 t por volumen > 30 t
    expect(r.limit).toBe('payload');
    expect(r.t_per_trip).toBe(30);
    expect(r.m3_per_trip).toBeCloseTo(30, 6);
    expect(r.fill).toBeCloseTo(0.75, 6);
  });

  it('jornada: solo viajes completos', () => {
    const r = productivity(40, 30000, base); // 600 min / 27 min = 22,2
    expect(r.trips_per_day).toBe(22);
    expect(r.t_per_day).toBeCloseTo(22 * 28, 6);
    expect(r.m3_per_day).toBeCloseTo(22 * 40, 6);
    // un ciclo que entra justo cuenta entero
    expect(productivity(40, 30000, { ...base, distance_km: 2.5, speed_kmh: 20, load_min: 10, unload_min: 5, hours: 5 }).trips_per_day).toBe(10);
  });

  it('en todo el rango de los controles y en los siete modelos: nunca más que la carga útil ni que el volumen', () => {
    const ends = (k: number) => PRODUCTIVITY_FIELDS.map((f) => [f.min, f.initial, f.max][(k >> PRODUCTIVITY_FIELDS.indexOf(f)) % 3]);
    for (const m of CONFIG.models) {
      for (const extensions of [false, true]) {
        const sel = normalize(CONFIG, { model: m.id, extensions }).selection;
        for (let k = 0; k < 64; k++) {
          const v = ends(k);
          const input = Object.fromEntries(PRODUCTIVITY_FIELDS.map((f, i) => [f.key, v[i]])) as typeof base;
          const r = productivityFor(CONFIG, sel, input);
          expect(r.volume_m3).toBe(sel.extensions === true ? m.volume_ext_m3 : m.volume_m3);
          expect(r.payload_t).toBe(m.payload_kg / 1000);
          expect(r.t_per_trip).toBeLessThanOrEqual(r.payload_t + 1e-9);
          expect(r.m3_per_trip).toBeLessThanOrEqual(r.volume_m3 + 1e-9);
          expect(r.trips_per_hour).toBeGreaterThan(0);
          expect(Number.isInteger(r.trips_per_day)).toBe(true);
          expect(r.trips_per_day).toBeLessThanOrEqual(r.trips_per_hour * input.hours + 1e-6);
        }
      }
    }
  });
});

describe('productividad: datos que pone el cliente', () => {
  it('los valores iniciales están dentro del rango y sobre el paso', () => {
    const d = productivityDefaults();
    for (const f of PRODUCTIVITY_FIELDS) {
      expect(d[f.key]).toBe(f.initial);
      expect(f.initial).toBeGreaterThanOrEqual(f.min);
      expect(f.initial).toBeLessThanOrEqual(f.max);
      expect(clampField(f.key, f.initial)).toBe(f.initial);
    }
  });

  it('clampField lleva al rango y al paso', () => {
    expect(clampField('distance_km', 0)).toBe(0.5);
    expect(clampField('distance_km', 99)).toBe(30);
    expect(clampField('distance_km', 2.74)).toBe(2.5);
    expect(clampField('density_kg_m3', 777)).toBe(780);
    expect(clampField('speed_kmh', Number.NaN)).toBe(20);
  });

  it('cada campo y cada material tiene su texto, y los materiales caen dentro del rango de densidad', () => {
    const dens = PRODUCTIVITY_FIELDS.find((f) => f.key === 'density_kg_m3')!;
    for (const f of PRODUCTIVITY_FIELDS) {
      expect(has(CONFIG, `productivity.fields.${f.key}`)).toBe(true);
      expect(has(CONFIG, `productivity.units.${f.key}`)).toBe(true);
    }
    for (const m of PRODUCTIVITY_MATERIALS) {
      expect(has(CONFIG, `productivity.materials.${m.id}`)).toBe(true);
      expect(clampField('density_kg_m3', m.density_kg_m3)).toBe(m.density_kg_m3);
      expect(m.density_kg_m3).toBeGreaterThanOrEqual(dens.min);
    }
  });
});
