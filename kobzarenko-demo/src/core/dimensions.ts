// Medidas totales del remolque: el dato publicado del modelo base y el valor estimado del armado elegido.
// Única fuente para Summary, Copy, comparador, PDF, Technical data y las cotas del 3D: el mismo número y la
// misma marca "(est.)" en todos lados.
import type { KzConfig, Selection } from '../config/types';
import { modelOf } from './rules';
import { len, t } from './text';

export interface TrailerDims {
  /** Ficha publicada del modelo base (caja y cubiertas de serie). */
  published: { l: number; w: number; h: number };
  /** Armado elegido (m). Igual a lo publicado salvo lo que cambian los suplementos y las cubiertas. */
  l: number;
  w: number;
  h: number;
  /** El ancho o el alto del armado ya no es el dato publicado: es una estimación. */
  wEstimated: boolean;
  hEstimated: boolean;
  /** Alguna medida del armado es estimada (lleva "(est.)"). */
  estimated: boolean;
}

const mm = (v: number) => Math.round(v * 1000) / 1000;

/**
 * Largo × ancho × alto. Supuestos (SUPUESTOS.md): los suplementos suman su altura publicada; con una cubierta
 * distinta de la de serie el remolque sube la diferencia completa de diámetro y el ancho crece con el ancho de
 * la cubierta (igual que el dibujo 3D). El largo es siempre el publicado.
 */
export function trailerDimensions(cfg: KzConfig, sel: Selection): TrailerDims {
  const m = modelOf(cfg, sel);
  const std = cfg.shared.tyres[String(cfg.defaults.tyres)];
  const ty = cfg.shared.tyres[String(sel.tyres)] ?? std;
  const ext = sel.extensions === true ? cfg.shared.extensions_height_m.value : 0;
  const h = mm(m.height_m + (ty.diameter_m - std.diameter_m) + ext);
  const w = mm(Math.max(m.width_m, m.width_m - std.width_m + ty.width_m));
  const wEstimated = w !== mm(m.width_m), hEstimated = h !== mm(m.height_m);
  return { published: { l: m.length_m, w: m.width_m, h: m.height_m }, l: m.length_m, w, h, wEstimated, hEstimated, estimated: wEstimated || hEstimated };
}

/** "11.6 × 2.7 × 3.95 m" y, si el armado cambia alguna medida publicada, " (est.)". */
export function dimensionsText(cfg: KzConfig, d: TrailerDims): string {
  return t(cfg, 'summary.dimensions_format', { l: len(cfg, d.l), w: len(cfg, d.w), h: len(cfg, d.h) }) + (d.estimated ? ` ${t(cfg, 'view.dimension_estimated_suffix')}` : '');
}
