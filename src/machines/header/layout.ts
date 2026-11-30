/**
 * Layout paramétrico del cabezal maicero / girasolero (puro, sin three.js). Lo usan el modelo 3D, las cotas
 * de transporte y el rendimiento. Convención: metros; X lateral, Y arriba, Z adelante (hacia el cultivo).
 * z = 0 en el bastidor trasero (donde se acopla al embocador de la cosechadora).
 */
import type { Configuration } from '../../domain/types';

export const HDIM = {
  depth: 2.25, // de la pared trasera a la punta de los puntones
  height: 1.22, // alto del cuerpo (pared trasera)
  floorY: 0.32, // altura de trabajo de las chapas
  backZ: 0.62, // fondo de la batea del sinfín
  trailerDeck: 0.78,
  trailerTongue: 2.0,
  trailerWidth: 2.5,
  combineLength: 8.9,
};

export interface HeaderLayout {
  rows: number;
  spacing: number;
  width: number;
  rowX: number[];
  crop: 'maize' | 'sunflower';
  foldable: boolean;
  /** surcos de cada ala (0 si no pliega) */
  wingRows: number;
  wingWidth: number;
  centerWidth: number;
  /** x de cada bisagra (±) */
  hingeX: number;
  chopper: boolean;
  spiked: boolean;
  trailer: boolean;
  foldedWidth: number;
  foldedHeight: number;
  mode: 'trailer' | 'combine';
  transportDims: { width: number; height: number; length: number };
  /** el largo de "tren" ya incluye al vehículo que lo lleva (cosechadora) */
  trainIncludesVehicle: boolean;
}

export function headerLayout(cfg: Configuration): HeaderLayout {
  const rows = cfg.rows;
  const spacing = cfg.spacingCm / 100;
  const width = rows * spacing;
  const rowX = Array.from({ length: rows }, (_, i) => (i - (rows - 1) / 2) * spacing);
  const s = cfg.selections;
  const foldable = s.headerFold === 'fold';
  // las alas se pliegan hacia arriba y sobre el centro: un cuarto de los surcos por lado
  const wingRows = foldable ? Math.floor(rows / 4) : 0;
  const wingWidth = wingRows * spacing;
  const centerWidth = width - 2 * wingWidth;
  const hingeX = centerWidth / 2;
  const foldedWidth = foldable ? centerWidth + 0.24 : width + 0.12;
  const foldedHeight = foldable ? HDIM.height * 2 + 0.12 : HDIM.height;
  const trailer = s.headerTrailer === 'on';
  let transportDims: HeaderLayout['transportDims'];
  if (trailer) {
    // en el carro va a lo largo: el ancho de ruta es el del carro / la profundidad del cabezal
    transportDims = { width: Math.max(HDIM.trailerWidth, HDIM.depth + 0.25), height: HDIM.trailerDeck + foldedHeight, length: foldedWidth + HDIM.trailerTongue + 0.4 };
  } else {
    // montado en la cosechadora: el ancho es el del cabezal
    transportDims = { width: Math.max(foldedWidth, 3.3), height: Math.max(3.9, foldedHeight + 1.0), length: HDIM.combineLength + HDIM.depth };
  }
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return {
    rows,
    spacing,
    width,
    rowX,
    crop: s.headerCrop === 'sunflower' ? 'sunflower' : 'maize',
    foldable,
    wingRows,
    wingWidth,
    centerWidth,
    hingeX,
    chopper: s.headerChopper === 'on',
    spiked: s.headerRolls === 'spiked',
    trailer,
    foldedWidth,
    foldedHeight,
    mode: trailer ? 'trailer' : 'combine',
    transportDims: { width: r2(transportDims.width), height: r2(transportDims.height), length: r2(transportDims.length) },
    trainIncludesVehicle: !trailer,
  };
}
