import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { roadTyreGeometry, spinWheels, tyreGeometry, tyrePair, wheelPair } from '../src/three/build-wheels';

/** Rueda instanciada como las arma el kit: pose de reposo y radio de rodadura en userData.wheel. */
function wheels(base: Matrix4[], r: number): InstancedMesh {
  const im = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), base.length);
  base.forEach((m, i) => im.setMatrixAt(i, m));
  im.userData.wheel = { r, base: base.map((m) => m.clone()), angle: 0 };
  return im;
}
const at = (im: InstancedMesh, i: number) => { const m = new Matrix4(); im.getMatrixAt(i, m); return m; };
/** A dónde va, en el mundo, el punto más alto de la rueda (relativo al eje). */
const top = (im: InstancedMesh, i: number, base: Matrix4) => {
  const local = new Vector3(0, 1, 0).transformDirection(base.clone().invert());
  return local.transformDirection(at(im, i));
};

describe('giro de las ruedas', () => {
  it('sin avance no toca nada', () => {
    const base = wheelPair(1, 0.6, 1.1), im = wheels(base, 0.6), root = new Group().add(im);
    const v = im.instanceMatrix.version;
    spinWheels(root, 0);
    expect(im.instanceMatrix.version).toBe(v);
    // (la matriz de instancia se guarda en 32 bits)
    at(im, 0).elements.forEach((e, k) => expect(e).toBeCloseTo(base[0].elements[k], 5));
  });

  it('avanzar un cuarto de vuelta lleva el punto alto hacia adelante, de los dos lados y con ruedas espejadas', () => {
    for (const pair of [wheelPair, tyrePair]) {
      const r = 0.6, base = pair(1, r, 1.1), im = wheels(base, r), root = new Group().add(im);
      spinWheels(root, (r * Math.PI) / 2);
      for (let i = 0; i < base.length; i++) {
        const t = top(im, i, base[i]);
        expect(t.x).toBeCloseTo(1, 5);
        expect(t.y).toBeCloseTo(0, 5);
        // el eje no se mueve
        expect(new Vector3().setFromMatrixPosition(at(im, i)).distanceTo(new Vector3().setFromMatrixPosition(base[i]))).toBeLessThan(1e-5);
      }
    }
  });

  it('el ángulo depende del radio y retroceder deshace el avance', () => {
    const big = wheels(wheelPair(0, 1, 1), 1), small = wheels(wheelPair(2, 0.5, 1), 0.5), root = new Group().add(big, small);
    spinWheels(root, Math.PI / 2);
    expect(top(big, 0, wheelPair(0, 1, 1)[0]).x).toBeCloseTo(1, 5);
    expect(top(small, 0, wheelPair(2, 0.5, 1)[0]).y).toBeCloseTo(-1, 5);
    spinWheels(root, -Math.PI / 2);
    expect(top(big, 0, wheelPair(0, 1, 1)[0]).y).toBeCloseTo(1, 5);
    expect(top(small, 0, wheelPair(2, 0.5, 1)[0]).y).toBeCloseTo(1, 5);
  });

  it('ruedas con dirección: giran sobre su propio eje', () => {
    const base = wheelPair(0, 0.6, 1.1, 0.2), im = wheels(base, 0.6), root = new Group().add(im);
    spinWheels(root, 0.6 * Math.PI);
    for (let i = 0; i < 2; i++) expect(top(im, i, base[i]).y).toBeCloseTo(-1, 5);
  });
});

describe('cubierta de ruta del camión', () => {
  it('respeta el radio y el ancho, y no lleva los tacos de la cubierta agrícola', () => {
    const r = 0.52, w = 0.3, g = roadTyreGeometry(r, w, r * 0.56, 18);
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    expect(bb.max.x).toBeGreaterThan(r - 0.02);
    expect(bb.max.x).toBeLessThanOrEqual(r + 1e-6);
    expect(bb.max.z).toBeLessThanOrEqual(w / 2 + 0.012);
    expect(bb.min.z).toBeCloseTo(-bb.max.z, 5);
    // banda con surcos: hay puntos de la banda hundidos respecto del radio exterior
    const pos = g.attributes.position;
    let grooves = 0;
    for (let i = 0; i < pos.count; i++) {
      const rr = Math.hypot(pos.getX(i), pos.getY(i));
      if (Math.abs(pos.getZ(i)) < w * 0.35 && rr < r - 0.012 && rr > r - 0.022) grooves++;
    }
    expect(grooves).toBeGreaterThan(18 * 4);
    expect(g).not.toBe(tyreGeometry(r, w, r * 0.56, 18));
  });
});
