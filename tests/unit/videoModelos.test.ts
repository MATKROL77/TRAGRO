/** Video automático: los modelos intermedios se arman y la comparación encuentra la pieza agregada. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TYPE_IDS } from '@/core/catalog';
import { applyChange, defaultConfig } from '@/core/rules';
import type { Config } from '@/core/types';
import { between, planVideo } from '@/core/videoPlan';
import { buildTrailer } from '@/three/model';
import type { MaterialSet } from '@/three/materials';
import { diffModels, subGeometry } from '@/three/video/diff';
import { randomConfig } from './fixtures/configAlAzar';

const mat = new THREE.MeshBasicMaterial();
const mats = new Proxy({}, { get: () => mat }) as unknown as MaterialSet;
const REST = { accion: 0, lona: 0, susp: 0, elevado: 0, patas: 0, time: 0, dt: 0 };

function diffOf(a: Config, b: Config) {
  const A = buildTrailer(a, mats);
  const B = buildTrailer(b, mats);
  A.update(REST);
  B.update(REST);
  return { A, B, d: diffModels(A, B) };
}

describe('modelos del video', () => {
  it.each(TYPE_IDS)('%s: los modelos intermedios se pueden armar', async (tipo) => {
    const p = planVideo(randomConfig(tipo, 11 * 104729));
    for (const c of [p.base, ...p.steps.flatMap((s) => (s.grows ? [between(s, 0.37), s.to] : [s.to]))]) {
      const m = buildTrailer(c, mats);
      expect(m.stats.triangles).toBeGreaterThan(10000);
      m.dispose();
      await new Promise((r) => setTimeout(r));
    }
  }, 60000);

  it('un cajón agregado aparece como una pieza chica, en su lugar y en el costado', () => {
    const base = defaultConfig('tolva');
    const { B, d } = diffOf(base, applyChange(base, 'cajon', 1).config);
    expect(d.added).toHaveLength(1);
    expect(d.removed).toHaveLength(0);
    const c = d.box.getCenter(new THREE.Vector3());
    const a = B.anchors.cajon;
    expect(c.distanceTo(new THREE.Vector3(...a))).toBeLessThan(0.5);
    expect(d.box.getSize(new THREE.Vector3()).length()).toBeLessThan(1.2);
  });

  it('sacar algo de serie da piezas quitadas y ninguna agregada', () => {
    const base = defaultConfig('tolva');
    const { d } = diffOf(base, applyChange(base, 'matafuego', false).config);
    expect(d.added).toHaveLength(0);
    expect(d.removed).toHaveLength(1);
  });

  it('el mismo modelo no tiene diferencias y otra medida no se separa en piezas', () => {
    const base = defaultConfig('batea');
    expect(diffOf(base, base).d.ratio).toBe(0);
    const largo = diffOf(base, applyChange(base, 'largo', 10.5).config).d;
    expect(largo.ratio).toBeGreaterThan(0.5);
    expect(largo.added).toEqual([]);
  });

  it('subGeometry copia solo los triángulos pedidos', () => {
    const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    const s = subGeometry(g, [0, 5]);
    expect(s.getAttribute('position').count).toBe(6);
    expect(s.getAttribute('uv').count).toBe(6);
    expect(s.getAttribute('position').getX(3)).toBe(g.getAttribute('position').getX(15));
  });
});
