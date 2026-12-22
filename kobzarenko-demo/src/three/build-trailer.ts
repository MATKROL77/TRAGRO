// Semirremolque ATLANT TZP paramétrico: chasis, lanza, caja con costillas, frente con los cilindros de empuje,
// pared corrediza y piso en dos partes (móviles), guardabarros, escalera, luces, suplementos y lona.
// Las partes que se mueven en "See it in action" quedan en grupos propios y se manejan con el rig.
import { BoxGeometry, BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Group, Mesh, TorusGeometry, TubeGeometry, Vector3, type Matrix4 } from 'three';
import type { KzConfig } from '../config/types';
import { buildRear, type RearRig } from './build-rear';
import { buildRunning } from './build-running';
import { aim, Kit, mat4, strut, type Vec } from './kit';
import type { MaterialLib } from './materials';
import type { Plan } from './plan';
import type { TierSettings } from './quality';

export interface TrailerRig {
  root: Group;
  /** Pose de la secuencia: apertura del portón o compuerta (0–1) y avance de cada etapa de empuje (0–1). */
  setPose(open: number, s1: number, s2: number): void;
  /** Con tractor el pie de apoyo va levantado; sin tractor, apoyado en el piso. */
  setHitched(hitched: boolean): void;
  /** Avanza lo que gira o corre (batidores, discos, banda): `speed` 0–1. */
  run(dt: number, speed: number): void;
  rear: RearRig;
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export function buildTrailer(cfg: KzConfig, p: Plan, lib: MaterialLib, tier: TierSettings): TrailerRig {
  const V = cfg.visual_details, T = V.trailer;
  const root = new Group();
  root.name = 'trailer';
  const kit = new Kit(lib, tier);
  const b = p.body, c = p.chassis, len = b.x1 - b.x0;
  const side = b.halfOut - b.halfIn, zs = (b.halfIn + b.halfOut) / 2;
  const first = p.axles[0].x, last = p.axles[p.axles.length - 1].x;
  const bogie0 = last - p.tyre.r - 0.25, bogie1 = first + p.tyre.r + 0.25;

  // ---------- Chasis ----------
  for (const s of [-1, 1]) kit.box('frame', c.x1 - c.x0, T.rail_h, T.rail_w, (c.x0 + c.x1) / 2, (c.top + c.bottom) / 2, s * T.rail_z, 0.012);
  const cross: Matrix4[] = [], joists: Matrix4[] = [], outr: Matrix4[] = [];
  for (let x = c.x0 + 0.2; x < c.x1 - 0.1; x += T.cross_pitch) cross.push(mat4(x, (c.top + c.bottom) / 2, 0));
  kit.inst(new BoxGeometry(0.1, T.rail_h * 0.7, 2 * T.rail_z - T.rail_w), 'frame', cross, { name: 'chassis:cross' });
  const jy = b.floorY - T.floor_t - T.underframe / 2, ow = b.halfOut - T.rail_z - T.rail_w / 2 - 0.02;
  for (let x = b.x0 + 0.3; x < b.x1 - 0.2; x += T.cross_pitch / 2) {
    joists.push(mat4(x, jy, 0));
    if (x < bogie0 || x > bogie1) for (const s of [-1, 1]) outr.push(mat4(x, jy, s * (T.rail_z + T.rail_w / 2 + ow / 2)));
  }
  kit.inst(new BoxGeometry(0.08, T.underframe, 2 * T.rail_z + T.rail_w), 'frame', joists, { name: 'chassis:joists' });
  kit.inst(new BoxGeometry(0.07, T.underframe, ow), 'frame', outr, { name: 'chassis:outriggers' });

  // ---------- Lanza con ojal, mangueras y accionamiento de los cilindros ----------
  const d = p.drawbar, rootY = c.bottom + T.drawbar_beam / 2 - T.drawbar_root_drop;
  const tipX = d.eyeX - 0.3, tipY = d.eyeY + 0.09, tipZ = 0.08;
  const beamAt = (x: number): [number, number] => {
    const k = Math.min(1, Math.max(0, (x - (d.rootX - 0.5)) / (tipX - (d.rootX - 0.5))));
    return [lerp(rootY, tipY, k), lerp(T.rail_z, tipZ, k)];
  };
  for (const s of [-1, 1]) kit.bar('frame', [d.rootX - 0.5, rootY, s * T.rail_z], [tipX, tipY, s * tipZ], T.drawbar_beam);
  kit.box('frame', 0.44, T.drawbar_beam * 0.9, 0.34, tipX + 0.06, tipY, 0, 0.02);
  kit.box('steel', 0.2, 0.07, 0.12, d.eyeX - 0.14, d.eyeY, 0);
  kit.add(new TorusGeometry(T.eye_r, T.eye_tube, 10, 22).rotateX(Math.PI / 2), 'steel', mat4(d.eyeX, d.eyeY, 0));
  const [my, mz] = beamAt(d.rootX + 0.35);
  kit.box('frame', 0.12, T.drawbar_beam * 0.8, 2 * mz, d.rootX + 0.35, my, 0);
  // cilindros de la lanza hidráulica (uno por viga)
  for (const s of [-1, 1]) {
    const [y1, z1] = beamAt(d.rootX + 0.55);
    kit.tube('frame', [d.rootX - 0.02, b.floorY - 0.02, s * z1], [d.rootX + 0.3, lerp(b.floorY, y1, 0.55), s * z1], 0.05);
    kit.tube('chrome', [d.rootX + 0.3, lerp(b.floorY, y1, 0.55), s * z1], [d.rootX + 0.55, y1 + 0.1, s * z1], 0.026);
  }
  // mangueras hidráulicas y de freno: bajan del frente, corren sobre la lanza y terminan en el soporte de acoples
  if (tier.tier !== 'low') {
    for (let i = 0; i < 4; i++) {
      const z = (i - 1.5) * 0.045;
      const pts = [new Vector3(d.rootX + 0.02, b.floorY + 0.12, z), new Vector3(d.rootX + 0.3, lerp(b.floorY, tipY, 0.5) + 0.1, z), new Vector3(lerp(d.rootX, tipX, 0.6), tipY + 0.2, z), new Vector3(tipX - 0.16, tipY + 0.2, z)];
      kit.add(new TubeGeometry(new CatmullRomCurve3(pts), 14, 0.014, 5), 'rubber', undefined, { cast: false });
    }
  }
  kit.box('frame', 0.06, 0.14, 0.24, tipX - 0.14, tipY + 0.17, 0, 0.01);
  kit.box('frame', 0.16, 0.2, 0.36, d.rootX + 0.07, b.floorY + 0.1, 0, 0.01);

  // ---------- Caja ----------
  kit.box('bedSteel', len, T.floor_t, 2 * b.halfIn, 0, b.floorY - T.floor_t / 2, 0);
  const ribH = b.rimY - T.top_rail - b.floorY - 0.08;
  const ribs: Matrix4[] = [], stakes: Matrix4[] = [];
  const span0 = b.x0 + T.rear_post_w, span1 = b.x1 - T.front_frame;
  const n = Math.max(2, Math.round((span1 - span0) / T.rib_pitch));
  const stripX = b.x1 - T.scale_strip_x;
  const extH = b.topY - b.rimY;
  for (const s of [-1, 1]) {
    kit.box('body', len, b.rimY - b.floorY, T.wall, 0, (b.floorY + b.rimY) / 2, s * (b.halfIn + T.wall / 2));
    kit.box('body', len, T.top_rail, side, 0, b.rimY - T.top_rail / 2, s * zs, 0.012);
    kit.box('body', len, T.bottom_rail_h, T.bottom_rail_d, 0, b.floorY - T.bottom_rail_drop + T.bottom_rail_h / 2, s * (b.halfOut - T.bottom_rail_d / 2), 0.01);
    kit.box('body', T.rear_post_w, b.topY - b.floorY + T.bottom_rail_drop, side, b.x0 + T.rear_post_w / 2, (b.topY + b.floorY - T.bottom_rail_drop) / 2, s * zs, 0.012);
    kit.box('frame', T.front_frame, b.topY - b.floorY + T.bottom_rail_drop, side, b.x1 - T.front_frame / 2, (b.topY + b.floorY - T.bottom_rail_drop) / 2, s * zs, 0.012);
    for (let i = 0; i < n; i++) {
      const x = span0 + ((i + 0.5) / n) * (span1 - span0);
      if (Math.abs(x - stripX) > (T.scale_strip_w + T.rib_w) / 2 + 0.02) ribs.push(mat4(x, b.floorY + 0.08 + ribH / 2, s * (b.halfIn + T.wall + T.rib_d / 2)));
      if (extH > 0 && i % 2 === 0) stakes.push(mat4(x, b.rimY + extH / 2, s * (b.halfIn + T.wall + 0.025)));
    }
    // franja blanca con escala de nivel
    kit.box('scale', T.scale_strip_w, ribH - 0.2, 0.012, stripX, b.floorY + 0.18 + (ribH - 0.2) / 2, s * (b.halfIn + T.wall + 0.006), 0, [0, 0, 0], { cast: false });
    if (extH > 0) {
      // suplementos: chapa sobre el borde original (que queda a la vista como junta) y borde nuevo
      kit.box('body', len - T.rear_post_w - T.front_frame, extH, T.wall, (span0 + span1) / 2, b.rimY + extH / 2, s * (b.halfIn + T.wall / 2));
      kit.box('body', len, 0.08, side * 0.75, 0, b.topY - 0.04, s * (b.halfIn + side * 0.375), 0.01);
    }
  }
  kit.inst(new BoxGeometry(T.rib_w, ribH, T.rib_d), 'body', ribs, { name: 'body:ribs' });
  if (extH > 0) kit.inst(new BoxGeometry(0.07, extH, 0.05), 'body', stakes, { name: 'body:stakes' });

  // ---------- Frente fijo: bastidor, cilindros de empuje, visera de malla ----------
  const fx = b.x1 - T.front_frame / 2;
  for (const y of [b.floorY + T.front_frame / 2 - T.bottom_rail_drop, (b.floorY + b.rimY) / 2, b.topY - T.front_frame / 2]) kit.box('frame', T.front_frame, T.front_frame, 2 * b.halfIn, fx, y, 0, 0.01);
  const ramY = [b.floorY + 0.27, b.floorY + 0.62];
  for (const y of ramY) {
    kit.cyl('frame', T.ram_d / 2, T.ram_d / 2, T.ram_len + 0.12, b.x1 + T.ram_len / 2 - 0.06, y, 0, 'x');
    kit.cyl('steel', T.ram_d * 0.62, T.ram_d * 0.62, 0.05, b.x1 + T.ram_len - 0.1, y, 0, 'x');
  }
  const [by, bz] = beamAt(b.x1 + T.ram_len - 0.1);
  for (const s of [-1, 1]) kit.bar('frame', [b.x1 + T.ram_len - 0.1, by, s * bz], [b.x1 + T.ram_len - 0.1, ramY[1], s * 0.04], 0.07);
  const vz = b.halfIn, v0: [number, number] = [b.x1 - 0.04, b.topY + 0.02], v1: [number, number] = [b.x1 + T.visor_depth, b.topY + T.top_extra - 0.02];
  kit.slab('mesh', v0, v1, 0.004, 2 * vz, 0, { cast: false });
  for (const s of [-1, 0, 1]) kit.bar('frame', [v0[0], v0[1], s * vz], [v1[0], v1[1], s * vz], 0.035);
  for (const q of [v0, v1]) kit.bar('frame', [q[0], q[1], -vz], [q[0], q[1], vz], 0.035);

  // ---------- Escalera (adelante a la izquierda) y plataforma ----------
  const deckY = b.topY - T.platform_drop, platform = p.cover === 'platform';
  const lz = -T.ladder_z, lx = b.x1 + 0.07, ly0 = T.ladder_foot_y + p.lift, ly1 = platform ? deckY + 0.95 : b.topY - 0.12;
  for (const s of [-1, 1]) kit.tube('steel', [lx, ly0, lz + s * T.ladder_w / 2], [lx, ly1, lz + s * T.ladder_w / 2], 0.018);
  const rungs: [Vec, Vec][] = [];
  for (let y = ly0 + 0.08; y < (platform ? deckY - 0.1 : ly1 - 0.05); y += T.rung_pitch) rungs.push([[lx, y, lz - T.ladder_w / 2], [lx, y, lz + T.ladder_w / 2]]);
  kit.bars('steel', rungs, 0.026, true);
  for (const y of [b.floorY + 0.1, platform ? deckY - 0.2 : b.topY - 0.3]) kit.bar('steel', [b.x1, y, lz], [lx, y, lz], 0.03);
  if (platform) {
    const x0 = b.x1 + 0.01, x1 = b.x1 + T.platform_depth, z = b.halfIn;
    kit.box('grating', x1 - x0, 0.03, 2 * z, (x0 + x1) / 2, deckY, 0, 0, [0, 0, 0], { cast: false });
    for (const s of [-1, 1]) {
      kit.bar('frame', [x0, deckY - 0.04, s * z], [x1, deckY - 0.04, s * z], 0.05);
      kit.bar('frame', [x1 - 0.05, deckY - 0.04, s * (z - 0.1)], [b.x1, deckY - 0.55, s * (z - 0.1)], 0.04);
      for (const y of [0.55, T.platform_rail]) kit.tube('steel', [x0, deckY + y, s * z], [x1, deckY + y, s * z], 0.018);
      kit.tube('steel', [x1, deckY, s * z], [x1, deckY + T.platform_rail, s * z], 0.02);
    }
    kit.bar('frame', [x1, deckY - 0.04, -z], [x1, deckY - 0.04, z], 0.05);
    kit.tube('steel', [x1, deckY, 0], [x1, deckY + T.platform_rail, 0], 0.02);
    for (const y of [0.55, T.platform_rail]) kit.tube('steel', [x1, deckY + y, -z], [x1, deckY + y, z], 0.018);
  }

  // ---------- Guardabarros, faldón lateral y barreros ----------
  const fr0 = p.tyre.r + p.fender.gap, fr1 = fr0 + T.fender_t, fa = (T.fender_arc_deg * Math.PI) / 180;
  for (const s of [-1, 1]) {
    const z = s * p.wheelZ, fw = p.tyre.w + 0.04;
    kit.box('frame', first - last, T.fender_t, fw, (first + last) / 2, p.fender.top - T.fender_t / 2, z);
    kit.arc('frame', first, p.tyre.r, fr0, fr1, Math.PI / 2 - fa, Math.PI / 2, fw, z);
    kit.arc('frame', last, p.tyre.r, fr0, fr1, Math.PI / 2, Math.PI / 2 + fa, fw, z);
    kit.box('frame', first - last + 0.3, T.skirt_h, 0.02, (first + last) / 2, p.fender.top - T.skirt_h / 2, s * (p.wheelZ + fw / 2 + 0.01));
    kit.box('rubber', 0.015, 0.38, p.tyre.w * 0.94, last - fr1 - 0.02, p.tyre.r - 0.16, z, 0, [0, 0, 0.08]);
    // soportes al chasis
    for (const x of [first, last]) kit.bar('frame', [x, p.fender.top - 0.01, s * (p.wheelZ - fw / 2)], [x, c.bottom + 0.06, s * (T.rail_z + T.rail_w / 2)], 0.04);
  }

  // ---------- Caja de herramientas ----------
  const tb = p.toolbox;
  kit.box('frame', tb.xMax - tb.xMin, tb.yMax - tb.yMin, tb.zMax - tb.zMin, (tb.xMin + tb.xMax) / 2, (tb.yMin + tb.yMax) / 2, (tb.zMin + tb.zMax) / 2, 0.02);
  kit.box('steel', 0.14, 0.03, 0.02, (tb.xMin + tb.xMax) / 2, tb.yMax - 0.08, tb.zMin - 0.008);
  for (const x of [tb.xMin + 0.12, tb.xMax - 0.12]) kit.bar('frame', [x, tb.yMax, tb.zMax - 0.06], [x, c.bottom + 0.1, -T.rail_z], 0.04);

  // ---------- Luces, placas y paragolpes ----------
  const lbx = b.x0 + 0.09, lby = p.lightBarY, lh = T.light_bar_h;
  kit.box('frame', 0.1, lh, 2 * b.halfOut - 0.04, lbx, lby, 0, 0.01);
  for (const s of [-1, 1]) {
    kit.bar('frame', [lbx + 0.02, lby, s * T.rail_z], [c.x0 + 0.1, c.bottom + 0.05, s * T.rail_z], 0.05);
    ([['red', 0.1], ['amber', 0.23], ['lens', 0.36]] as const).forEach(([m, off]) => kit.cyl(m, 0.052, 0.052, 0.03, lbx - 0.055, lby, s * (b.halfOut - off), 'x', 14, false, { cast: false }));
    kit.box('plate', 0.012, lh * 0.82, 0.5, lbx - 0.054, lby, s * (b.halfOut - 0.72), 0, [0, 0, 0], { cast: false });
    kit.cyl('red', 0.085, 0.085, 0.012, lbx - 0.054, lby, s * (b.halfOut - 1.1), 'x', 3, false, { cast: false });
    kit.bar('frame', [b.x0 + 0.05, T.bumper_y, s * 0.6], [c.x0 + 0.25, c.bottom + 0.04, s * T.rail_z], 0.06);
  }
  kit.box('frame', 0.1, T.bumper_h, 2 * b.halfOut - 0.24, b.x0 + 0.04, T.bumper_y, 0, 0.02);

  // ---------- Lona con guías y arcos ----------
  let tarp: Group | null = null;
  if (p.cover !== 'none') {
    const half = b.halfOut - 0.05, rise = T.top_extra - 0.03, a0 = b.x0 + 0.25, a1 = b.x1 - 0.3;
    const arcY = (z: number) => b.topY + 0.012 + rise * (1 - (z / half) ** 2);
    const segs: [Vec, Vec][] = [];
    const na = Math.max(2, Math.round((a1 - a0) / T.arch_pitch));
    for (let i = 0; i <= na; i++) {
      const x = lerp(a0, a1, i / na);
      for (let k = 0; k < 6; k++) { const z0 = lerp(-half, half, k / 6), z1 = lerp(-half, half, (k + 1) / 6); segs.push([[x, arcY(z0), z0], [x, arcY(z1), z1]]); }
    }
    kit.bars('steel', segs, 0.03, true, { cast: false });
    for (const s of [-1, 1]) kit.tube('steel', [a0 - 0.1, b.topY + 0.016, s * half], [a1 + 0.1, b.topY + 0.016, s * half], 0.016);
    // lona: superficie sobre los arcos, anclada adelante (se recoge hacia el frente en la secuencia)
    const nx = na * 2, nz = 10, pos: number[] = [], idx: number[] = [], L = a1 - a0;
    for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) {
      const z = lerp(-half - 0.02, half + 0.02, k / nz);
      const sag = i % 2 === 1 ? 0.012 : 0;
      pos.push(-L * (1 - i / nx), Math.max(b.topY + 0.03, arcY(z) + 0.022 - sag), z);
    }
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const q = i * (nz + 1) + k; idx.push(q, q + 1, q + nz + 1, q + 1, q + nz + 2, q + nz + 1); }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new Mesh(g, lib.m.tarp);
    m.castShadow = tier.shadows; m.receiveShadow = tier.shadows;
    m.name = 'cover:tarp';
    tarp = new Group();
    tarp.name = 'cover';
    tarp.position.x = a1;
    tarp.add(m);
  }

  const [sy, szb] = beamAt(d.standX);
  const standZ = -(szb + T.drawbar_beam / 2 + T.stand_tube / 2 + 0.01);
  kit.cyl('frame', T.stand_tube * 0.62, T.stand_tube * 0.62, 0.6, d.standX, sy + 0.1, standZ);
  kit.box('frame', 0.14, 0.1, 0.1, d.standX, sy, standZ + T.stand_tube * 0.7);
  buildRunning(kit, cfg, p);
  const rear = buildRear(cfg, p, lib, tier, kit);
  const stat = kit.build('trailer:static');
  root.add(stat);
  if (tarp) root.add(tarp);
  root.add(rear.root);

  // ---------- Partes móviles: pared corrediza, mitad delantera del piso, vástagos y pie de apoyo ----------
  const wk = new Kit(lib, tier);
  const wy0 = b.floorY + 0.035, wy1 = b.topY - 0.03, wx = b.wallX - T.wall_t / 2, wzh = b.halfIn - 0.012;
  wk.box('body', 0.03, wy1 - wy0, 2 * wzh, b.wallX - T.wall_t + 0.015, (wy0 + wy1) / 2, 0);
  for (const y of [wy0 + 0.06, lerp(wy0, wy1, 0.36), lerp(wy0, wy1, 0.7), wy1 - 0.05]) wk.box('frame', T.wall_t - 0.03, 0.1, 2 * wzh, wx + 0.015, y, 0, 0.01);
  for (const z of [-wzh + 0.05, -wzh * 0.34, wzh * 0.34, wzh - 0.05]) wk.box('frame', T.wall_t - 0.03, wy1 - wy0, 0.09, wx + 0.015, (wy0 + wy1) / 2, z, 0.01);
  // patines que corren sobre el borde superior (guías)
  for (const s of [-1, 1]) {
    wk.box('steel', 0.3, 0.05, side * 0.7, wx, b.topY + 0.027, s * zs, 0.01);
    wk.box('frame', 0.12, 0.09, 0.1, wx, b.topY - 0.02, s * (b.halfIn - 0.05));
  }
  const wall = wk.build('wall');
  const fk = new Kit(lib, tier);
  fk.box('bedSteel', b.wallX - b.midX, 0.03, 2 * b.halfIn - 0.02, (b.wallX + b.midX) / 2, b.floorY + 0.015, 0);
  fk.box('frame', 0.12, 0.2, 0.5, b.wallX + 0.02, b.floorY + 0.16, 0, 0.01);
  const floorFront = fk.build('floor-front');
  const rod1 = strut(lib, tier, 'chrome', T.ram_d * 0.3), rod2 = strut(lib, tier, 'chrome', T.ram_d * 0.24);
  const sk = new Kit(lib, tier);
  sk.cyl('steel', T.stand_tube * 0.45, T.stand_tube * 0.45, sy + 0.1, d.standX, (sy + 0.1) / 2 + 0.02, standZ);
  sk.box('steel', T.stand_foot, 0.025, T.stand_foot * 0.8, d.standX, 0.0125, standZ, 0.005);
  const stand = sk.build('stand');
  root.add(wall, floorFront, rod1, rod2, stand);

  const half = b.travel / 2;
  const rig: TrailerRig = {
    root, rear,
    setPose(open, s1, s2) {
      const fdx = -s1 * half, wdx = fdx - s2 * half;
      floorFront.position.x = fdx;
      wall.position.x = wdx;
      // etapa 1: del frente fijo al carro del piso; etapa 2: del carro a la pared
      aim(rod1, [b.x1 - 0.1, ramY[0], 0], [b.wallX + 0.02 + fdx, ramY[0], 0]);
      aim(rod2, [b.wallX + 0.06 + fdx, ramY[1], 0], [b.wallX + wdx - 0.01, ramY[1], 0]);
      rod2.visible = s2 > 0.001;
      rear.setOpen(open);
      if (tarp) tarp.scale.x = 1 - 0.86 * open;
    },
    setHitched(h) { stand.position.y = h ? T.stand_raise : 0; },
    run(dt, speed) { rear.run(dt, speed); },
  };
  rig.setPose(0, 0, 0);
  rig.setHitched(true);
  return rig;
}
