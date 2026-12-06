// "See it in action": parte pura (sin three) de la secuencia de carga. Anclajes en el mundo a partir del plan,
// línea de tiempo y forma del montón. Tiempos y caudales son ILUSTRATIVOS (ver NOTAS.md); el volumen sale de la
// capacidad neta del mezclador del modelo elegido.
import type { FiboConfig } from '../config/types';
import type { ActionPhase } from './action-types';
import type { Plan } from './plan';

export interface V3 { x: number; y: number; z: number }

/** Caja de carga del vehículo en el mundo (eje largo en Z, centrada bajo la salida de la cinta). */
export interface BedAnchor { x: number; z: number; floorY: number; halfW: number; halfL: number; sideH: number }

/** Medidas interiores de la caja, en coordenadas del vehículo (las da quien construye el vehículo). */
export interface BedSpec { floorY: number; halfW: number; halfL: number; sideH: number }

/**
 * Puntos que usa la secuencia. Todo sale de `plan` + el ángulo actual de la cinta; la manga, de los anclajes que
 * exporta build-conveyor.ts (`ConveyorRig.anchors()`), con los supuestos de SOCK como respaldo.
 */
export interface ActionAnchors {
  /** Centro y radio del tambor del mezclador, con su tapa. */
  mixer: { x: number; z: number; r: number; topY: number; botY: number };
  /** Giro de la cinta (cola, bajo la compuerta) y su ángulo. */
  inlet: V3;
  angle: number;
  beltLength: number;
  beltWidth: number;
  /** Distancia sobre la banda a la que la mezcla sale de la tolva de recepción. */
  loadStart: number;
  /** Cabezal (eje del tambor motriz, sobre la banda). */
  head: V3;
  /** Manga de descarga: eje, boca inferior y radio. */
  sock: { x: number; z: number; topY: number; mouthY: number; r: number };
  bed: BedAnchor;
}

/** Supuestos de build-conveyor.ts (constante `D` y collar de la manga), repetidos acá porque no se exportan. */
export const SOCK = { r: 0.25, max: 1.0, clear: 1.5, collar: 0.26, dx: 0.2, drumGap: 0.012, troughDeg: 25 };

/** Volumen de la amasada (m³): capacidad neta publicada del mezclador del modelo. */
export function batchVolume(plan: Plan): number {
  return plan.model.mixer.net_l / 1000;
}

/** Anclajes que exporta la cinta (`ConveyorRig.anchors()`), en coordenadas de la escena. */
export interface ConveyorPoints { head: number[]; sockTop: number[]; sockBottom: number[]; sockRadius: number }

/** `conv`: anclajes exportados por la cinta; si faltan, la manga se calcula con los supuestos de SOCK. */
export function computeAnchors(cfg: FiboConfig, plan: Plan, angle: number, bed: BedSpec, conv?: ConveyorPoints | null): ActionAnchors {
  const c = plan.conveyor, V = cfg.visual_details.conveyor, M = cfg.parts.mixer;
  const L = c.length, co = Math.cos(angle), si = Math.sin(angle);
  const rd = V.drum_d / 2 + SOCK.drumGap;
  const head = { x: c.inlet.x + L * co, y: c.inlet.y + L * si, z: c.inlet.z };
  // manga: cuelga bajo la capota, delante del tambor (misma cuenta que ConveyorRig.setAngle)
  const topY = c.inlet.y + L * si - rd * co - 0.02;
  const len = Math.max(0.3, Math.min(SOCK.max, topY - SOCK.collar - SOCK.clear));
  const sock = conv
    ? { x: conv.sockTop[0], z: conv.sockTop[2], topY: conv.sockTop[1], mouthY: conv.sockBottom[1], r: conv.sockRadius }
    : { x: c.inlet.x + L * co + rd * si + SOCK.dx, z: c.inlet.z, topY, mouthY: topY - SOCK.collar - len, r: SOCK.r };
  const r = plan.model.geometry_3d.mixer_drum_diameter / 2;
  return {
    mixer: { x: 0, z: 0, r, topY: M.drum_top_y.value, botY: M.drum_top_y.value - M.drum_height.value },
    inlet: { ...c.inlet }, angle, beltLength: L, beltWidth: c.beltWidth,
    loadStart: Math.min(L * 0.3, 0.1 + V.funnel_inlet.l),
    head, sock,
    // el vehículo se ubica con la caja centrada en (fin de la cinta, z de la cinta): ver FiboScene.placeDynamic
    bed: { x: c.inlet.x + L * Math.abs(co), z: c.inlet.z, ...bed },
  };
}

// ---------- Línea de tiempo ----------

export interface Timeline {
  /** Inicio de cada etapa (s). */
  mix: number; conv: number; disch: number; fin: number; end: number;
  /** Velocidad visual de la banda (m/s) y rampa de arranque (s). */
  speed: number; ramp: number;
  /** Largo de banda que recorre la mezcla. */
  run: number;
  /** Caída libre desde la boca de la manga hasta el piso de la caja (s). */
  fall: number;
  /** Momento en que la compuerta cierra (la cola de la carga sale de la tolva). */
  gateClose: number;
}

const G = 9.81;
/** Tiempos fijos de la secuencia (ilustrativos). */
export const TIMES = { batching: 1.5, mixing: 2.3, fill: 4.4, finish: 1.5, ramp: 0.5, transitMin: 1.8, transitMax: 2.8 };

export function buildTimeline(a: ActionAnchors, beltSpeed: number): Timeline {
  const run = Math.max(0.5, a.beltLength - a.loadStart);
  // Banda a la velocidad publicada si el recorrido entra en la ventana; si no, velocidad visual ajustada.
  const transit = Math.min(TIMES.transitMax, Math.max(TIMES.transitMin, run / beltSpeed));
  const speed = run / transit;
  const mix = TIMES.batching, conv = mix + TIMES.mixing;
  const disch = conv + TIMES.ramp / 2 + transit;
  const fin = disch + TIMES.fill;
  const fall = Math.sqrt((2 * Math.max(0.2, a.sock.mouthY - a.bed.floorY)) / G);
  return { mix, conv, disch, fin, end: fin + TIMES.finish, speed, ramp: TIMES.ramp, run, fall, gateClose: fin - transit };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => { const k = clamp01(v); return k * k * (3 - 2 * k); };

export interface ActionFrame {
  phase: ActionPhase;
  /** Metros que avanzó la banda desde que arrancó (para la textura y los grumos). */
  travel: number;
  beltOn: boolean;
  /** Tramo de banda cargado (distancias desde la cola); from ≥ to si no hay carga. */
  loadFrom: number; loadTo: number;
  /** Chorro principal: extremos como caída desde la boca (m, hacia abajo) y caudal 0…1. */
  stream: { top: number; bottom: number; flow: number } | null;
  /** Últimos goteos: tramos cortos en caída. */
  drips: { top: number; bottom: number; flow: number }[];
  /** Fracción del volumen ya en la caja. */
  fill: number;
  /** 0…1: avance de cámara del encuadre general al de la descarga. */
  push: number;
}

/** Momentos (desde `fin`) en que se sueltan los últimos goteos y su tamaño. */
const DRIPS = [{ at: 0.42, len: 0.34, flow: 0.55, share: 0.012 }, { at: 0.95, len: 0.2, flow: 0.36, share: 0.005 }];

/** Estado de la secuencia en el segundo t. `drop` = altura de caída actual (boca de la manga → cima del montón). */
export function sampleTimeline(tl: Timeline, a: ActionAnchors, t: number, drop: number): ActionFrame {
  const phase: ActionPhase = t >= tl.end ? 'done' : t >= tl.fin ? 'finishing' : t >= tl.disch ? 'discharging' : t >= tl.conv ? 'conveying' : t >= tl.mix ? 'mixing' : 'batching';
  // banda: rampa lineal de velocidad al arrancar y al frenar (0,6 s después del corte)
  const stop = tl.fin + 0.75;
  const dist = (tt: number) => { const u = Math.max(0, tt - tl.conv); return u < tl.ramp ? (tl.speed * u * u) / (2 * tl.ramp) : tl.speed * (u - tl.ramp / 2); };
  let travel = dist(Math.min(t, stop));
  if (t > stop) { const u = Math.min(tl.ramp, t - stop); travel += tl.speed * (u - (u * u) / (2 * tl.ramp)); }
  const beltOn = t >= tl.conv && t < stop + tl.ramp;
  const L = a.beltLength;
  const loadTo = t < tl.conv ? 0 : Math.min(L, a.loadStart + travel);
  const loadFrom = t < tl.gateClose ? a.loadStart : Math.min(L, a.loadStart + travel - dist(tl.gateClose));
  // chorro: el frente cae por gravedad desde que la carga llega al cabezal; al cortar, la cola cae igual
  const fallen = (u: number) => 0.5 * G * u * u + 1.2 * u; // sale de la manga con algo de velocidad
  let stream: ActionFrame['stream'] = null;
  if (t >= tl.disch) {
    const bottom = Math.min(drop, fallen(t - tl.disch));
    const top = t > tl.fin ? fallen(t - tl.fin) : 0;
    const flow = t < tl.fin ? smooth((t - tl.disch) / 0.35) * (1 - 0.35 * smooth((t - (tl.fin - 0.7)) / 0.7)) : 0.65;
    if (top < bottom) stream = { top, bottom, flow };
  }
  const drips: ActionFrame['drips'] = [];
  let dripShare = 0;
  for (const d of DRIPS) {
    const u = t - tl.fin - d.at;
    if (u < 0) continue;
    const bottom = fallen(u) + d.len, top = fallen(u);
    if (top < drop) drips.push({ top, bottom: Math.min(drop, bottom), flow: d.flow });
    else dripShare += d.share;
  }
  // llenado: empieza cuando el frente toca el piso y sigue el caudal; los goteos suman el resto
  const reserve = DRIPS.reduce((s, d) => s + d.share, 0);
  const t0 = tl.disch + tl.fall, t1 = tl.fin + 0.25;
  const k = clamp01((t - t0) / (t1 - t0));
  const fill = t >= tl.end ? 1 : Math.min(1, (1 - reserve) * (k * (0.92 + 0.08 * k)) + dripShare);
  return { phase, travel, beltOn, loadFrom, loadTo, stream, drips, fill, push: smooth((t - tl.conv - 0.4) / (tl.disch - tl.conv)) };
}

// ---------- Montón ----------

/** Ruido de valor suave y determinista (0…1), para grumos del montón y del chorro. */
export function noise2(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const h = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}

export interface PileShape { H: number; R: number }
/** Relación alto/radio del montón libre: hormigón fresco, talud tendido (pie a ≈ 35°). */
export const PILE_SLOPE = 0.36;

/** Perfil del montón: cima redondeada y pie definido (u = distancia / radio). */
export const pileProfile = (u: number) => (u >= 1 ? 0 : 1 - u * u);

/** Altura lisa del montón en (dx, dz) respecto del punto de caída. */
export const pileHeight = (s: PileShape, dx: number, dz: number) => s.H * pileProfile(Math.hypot(dx, dz) / s.R);

/** Volumen del montón dentro de la caja (integración en grilla). ax, az: punto de caída en coordenadas de la caja. */
export function pileVolume(bed: BedSpec, s: PileShape, ax: number, az: number, nx = 16, nz = 24): number {
  const dx = (2 * bed.halfW) / nx, dz = (2 * bed.halfL) / nz;
  let sum = 0;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) sum += pileHeight(s, -bed.halfW + (i + 0.5) * dx - ax, -bed.halfL + (j + 0.5) * dz - az);
  return sum * dx * dz;
}

/**
 * Forma del montón para un volumen dado. Parte del talud natural; si la cima pasa de `maxH` (boca de la manga) o
 * el borde supera las barandas, el montón se tiende (más radio) hasta que entra. Si ni así entra, queda al tope.
 */
export function solvePile(bed: BedSpec, volume: number, ax: number, az: number, maxH: number): PileShape {
  if (volume <= 1e-6) return { H: 0, R: 0.05 };
  const wallD = Math.min(bed.halfW - Math.abs(ax), bed.halfL - Math.abs(az));
  const wallMax = bed.sideH - 0.05;
  let R = Math.cbrt(volume / (0.5 * Math.PI * PILE_SLOPE)); // volumen libre = ½·π·R²·H con H = PILE_SLOPE·R
  let best: PileShape = { H: 0, R };
  for (let it = 0; it < 14; it++) {
    const unit = pileVolume(bed, { H: 1, R }, ax, az);
    const H = volume / Math.max(1e-6, unit);
    best = { H, R };
    const atWall = H * pileProfile(wallD / R);
    if (H <= maxH && atWall <= wallMax && H <= PILE_SLOPE * R * 1.6) return best;
    R *= 1.18;
  }
  return { H: Math.min(best.H, maxH), R: best.R };
}
