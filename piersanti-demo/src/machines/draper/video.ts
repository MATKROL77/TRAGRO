import type { Configuration } from '../../domain/types';
import { draperLayout } from './layout';

type V3 = [number, number, number];
export interface VideoShot { pos: V3; target: V3 }
export interface VideoStepPlan { group: string; where: string; shot: (cfg: Configuration) => VideoShot }

/**
 * Orden del video del DF2100, como se armaría la máquina: primero lo que después queda tapado (espalda, mando
 * dentro del escudo, palpadores bajo la barra, sinfín debajo del molinete) y al final lo que va por encima.
 * Cámaras en coordenadas del mundo: X lateral (el lado +X es el que se ve en la vista general), Y arriba,
 * Z adelante; el cabezal ocupa z ∈ [0; 2,8] y la cosechadora queda detrás (z < 0).
 */
export const DRAPER_VIDEO_PLAN: VideoStepPlan[] = [
  {
    group: 'gaugeWheels',
    where: 'En la espalda, cerca de los extremos.',
    shot: (c) => {
      const h = draperLayout(c).cutWidth / 2;
      return { pos: [h + 2.6, 1.9, -3.9], target: [h - 0.7, 0.45, -0.4] };
    },
  },
  {
    group: 'knifeDrive',
    where: 'En los dos extremos, junto a los escudos.',
    shot: (c) => {
      const h = draperLayout(c).cutWidth / 2;
      // desde atrás y arriba, por fuera: la caja de mando y el cubrecorrea quedan sobre la pared trasera del extremo
      return { pos: [h + 2.2, 2.9, -1.9], target: [h - 0.35, 0.95, 0.7] };
    },
  },
  {
    group: 'heightSensor',
    where: 'Debajo de la barra de corte, rozando el suelo.',
    shot: (c) => {
      const h = draperLayout(c).cutWidth / 2;
      return { pos: [h + 0.4, 0.75, 5.4], target: [h - 1.5, 0.12, 2.6] };
    },
  },
  {
    group: 'crossAuger',
    where: 'Sobre las lonas, de punta a punta, detrás del molinete.',
    shot: () => ({ pos: [2.6, 3.9, 5.6], target: [0, 0.9, 0.9] }),
  },
  {
    group: 'dividers',
    where: 'En la punta de cada extremo.',
    shot: (c) => {
      const L = draperLayout(c);
      return { pos: [L.totalWidth / 2 + 2.4, 1.3, 5.4], target: [L.totalWidth / 2 - 0.3, 0.45, 2.7] };
    },
  },
  {
    group: 'reel',
    where: 'Arriba, a todo el ancho del cabezal.',
    shot: (c) => {
      const h = draperLayout(c).cutWidth / 2;
      return { pos: [h * 0.55, 3.2, 8.6], target: [h * 0.15, 1.0, 1.6] };
    },
  },
];
