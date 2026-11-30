/**
 * Geometría del tanque cisterna a partir de la capacidad, la sección y la aislación, y reparto
 * de litros por compartimento. Funciones puras: las usan el layout, la ficha, la UI y el modelo 3D.
 *
 * El tanque tiene una virola (parte cilíndrica) y dos cabezales bombeados; el volumen de cada
 * cabezal se aproxima como 2/3 del área por su profundidad (semielipsoide).
 */
import type { Value } from './types';

/** Profundidad de cada cabezal (m). */
export const HEAD_DEPTH = 0.3;
/** Espacio del semi delante del tanque y detrás (paragolpes, válvulas). */
export const TANK_FRONT_GAP = 0.35;
export const TANK_REAR_GAP = 0.6;
/** Separación máxima entre rompeolas dentro de un compartimento (m). */
export const BAFFLE_SPACING = 1.5;
/** Litros mínimos por compartimento. */
export const MIN_COMPARTMENT_L = 1000;

export interface TankGeo {
  /** Sección exterior (ancho y alto, m). */
  w: number;
  h: number;
  /** Sección interior. */
  wi: number;
  hi: number;
  /** Espesor de pared (chapa o chapa + camisa aislante). */
  wall: number;
  circular: boolean;
  insulated: boolean;
  /** Largo de la virola, de cada cabezal y total del tanque. */
  shell: number;
  head: number;
  length: number;
  /** Largo del semi que lo lleva. */
  trailer: number;
  litros: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const ellipse = (a: number, b: number) => (Math.PI / 4) * a * b;

export function tankGeometry(sel: Record<string, Value>): TankGeo {
  const litros = Number(sel.capacidad ?? 30000);
  const V = litros / 1000;
  const circular = sel.seccion === 'circular';
  const insulated = sel.aislacion === true;
  const wall = insulated ? 0.09 : 0.008;
  let w = circular ? 2.2 : 2.45;
  let h = circular ? 2.2 : 1.85;
  let wi = w - 2 * wall;
  let hi = h - 2 * wall;
  // Un semi de ejes separados necesita ~10 m para que el tractor no toque el primer eje.
  const minTrailer = sel.ejes === '1+1+1' ? 10.2 : 8.6;
  const minShell = minTrailer - TANK_FRONT_GAP - TANK_REAR_GAP - 2 * HEAD_DEPTH;
  const k = (4 / 3) * HEAD_DEPTH;
  let shell = V / ellipse(wi, hi) - k;
  if (shell < minShell) {
    // Capacidades chicas: se achica la sección para que el tanque cubra el semi.
    const need = V / (minShell + k);
    if (circular) {
      const d = Math.sqrt((need * 4) / Math.PI);
      wi = d;
      hi = d;
    } else {
      hi = (need * 4) / (Math.PI * wi);
      if (hi < 1.15) {
        // Elipse demasiado chata: se reparte entre ancho y alto.
        const s = Math.sqrt(need / ellipse(wi, 1.15));
        hi = 1.15 * s;
        wi = wi * s;
      }
    }
    w = wi + 2 * wall;
    h = hi + 2 * wall;
    shell = minShell;
  }
  const length = shell + 2 * HEAD_DEPTH;
  return {
    w: r2(w),
    h: r2(h),
    wi,
    hi,
    wall,
    circular,
    insulated,
    shell,
    head: HEAD_DEPTH,
    length,
    trailer: r2(length + TANK_FRONT_GAP + TANK_REAR_GAP),
    litros,
  };
}

/** Milésimos por compartimento, válidos para `n` compartimentos (si no, reparto parejo). */
export function parseReparto(raw: unknown, n: number): number[] {
  const parts = String(raw ?? '')
    .split(',')
    .map((p) => Number(p));
  if (parts.length === n && parts.every((p) => Number.isInteger(p) && p > 0) && parts.reduce((s, p) => s + p, 0) === 1000) return parts;
  const base = Math.floor(1000 / n);
  return Array.from({ length: n }, (_, i) => base + (i < 1000 - base * n ? 1 : 0));
}

export function normalizeReparto(raw: unknown, n: number): string {
  return parseReparto(raw, n).join(',');
}

/** Litros de cada compartimento (redondeados a 50 L; suman exactamente la capacidad). */
export function compartmentLiters(shares: number[], litros: number): number[] {
  const out = shares.map((s) => Math.round((litros * s) / 1000 / 50) * 50);
  const diff = litros - out.reduce((s, v) => s + v, 0);
  out[out.length - 1] += diff;
  return out;
}

/**
 * Cambia los litros de un compartimento y reacomoda los demás en proporción para que la suma
 * siga siendo la capacidad (con un mínimo por compartimento).
 */
export function setCompartment(shares: number[], i: number, liters: number, litros: number): number[] {
  const n = shares.length;
  if (n < 2) return [1000];
  const minPm = Math.ceil((MIN_COMPARTMENT_L / litros) * 1000);
  const x = Math.round(Math.min(1000 - (n - 1) * minPm, Math.max(minPm, (liters / litros) * 1000)));
  const rest = 1000 - x;
  const others = shares.map((s, j) => (j === i ? 0 : s));
  const sum = others.reduce((s, v) => s + v, 0) || 1;
  const out = others.map((s, j) => (j === i ? x : Math.max(minPm, Math.round((s / sum) * rest))));
  // Ajuste de redondeo sobre el compartimento más grande (que no sea el editado).
  let diff = 1000 - out.reduce((s, v) => s + v, 0);
  while (diff !== 0) {
    let k = -1;
    for (let j = 0; j < n; j++) if (j !== i && (k < 0 || out[j] > out[k])) k = j;
    const step = diff > 0 ? diff : Math.max(diff, minPm - out[k]);
    if (step === 0) break;
    out[k] += step;
    diff -= step;
  }
  return out;
}

export interface Compartment {
  /** Desde el frente del tanque (0) hacia atrás (largo del tanque), m. */
  x0: number;
  x1: number;
  liters: number;
  /** Posiciones de los rompeolas (mismo sistema). */
  baffles: number[];
}

/** Compartimentos a lo largo del tanque: el largo de cada uno es proporcional a sus litros. */
export function compartments(geo: TankGeo, sel: Record<string, Value>): Compartment[] {
  const n = Number(sel.compartimentos ?? 1);
  const shares = parseReparto(sel.reparto, n);
  const liters = compartmentLiters(shares, geo.litros);
  const out: Compartment[] = [];
  let x = 0;
  for (let i = 0; i < n; i++) {
    const len = (geo.length * shares[i]) / 1000;
    const x0 = x;
    const x1 = x + len;
    // Uno cada 1,5 m como máximo: se reparten parejos dentro del compartimento.
    const count = Math.max(0, Math.ceil(len / BAFFLE_SPACING - 1e-6) - 1);
    const baffles = Array.from({ length: count }, (_, k) => x0 + (len * (k + 1)) / (count + 1));
    out.push({ x0, x1, liters: liters[i], baffles });
    x = x1;
  }
  return out;
}

/** Productos que llevan rombos y paneles naranja. */
export const HAZARD: Record<string, { un: string; kemler: string; clase: string } | undefined> = {
  combustible: { un: '1203', kemler: '33', clase: '3' },
  quimico: { un: '1760', kemler: '80', clase: '8' },
};
