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
  // Plataforma elevadora con su mecanismo (brazos, cilindros, topes, carro y rieles, botonera con
  // cable espiralado, control remoto) en su versión más pesada (2.500 kg): ≤ 15 k. No cuenta la
  // carga de demostración (operario, transpallet, pallet y tambores), que solo está en "Ver en acción".
  it('plataforma elevadora con su mecanismo: ≤ 15 k', () => {
    const sinPuertasNiDemo = (o: THREE.Object3D) => {
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (/^door[LR]$|^liftCargo$/.test(p.name)) return true;
      return false;
    };
    const tri = (root: THREE.Object3D) => {
      let n = 0;
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || sinPuertasNiDemo(o)) return;
        const g = m.geometry;
        n += ((g.index ? g.index.count : g.getAttribute('position').count) / 3) * ((m as unknown as THREE.InstancedMesh).isInstancedMesh ? (m as unknown as THREE.InstancedMesh).count : 1);
      });
      return n;
    };
    const sider = applyChange(defaultConfig('furgon'), 'variante', 'sider').config;
    for (const base of [defaultConfig('furgon'), sider, defaultConfig('plataforma')]) {
      const t0 = tri(buildTrailer(base, mats).root);
      for (const k of ['rebatible', 'retractil']) {
        let c = applyChange(base, 'plataformaElevadora', k).config;
        c = applyChange(applyChange(c, 'capElevadora', '2500').config, 'mandoElevadora', 'remoto').config;
        expect(tri(buildTrailer(c, mats).root) - t0, `${base.tipo} ${base.sel.variante ?? ''} ${k}`).toBeLessThanOrEqual(15_000);
      }
    }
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
