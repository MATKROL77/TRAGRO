import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WheatField, triBudget, type WheatParams } from '../src/three/wheatField';

const base: WheatParams = { cutWidth: 13.64, cutZ: 2.6, extraLeft: 8, extraRight: 10, density: 1, crop: 'wheat' };

function meshes(f: WheatField) {
  return f.group.children.filter((o): o is THREE.Mesh => (o as THREE.Mesh).isMesh);
}

/** Triángulos dibujados contados desde las geometrías (independiente de stats()). */
function countTris(f: WheatField) {
  let t = 0;
  for (const m of meshes(f)) {
    const g = m.geometry as THREE.InstancedBufferGeometry;
    const per = g.index ? g.index.count / 3 : g.getAttribute('position').count / 3;
    t += per * (g.isInstancedBufferGeometry ? g.instanceCount : 1);
  }
  return t;
}

describe('WheatField', () => {
  it('respeta el presupuesto con densidad 1 (≤ 120 mil triángulos, ≤ 6 llamadas)', () => {
    for (const cutWidth of [9.07, 11.35, 13.64]) {
      const f = new WheatField({ ...base, cutWidth });
      const tris = countTris(f);
      expect(tris).toBe(f.stats().triangles);
      expect(tris).toBeLessThanOrEqual(120000);
      expect(tris).toBeGreaterThan(60000);
      expect(meshes(f).length).toBeLessThanOrEqual(6);
      f.dispose();
    }
  });

  it('respeta el presupuesto con densidad 0,5 (≤ 40 mil triángulos)', () => {
    for (const crop of ['wheat', 'soy'] as const) {
      const f = new WheatField({ ...base, density: 0.5, crop });
      expect(countTris(f)).toBeLessThanOrEqual(40000);
      expect(countTris(f)).toBeGreaterThan(20000);
      expect(f.stats().drawCalls).toBeLessThanOrEqual(6);
      f.dispose();
    }
    expect(triBudget(0.5)).toBeLessThanOrEqual(40000);
    expect(triBudget(1)).toBe(120000);
  });

  it('con lote extra grande sigue dentro del presupuesto (se ralean las matas)', () => {
    const f = new WheatField({ ...base, extraLeft: 40, extraRight: 40 });
    expect(countTris(f)).toBeLessThanOrEqual(120000);
    f.dispose();
  });

  it('update() con distancias crecientes no crea geometría ni atributos nuevos', () => {
    const f = new WheatField(base);
    const before = meshes(f).map((m) => [m.geometry, ...Object.values(m.geometry.attributes).map((a) => (a as THREE.BufferAttribute).array)]);
    const mats = meshes(f).map((m) => m.material);
    let changed = 0;
    for (let d = 0; d < 20000; d += 0.37) if (f.update(d)) changed++;
    expect(changed).toBeGreaterThan(1000);
    // la misma distancia dos veces: nada que hacer
    expect(f.update(5)).toBe(true);
    expect(f.update(5)).toBe(false);
    const after = meshes(f).map((m) => [m.geometry, ...Object.values(m.geometry.attributes).map((a) => (a as THREE.BufferAttribute).array)]);
    expect(after.length).toBe(before.length);
    after.forEach((row, i) => row.forEach((x, j) => expect(x).toBe(before[i][j])));
    meshes(f).forEach((m, i) => expect(m.material).toBe(mats[i]));
    f.dispose();
  });

  it('setParams con los mismos valores no reconstruye; cambiar el ancho sí', () => {
    const f = new WheatField(base);
    const g0 = meshes(f).map((m) => m.geometry);
    f.setParams({ ...base });
    meshes(f).forEach((m, i) => expect(m.geometry).toBe(g0[i]));
    // sólo cultivo: cambian uniformes y texturas, no la geometría
    f.setParams({ ...base, crop: 'soy' });
    meshes(f).forEach((m, i) => expect(m.geometry).toBe(g0[i]));
    f.setParams({ ...base, cutWidth: 9.07 });
    expect(meshes(f).some((m, i) => m.geometry !== g0[i])).toBe(true);
    f.dispose();
  });

  it('dispose() libera geometrías, materiales y texturas y vacía el grupo', () => {
    const f = new WheatField(base);
    f.setParams({ ...base, crop: 'soy' });
    f.setParams({ ...base, density: 0.5 });
    const disposed = new Set<unknown>();
    const watch = (o: THREE.EventDispatcher<{ dispose: object }>) => o.addEventListener('dispose', () => disposed.add(o));
    const geos = meshes(f).map((m) => m.geometry);
    const mats = meshes(f).map((m) => m.material as THREE.Material);
    geos.forEach(watch);
    mats.forEach(watch);
    // las texturas viven en los uniformes compartidos por los cuatro materiales
    const texs = new Set<THREE.Texture>();
    const u = (f as unknown as { u: Record<string, THREE.IUniform> }).u;
    for (const k of ['uTex', 'uTop', 'uStraw']) texs.add(u[k].value as THREE.Texture);
    texs.forEach(watch);
    f.dispose();
    geos.forEach((g) => expect(disposed.has(g)).toBe(true));
    mats.forEach((m) => expect(disposed.has(m)).toBe(true));
    texs.forEach((t) => expect(disposed.has(t)).toBe(true));
    expect(f.group.children.length).toBe(0);
  });
});
