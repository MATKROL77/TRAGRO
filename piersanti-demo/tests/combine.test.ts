import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { MaterialSet } from '../src/three/materials';
import { CombineModel, MASK_IDS, combineDims, type CombineSpec } from '../src/machines/draper/Combine';

/** Juego de materiales sin texturas (en node no hay canvas): alcanza para construir la geometría. */
function fakeMats(): MaterialSet {
  const std = () => new THREE.MeshStandardMaterial();
  const phys = () => new THREE.MeshPhysicalMaterial();
  return {
    paintMain: phys(),
    paintAccent: phys(),
    paintDark: phys(),
    steelDisc: std(),
    steel: std(),
    castIron: std(),
    chrome: std(),
    rubber: std(),
    tire: std(),
    hose: std(),
    seedHose: phys(),
    plastic: std(),
    galvanized: std(),
    rimGrey: std(),
    plate: std(),
    glass: Object.assign(phys(), { transparent: true }),
    lightRed: std(),
    lightAmber: std(),
    cable: std(),
    tractorBody: phys(),
    ghost: new THREE.MeshBasicMaterial(),
  };
}

const mats = fakeMats();
const spec = (cls: number, mask: CombineSpec['mask']): CombineSpec => ({ cls, feederWidth: 1.2 + (cls - 5) * 0.06, mask, paint: '#cfd2d4' });

/** z de la cara frontal del embocador: la cara de contacto del marco (máximo z de las mallas de la cara). */
function faceFrontZ(c: CombineModel): number {
  c.root.updateMatrixWorld(true);
  const face = c.root.getObjectByName('feeder-face');
  if (!face) throw new Error('sin grupo de la cara');
  // el marco de la cara termina 5 mm detrás del plano del grupo (frontExtrude hasta z = -0,005)
  const p = new THREE.Vector3(0, 0, 0).applyMatrix4(face.matrixWorld);
  return p.z;
}

function geometries(root: THREE.Object3D): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) out.push(m.geometry);
  });
  return out;
}

describe('cosechadora genérica', () => {
  for (let cls = 5; cls <= 10; cls++) {
    for (const mask of MASK_IDS) {
      it(`clase ${cls} · máscara ${mask}: construye, presupuesto, caja finita, cara en z = 0, libera`, () => {
        const c = new CombineModel(spec(cls, mask), mats);
        const s = c.stats();
        expect(s.triangles).toBeGreaterThan(20000);
        expect(s.triangles).toBeLessThanOrEqual(120000);
        expect(s.drawCalls).toBeLessThanOrEqual(40);
        const b = c.box();
        for (const v of [...b.min.toArray(), ...b.max.toArray()]) expect(Number.isFinite(v)).toBe(true);
        // la cosechadora ocupa z < 0; la máscara llega un poco a z > 0
        expect(b.max.z).toBeLessThan(0.6);
        expect(b.min.z).toBeLessThan(-8);
        expect(b.min.y).toBeGreaterThan(-0.05);
        expect(b.max.y).toBeLessThan(4.6);
        expect(Math.abs(faceFrontZ(c))).toBeLessThanOrEqual(0.01);
        // largo aproximado según la clase (supuesto: 8,5 m clase 5 → 9,5 m clase 9–10)
        const D = combineDims(spec(cls, mask));
        expect(-b.min.z).toBeGreaterThan(D.L - 0.4);
        expect(-b.min.z).toBeLessThan(D.L + 0.4);
        // dispose: libera todas las geometrías y vacía los grupos
        const geos = geometries(c.root).concat(geometries(c.mask));
        let disposed = 0;
        for (const g of geos) g.addEventListener('dispose', () => disposed++);
        c.dispose();
        expect(disposed).toBe(geos.length);
        expect(c.root.children.length).toBe(0);
        expect(c.mask.children.length).toBe(0);
      });
    }
  }

  it('la cara del embocador queda en z = 0 a cualquier altura de acople, centrada y a la altura pedida', () => {
    const c = new CombineModel(spec(8, 'cnh'), mats);
    for (const y of [0.35, 0.6, 0.78, 1.0, 1.3]) {
      c.setCouplingHeight(y);
      expect(Math.abs(faceFrontZ(c))).toBeLessThanOrEqual(0.01);
      expect(c.mask.position.y).toBeCloseTo(y, 2);
      expect(c.mask.position.x).toBe(0);
      expect(c.mask.position.z).toBe(0);
    }
    // más bajo = embocador más inclinado (nariz abajo)
    c.setCouplingHeight(0.4);
    const aLow = c.feederAngle;
    c.setCouplingHeight(1.2);
    expect(aLow).toBeGreaterThan(c.feederAngle);
    c.dispose();
  });

  it('la geometría crece con la clase', () => {
    const d5 = combineDims(spec(5, 'deere'));
    const d10 = combineDims(spec(10, 'deere'));
    expect(d5.L).toBeCloseTo(8.5, 1);
    expect(d10.L).toBeGreaterThan(9.4);
    expect(d5.Rf * 2).toBeCloseTo(1.8, 2);
    expect(d10.Rf * 2).toBeCloseTo(2.05, 2);
  });

  it('setMask cambia la máscara sin perder geometría ni dejar basura; update mueve las ruedas', () => {
    const c = new CombineModel(spec(7, 'deere'), mats);
    const before = c.mask.children.length;
    for (const id of MASK_IDS) {
      c.setMask(id);
      expect(c.spec.mask).toBe(id);
      expect(c.mask.children.length).toBeGreaterThan(0);
      expect(c.stats().drawCalls).toBeLessThanOrEqual(40);
    }
    expect(before).toBeGreaterThan(0);
    expect(c.anchors['cam-cab']).toBeDefined();
    expect(c.anchors['hs-feeder']).toBeDefined();
    expect(c.anchors['hs-mask']).toBeDefined();
    expect(c.anchors['hs-mask'].parent).toBe(c.mask);
    expect(c.update(0.016, 0, false)).toBe(false);
    expect(c.update(0.016, 1.5, false)).toBe(true);
    expect(c.update(0.016, 1.5, true)).toBe(true);
    c.dispose();
  });

  it('nivel de detalle bajo: menos triángulos', () => {
    const hi = new CombineModel(spec(7, 'agco'), mats, 1);
    const lo = new CombineModel(spec(7, 'agco'), mats, 0.4);
    expect(lo.stats().triangles).toBeLessThan(hi.stats().triangles * 0.8);
    hi.dispose();
    lo.dispose();
  });
});

describe('cosechadora en calidad baja', () => {
  for (const cls of [5, 10]) {
    it(`clase ${cls} con detalle 0,4: ≤ 30 mil triángulos y ≤ 40 llamadas`, () => {
      for (const mask of MASK_IDS) {
        const c = new CombineModel(spec(cls, mask), mats, 0.4);
        const s = c.stats();
        expect(s.triangles).toBeLessThanOrEqual(30000);
        expect(s.drawCalls).toBeLessThanOrEqual(40);
        c.setMask(mask === 'deere' ? 'nacional' : 'deere');
        expect(c.stats().triangles).toBeLessThanOrEqual(30000);
        c.dispose();
      }
    });
  }
});
