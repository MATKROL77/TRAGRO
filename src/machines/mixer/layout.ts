/**
 * Layout paramétrico del mixer forrajero (puro). Metros; X lateral, Y arriba, Z adelante (lanza).
 * z = 0 en el centro del eje.
 */
import type { Configuration } from '../../domain/types';
import { attrOf } from '../../domain/catalog';

export const MDIM = { baseY: 0.72, wheelR: 0.55 };

export interface MixerLayout {
  volume: number;
  vertical: boolean;
  augers: number;
  /** tinas (vertical): diámetro arriba/abajo, alto, z de cada una */
  tubs: { top: number; bottom: number; h: number; z: number }[];
  /** caja (horizontal) */
  box: { w: number; h: number; l: number };
  discharge: 'doorSide' | 'beltSide' | 'beltFront';
  knives: 'std' | 'bale';
  scale: boolean;
  length: number;
  hitchZ: number;
  rearZ: number;
  transportDims: { width: number; height: number; length: number };
}

export function mixerLayout(cfg: Configuration): MixerLayout {
  const volume = attrOf(cfg, 'mixVolume', 'm3') || 14;
  const vertical = attrOf(cfg, 'mixType', 'vertical') !== 0;
  const augers = vertical ? attrOf(cfg, 'mixType', 'augers') || 1 : 4;
  const tubs: MixerLayout['tubs'] = [];
  let body = 0;
  let width = 2.3;
  let height = 2.6;
  let box = { w: 0, h: 0, l: 0 };
  if (vertical) {
    // tina troncocónica: V = π/12 · h · (D² + D·d + d²), d = 0,75 D. El volumen nominal de catálogo incluye el
    // copete de carga y los suplementos: la tina geométrica es el nominal / 1,6
    const v = volume / augers / 1.6;
    const h = Math.min(2.7, 1.5 + v * 0.1);
    const r = 0.75;
    const D = Math.sqrt((12 * v) / (Math.PI * h * (1 + r + r * r)));
    const pitch = D * 0.86;
    body = pitch * (augers - 1) + D;
    for (let i = 0; i < augers; i++) tubs.push({ top: D, bottom: D * r, h, z: (i - (augers - 1) / 2) * pitch });
    width = D + 0.08;
    height = MDIM.baseY + h + 0.12;
  } else {
    const h = 1.35 + volume * 0.018;
    const w = 1.9 + volume * 0.012;
    const l = volume / (0.82 * w * h);
    box = { w, h, l };
    body = l;
    width = w + 0.2;
    height = MDIM.baseY + h + 0.25;
  }
  const discharge = (['doorSide', 'beltSide', 'beltFront'].includes(cfg.selections.mixDischarge) ? cfg.selections.mixDischarge : 'doorSide') as MixerLayout['discharge'];
  const beltOut = discharge === 'beltSide' ? 0.75 : 0;
  const hitchZ = body / 2 + 1.9 + (discharge === 'beltFront' ? 0.35 : 0);
  const rearZ = -body / 2 - 0.15;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return {
    volume,
    vertical,
    augers,
    tubs,
    box,
    discharge,
    knives: cfg.selections.mixKnives === 'bale' ? 'bale' : 'std',
    scale: cfg.selections.mixScale === 'on',
    length: body,
    hitchZ,
    rearZ,
    transportDims: { width: r2(Math.max(width, 2.2) + beltOut), height: r2(height), length: r2(hitchZ - rearZ) },
  };
}
