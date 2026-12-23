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

/** Hasta dónde llega el material detrás de los rotores antes de tocar el suelo (m): los discos tiran más bajo y corto. */
export const fanReach = (p: Plan) => p.rear.fan.length * (p.rear.unit === 'manure_spreader_discs' ? 0.36 : 0.44);

/**
 * Semiancho de lo esparcido a `sx` metros detrás de los rotores: sale del ancho de la caja y se abre hasta el
 * ancho de trabajo publicado; de ahí hacia atrás queda una franja de ancho constante.
 */
export function fanHalfAt(p: Plan, sx: number): number {
  const f = p.rear.fan, hb = p.body.halfIn * 0.9, k = clamp01(sx / fanReach(p));
  return hb + (f.halfWidth - hb) * Math.pow(k, p.rear.unit === 'manure_spreader_discs' ? 0.4 : 0.6);
}

type Box6 = { xMin: number; xMax: number; yMin: number; yMax: number; zMin: number; zMax: number };
function segHitsBox(a: P3, b: P3, q: Box6): boolean {
  let t0 = 0, t1 = 1;
  for (const [o, d, lo, hi] of [[a.x, b.x - a.x, q.xMin, q.xMax], [a.y, b.y - a.y, q.yMin, q.yMax], [a.z, b.z - a.z, q.zMin, q.zMax]]) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return false; continue; }
    const u = (lo - o) / d, v = (hi - o) / d;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
    if (t0 > t1) return false;
  }
  return true;
}
/** Fracción a la vista (por área proyectada) de las caras de `boxes` que miran a la cámara, con `blockers` delante. */
function shownFraction(boxes: Box6[], blockers: Box6[], cam: P3): number {
  let all = 0, seen = 0;
  const n = 9;
  for (const q of boxes) {
    const size = [q.xMax - q.xMin, q.yMax - q.yMin, q.zMax - q.zMin], lo = [q.xMin, q.yMin, q.zMin], hi = [q.xMax, q.yMax, q.zMax];
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, area = (size[u] * size[v]) / (n * n);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const c = [0, 0, 0];
        c[ax] = (sg < 0 ? lo[ax] : hi[ax]) + sg * 0.03;
        c[u] = lo[u] + size[u] * (i + 0.5) / n;
        c[v] = lo[v] + size[v] * (j + 0.5) / n;
        const pt = { x: c[0], y: c[1], z: c[2] }, d = [cam.x - pt.x, cam.y - pt.y, cam.z - pt.z], len = Math.hypot(d[0], d[1], d[2]) || 1;
        const w = (area * sg * d[ax]) / len;
        if (w <= 0) continue;
        all += w;
        if (!blockers.some((k) => segHitsBox(pt, cam, k))) seen += w;
      }
    }
  }
  return all > 0 ? seen / all : 1;
}

/**
 * Con vehículo receptor estacionado: cuánto del acoplado (caja y tren rodante) y cuánto del camión quedan a la
 * vista de una cámara en `cam`, de 0 a 1. Sirve para elegir los planos y para las pruebas.
 */
export function receiverVisibility(p: Plan, cam: P3): { trailer: number; truck: number } {
  const rc = p.receiver, b = p.body;
  if (!rc) return { trailer: 1, truck: 1 };
  const trailer: Box6[] = [{ xMin: b.x0, xMax: b.x1, yMin: 0.3, yMax: b.topY, zMin: -b.halfOut, zMax: b.halfOut }];
  return { trailer: shownFraction(trailer, rc.boxes, cam), truck: shownFraction(rc.boxes, trailer, cam) };
}

/**
 * Elevación (grados) desde la que una cámara en el azimut `az` ve al menos `min` del acoplado con el camión
 * estacionado: parte de `el` y sube de a poco (tope 66°). Sin vehículo receptor devuelve `el`.
 */
export function clearElevation(p: Plan, az: number, el: number, min: number): number {
  if (!p.receiver) return el;
  const b = p.body, c = { x: (b.x0 + b.x1) / 2, y: 1.5, z: p.receiver.z / 2 }, D = 40, rad = Math.PI / 180;
  for (let e = el; e < 66; e += 2) {
    const cam = { x: c.x + Math.cos(e * rad) * Math.cos(az * rad) * D, y: c.y + Math.sin(e * rad) * D, z: c.z + Math.cos(e * rad) * Math.sin(az * rad) * D };
    if (receiverVisibility(p, cam).trailer >= min) return e;
  }
  return Math.max(el, 66);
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
    const R = cfg.visual_details.rear, e = hash(i, 7), side = a < 0.5 ? -1 : 1;
    // dónde cae: detrás de los rotores, dentro de lo que la franja ya tiene de ancho a esa distancia
    const sx = 0.7 + (fanReach(p) + 1.2) * c, zt = (a * 2 - 1) * fanHalfAt(p, sx) * 0.97;
    let vy: number;
    if (r.unit === 'manure_spreader_discs') {
      // discos: sale del borde del disco de su lado, casi a ras, hacia atrás y hacia afuera
      const rd = R.disc_d / 2, th = -0.4 + 1.9 * e;
      start = { x: r.outlet.x - Math.cos(th) * rd, y: r.outlet.y + 0.05 + d * 0.07, z: side * (rd * 1.06 + Math.sin(th) * rd) };
      vy = 1.2 + 2.2 * d;
    } else {
      // batidores: sale entre los dientes de los dos rodillos, a todo el ancho de la caja, hacia atrás y arriba
      const rb = R.beater_d / 2, top = e > 0.45;
      start = { x: b.x0 - (top ? 0.52 : 0.42) - rb * (0.75 + 0.25 * d), y: b.floorY + rb * (top ? 3 : 1) + (top ? 0.14 : 0.06) + (e - 0.5) * rb * 1.3, z: (hash(i, 8) * 2 - 1) * b.halfIn * 0.9 };
      vy = 1.5 + 2.6 * d;
    }
    const fly = (vy + Math.sqrt(vy * vy + 2 * G * start.y)) / G;
    v = { x: (r.outlet.x - sx - start.x) / fly, y: vy, z: (zt - start.z) / fly };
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
    const tx = p.receiver ? r.outlet.x - 0.25 : r.pile.x, tz = p.receiver ? r.outlet.z + (p.receiver.z - r.outlet.z) * 0.3 : r.pile.z;
    v = { x: (tx - r.outlet.x) / fall + (d - 0.5) * 0.5, y: vy, z: ((tz - r.outlet.z) / fall) * (0.75 + 0.3 * d) };
  } else {
    // portón: la carga se desmorona en el borde del piso y cae en cortina sobre el talud de la pila
    start = { x: r.outlet.x - 0.02, y: b.floorY + c * c * 0.55, z: (a - 0.5) * 2 * b.halfIn * 0.92 };
    v = { x: -0.7 - d * 1.9, y: 0.4 * c, z: (a - 0.5) * 0.3 };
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
