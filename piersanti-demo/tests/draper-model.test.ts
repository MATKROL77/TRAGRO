/**
 * Modelo 3D del draper DF2100 (sin WebGL): se construye para los 6 anchos × combinaciones de opciones,
 * se cuentan triángulos y llamadas de dibujo, la caja es finita y dispose() libera todas las geometrías.
 */
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { Configuration } from '../src/domain/types';
import type { MaterialSet } from '../src/three/materials';
import { DraperModel, DRAPER_COUPLING } from '../src/machines/draper/DraperModel';
import { WIDTH_IDS, DDIM } from '../src/machines/draper/layout';
import { setDetail } from '../src/machines/seeder/parts';

// la biblioteca GLB lee window al importarse: en Node se reemplaza (el draper es 100 % procedural)
vi.mock('../src/three/glb/library', () => ({ getParts: () => null, lodFor: () => null, partMesh: () => null }));

// materiales de prueba (en Node no hay canvas para las texturas de getMaterials)
const mats = new Proxy({} as Record<string, THREE.Material>, {
  get(t, k: string) {
    t[k] ??= new THREE.MeshStandardMaterial({ name: k });
    return t[k];
  },
}) as unknown as MaterialSet;

const cfgOf = (model: string, selections: Record<string, string> = {}): Configuration => ({
  family: 'draper',
  model,
  rows: 0,
  spacingCm: 0,
  selections,
  colors: { main: '#9A9E9F', accent: '#F2C230', mainRal: '', accentRal: '' },
  text: '',
});

function build(cfg: Configuration, detail = 1) {
  setDetail(detail);
  try {
    return new DraperModel(cfg, mats);
  } finally {
    setDetail(1);
  }
}

/** triángulos y llamadas de dibujo de lo visible (instancias multiplican) */
function stats(m: DraperModel) {
  let tris = 0;
  let calls = 0;
  m.root.updateMatrixWorld(true);
  m.root.traverseVisible((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry;
    const n = g.index ? g.index.count / 3 : g.getAttribute('position').count / 3;
    const inst = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).count : 1;
    tris += n * inst;
    calls++;
  });
  return { tris, calls };
}

/** caja de lo visible (Box3.setFromObject también cuenta lo oculto) */
function visibleBox(root: THREE.Object3D) {
  const box = new THREE.Box3();
  const tmp = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const im = mesh as THREE.InstancedMesh;
    if (im.isInstancedMesh) {
      im.computeBoundingBox();
      tmp.copy(im.boundingBox!).applyMatrix4(im.matrixWorld);
    } else {
      mesh.geometry.computeBoundingBox();
      tmp.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
    }
    box.union(tmp);
  });
  return box;
}

const OPTION_SETS: Record<string, string>[] = [
  {},
  { gaugeWheels: 'on', reel: 'cam', crossAuger: 'on', dividers: 'opener', heightSensor: 'on', knifeDrive: 'schumacher' },
  { reel: 'camSteel', dividers: 'verticalKnife' },
];

describe('draper DF2100 · modelo 3D', () => {
  for (const id of WIDTH_IDS)
    for (const sel of OPTION_SETS) {
      it(`${id} ${JSON.stringify(sel)}: construye, presupuesto, caja finita, dispose limpio`, () => {
        const m = build(cfgOf(id, sel));
        const hi = stats(m);
        expect(hi.tris).toBeLessThanOrEqual(600_000);
        expect(hi.calls).toBeLessThanOrEqual(60);
        for (const t of [false, true]) {
          const b = m.box(t);
          for (const v of [b.min, b.max]) for (const c of v.toArray()) expect(Number.isFinite(c)).toBe(true);
          expect(b.max.x - b.min.x).toBeGreaterThan(2);
        }
        // la geometría dibujada entra en la caja de trabajo (con tolerancia)
        const drawn = visibleBox(m.root);
        const wb = m.box(false).expandByScalar(0.15);
        expect(wb.containsBox(drawn), `trabajo ${drawn.min.toArray()} ${drawn.max.toArray()} vs ${wb.min.toArray()} ${wb.max.toArray()}`).toBe(true);
        // transporte: el cabezal sobre su carro entra en las cotas de transporte
        m.applyPose(1, true);
        m.root.updateMatrixWorld(true);
        const tb = m.box(true).expandByScalar(0.15);
        const tDrawn = visibleBox(m.root);
        expect(tb.containsBox(tDrawn), `transporte ${tDrawn.min.toArray()} ${tDrawn.max.toArray()} vs ${tb.min.toArray()} ${tb.max.toArray()}`).toBe(true);
        expect(stats(m).calls, 'llamadas en transporte').toBeLessThanOrEqual(60);
        const hitch = m.getHitch(new THREE.Vector3());
        expect(hitch.z).toBeGreaterThan(tb.max.z - 0.5);
        m.applyPose(0, true);
        // animación: devuelve true mientras se mueve y no rompe nada
        m.setWorking(true, 1);
        m.setCropFlow(true);
        let moved = false;
        for (let i = 0; i < 10; i++) moved = m.update(1 / 30, 0, 0) || moved;
        expect(moved).toBe(true);
        // dispose: todas las geometrías del árbol reciben 'dispose'
        const geos = new Set<THREE.BufferGeometry>();
        m.root.traverse((o) => {
          const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
          if (g) geos.add(g);
        });
        const freed = new Set<THREE.BufferGeometry>();
        for (const g of geos) g.addEventListener('dispose', () => freed.add(g));
        m.dispose();
        expect(freed.size).toBe(geos.size);
      });
    }

  it('presupuesto en calidad baja (≤ 150 mil triángulos) en el ancho mayor con todo', () => {
    const m = build(cfgOf('df2145', OPTION_SETS[1]), 0.4);
    expect(stats(m).tris).toBeLessThanOrEqual(150_000);
    m.dispose();
  });

  it('presupuesto de calidad baja de la app: 45 pies, todas las opciones, flujo de cultivo, detalle 0,4 ≤ 65 mil', () => {
    const m = build(cfgOf('df2145', OPTION_SETS[1]), 0.4);
    m.setCropFlow(true);
    const s = stats(m);
    console.log(`detalle 0,4 con flujo, 45 pies y todas las opciones: ${s.tris} triángulos`);
    expect(s.tris).toBeLessThanOrEqual(65_000);
    expect(s.calls).toBeLessThanOrEqual(60);
    m.dispose();
  });

  it('ruedas de apoyo plegadas: el pulmón sigue unido a la ménsula y al brazo', () => {
    const m = build(cfgOf('df2145', { gaugeWheels: 'on' }));
    for (const t of [0, 1]) {
      m.applyPose(t, true);
      m.root.updateMatrixWorld(true);
      let bags: THREE.InstancedMesh | null = null;
      m.root.traverse((o) => {
        const im = o as THREE.InstancedMesh;
        if (im.isInstancedMesh && (im.material as THREE.Material).name === 'drAirbag') bags = im;
      });
      expect(bags).toBeTruthy();
      const im = bags! as THREE.InstancedMesh;
      const mx = new THREE.Matrix4();
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, mx);
        // el extremo superior (y local = 1) queda en la ménsula fija, en coordenadas del cabezal
        const top = new THREE.Vector3(0, 1, 0).applyMatrix4(mx);
        expect(top.z).toBeCloseTo(-0.3, 3);
        expect(top.y).toBeGreaterThan(0.8);
      }
    }
    m.dispose();
  });

  it('anclas de cámara y puntos de interés, y cara de acople', () => {
    const m = build(cfgOf('df2140'));
    for (const k of ['cam-overview', 'cam-front', 'cam-coupling', 'cam-belts', 'cam-reel', 'hs-reel', 'hs-belts', 'hs-cutter', 'hs-coupling', 'hs-auger', 'hs-wheels', 'hs-divider', 'hitch'])
      expect(m.anchors[k], k).toBeTruthy();
    expect(DRAPER_COUPLING.faceZ).toBe(0);
    expect(DRAPER_COUPLING.y).toBeCloseTo(0.24 + DDIM.throatHeight / 2, 5);
    m.dispose();
  });

  it('informe: triángulos y llamadas por calidad', () => {
    const rows: string[] = [];
    for (const d of [0.4, 0.7, 1])
      for (const id of ['df2130', 'df2145'] as const) {
        const m = build(cfgOf(id, OPTION_SETS[1]), d);
        const s = stats(m);
        rows.push(`detalle ${d} ${id}: ${s.tris} triángulos, ${s.calls} llamadas`);
        m.dispose();
      }
    console.log(rows.join('\n'));
  });
});
