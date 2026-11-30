import type { SeederModel } from '../machines/seeder/SeederModel';
import type { GenericMachine } from '../machines/common/GenericMachine';

/** Modelo en pantalla: la sembradora (con su layout) o una de las máquinas nuevas. */
export type AnyModel = SeederModel | GenericMachine;
export function isSeederModel(m: AnyModel | null | undefined): m is SeederModel {
  return !!m && 'layout' in m;
}

/** Estado mutable por frame (no React): evita renders de React a 60 fps. */
export const runtime = {
  model: null as AnyModel | null,
  /** metros recorridos (para giro de ruedas, discos y desplazamiento del terreno) */
  distance: 0,
  /** velocidad actual en m/s (amortiguada) */
  speed: 0,
  /** momento (performance.now) en que la primera máquina quedó en pantalla */
  readyAt: 0,
  lastInteraction: typeof performance !== 'undefined' ? performance.now() : 0,
  invalidate: () => {},
  /** surcos activos (1) o apagados por el corte surco a surco (0) */
  rowOn: new Uint8Array(64).fill(1),
  sim: { savedM2: 0, overlapM2: 0, headlandActive: false, activeRows: 0, headlandPct: 0 },
  /** multiplicador de tiempo (sólo pruebas automatizadas con GPU por software) */
  timeScale: 1,
  /** contador de frames para medición de fps en pruebas */
  frames: 0,
  /** la escena Estudio está montada (para capturar las vistas del resumen siempre en estudio) */
  studioMounted: false,
  /** ms de CPU de la última reconstrucción del modelo (diagnóstico/benchmark) */
  lastRebuildMs: 0,
  /** sube cada vez que se reemplaza el modelo (sombras de contacto, refinado) */
  modelVersion: 0,
  /** se incrementa en cada cuadro de una animación que no mueve la cámara (reinicia el refinado) */
  animTick: 0,
  /** paso más largo de la última reconstrucción por pasos (ms) */
  lastRebuildMaxSliceMs: 0,
  /** resultado de la precompilación de escenas (diagnóstico) */
  warmup: null as null | { id: string; ms: number; programsBefore: number; programsAfter: number }[],
};

export function touchInteraction() {
  runtime.lastInteraction = performance.now();
}
