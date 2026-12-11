/**
 * Layout paramétrico de la plataforma draper Piersanti DF2100 (puro, sin three.js).
 * Lo usan el modelo 3D, la cosechadora, las cotas, el transporte y los tests.
 *
 * Convención: metros; X lateral (+X a la derecha mirando desde la cabina), Y arriba, Z adelante (hacia el cultivo).
 * z = 0 en la cara trasera del bastidor, donde la máscara del preembocador se acopla al embocador de la cosechadora.
 * y = 0 en el suelo (cabezal apoyado, altura de corte mínima).
 *
 * Estado de cada medida: P = publicado por Piersanti (folleto "Nuevo Draper DF2100", tabla DIMENSIONES, p. 5),
 * S = supuesto de dibujo (no publicado; se ajustó mirando los renders oficiales y queda anotado en NOTAS.md).
 */
import type { Configuration } from '../../domain/types';

/** Datos publicados por ancho (P). */
export const WIDTHS = {
  df2130: { ft: 30, cutMm: 9070, totalMm: 9540, weightKg: 3594 },
  df2135: { ft: 35, cutMm: 10600, totalMm: 11140, weightKg: 3898 },
  df2137: { ft: 37, cutMm: 11200, totalMm: 11740, weightKg: 4050 },
  df2140: { ft: 40, cutMm: 12040, totalMm: 12580, weightKg: 4286 },
  df2142: { ft: 42, cutMm: 12725, totalMm: 13275, weightKg: 4520 },
  df2145: { ft: 45, cutMm: 13640, totalMm: 14190, weightKg: 5000 },
} as const;
export type WidthId = keyof typeof WIDTHS;
export const WIDTH_IDS = Object.keys(WIDTHS) as WidthId[];

export const DDIM = {
  /** P: "ancho total" de la tabla (profundidad de adelante hacia atrás), igual en todos los anchos */
  depth: 2.8,
  /** P: diámetro del molinete (orbital), igual en todos los anchos */
  reelDiameter: 1.08,
  /** S: alto de la pared trasera (tubo principal + chapa) */
  backHeight: 1.12,
  /** S: altura de la barra de corte sobre el suelo, cabezal apoyado en los patines */
  cutterY: 0.09,
  /** S: profundidad de las lonas laterales (de la barra de corte a la pared trasera) */
  beltDepth: 1.05,
  /** S: ancho de la lona central (alimentación) */
  centerBeltWidth: 1.6,
  /** S: diámetro del sinfín alimentador del preembocador */
  augerDiameter: 0.6,
  /** S: boca del preembocador (ancho × alto) que entra al embocador */
  throatWidth: 1.45,
  throatHeight: 0.62,
  /** S: centro del molinete sobre la barra (posición de trabajo) */
  reelZ: 1.95,
  reelY: 1.05,
  /** S: tramos del molinete (en los renders: 2 tramos con soporte central) */
  reelSections: 2,
  /** S: barras porta-púas del molinete (en los renders se cuentan 5–6) */
  reelBats: 6,
  /** S: separación entre púas a lo largo de la barra */
  tineSpacing: 0.15,
  /** S: diámetro de las ruedas de apoyo */
  gaugeWheelDiameter: 0.6,
  /** S: altura de la cuchilla vertical de colza (P: 1,2 m de altura de corte) */
  verticalKnifeHeight: 1.2,
  /** S: carro de transporte (avantrén, ruedas duales: P; medidas: S) */
  trailerDeckY: 0.72,
  trailerTrack: 2.1,
  trailerTongue: 2.2,
};

export interface DraperLayout {
  id: WidthId;
  ft: number;
  /** ancho de corte (P) */
  cutWidth: number;
  /** largo total con punteras (P) */
  totalWidth: number;
  weightKg: number;
  /** ancho de cada lona lateral (desde el borde de la lona central hasta el escudo lateral) */
  sideBeltWidth: number;
  /** x del borde interno de cada lona lateral (±) */
  sideBeltInnerX: number;
  /** x del eje de cada escudo lateral (±) */
  shieldX: number;
  /** largo de cada tramo del molinete */
  reelSectionLength: number;
  /** ruedas de apoyo montadas */
  gaugeWheels: boolean;
  reel: 'orbital' | 'cam' | 'camSteel';
  crossAuger: boolean;
  /** puntera abridora en ambos extremos */
  openerDivider: boolean;
  /** cuchilla vertical de colza en ambos extremos */
  verticalKnife: boolean;
  /** palpador de altura */
  heightSensor: boolean;
  /** caja Schumacher (cambia la caja de mando de la cuchilla) */
  schumacher: boolean;
  /** cotas de transporte en el carro (a lo largo) */
  transportDims: { width: number; height: number; length: number };
}

export function widthIdOf(cfg: Pick<Configuration, 'model'>): WidthId {
  return (WIDTH_IDS as string[]).includes(cfg.model) ? (cfg.model as WidthId) : 'df2140';
}

export function draperLayout(cfg: Configuration): DraperLayout {
  const id = widthIdOf(cfg);
  const w = WIDTHS[id];
  const s = cfg.selections ?? {};
  const cutWidth = w.cutMm / 1000;
  const totalWidth = w.totalMm / 1000;
  const sideBeltInnerX = DDIM.centerBeltWidth / 2;
  const sideBeltWidth = cutWidth / 2 - sideBeltInnerX;
  const shieldX = totalWidth / 2 - 0.12;
  const reelSectionLength = (cutWidth - 0.1) / DDIM.reelSections;
  // sobre el carro va a lo largo: el largo es el del cabezal + lanza; el ancho, el cabezal acostado
  // (medido sobre el dibujo: 3,15 m, o 3,38 m con la puntera abridora, que sobresale)
  const transportDims = {
    width: s.dividers === 'opener' ? 3.38 : 3.15,
    height: Math.round((DDIM.trailerDeckY + DDIM.backHeight + 0.35) * 100) / 100,
    length: Math.round((totalWidth + DDIM.trailerTongue + 0.4) * 100) / 100,
  };
  return {
    id,
    ft: w.ft,
    cutWidth,
    totalWidth,
    weightKg: w.weightKg,
    sideBeltWidth,
    sideBeltInnerX,
    shieldX,
    reelSectionLength,
    gaugeWheels: s.gaugeWheels === 'on' || w.ft >= 40,
    reel: s.reel === 'cam' ? 'cam' : s.reel === 'camSteel' ? 'camSteel' : 'orbital',
    crossAuger: s.crossAuger === 'on',
    openerDivider: s.dividers === 'opener',
    verticalKnife: s.dividers === 'verticalKnife',
    heightSensor: s.heightSensor === 'on',
    schumacher: s.knifeDrive === 'schumacher',
    transportDims,
  };
}
