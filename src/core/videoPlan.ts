/**
 * Guion del video automático: del modelo base de serie a la configuración elegida, paso por paso.
 *
 * Función pura. Compara la configuración con la de serie del mismo tipo y devuelve un paso por cada
 * cosa que cambió, en el orden de armado de src/config/video.json. Cada paso trae la configuración
 * completa de antes y de después: la del último paso es exactamente la que eligió el usuario.
 */
import videoJson from '@/config/video.json';
import { groupDef } from './catalog';
import { deriveDims } from './derive';
import { defaultConfig, isGroupVisible } from './rules';
import type { Config, Value } from './types';

export type StepMode = 'crecer' | 'armar' | 'barrido' | 'marca';
/** Animaciones del equipo que el video puede mover (las mismas de "Ver en acción"). */
export type VideoAnim = 'accion' | 'lona' | 'susp' | 'elevado';

export interface OrderEntry {
  claves: string[];
  toma?: string;
  /** Dirección desde la que mira la cámara cuando va sola a la pieza (x adelante, y arriba, z al costado). */
  desde?: [number, number, number];
  /** Una toma en cada uno de estos puntos del modelo (anchors), con las piezas más cercanas a cada uno. */
  puntos?: { en: string; desde: [number, number, number] }[];
  /** Otra toma al final del paso. */
  luego?: string;
  modo?: StepMode;
  /** Entrar y salir con un fundido (tomas desde adentro de la caja). */
  corte?: boolean;
  abrir?: Partial<Record<VideoAnim, number>>;
  ocultar?: string[];
  mover?: { anim: VideoAnim; valores: number[]; seg: number };
  demos?: string[];
  cota?: 'largo' | 'alto';
  luces?: boolean;
}

export interface VideoFile {
  base: string[];
  sinMostrar: string[];
  orden: OrderEntry[];
  tiempos: Record<'inicio' | 'viaje' | StepMode | 'pausa' | 'final', number>;
  archivo: { topeMB: number; mbpsMax: number; mbpsMin: number };
}

export const videoFile = videoJson as unknown as VideoFile;

/** Claves del guion que no son grupos del catálogo: pintura y marca. */
export const LOOK_KEYS = ['colorChasis', 'colorCaja', 'logo', 'texto'] as const;

export interface VideoStep {
  /** Clave que da el título (la primera del renglón que cambió o el grupo principal). */
  key: string;
  /** Claves que cambiaron en este paso. */
  changed: string[];
  entry: OrderEntry;
  from: Config;
  to: Config;
  /** Solo cambian medidas: el equipo crece o se achica a la vista. */
  grows: boolean;
  /** Se quitó algo que venía de serie. */
  removes: boolean;
}

export interface VideoPlan {
  base: Config;
  steps: VideoStep[];
}

const same = (a: Value | undefined, b: Value | undefined): boolean => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-6 : a === b);

function clone(c: Config): Config {
  return { ...c, sel: { ...c.sel }, colores: { ...c.colores }, logo: { ...c.logo }, texto: { ...c.texto } };
}

const hasText = (c: Config) => c.texto.valor.trim() !== '';

function lookDiffers(key: string, a: Config, b: Config): boolean {
  if (key === 'colorChasis') return a.colores.chasis !== b.colores.chasis && b.sel.chasisGalvanizado !== true;
  if (key === 'colorCaja') return a.colores.caja !== b.colores.caja;
  if (key === 'logo') return !!b.logo.data;
  if (key === 'texto') return hasText(b);
  return false;
}

function applyLook(key: string, c: Config, target: Config): void {
  if (key === 'colorChasis') c.colores.chasis = target.colores.chasis;
  else if (key === 'colorCaja') c.colores.caja = target.colores.caja;
  else if (key === 'logo') c.logo = { ...target.logo };
  else if (key === 'texto') c.texto = { ...target.texto };
}

const isLook = (k: string) => (LOOK_KEYS as readonly string[]).includes(k);

/** Lo que se ve y se paga: el grupo existe en este tipo, está a la vista y no es solo de muestra. */
function showable(key: string, target: Config): boolean {
  if (videoFile.base.includes(key) || videoFile.sinMostrar.includes(key)) return false;
  const g = groupDef(key);
  return !!g && key in target.sel && isGroupVisible(g, target);
}

export function planVideo(target: Config): VideoPlan {
  const base = defaultConfig(target.tipo);
  base.logo = { ...target.logo, data: null };
  base.texto = { ...target.texto, valor: '' };
  // El modelo base es el que se eligió (perforadora, sider…); lo que no se muestra ya arranca como quedó.
  const listed = new Set(videoFile.orden.flatMap((o) => o.claves));
  const std = clone(base);
  for (const k of Object.keys(target.sel)) if (!listed.has(k) || !showable(k, target)) base.sel[k] = target.sel[k];
  if (target.sel.chasisGalvanizado === true) base.colores.chasis = target.colores.chasis;
  deriveDims(base);

  const steps: VideoStep[] = [];
  let cur = base;
  for (const entry of videoFile.orden) {
    const changed = entry.claves.filter((k) => (isLook(k) ? lookDiffers(k, std, target) : showable(k, target) && !same(std.sel[k], target.sel[k])));
    if (!changed.length) continue;
    const next = clone(cur);
    for (const k of entry.claves) {
      if (isLook(k)) applyLook(k, next, target);
      else if (k in next.sel) next.sel[k] = target.sel[k];
    }
    deriveDims(next);
    // Con varias claves juntas (módulo y sus medidas) el título es el del módulo.
    const main = entry.claves[0];
    const key = main in target.sel || isLook(main) ? main : changed[0];
    const grows = changed.every((k) => groupDef(k)?.tipo === 'rango');
    const v = target.sel[key];
    const removes = !isLook(key) && changed.includes(key) && (v === false || v === 0 || (v === 'sin' && !same(std.sel[key], 'sin')));
    steps.push({ key, changed, entry, from: cur, to: next, grows, removes });
    cur = next;
  }
  return { base, steps };
}

/** Configuración intermedia (k de 0 a 1) de un paso en el que solo cambian medidas. */
export function between(step: VideoStep, k: number): Config {
  const c = clone(step.to);
  for (const key of step.changed) {
    const a = step.from.sel[key];
    const b = step.to.sel[key];
    if (typeof a === 'number' && typeof b === 'number') c.sel[key] = a + (b - a) * k;
  }
  deriveDims(c);
  return c;
}
