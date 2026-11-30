/**
 * Planos de los tipos con carga montada: contenedores del portacontenedor y equipos montados
 * (perforadora, hormigonera, módulos). Funciones puras en coordenadas del semi (X = largo, hacia
 * adelante; Y = arriba). Las usan el layout (medidas legales), la ficha y el modelo 3D.
 */
import type { Value } from './types';

// --- Portacontenedor --------------------------------------------------------------------

/** Medidas ISO (m). */
export const ISO = { len40: 12.192, len20: 6.058, width: 2.438, high: 2.591, highCube: 2.896, gap: 0.076, cornerX: 0.0895, cornerZ: 1.1295 };

export function containerChassisLength(sel: Record<string, Value>): number {
  switch (sel.configContenedor) {
    case '1x20':
      return 8.4;
    case 'extensible':
      return sel.cargaExtensible === 'c20' ? 10.2 : 13.0;
    default:
      return 12.5;
  }
}

export interface ContainerPlan {
  x0: number;
  x1: number;
  h: number;
  kind: '20' | '40';
}

/** Contenedores sobre el chasis y twistlocks (en las esquinas ISO). */
export function containerPlan(sel: Record<string, Value>, rearX: number, frontX: number): { boxes: ContainerPlan[]; twistlocks: { x: number; z: number }[]; count: number } {
  const h = sel.contenedorAltura === 'hc' ? ISO.highCube : ISO.high;
  const front = frontX - 0.12;
  const boxes: ContainerPlan[] = [];
  const cfg = String(sel.configContenedor ?? '1x40');
  if (cfg === '1x40' || (cfg === 'extensible' && sel.cargaExtensible !== 'c20')) boxes.push({ x0: front - ISO.len40, x1: front, h, kind: '40' });
  else if (cfg === '2x20') {
    boxes.push({ x0: front - ISO.len20, x1: front, h, kind: '20' });
    boxes.push({ x0: front - ISO.len40, x1: front - ISO.len40 + ISO.len20, h, kind: '20' });
  } else {
    // 20' sobre el chasis corto o el extensible cerrado: apoyado sobre el tren de ejes.
    const x0 = rearX + 0.12;
    boxes.push({ x0, x1: x0 + ISO.len20, h, kind: '20' });
  }
  const twistlocks: { x: number; z: number }[] = [];
  for (const b of boxes) for (const x of [b.x0 + ISO.cornerX, b.x1 - ISO.cornerX]) for (const z of [ISO.cornerZ, -ISO.cornerZ]) twistlocks.push({ x, z });
  return { boxes, twistlocks, count: boxes.length };
}

// --- Equipos montados ---------------------------------------------------------------------

export type EquipoTipo = 'perforadora' | 'hormigonera' | 'modular';

export function equipoTipo(sel: Record<string, Value>): EquipoTipo {
  return sel.equipoTipo === 'hormigonera' ? 'hormigonera' : sel.equipoTipo === 'modular' ? 'modular' : 'perforadora';
}

export interface MastPlan {
  /** Pivote del mástil (atrás) y punta plegada (adelante). */
  pivotX: number;
  pivotY: number;
  length: number;
  tipX: number;
  /** Sección del mástil (alto y ancho). */
  depth: number;
  width: number;
}

export function mastPlan(sel: Record<string, Value>, rearX: number, floorY: number): MastPlan {
  const length = Number(sel.mastil ?? 14);
  const pivotX = rearX + 0.55;
  const pivotY = floorY + 2.2;
  return { pivotX, pivotY, length, tipX: pivotX + length - 0.3, depth: 0.46, width: 0.62 };
}

export interface DrumPlan {
  /** Puntos del eje del tambor: frente (bajo) y boca (atrás, alta). */
  fx: number;
  fy: number;
  rx: number;
  ry: number;
  len: number;
  /** Radio máximo, posición (0..1 desde el frente) y radio de la boca. */
  R: number;
  at: number;
  mouth: number;
  tilt: number;
  /** Punto más alto del conjunto (tolva de carga incluida). */
  topY: number;
}

export function drumPlan(sel: Record<string, Value>, rearX: number, floorY: number): DrumPlan {
  const V = Number(sel.tambor ?? 8);
  const len = 3.9 + 0.27 * V;
  const R = (1.95 + 0.03 * V) / 2;
  const at = 0.4;
  const mouth = 0.56;
  const tilt = (8 * Math.PI) / 180;
  const rx = rearX + 1.0;
  const fx = rx + len * Math.cos(tilt);
  // El punto más bajo (diámetro máximo) apoya a 8 cm del piso de la plataforma.
  const yAt = floorY + 0.08 + R;
  const fy = yAt - at * len * Math.sin(tilt);
  const ry = fy + len * Math.sin(tilt);
  const topY = Math.max(yAt + R, ry + mouth + 0.22);
  return { fx, fy, rx, ry, len, R, at, mouth, tilt, topY };
}

export interface ModulePlan {
  id: 'gen' | 'ofi' | 'tan';
  x0: number;
  x1: number;
  h: number;
  w: number;
}

/** Módulos de la plataforma de equipos (posición = distancia del frente de la plataforma). */
export function modulePlan(sel: Record<string, Value>, frontX: number): ModulePlan[] {
  const out: ModulePlan[] = [];
  const add = (id: ModulePlan['id'], on: unknown, len: unknown, h: number, w: number, pos: unknown) => {
    if (on !== true) return;
    const x1 = frontX - 0.12 - Number(pos ?? 0);
    out.push({ id, x0: x1 - Number(len), x1, h, w });
  };
  add('gen', sel.modGenerador, sel.genLargo, Number(sel.genAlto ?? 2.4), 2.3, sel.genPos);
  add('ofi', sel.modOficina, sel.ofiLargo, Number(sel.ofiAlto ?? 2.6), 2.44, sel.ofiPos);
  const d = Number(sel.tanDiam ?? 1.6);
  add('tan', sel.modTanque, sel.tanLargo, d + 0.3, Math.min(2.5, d + 0.2), sel.tanPos);
  return out;
}

/** Superposiciones y módulos que salen de la plataforma. */
export function moduleIssues(mods: ModulePlan[], rearX: number, frontX: number): { kind: 'solapa' | 'afuera'; a: string; b?: string }[] {
  const out: { kind: 'solapa' | 'afuera'; a: string; b?: string }[] = [];
  for (const m of mods) if (m.x0 < rearX - 1e-6 || m.x1 > frontX + 1e-6) out.push({ kind: 'afuera', a: m.id });
  for (let i = 0; i < mods.length; i++) for (let j = i + 1; j < mods.length; j++) if (mods[i].x0 < mods[j].x1 - 0.02 && mods[j].x0 < mods[i].x1 - 0.02) out.push({ kind: 'solapa', a: mods[i].id, b: mods[j].id });
  return out;
}

/** Litros del tanque modular (cilindro). */
export function modularTankLiters(sel: Record<string, Value>): number {
  if (sel.modTanque !== true) return 0;
  const d = Number(sel.tanDiam ?? 1.6) - 0.02;
  return Math.round(((Math.PI / 4) * d * d * (Number(sel.tanLargo ?? 3) - 0.1) * 1000) / 100) * 100;
}
