// Vehículo receptor de "See it in action": camión volcador genérico de tres ejes, sin marca ni librea reconocible.
// Hecho en código con medidas supuestas (cfg.visual_details.receiver). Dos mallas: la carrocería entera (color por
// vértice) y las ruedas instanciadas (giran mientras entra). Origen: centro de la caja, en el piso; +X hacia la cabina.
import { BoxGeometry, CylinderGeometry, InstancedMesh, Matrix4, Vector3, type Group } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { KzConfig } from '../config/types';
import { Batch, between, tint, trs } from './env-kit';
import type { EnvKey, EnvLib } from './env-materials';
import type { TierSettings } from './quality';

export interface ReceiverRig {
  root: Group;
  /** Gira las ruedas según lo recorrido (m). */
  roll(distance: number): void;
}

const GLASS = '#1a2329', LAMP = '#f1efe6', RED = '#a3160f', TANK = '#9aa0a3', TYRE = '#1b1b1b', RIM = '#b4b8ba';

export function buildReceiver(cfg: KzConfig, env: EnvLib, tier: TierSettings): ReceiverRig {
  const R = cfg.visual_details.receiver;
  const kit = new Batch<EnvKey>(env.m);
  const hx = R.body_len / 2, hw = R.width / 2, w = R.width;
  const add = (lx: number, ly: number, lz: number, x: number, y: number, z: number, color: string) => kit.add(tint(new BoxGeometry(lx, ly, lz), color), 'rv', trs(x, y, z));
  const cab0 = hx + R.cab_gap, cab1 = cab0 + R.cab_len, r = R.tyre_d / 2;
  const C = R.cab_color, B = R.body_color, D = R.dark_color;

  // chasis y falso chasis
  for (const s of [-1, 1]) add(cab1 - 0.5 + hx + 0.15, 0.26, 0.09, (cab1 - 0.5 - hx - 0.15) / 2, R.chassis_y - 0.13, s * 0.42, D);
  add(R.body_len - 0.3, R.body_floor_y - R.chassis_y - 0.08, 0.98, 0, (R.body_floor_y + R.chassis_y - 0.08) / 2, 0, D);
  add(0.1, 0.12, w - 0.2, -hx - 0.12, 0.62, 0, D);

  // caja volcadora abierta: piso, laterales con parantes, frente con visera y portón trasero
  const bh = R.body_top_y - R.body_floor_y, by = R.body_floor_y + bh / 2;
  add(R.body_len, 0.08, w, 0, R.body_floor_y - 0.04, 0, B);
  for (const s of [-1, 1]) {
    add(R.body_len, bh, R.wall, 0, by, s * (hw - R.wall / 2), B);
    add(R.body_len + 0.04, 0.1, 0.11, 0, R.body_top_y - 0.05, s * (hw - 0.03), B);
    add(R.body_len + 0.04, 0.12, 0.1, 0, R.body_floor_y + 0.02, s * (hw - 0.02), B);
    for (let x = -hx + 0.08; x <= hx - 0.05; x += (R.body_len - 0.16) / 6) add(0.08, bh - 0.1, 0.05, x, by, s * (hw + 0.015), B);
  }
  add(R.wall, bh + 0.28, w, hx - R.wall / 2, by + 0.14, 0, B);
  add(0.55, 0.05, w, hx + 0.25, R.body_top_y + 0.25, 0, B);
  add(R.wall, bh, w, -hx + R.wall / 2, by, 0, B);
  for (const y of [R.body_floor_y + bh * 0.3, R.body_floor_y + bh * 0.7]) add(0.05, 0.09, w - 0.1, -hx - 0.01, y, 0, B);

  // cabina frontal: cuerpo, vidrios, parrilla, paragolpes, luces, espejos y visera
  const cy0 = 0.95, split = 1.95, cl = R.cab_len, cx = (cab0 + cab1) / 2;
  add(cl, split - cy0, w - 0.06, cx, (cy0 + split) / 2, 0, C);
  add(cl - 0.14, R.cab_h - split, w - 0.12, cx - 0.07, (split + R.cab_h) / 2, 0, C);
  add(0.03, R.cab_h - split - 0.22, w - 0.42, cab1 - 0.135, (split + R.cab_h) / 2 - 0.02, 0, GLASS);
  for (const s of [-1, 1]) {
    add(cl * 0.5, R.cab_h - split - 0.3, 0.03, cx + cl * 0.14, (split + R.cab_h) / 2 - 0.04, s * (hw - 0.055), GLASS);
    add(0.06, 0.42, 0.2, cab1 - 0.02, split + 0.3, s * (hw + 0.14), D);
    kit.add(tint(new BoxGeometry(0.03, 1, 0.03), D), 'rv', between([cab1 - 0.1, split + 0.42, s * (hw - 0.05)], [cab1 - 0.02, split + 0.42, s * (hw + 0.14)]));
    add(0.05, 0.16, 0.34, cab1 + 0.03, 0.72, s * (hw - 0.3), LAMP);
    add(1.5, 0.1, 0.36, cab0 + 0.85, R.tyre_d + 0.1, s * (hw - 0.18), D);
    add(0.4, 0.3, 0.3, cab0 + 0.15, 0.62, s * (hw - 0.17), D);
  }
  add(0.03, 0.52, w - 0.9, cab1 + 0.005, 1.35, 0, D);
  add(0.16, 0.36, w, cab1 + 0.02, 0.68, 0, D);
  add(0.3, 0.06, w - 0.3, cab1 - 0.02, R.cab_h + 0.02, 0, D);

  // tanque, guardabarros del tándem y luces traseras
  kit.add(tint(new CylinderGeometry(0.3, 0.3, 1.1, 16).rotateZ(Math.PI / 2), TANK), 'rv', trs(hx - 1.6, 0.72, -(hw - 0.36)));
  const t1 = -hx + 1.15, t2 = t1 + 1.36;
  for (const s of [-1, 1]) {
    add(t2 - t1 + R.tyre_d + 0.3, 0.06, 0.66, (t1 + t2) / 2, R.tyre_d + 0.12, s * (hw - 0.33), D);
    add(0.06, 0.14, 0.3, -hx - 0.17, 0.95, s * (hw - 0.3), RED);
  }
  const root = kit.build('receiver', { cast: tier.shadows, receive: tier.shadows });

  // ruedas: cubierta + llanta en una sola geometría; las del tándem son duales (el doble de anchas)
  const seg = tier.tier === 'low' ? 16 : 24;
  const wheelGeom = mergeGeometries([
    tint(new CylinderGeometry(r, r, R.tyre_w, seg).rotateX(Math.PI / 2), TYRE),
    tint(new CylinderGeometry(r * 0.58, r * 0.58, R.tyre_w + 0.012, seg).rotateX(Math.PI / 2), RIM),
    tint(new CylinderGeometry(r * 0.2, r * 0.2, R.tyre_w + 0.06, 8).rotateX(Math.PI / 2), D),
  ])!;
  const spots: [number, number, number][] = [];
  for (const s of [-1, 1]) {
    spots.push([cab0 + 0.85, s * (hw - R.tyre_w / 2 - 0.02), 1]);
    for (const x of [t1, t2]) spots.push([x, s * (hw - R.tyre_w - 0.03), 2]);
  }
  const wheels = new InstancedMesh(wheelGeom, env.m.rv, spots.length);
  wheels.name = 'receiver:wheels';
  wheels.castShadow = tier.shadows;
  const m = new Matrix4(), sc = new Vector3();
  const roll = (distance: number) => {
    spots.forEach(([x, z, k], i) => {
      m.makeRotationZ(-distance / r).scale(sc.set(1, 1, k)).setPosition(x, r, z);
      wheels.setMatrixAt(i, m);
    });
    wheels.instanceMatrix.needsUpdate = true;
  };
  roll(0);
  wheels.computeBoundingSphere();
  root.add(wheels);
  return { root, roll };
}
