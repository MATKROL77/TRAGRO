// Matemática pura de "See it in action" (sin three): línea de tiempo, pose de las partes móviles y trayectorias
// del material. La usan action.ts y las pruebas.
import type { KzConfig } from '../config/types';
import type { ActionPhase } from './action-types';
import { pileProfile, type P3, type Plan } from './plan';

export interface Timeline { t1: number; t2: number; t3: number; t4: number; end: number }

export function buildTimeline(cfg: KzConfig): Timeline {
  const A = cfg.visual_details.action;
  const t1 = A.opening, t2 = t1 + A.stage1, t3 = t2 + A.stage2, t4 = t3 + A.hold;
  return { t1, t2, t3, t4, end: t4 + A.returning };
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => { const k = clamp01(v); return k * k * (3 - 2 * k); };
/** Avance con arranque y frenado suaves y velocidad pareja en el medio. */
const ramp = (v: number) => { const k = clamp01(v), e = 0.12; return k < e ? (k * k) / (2 * e * (1 - e)) : k > 1 - e ? 1 - ((1 - k) ** 2) / (2 * e * (1 - e)) : (k - e / 2) / (1 - e); };

export interface ActionPose {
  phase: ActionPhase;
  /** Portón o compuerta: 0 cerrado, 1 abierto. */
  open: number;
  /** Etapa 1: mitad delantera del piso + pared hasta la mitad de la caja. */
  s1: number;
  /** Etapa 2: la pared sola hasta el fondo. */
  s2: number;
  /** Fracción de la carga ya descargada. */
  unloaded: number;
  /** Intensidad del chorro de material (0–1). */
  flow: number;
}

export function poseAt(tl: Timeline, t: number): ActionPose {
  if (t >= tl.end) return { phase: 'done', open: 0, s1: 0, s2: 0, unloaded: 1, flow: 0 };
  if (t < tl.t1) return { phase: 'opening', open: smooth(t / tl.t1), s1: 0, s2: 0, unloaded: 0, flow: 0 };
  if (t < tl.t2) {
    const k = (t - tl.t1) / (tl.t2 - tl.t1), s1 = ramp(k);
    return { phase: 'stage1', open: 1, s1, s2: 0, unloaded: s1 / 2, flow: smooth(k * 8) };
  }
  if (t < tl.t4) {
    const k = (t - tl.t2) / (tl.t3 - tl.t2), s2 = ramp(k);
    // la pausa final deja caer lo último
    const fade = t < tl.t3 ? 0 : smooth((t - tl.t3) / (tl.t4 - tl.t3));
    return { phase: 'stage2', open: 1, s1: 1, s2, unloaded: 0.5 + s2 / 2, flow: 1 - fade };
  }
  // vuelta: primero la pared y el piso, al final cierra el portón
  const k = (t - tl.t4) / (tl.end - tl.t4);
  const back = 1 - smooth(k / 0.72);
  return { phase: 'returning', open: 1 - smooth((k - 0.55) / 0.45), s1: back, s2: back, unloaded: 1, flow: 0 };
}

/** Escala de la pila con la fracción descargada (crece pareja en las tres direcciones). */
export const pileScale = (unloaded: number) => Math.cbrt(clamp01(unloaded));

/**
 * Centro de la pila mientras crece. Con el portón nace pegada a la cola (donde cae el chorro) y crece hacia atrás,
 * con el borde delantero fijo; en los demás equipos el chorro cae sobre la cima y crece desde el centro.
 */
export function pileCentreX(p: Plan, k: number): number {
  const s = p.rear.pile;
  return p.rear.unit === 'tailgate' ? s.x + s.rx * (1 - k) : s.x;
}

/** Alto de la pila (ya escalada) sobre un punto del piso. Con vehículo receptor no hay pila en el piso. */
export function pileHeightAt(p: Plan, k: number, x: number, z: number): number {
  const s = p.rear.pile;
  if (k <= 0 || s.rx <= 0 || p.receiver) return 0;
  return s.h * k * pileProfile(Math.hypot((x - pileCentreX(p, k)) / (s.rx * k), (z - s.z) / (s.rz * k)));
}

/** X del centro de la caja del vehículo receptor: entra desde atrás mientras se abre la compuerta y queda estacionado. */
export function receiverX(tl: Timeline, p: Plan, t: number): number {
  const r = p.receiver;
  if (!r) return 0;
  const k = clamp01(t / (tl.t1 * 0.94));
  return r.fromX + (r.x - r.fromX) * (1 - (1 - k) ** 2.4);
}

/** Altura de la carga dentro de la caja del receptor (en el centro) con esa fracción descargada. */
export function receiverFill(p: Plan, unloaded: number): number {
  const r = p.receiver;
  return r ? r.inner.floorY + (r.fillY - r.inner.floorY) * clamp01(unloaded) : 0;
}

/**
 * Avance del conjunto (m) con los esparcidores: arranca al empezar la descarga, va a paso constante y frena al
 * terminar; después queda donde llegó. Con los demás equipos la descarga es con el equipo detenido.
 */
export function travelAt(tl: Timeline, p: Plan, t: number, distance: number): number {
  if (p.rear.drop !== 'fan' || distance <= 0) return 0;
  const f = clamp01((t - tl.t1) / (tl.t3 - tl.t1));
  // rampa corta de arranque y de frenado, paso constante en el medio
  const e = 0.12, v = 1 / (1 - e);
  const s = f < e ? (v * f * f) / (2 * e) : f > 1 - e ? 1 - (v * (1 - f) * (1 - f)) / (2 * e) : v * (f - e / 2);
  return distance * clamp01(s);
}

export type Shot = 'home' | 'open' | 'push' | 'drop';
export interface ShotMix {
  from: Shot; to: Shot;
  /** 0: todo `from`; 1: todo `to`. */
  mix: number;
  /** Avance (0–1) dentro de cada plano, para el travelling lento. */
  uFrom: number; uTo: number;
}

/**
 * Planos de cámara de la secuencia: apertura de cerca, empuje visto desde arriba, descarga en primer plano y vuelta
 * a la vista de partida. Entre planos la cámara viaja `fly` segundos. Función pura del tiempo (sirve para seek).
 */
export function shotAt(tl: Timeline, t: number, fly: number): ShotMix {
  const cut = tl.t2 + Math.min(0.6, (tl.t3 - tl.t2) * 0.25);
  // [plano, empieza, termina]
  const seq: [Shot, number, number][] = [['home', -1, 0], ['open', 0, tl.t1], ['push', tl.t1, cut], ['drop', cut, tl.t4], ['home', tl.t4, tl.end + 1]];
  const u = (i: number) => clamp01((t - seq[i][1]) / (seq[i][2] - seq[i][1]));
  let i = seq.length - 1;
  while (i > 0 && t < seq[i][1]) i--;
  // el viaje empieza en el corte; el primero (desde la vista de partida) arranca con la secuencia
  const k = i > 0 ? smooth((t - seq[i][1]) / (i === seq.length - 1 ? fly * 1.6 : fly)) : 1;
  if (k >= 1 || i === 0) return { from: seq[i][0], to: seq[i][0], mix: 0, uFrom: u(i), uTo: u(i) };
  return { from: seq[i - 1][0], to: seq[i][0], mix: k, uFrom: 1, uTo: u(i) };
}

const G = 9.81;
/** Número pseudoaleatorio estable por partícula y canal. */
export const hash = (i: number, c: number) => { const v = Math.sin(i * 127.1 + c * 311.7) * 43758.5453; return v - Math.floor(v); };

/**
 * Posición de la partícula `i` en el instante normalizado `tau` (0–1) de su recorrido: cae del borde del piso
 * (portón), de la boca del sinfín o del final de la cinta, o vuela desde los batidores o los discos.
 * Devuelve null si ya llegó al piso o a la pila.
 */
export function particleAt(cfg: KzConfig, p: Plan, i: number, tau: number, k: number, unloaded = k ** 3): P3 | null {
  const r = p.rear, b = p.body;
  const a = hash(i, 1), c = hash(i, 2), d = hash(i, 3);
  let start: P3, v: P3;
  if (r.drop === 'fan') {
    // abanico: más ancho y más lejos con discos
    const side = (a - 0.5) * 2, reach = 0.45 + 0.55 * c, speed = Math.sqrt(G * r.fan.length * reach) * 0.9;
    // salen de los rotores, detrás de la caja
    start = { x: r.outlet.x - 0.05, y: r.outlet.y + (d - 0.5) * 0.3, z: side * b.halfIn * 0.55 };
    v = { x: -speed * Math.cos(side * 0.9), y: speed * (0.35 + 0.25 * d), z: speed * Math.sin(side * 0.9) * (r.fan.halfWidth / r.fan.length) * 1.3 };
  } else if (r.path.length >= 2 && r.unit !== 'reloading_auger') {
    // cinta: primero viaja sobre la banda y después cae desde la punta
    const ride = 0.72;
    if (tau < ride) {
      const pts = r.path, segs = pts.length - 1, f = (tau / ride) * segs, n = Math.min(segs - 1, Math.floor(f)), u = f - n;
      return { x: pts[n].x + (pts[n + 1].x - pts[n].x) * u, y: pts[n].y + (pts[n + 1].y - pts[n].y) * u + 0.07 + c * 0.1, z: (a - 0.5) * cfg.shared.beet_conveyor.belt_width * 0.7 };
    }
    tau = (tau - ride) / (1 - ride);
    start = { x: r.outlet.x, y: r.outlet.y + 0.1 + c * 0.1, z: (a - 0.5) * cfg.shared.beet_conveyor.belt_width * 0.7 };
    v = { x: -1.5 - d * 0.5, y: 0.2, z: (a - 0.5) * 0.4 };
  } else if (r.unit === 'reloading_auger') {
    // chorro de la boca: sale hacia afuera y cae sobre el cordón de grano del costado
    start = { x: r.outlet.x + (a - 0.5) * 0.2, y: r.outlet.y, z: r.outlet.z + (c - 0.5) * 0.2 };
    const vy = -1.2, fall = (vy + Math.sqrt(vy * vy + 2 * G * start.y)) / G;
    // con camión al lado cae casi a plomo en su caja; sin él, sobre el cordón del costado
    const tx = p.receiver ? p.receiver.x : r.pile.x, tz = p.receiver ? r.outlet.z + (p.receiver.z - r.outlet.z) * 0.5 : r.pile.z;
    v = { x: (tx - r.outlet.x) / fall + (d - 0.5) * 0.5, y: vy, z: ((tz - r.outlet.z) / fall) * (0.75 + 0.3 * d) };
  } else {
    start = { x: r.outlet.x - 0.02, y: b.floorY + c * (b.rimY - b.floorY) * 0.55, z: (a - 0.5) * 2 * b.halfIn * 0.92 };
    // sale empujada: cae sobre el talud de la pila, no al pie del paragolpes
    v = { x: -1.5 - d * 1.7, y: 0, z: (a - 0.5) * 0.3 };
  }
  // caída balística: el tiempo total alcanza para llegar al piso desde la salida
  const T = (v.y + Math.sqrt(v.y * v.y + 2 * G * start.y)) / G;
  const t = tau * T;
  const pos = { x: start.x + v.x * t, y: start.y + v.y * t - 0.5 * G * t * t, z: start.z + v.z * t };
  const rc = p.receiver;
  if (rc) {
    // termina en la carga que ya hay en la caja del receptor
    const inside = Math.abs(pos.x - rc.x) < rc.inner.hx && Math.abs(pos.z - rc.z) < rc.inner.hz;
    return pos.y < (inside ? receiverFill(p, unloaded) : 0) + 0.03 ? null : pos;
  }
  return pos.y < pileHeightAt(p, k, pos.x, pos.z) + 0.03 ? null : pos;
}
