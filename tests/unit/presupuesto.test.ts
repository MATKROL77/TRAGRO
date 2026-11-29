import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { applyChange, defaultConfig } from '@/core/rules';
import { buildTrailer } from '@/three/model';
import { buildTractor } from '@/three/parts/tractor';
import { bakeVertexAO } from '@/three/kit/vertexAO';
import type { MaterialSet } from '@/three/materials';

const mat = new THREE.MeshBasicMaterial();
const mats = new Proxy({}, { get: () => mat }) as unknown as MaterialSet;

/** Triángulos de las mallas fusionadas + instancias (ruedas, tuercas...). */
function triangles(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry;
    const t = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    n += t * ((m as unknown as THREE.InstancedMesh).isInstancedMesh ? (m as unknown as THREE.InstancedMesh).count : 1);
  });
  return n;
}

function siderCompleto() {
  let c = applyChange(applyChange(defaultConfig('furgon'), 'variante', 'sider').config, 'parantes', 'corredizos').config;
  for (const [k, v] of [['tablillas', 'aluminio'], ['techo', 'corredizo'], ['cajon', 2], ['portaauxilio', 1], ['tanqueAgua', true], ['lucesLed', true], ['faldones', true], ['ejes', 'tridem']] as const) c = applyChange(c, k, v).config;
  return c;
}

const TRACTOR = { kingpinX: 5.5, kingpinY: 1.25, trailerFrontX: 6.5, serviceY: 1.4, axles: '6x2', frontLength: 4.5, aluminium: false } as never;

describe('presupuesto de triángulos (docs/model-spec.md)', () => {
  it('estudio con el equipo más complejo y el tractor: ≤ 400 k', () => {
    const semi = triangles(buildTrailer(siderCompleto(), mats).root);
    const tractor = triangles(buildTractor(TRACTOR, mats).root);
    expect(semi + tractor).toBeLessThan(400_000);
  });
  it('tractor: ≤ 120 k', () => {
    expect(triangles(buildTractor(TRACTOR, mats).root)).toBeLessThan(120_000);
  });
});

describe('oclusión ambiental por vértice', () => {
  it('oscurece los bajos y deja libre el techo', () => {
    const m = buildTrailer(defaultConfig('furgon'), mats);
    const ao = bakeVertexAO(m.root, m.buckets, { rays: 6 });
    const roof = ao.get('sprung|roof');
    const chassis = ao.get('sprung|chassisPaint');
    expect(roof && chassis).toBeTruthy();
    const mean = (a: Float32Array) => a.reduce((s, v) => s + v, 0) / a.length;
    expect(mean(roof!)).toBeLessThan(mean(chassis!));
  }, 60000);
});
