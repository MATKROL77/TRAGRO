// Estimación de productividad del acarreo (pestaña "Productivity").
// Del fabricante solo se usan el volumen de caja y la carga útil publicados del modelo elegido.
// Todo lo demás lo pone el cliente: los valores iniciales de acá son puntos de partida editables,
// no datos de Kobzarenko (ver SUPUESTOS.md, sección 4).
import type { KzConfig, Selection } from '../config/types';
import { modelOf, volumeOf } from './rules';

export type ProductivityKey = 'distance_km' | 'speed_kmh' | 'load_min' | 'unload_min' | 'density_kg_m3' | 'hours';
export type ProductivityInput = Record<ProductivityKey, number>;

export interface ProductivityField { key: ProductivityKey; min: number; max: number; step: number; initial: number; decimals: number }

/** Rango, paso y valor inicial de cada dato que pone el cliente. */
export const PRODUCTIVITY_FIELDS: ProductivityField[] = [
  { key: 'distance_km', min: 0.5, max: 30, step: 0.5, initial: 3, decimals: 1 },
  { key: 'speed_kmh', min: 5, max: 40, step: 1, initial: 20, decimals: 0 },
  { key: 'load_min', min: 1, max: 30, step: 1, initial: 6, decimals: 0 },
  { key: 'unload_min', min: 1, max: 20, step: 1, initial: 3, decimals: 0 },
  { key: 'density_kg_m3', min: 200, max: 1200, step: 10, initial: 700, decimals: 0 },
  { key: 'hours', min: 4, max: 16, step: 1, initial: 10, decimals: 0 },
];

/** Atajos de densidad a granel (valores de referencia generales, no del fabricante; el cliente los puede cambiar). */
export const PRODUCTIVITY_MATERIALS: { id: string; density_kg_m3: number }[] = [
  { id: 'wheat', density_kg_m3: 770 },
  { id: 'maize', density_kg_m3: 720 },
  { id: 'beet', density_kg_m3: 680 },
  { id: 'silage', density_kg_m3: 400 },
];

export function productivityDefaults(): ProductivityInput {
  return Object.fromEntries(PRODUCTIVITY_FIELDS.map((f) => [f.key, f.initial])) as ProductivityInput;
}

/** Lleva un valor al rango y al paso de su campo (un valor no numérico vuelve al inicial). */
export function clampField(key: ProductivityKey, value: number): number {
  const f = PRODUCTIVITY_FIELDS.find((x) => x.key === key)!;
  if (!Number.isFinite(value)) return f.initial;
  const stepped = Math.round((Math.min(f.max, Math.max(f.min, value)) - f.min) / f.step) * f.step + f.min;
  return Number(stepped.toFixed(4));
}

export interface ProductivityResult {
  /** Datos publicados del modelo que entran en la cuenta. */
  volume_m3: number;
  payload_t: number;
  /** Minutos de ida y vuelta, y del ciclo completo (carga + viaje + descarga). */
  travel_min: number;
  cycle_min: number;
  trips_per_hour: number;
  /** Carga de cada viaje: lo que entra por volumen, sin pasar nunca la carga útil. */
  t_per_trip: number;
  m3_per_trip: number;
  /** Qué frena primero: el volumen de la caja o la carga útil. */
  limit: 'volume' | 'payload';
  /** Parte de la caja que se llena (1 = llena). */
  fill: number;
  t_per_hour: number;
  m3_per_hour: number;
  /** Viajes completos que entran en la jornada. */
  trips_per_day: number;
  t_per_day: number;
  m3_per_day: number;
}

/**
 * Cuenta del acarreo:
 *   ciclo = carga + 2 × distancia / velocidad + descarga
 *   viajes por hora = 60 / ciclo
 *   toneladas por viaje = min(volumen × densidad, carga útil)
 *   jornada = viajes completos que entran en las horas de trabajo
 */
export function productivity(volume_m3: number, payload_kg: number, input: ProductivityInput): ProductivityResult {
  const payload_t = payload_kg / 1000;
  const travel_min = (2 * input.distance_km / input.speed_kmh) * 60;
  const cycle_min = input.load_min + travel_min + input.unload_min;
  const trips_per_hour = 60 / cycle_min;
  const byVolume_t = (volume_m3 * input.density_kg_m3) / 1000;
  const limit = byVolume_t > payload_t ? 'payload' : 'volume';
  const t_per_trip = Math.min(byVolume_t, payload_t);
  const m3_per_trip = limit === 'payload' ? (payload_kg / input.density_kg_m3) : volume_m3;
  const trips_per_day = Math.floor((input.hours * 60) / cycle_min + 1e-9);
  return {
    volume_m3, payload_t, travel_min, cycle_min, trips_per_hour, t_per_trip, m3_per_trip, limit,
    fill: m3_per_trip / volume_m3,
    t_per_hour: t_per_trip * trips_per_hour,
    m3_per_hour: m3_per_trip * trips_per_hour,
    trips_per_day,
    t_per_day: t_per_trip * trips_per_day,
    m3_per_day: m3_per_trip * trips_per_day,
  };
}

/** La misma cuenta con el volumen (con o sin suplementos) y la carga útil publicados del modelo elegido. */
export function productivityFor(cfg: KzConfig, sel: Selection, input: ProductivityInput): ProductivityResult {
  return productivity(volumeOf(cfg, sel), modelOf(cfg, sel).payload_kg, input);
}
