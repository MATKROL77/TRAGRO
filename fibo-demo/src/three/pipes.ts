// Recorridos de cañerías de la planta (tornillo de cemento, carga neumática del silo, manguera de lavado) y las
// piezas contra las que no pueden chocar (patas y riostras del silo, columnas del bastidor del mezclador).
// Puro (sin three) para poder testear las distancias. Medidas no publicadas: supuestos visuales (ver NOTAS.md).
import type { FiboConfig } from '../config/types';
import type { Plan } from './plan';

export type P3 = [number, number, number];
export interface Seg { a: P3; b: P3; r: number }

/** Distancia mínima entre dos segmentos 3D. */
export function segDist(p1: P3, q1: P3, p2: P3, q2: P3): number {
  const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2);
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s = 0, t = 0;
  if (a <= 1e-12 && e <= 1e-12) return Math.sqrt(dot(r, r));
  if (a <= 1e-12) t = Math.min(1, Math.max(0, f / e));
  else {
    const c = dot(d1, r);
    if (e <= 1e-12) s = Math.min(1, Math.max(0, -c / a));
    else {
      const b = dot(d1, d2), den = a * e - b * b;
      s = den > 1e-12 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
    }
  }
  const c1: P3 = [p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s], c2: P3 = [p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t];
  const d = sub(c1, c2);
  return Math.sqrt(dot(d, d));
}

/** Hasta dónde llega el motorreductor del tornillo, medido desde la bajada al mezclador (m). */
export const SCREW_DRIVE_END = 0.44;
/** Cola del tubo más allá del eje de la boca de carga (≈ radio de la boca + 1 diámetro del tubo). */
export const SCREW_TAIL = 0.3;

/** Eje del tornillo de cemento: de la boca bajo el cono del silo a la bajada sobre la tapa del mezclador. */
export function screwAxis(cfg: FiboConfig, plan: Plan): { ux: number; uz: number; reach: number; radius: number; mixY: number; at(t: number, back?: number): P3; seg: Seg } {
  const SC = cfg.visual_details.screw;
  const { x, z } = plan.silo;
  const d = plan.model.geometry_3d.mixer_drum_diameter;
  const dl = Math.hypot(x, z) || 1;
  const ux = -x / dl, uz = -z / dl;
  const reach = dl - d * SC.inlet_offset_ratio;
  const radius = cfg.parts.cement_screw.diameter.value / 2;
  const mixY = plan.screwMixerY ?? SC.inlet_y; // F con cinta de 6 m: el tornillo sube más para pasar sobre la tolva
  const at = (t: number, back = 0): P3 => [x + ux * (reach * t - back), SC.outlet_y + (mixY - SC.outlet_y) * t, z + uz * (reach * t - back)];
  // incluye el motorreductor del extremo de descarga y las bridas (radio × 1,5)
  return { ux, uz, reach, radius, mixY, at, seg: { a: at(0, SCREW_TAIL + 0.08), b: at(1, -SCREW_DRIVE_END), r: radius * 1.5 } };
}

/**
 * Patas y arriostrado del silo. El vano por el que sale el tornillo de cemento no lleva cruz (solo el travesaño
 * superior, como en los silos reales): así el tornillo pasa libre.
 */
export function siloFrame(cfg: FiboConfig, plan: Plan): { corners: [number, number][]; legs: Seg[]; braces: Seg[]; openBay: number; legR: number } {
  const S = cfg.parts.cement_silo, VS = cfg.visual_details.silo;
  const v = plan.silo.variant, { x, z } = plan.silo;
  const R = v.diameter / 2, coneTop = v.cone_tip_y + v.cone_height;
  const legR = R * 0.9, n = S.legs.value;
  const corners: [number, number][] = [];
  for (let i = 0; i < n; i++) { const a = Math.PI / 4 + (i * Math.PI * 2) / n; corners.push([x + Math.cos(a) * legR, z + Math.sin(a) * legR]); }
  const sc = screwAxis(cfg, plan);
  const th = ((Math.atan2(sc.uz, sc.ux) - Math.PI / 4) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  const openBay = Math.floor(th / ((Math.PI * 2) / n)) % n;
  const legs: Seg[] = corners.map(([cx, cz]) => ({ a: [cx, 0, cz], b: [cx, coneTop + 0.25, cz], r: VS.leg_section / 2 }));
  const braces: Seg[] = [];
  const br = VS.brace_section / 2;
  for (let i = 0; i < n; i++) {
    const [ax, az] = corners[i], [bx, bz] = corners[(i + 1) % n];
    if (i !== openBay) {
      braces.push({ a: [ax, 0.3, az], b: [bx, coneTop - 0.4, bz], r: br });
      braces.push({ a: [bx, 0.3, bz], b: [ax, coneTop - 0.4, az], r: br });
    }
    braces.push({ a: [ax, coneTop, az], b: [bx, coneTop, bz], r: br });
  }
  return { corners, legs, braces, openBay, legR };
}

/** Rótulo y escalera del silo: orientación del rótulo y ángulos de los dos tramos de la escalera de mano. */
export function siloLadder(cfg: FiboConfig, plan: Plan): { labelAspect: number; labelH: number; labelArc: number; facing: number; lw: number; lr: number; a1: number; a2: number; cageR: number; cageOut: number } {
  const R = plan.silo.variant.diameter / 2;
  const labelAspect = 1.3;
  const labelH = Math.min(1.45, (R * 1.62) / labelAspect);
  const labelArc = (labelH * labelAspect) / (R + 0.006);
  const facing = plan.family === 'FP' ? -0.56 : -0.35; // entre +X (carril) y la cámara inicial (−Z)
  const lw = cfg.visual_details.silo.ladder_width / 2;
  const lr = R + 0.24;
  const a2 = facing + labelArc / 2 + (lw + 0.2) / lr + 0.07;
  return { labelAspect, labelH, labelArc, facing, lw, lr, a1: a2 - 0.95 / lr, a2, cageR: 0.36, cageOut: 0.2 };
}

/**
 * Cañería de carga neumática del silo (la llena el camión cisterna): baja por la virola detrás de la escalera,
 * pasa a la pata más cercana a la altura del cono y sigue por la cara exterior de esa pata hasta un acople
 * horizontal hacia afuera a 1,1 m del piso.
 */
export function fillPipe(cfg: FiboConfig, plan: Plan): { radius: number; shellAngle: number; legAngle: number; legIndex: number; pts: P3[]; coupling: P3; out: [number, number]; segs: Seg[] } {
  const VS = cfg.visual_details.silo;
  const v = plan.silo.variant, { x, z } = plan.silo;
  const R = v.diameter / 2, coneTop = v.cone_tip_y + v.cone_height, cylTop = coneTop + v.cylinder_height;
  const L = siloLadder(cfg, plan), F = siloFrame(cfg, plan);
  const radius = 0.055;
  const shellAngle = L.a2 + (L.cageR + 0.1) / L.lr + 0.28;
  const n = F.corners.length;
  const norm = (a: number) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  let legIndex = 0, best = Infinity;
  for (let i = 0; i < n; i++) {
    const la = Math.PI / 4 + (i * Math.PI * 2) / n;
    const d = Math.abs(((norm(la - shellAngle) + Math.PI) % (Math.PI * 2)) - Math.PI);
    // la pata no puede ser la de la escalera (el tramo inferior arranca en a1)
    const dl = Math.abs(((norm(la - L.a1) + Math.PI) % (Math.PI * 2)) - Math.PI);
    if (dl > 0.5 && d < best) { best = d; legIndex = i; }
  }
  const legAngle = Math.PI / 4 + (legIndex * Math.PI * 2) / n;
  const at = (a: number, rad: number, y: number): P3 => [x + Math.cos(a) * rad, y, z + Math.sin(a) * rad];
  const pr = R + 0.11, pl = F.legR + VS.leg_section * 0.75 + radius + 0.03;
  const yJog = coneTop + 0.5, yEnd = 1.1;
  const top = cylTop + 0.45;
  const mid = (shellAngle + legAngle) / 2;
  const pts: P3[] = [at(shellAngle, R * 0.55, cylTop + 0.1), at(shellAngle, R * 0.55, top), at(shellAngle, pr, top), at(shellAngle, pr, yJog), at(mid, Math.max(pr, pl) + 0.03, yJog), at(legAngle, pl, yJog - 0.15), at(legAngle, pl, yEnd)];
  const out: [number, number] = [Math.cos(legAngle), Math.sin(legAngle)];
  const coupling = at(legAngle, pl + 0.32, yEnd);
  pts.push(coupling);
  const segs: Seg[] = [];
  for (let i = 0; i < pts.length - 1; i++) segs.push({ a: pts[i], b: pts[i + 1], r: radius });
  return { radius, shellAngle, legAngle, legIndex, pts, coupling, out, segs };
}

/** Columnas del bastidor del mezclador y postes de la plataforma de servicio (verticales desde la losa). */
export function frameColumns(cfg: FiboConfig, plan: Plan): Seg[] {
  const ls = cfg.parts.plant_frame.leg_section.value;
  const W = plan.mixerSection.w, Lz = plan.mixerSection.l;
  const top = cfg.parts.mixer.drum_top_y.value - cfg.parts.mixer.drum_height.value + 0.15;
  const lx = W / 2 - ls / 2, lz = Lz / 2 - 0.04;
  const out: Seg[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push({ a: [sx * lx, 0, sz * lz], b: [sx * lx, top, sz * lz], r: ls * 0.71 });
  // cruz del lado −X
  const under = cfg.parts.plant_frame.underside_y.value, br = cfg.visual_details.frame.brace_section / 2;
  out.push({ a: [-lx, 0.1, -lz + 0.06], b: [-lx, under, lz - 0.06], r: br }, { a: [-lx, 0.1, lz - 0.06], b: [-lx, under, -lz + 0.06], r: br });
  // postes de la plataforma
  const sv = plan.service, st = plan.stairs[0];
  const m = st.dir < 0 ? 1 : -1;
  const zA = -m * (Lz / 2), zB = m * Math.abs(st.zTop);
  const posts: [number, number][] = [[sv.xOut + 0.06, zA + m * 0.06], [sv.xOut + 0.06, zB - m * 0.06]];
  if (Math.abs(zB - zA) > 2.6) posts.push([sv.xOut + 0.06, (zA + zB) / 2]);
  for (const [px, pz] of posts) out.push({ a: [px, 0, pz], b: [px, sv.deckY, pz], r: 0.057 });
  return out;
}

/**
 * Manguera de lavado: del desagüe bajo el mezclador sale entre las vigas del lado −X, baja por fuera del
 * bastidor, corre apoyada en la losa (eje a un radio del piso) hasta la cabecera del tanque de reciclaje, sube
 * por la pared y entra a la cámara 1 por una brida.
 */
export function washHose(cfg: FiboConfig, plan: Plan): { radius: number; pts: P3[]; segs: Seg[]; inletAxis: 'x' | 'z'; inward: number } {
  const radius = 0.038;
  const T = cfg.parts.recycling_tank;
  const { x, z, sizeX, sizeZ } = plan.tank;
  const h = T.height.value;
  const alongX = sizeX >= sizeZ;
  const span = alongX ? sizeX : sizeZ, width = alongX ? sizeZ : sizeX;
  const toPlant = (alongX ? x : z) < 0 ? 1 : -1;
  const Pt = (u: number, y: number, vv: number): P3 => (alongX ? [x + toPlant * u, y, z + vv] : [x + vv, y, z + toPlant * u]);
  const st = plan.stairs[0];
  const e = st && st.zTop > 0 ? -1 : 1; // lado de la cañería de impulsión
  const ev = alongX ? e : -e;
  const hu = span / 2, hv = width / 2;
  const rD = plan.model.geometry_3d.mixer_drum_diameter / 2;
  const bot = cfg.parts.mixer.drum_top_y.value - cfg.parts.mixer.drum_height.value;
  const W = plan.mixerSection.w, Lz = plan.mixerSection.l;
  // la manguera baja a mitad del lado −X, entre las dos diagonales de la cruz no: por fuera, a 0,22 m del plano
  const xDrop = -W / 2 - 0.22;
  const zDrop = -e * Math.min(Lz / 2 - 0.3, 0.45);
  const yBeam = bot - 0.12; // pasa entre el anillo de vigas (arriba) y el travesaño bajo
  const vIn = -ev * (hv - 0.3);
  const wallOut = Pt(hu + 0.1, radius, vIn);
  const yIn = h - 0.2;
  const pts: P3[] = [
    [-rD * 0.55, bot - 0.06, zDrop * 0.5],
    [-rD * 0.55, yBeam, zDrop * 0.5],
    [xDrop, yBeam, zDrop],
    [xDrop, radius, zDrop],
    [xDrop - 0.25, radius, zDrop + (wallOut[2] - zDrop) * 0.15],
    Pt(hu + 0.45, radius, vIn),
    wallOut,
    Pt(hu + 0.1, yIn, vIn),
    Pt(hu - 0.04, yIn, vIn),
  ];
  const segs: Seg[] = [];
  for (let i = 0; i < pts.length - 1; i++) segs.push({ a: pts[i], b: pts[i + 1], r: radius });
  return { radius, pts, segs, inletAxis: alongX ? 'x' : 'z', inward: -toPlant };
}

/** Poste de apoyo del tornillo de cemento sobre la losa, fuera de la planta y de la cinta de descarga. */
export function screwSupport(cfg: FiboConfig, plan: Plan): { base: P3; top: P3; seg: Seg } {
  const sc = screwAxis(cfg, plan);
  const half = Math.max(plan.mixerSection.w / 2, plan.ffs ? plan.ffs.plant_frame_width / 2 + 0.25 : 0);
  const xT = Math.max(half + 0.25, Math.min(plan.silo.x - plan.silo.variant.diameter / 2 - 0.15, half + 0.55));
  // Silo del lado del carril: el poste va al costado del bastidor del mezclador. Silo del otro lado (cinta de 6 m en
  // F/FS): el poste va apenas afuera del silo, sobre el recorrido del tornillo (no entre sus patas).
  const R = plan.silo.variant.diameter / 2;
  const s = plan.silo.x < 0
    ? Math.min(sc.reach * 0.75, Math.max(sc.reach * 0.25, R + 0.45))
    : Math.min(sc.reach * 0.75, Math.max(sc.reach * 0.25, (plan.silo.x - xT) / Math.max(0.2, Math.abs(sc.ux))));
  const p = sc.at(s / sc.reach);
  const base: P3 = [p[0], 0, p[2]], top: P3 = [p[0], p[1] - sc.radius, p[2]];
  return { base, top, seg: { a: base, b: top, r: 0.035 } };
}

/** Accionamiento del mezclador (motor vertical sobre la tapa) como cilindro, para controlar distancias. */
export function mixerDrive(cfg: FiboConfig, plan: Plan): Seg {
  const M = cfg.parts.mixer, d = plan.model.geometry_3d.mixer_drum_diameter;
  const dx = -d * cfg.visual_details.mixer.drive_offset_ratio;
  return { a: [dx, M.drum_top_y.value, 0], b: [dx, M.drive_top_y.value, 0], r: M.drive_size.w * 0.4 };
}

/** Cinta bypass de áridos del Inliner (supuestos visuales): cola junto a la cinta pesadora y boca de la manga. */
export const BYPASS = { tailX: 0.75, tailY: 0.34, sockBottom: 1.6, bayHalf: 1.3 };

/** Posición en Z del bypass: centro de la caja del Inliner más cercana a la fracción pedida (sale entre sus patas). */
export function bypassZ(startZ: number, boxLength: number, boxes: number, ratio: number): number {
  const k = Math.min(boxes - 1, Math.max(0, Math.round(ratio * boxes - 0.5)));
  return startZ + boxLength * (k + 0.5);
}

/** Envolvente en planta del bypass (cinta, caballetes y punto de retiro), del lado −X. */
export function bypassBox(length: number, outletY: number, z: number, beltWidth: number): { xMin: number; xMax: number; zMin: number; zMax: number; yMax: number } {
  const pl = Math.sqrt(Math.max(0, length * length - (outletY - BYPASS.tailY) ** 2));
  return { xMin: -BYPASS.tailX - pl - 0.2 - BYPASS.bayHalf, xMax: -BYPASS.tailX, zMin: z - Math.max(BYPASS.bayHalf, beltWidth / 2 + 0.9), zMax: z + Math.max(BYPASS.bayHalf, beltWidth / 2 + 0.9), yMax: outletY + 0.4 };
}

/** Entrada de cemento sobre la tapa del mezclador (x, z): la vertical por la que baja la descarga del tornillo. */
export function cementInlet(cfg: FiboConfig, plan: Plan): [number, number] {
  const { x, z } = plan.silo;
  const dl = Math.hypot(x, z) || 1;
  const k = plan.model.geometry_3d.mixer_drum_diameter * cfg.visual_details.screw.inlet_offset_ratio;
  return [(x / dl) * k, (z / dl) * k];
}

/** Distancia horizontal de un punto (x, z) a la recta que contiene el eje del tornillo. */
export function lateralOffset(cfg: FiboConfig, plan: Plan, px: number, pz: number): number {
  const sc = screwAxis(cfg, plan), a = sc.at(0);
  return Math.abs((px - a[0]) * sc.uz - (pz - a[2]) * sc.ux);
}
