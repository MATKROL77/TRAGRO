// Horizonte del campo: árboles deterministas, lejos de la máquina y dentro del campo.
import { describe, expect, it } from 'vitest';
import raw from '../src/config/kobzarenko-config.json';
import type { KzConfig } from '../src/config/types';
import { horizonLayout } from '../src/three/build-field';
import tiers from '../src/three/media-tiers.json';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const cfg = raw as unknown as KzConfig;
const F = cfg.visual_details.field;

describe('entorno', () => {
  it('el horizonte es determinista', () => {
    expect(horizonLayout(cfg)).toEqual(horizonLayout(cfg));
  });

  it('los árboles quedan entre la distancia mínima y el borde del campo', () => {
    const trees = horizonLayout(cfg);
    expect(trees.length).toBeGreaterThan(F.tree_count * 0.5);
    expect(trees.length).toBeLessThanOrEqual(F.tree_count);
    for (const t of trees) {
      const d = Math.hypot(t.x, t.z);
      expect(d).toBeGreaterThanOrEqual(F.tree_min);
      expect(d).toBeLessThan(F.radius);
      expect(t.h).toBeGreaterThan(2);
      expect(t.h).toBeLessThan(20);
    }
  });

  it('los medios de cada tier existen en public/ y no quedan referencias a medios borrados', () => {
    for (const tier of ['low', 'medium', 'high'] as const) {
      expect(tiers[tier].length).toBeGreaterThan(0);
      for (const f of tiers[tier]) {
        expect(existsSync(resolve(__dirname, '../public', `.${f}`)), f).toBe(true);
        expect(f).not.toMatch(/\.(glb|ktx2|wasm)$/);
      }
    }
  });
});
