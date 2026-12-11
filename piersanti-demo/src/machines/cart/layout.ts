/**
 * Layout paramétrico de la tolva autodescargable (puro). Metros; X lateral, Y arriba, Z adelante (lanza).
 * z = 0 en el centro del tren de rodado.
 */
import type { Configuration } from '../../domain/types';
import { attrOf } from '../../domain/catalog';

export const CDIM = { grainDensity: 0.75, wheelR: 0.95, tireW: 0.6, baseY: 1.25 };

type P3 = [number, number, number];

export interface CartLayout {
  capacity: number;
  volume: number;
  hopper: { w: number; h: number; l: number; z: number; y: number };
  axles: 1 | 2;
  dual: boolean;
  track: number;
  auger: { inch: number; tpm: number; len: number; h: number; x: number; z: number; r: number };
  /** sinfín: base (adentro de la tolva), bisagra, boca desplegada y punta plegada (sobre el costado izquierdo) */
  augerPts: { base: P3; hinge: P3; spout: P3; folded: P3; upper: number; reach: number };
  scale: boolean;
  tarp: boolean;
  hitchZ: number;
  rearZ: number;
  transportDims: { width: number; height: number; length: number };
}

export function cartLayout(cfg: Configuration): CartLayout {
  const capacity = attrOf(cfg, 'cartCapacity', 't') || 20;
  const volume = capacity / CDIM.grainDensity;
  const k = (capacity - 14) / 22;
  const w = 2.55 + 0.75 * k;
  const h = 2.0 + 0.6 * k;
  // tolva en V: volumen ≈ 0,62 · ancho · alto · largo
  const l = volume / (0.62 * w * h);
  const axles = cfg.selections.cartAxle === 'tandem' ? 2 : 1;
  const dual = cfg.selections.cartTires === 'dual';
  const track = w - 0.15;
  const tireOut = dual ? CDIM.tireW * 2 + 0.08 : CDIM.tireW;
  const auger = {
    inch: attrOf(cfg, 'cartAuger', 'in') || 16,
    tpm: attrOf(cfg, 'cartAuger', 'tpm') || 5.5,
    len: attrOf(cfg, 'cartAuger', 'len') || 8,
    h: attrOf(cfg, 'cartAuger', 'h') || 4.5,
    x: -w / 2 + 0.38,
    z: l / 2 - 0.42,
    r: 0,
  };
  auger.r = (auger.inch * 0.0254) / 2;
  // sinfín: tramo inferior en la esquina delantera izquierda, tramo superior plegable
  const top = CDIM.baseY + h;
  const base: P3 = [-w / 2 + 0.36, CDIM.baseY + 0.15, l / 2 - 0.45];
  const hinge: P3 = [-w / 2 - 0.1, top + 0.4, l / 2 - 0.3];
  const lower = Math.hypot(hinge[0] - base[0], hinge[1] - base[1], hinge[2] - base[2]);
  const upper = Math.max(2.5, auger.len - lower);
  // desplegado: hacia afuera (izquierda) y un poco adelante, con la boca a la altura de descarga
  const dy = auger.h - hinge[1];
  const dz = 0.55;
  const dx = Math.sqrt(Math.max(0.5, upper * upper - dy * dy - dz * dz));
  const spout: P3 = [hinge[0] - dx, auger.h, hinge[2] + dz];
  // plegado: hacia atrás, apoyado sobre el borde izquierdo de la tolva
  const folded: P3 = [hinge[0], hinge[1] - 0.2, hinge[2] - Math.sqrt(Math.max(0.5, upper * upper - 0.04))];
  const reach = -w / 2 - spout[0];
  const hz = l / 2 + 0.05;
  const hitchZ = hz + 2.6;
  const rearZ = Math.min(-l / 2 - 0.3, folded[2] - 0.25);
  // ancho total: derecha (tolva o ruedas) + izquierda (tolva, ruedas o el sinfín plegado por fuera)
  const right = Math.max(w / 2 + 0.05, track / 2 + tireOut / 2);
  const left = Math.max(right, Math.abs(hinge[0]) + auger.inch * 0.0127 + 0.05);
  const width = right + left;
  const height = CDIM.baseY + h + 0.25;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return {
    capacity,
    volume,
    hopper: { w, h, l, z: 0, y: CDIM.baseY },
    axles,
    dual,
    track,
    auger,
    augerPts: { base, hinge, spout, folded, upper, reach },
    scale: cfg.selections.cartScale === 'on',
    tarp: cfg.selections.cartTarp === 'on',
    hitchZ,
    rearZ,
    transportDims: { width: r2(width), height: r2(height), length: r2(hitchZ - rearZ) },
  };
}
