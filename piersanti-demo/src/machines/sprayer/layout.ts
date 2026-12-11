/**
 * Layout paramétrico de la pulverizadora de arrastre (puro). Metros; X lateral, Y arriba, Z adelante
 * (la lanza va hacia +Z). z = 0 en el eje de las ruedas.
 */
import type { Configuration } from '../../domain/types';
import { attrOf } from '../../domain/catalog';

export const SDIM = {
  boomZ: -1.55, // botalón detrás del eje
  boomY: 1.05, // altura de trabajo de los picos
  centerW: 2.3, // sección central del botalón (queda atrás al plegar)
  track: 2.25,
  wheelR: 0.82,
  chassisY: 1.05,
  foldY: 2.55, // altura de las alas plegadas al costado
};

export interface SprayerLayout {
  tankL: number;
  boom: number;
  tramos: 3 | 5;
  /** largo de cada tramo desde el centro hacia afuera (un lado) */
  segs: number[];
  nozzleCm: number;
  nozzles: number;
  sections: number; // 0 = pico a pico
  tank: { w: number; h: number; l: number; z: number; y: number };
  drawbar: number;
  hitchZ: number;
  rearZ: number;
  clean: boolean;
  foam: boolean;
  computer: 'basic' | 'gps';
  foldedLen: number;
  transportDims: { width: number; height: number; length: number };
}

export function sprayerLayout(cfg: Configuration): SprayerLayout {
  const L = attrOf(cfg, 'sprayTank', 'l') || 3000;
  const boom = attrOf(cfg, 'sprayBoom', 'm') || 28;
  const tramos = attrOf(cfg, 'sprayFold', 'n') === 5 ? 5 : 3;
  const nozzleCm = attrOf(cfg, 'sprayNozzle', 'cm') || 52.5;
  const nozzles = Math.floor((boom * 100) / nozzleCm + 1e-6) + 1;
  const sections = attrOf(cfg, 'spraySections', 'n');
  const wing = (boom - SDIM.centerW) / 2;
  const segs = tramos === 3 ? [wing] : [wing / 2, wing / 2];
  // tanque: elipsoide achatado; ancho y alto crecen poco, el largo absorbe el volumen
  const k = (L / 1000 - 2) / 3;
  // angosto: entra entre las ruedas (trocha 2,25 m)
  const w = 1.5 + 0.2 * k;
  const h = 1.22 + 0.36 * k;
  const l = L / 1000 / (0.74 * w * h);
  const tankZ = 0.55 + l / 2 - 0.9;
  // plegadas, las alas van al costado hacia adelante: la lanza se alarga si hace falta para no tocar al tractor
  const foldedLen = segs[0] + 0.4;
  const front = tankZ + l / 2;
  // las puntas plegadas pueden pasar hasta 1 m por delante del enganche (por encima de las ruedas del tractor)
  const drawbar = Math.max(2.4, SDIM.boomZ + foldedLen - front - 1.0);
  const hitchZ = front + drawbar;
  const rearZ = SDIM.boomZ - 0.45;
  // ancho plegado: ruedas (trocha + neumático) o alas al costado (5 tramos: punta apilada por fuera)
  const width = Math.max(SDIM.track + 0.34, 2 * (SDIM.centerW / 2 + (tramos === 5 ? 0.12 : 0.06)));
  const height = Math.max(SDIM.foldY + 0.55, SDIM.chassisY + h + 0.35);
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return {
    tankL: L,
    boom,
    tramos,
    segs,
    nozzleCm,
    nozzles,
    sections,
    tank: { w, h, l, z: tankZ, y: SDIM.chassisY + 0.12 },
    drawbar,
    hitchZ,
    rearZ,
    clean: cfg.selections.sprayClean === 'on',
    foam: cfg.selections.sprayFoam === 'on',
    computer: cfg.selections.sprayComputer === 'gps' ? 'gps' : 'basic',
    foldedLen,
    transportDims: { width: r2(width), height: r2(height), length: r2(hitchZ - rearZ) },
  };
}
