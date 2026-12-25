// Guion del video de la configuración: arranca con el modelo elegido todo de serie y suma lo elegido de a una
// cosa, en el orden en que se arma de verdad. Función pura (sin three ni DOM): la usan el director y el diálogo.
import type { KzConfig, Selection } from '../config/types';
import { availability, normalize, optionById } from './rules';

/**
 * Orden de taller. Primero el tren rodante con las ruedas afuera (suspensión y dirección quedan detrás de ellas),
 * después las ruedas; los suplementos antes que el equipo trasero, que se abulona a la caja ya alta; el mando antes
 * que el equipo que mueve; la lona al final, porque tapa el interior.
 */
export const FILM_ORDER = ['suspension', 'steering_axle', 'tyres', 'extensions', 'shaft_set', 'rear_unit', 'cover'] as const;
export type FilmStepId = (typeof FILM_ORDER)[number];
/** Lo que se trabaja con el remolque en gatos y las ruedas afuera: seguido, se levanta y se baja una sola vez. */
const RUNNING: readonly FilmStepId[] = ['suspension', 'steering_axle', 'tyres'];

export interface FilmStep {
  id: FilmStepId;
  /** Selección antes y después de este agregado (todo lo que falta sigue de serie). */
  before: Selection;
  after: Selection;
  /** El remolque sube y las ruedas salen al empezar / vuelven y baja al terminar. */
  lift: boolean;
  lower: boolean;
  /** Las ruedas que entran son de un eje que recién se hizo direccional: se muestra cómo doblan. */
  sweep: boolean;
}

export function filmSteps(cfg: KzConfig, sel: Selection): { base: Selection; steps: FilmStep[] } {
  const base = normalize(cfg, { model: sel.model }).selection;
  const ids = FILM_ORDER.filter((id) => {
    const o = optionById(cfg, id);
    return o && availability(cfg, o, sel).available && sel[id] !== base[id];
  });
  let before = base;
  const run = ids.filter((id) => RUNNING.includes(id));
  const steps = ids.map((id): FilmStep => {
    const after = { ...before, [id]: sel[id] };
    const lower = id === run[run.length - 1];
    const step = { id, before, after, lift: id === run[0], lower, sweep: lower && run.includes('steering_axle') };
    before = after;
    return step;
  });
  return { base, steps };
}

// ---------- Tiempos (segundos) ----------
export const FILM = { intro: 3.8, fly: 1.25, hold: 1.35, outro: 6.5, liftUp: 1.5, liftDown: 1.7, sweep: 1.8 };
/** Lo que tarda cada pieza en salir o entrar, sin contar gatos y ruedas. */
const WORK: Record<FilmStepId, number> = { suspension: 2.2, steering_axle: 1.7, tyres: 0.15, extensions: 2.2, shaft_set: 1.9, rear_unit: 5.2, cover: 4 };

export interface FilmSpan { kind: 'intro' | 'step' | 'outro'; index: number; start: number; end: number; /** Dentro de un paso: cuándo empieza y termina el trabajo de la pieza (relativo a start). */ work: [number, number] }

/** Línea de tiempo completa. */
export function filmTimeline(steps: FilmStep[]): { spans: FilmSpan[]; duration: number } {
  const spans: FilmSpan[] = [{ kind: 'intro', index: -1, start: 0, end: FILM.intro, work: [0, 0] }];
  let at = FILM.intro;
  steps.forEach((s, index) => {
    const w0 = FILM.fly + (s.lift ? FILM.liftUp : 0), w1 = w0 + WORK[s.id];
    const end = w1 + (s.lower ? FILM.liftDown : 0) + (s.sweep ? FILM.sweep : 0) + FILM.hold;
    spans.push({ kind: 'step', index, start: at, end: at + end, work: [w0, w1] });
    at += end;
  });
  spans.push({ kind: 'outro', index: steps.length, start: at, end: at + FILM.outro, work: [0, 0] });
  return { spans, duration: at + FILM.outro };
}
export const spanAt = (spans: FilmSpan[], t: number): FilmSpan => spans.find((s) => t < s.end) ?? spans[spans.length - 1];
