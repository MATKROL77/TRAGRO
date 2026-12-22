// Tren rodante: cubiertas y llantas (torneadas e instanciadas), ejes, ballestas con barras de reacción o
// suspensión hidráulica, y la timonería de los ejes direccionales.
import { BoxGeometry, CylinderGeometry, SphereGeometry, type BufferGeometry, type Matrix4 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { KzConfig } from '../config/types';
import { latheZ, mat4, type Kit } from './kit';
import type { MatKey } from './materials';
import type { Plan } from './plan';

/**
 * Cubierta: perfil torneado con hombros redondeados. 13 puntos: los 4 primeros y los 4 últimos son los flancos y
 * los 5 del medio la banda de rodadura (v entre 1/3 y 2/3: ahí dibuja treadTexture). `lugs` agrega tacos en espiga.
 */
export function tyreGeometry(r: number, w: number, rim: number, segs: number, lugs = 0): BufferGeometry {
  const h = r - rim, sh = Math.min(0.045, h * 0.2);
  const side = (s: number): [number, number][] => [[rim, s * w * 0.4], [rim + h * 0.3, s * w * 0.5], [rim + h * 0.68, s * w * 0.5], [r - sh, s * w * 0.46]];
  const tread: [number, number][] = [-0.4, -0.2, 0, 0.2, 0.4].map((k) => [r, k * w]);
  const g = latheZ([...side(-1), ...tread, ...side(1).reverse()], segs);
  if (!lugs) return g;
  const parts = [g.toNonIndexed()];
  const lugH = 0.045, lugL = w * 0.56;
  for (let i = 0; i < lugs; i++) for (const s of [-1, 1]) {
    const a = ((i + (s > 0 ? 0.5 : 0)) / lugs) * Math.PI * 2;
    const b = new BoxGeometry(0.085, lugH, lugL).toNonIndexed();
    // taco inclinado (espiga), apoyado sobre la banda y llevado a su ángulo alrededor del eje Z
    b.applyMatrix4(mat4(0, r + lugH / 2 - 0.006, s * w * 0.2, 0, s * 0.5, 0));
    b.applyMatrix4(mat4(0, 0, 0, 0, 0, a));
    // los tacos no llevan dibujo: UV en un punto liso de la banda
    const uv = b.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, 0.02, 0.5);
    parts.push(b);
  }
  const merged = mergeGeometries(parts, false)!;
  for (const q of parts) q.dispose();
  g.dispose();
  return merged;
}

/** Llanta: disco embutido con cubo y bulones, y el aro. La cara de afuera mira a +Z. */
export function rimGeometry(rim: number, w: number, segs: number, bolts = 10): BufferGeometry {
  const hub = Math.min(0.2, rim * 0.62);
  const disc = latheZ([
    [0.001, w * 0.16], [hub * 0.5, w * 0.16], [hub * 0.56, w * 0.11], [hub, w * 0.1], [rim * 0.74, w * 0.02], [rim * 0.9, w * 0.2],
    [rim * 0.99, w * 0.37], [rim * 1.04, w * 0.4], [rim * 1.04, w * 0.42], [rim * 0.97, w * 0.4], [rim * 0.97, -w * 0.4], [rim * 1.04, -w * 0.42],
  ], segs).toNonIndexed();
  const parts = [disc];
  for (let i = 0; i < bolts; i++) {
    const a = (i / bolts) * Math.PI * 2, br = hub * 0.8;
    const b = new CylinderGeometry(0.016, 0.016, 0.03, 6).rotateX(Math.PI / 2).translate(Math.cos(a) * br, Math.sin(a) * br, w * 0.115).toNonIndexed();
    parts.push(b);
  }
  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  return merged;
}

/** Matrices de un par de ruedas (izquierda y derecha) con su giro de dirección. */
export function wheelPair(x: number, r: number, z: number, steer = 0): Matrix4[] {
  return [mat4(x, r, z, 0, steer, 0), mat4(x, r, -z, 0, Math.PI + steer, 0)];
}

export function buildRunning(kit: Kit, cfg: KzConfig, p: Plan): void {
  const V = cfg.visual_details, G = V.running, T = V.trailer;
  const { r, w, rim } = p.tyre;
  const wheels: Matrix4[] = [];
  for (const a of p.axles) wheels.push(...wheelPair(a.x, r, p.wheelZ, a.steer));
  kit.inst(tyreGeometry(r, w, rim, kit.segs), 'tyre', wheels, { name: 'wheels:tyre' });
  kit.inst(rimGeometry(rim, w, Math.max(12, kit.segs)), 'rim', wheels, { name: 'wheels:rim' });

  const sz = T.rail_z, beam = G.axle_beam;
  const seat = r + beam / 2;
  const springTop = seat + 0.02 + G.leaf_count * G.leaf_t;
  const dark: MatKey = 'frame';
  for (const a of p.axles) {
    // viga del eje, de masa a masa, y masas
    kit.box('steel', beam, beam, 2 * p.wheelZ - w * 0.5, a.x, r, 0, 0.012);
    for (const s of [-1, 1]) kit.cyl('steel', G.hub_d / 2, G.hub_d / 2, 0.16, a.x, r, s * (p.wheelZ - w * 0.32), 'z');
    for (const s of [-1, 1]) {
      const z = s * sz;
      if (p.hydraulic) {
        // brazo oscilante, cilindro hidráulico y acumulador
        const pivot: [number, number, number] = [a.x + 0.62, p.chassis.bottom - 0.14, z];
        kit.bar(dark, pivot, [a.x, r, z], 0.11);
        kit.box(dark, G.hanger_w, p.chassis.bottom - pivot[1] + 0.1, 0.14, pivot[0], (p.chassis.bottom + pivot[1]) / 2 - 0.05, z);
        const cx = a.x - 0.1, top = p.chassis.bottom + 0.04, mid = seat + 0.34;
        kit.cyl(dark, G.hyd_cyl_d / 2, G.hyd_cyl_d / 2, top - mid, cx, (top + mid) / 2, z);
        kit.cyl('chrome', G.hyd_cyl_d * 0.3, G.hyd_cyl_d * 0.3, mid - seat, cx, (mid + seat) / 2, z);
        kit.add(new SphereGeometry(0.1, 14, 10), 'steel', mat4(a.x + 0.3, p.chassis.bottom - 0.02, s * (sz - T.rail_w / 2 - 0.1)));
      } else {
        // paquete de ballestas (la hoja maestra arriba), abrazaderas, soportes y barra de reacción
        for (let k = 0; k < G.leaf_count; k++) kit.box(dark, G.spring_len * (1 - 0.13 * k), G.leaf_t * 0.9, G.leaf_w, a.x, springTop - (k + 0.5) * G.leaf_t, z);
        for (const dx of [-0.09, 0.09]) kit.box('steel', 0.022, springTop - r + beam / 2 + 0.03, G.leaf_w + 0.04, a.x + dx, (springTop + r - beam / 2) / 2, z);
        for (const e of [-1, 1]) {
          const hx = a.x + e * G.spring_len / 2;
          kit.box(dark, G.hanger_w, p.chassis.bottom - springTop + G.leaf_t * 2, 0.13, hx, (p.chassis.bottom + springTop) / 2 - G.leaf_t, z);
        }
        kit.tube('steel', [a.x + G.spring_len / 2, springTop - 0.1, s * (sz - 0.12)], [a.x + 0.06, r - 0.02, s * (sz - 0.12)], 0.022);
      }
    }
    if (a.steer) {
      // eje direccional: barra de acoplamiento, brazos y cilindro
      const d = a.x - 0.3, zz = p.wheelZ - w * 0.5 - 0.06;
      kit.tube('steel', [d, r - 0.02, -zz], [d, r - 0.02, zz], 0.022);
      for (const s of [-1, 1]) {
        kit.bar('steel', [a.x - 0.04, r - 0.02, s * zz], [d, r - 0.02, s * zz], 0.05);
        kit.cyl('steel', 0.05, 0.05, beam + 0.14, a.x, r, s * (p.wheelZ - w * 0.5 - 0.02));
      }
      kit.cyl(dark, 0.05, 0.05, 0.5, d - 0.09, r + 0.03, -0.25, 'z');
      kit.cyl('chrome', 0.022, 0.022, 0.55, d - 0.09, r + 0.03, 0.25, 'z');
      kit.bar('steel', [d - 0.09, r + 0.03, 0.5], [d, r - 0.02, 0.56], 0.03);
    }
  }
}
