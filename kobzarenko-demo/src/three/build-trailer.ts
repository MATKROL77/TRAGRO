// Semirremolque ATLANT TZP paramétrico: chasis, lanza con ojal, pie de apoyo y mangueras, caja con costillas,
// rotulado, cinta reflectiva y luces, frente con los cilindros de empuje, malla y visera, pared corrediza y piso en
// dos partes (móviles), guardabarros, escalera, caja de herramientas, calzas, suplementos y lona.
// Las partes que se mueven en "See it in action" quedan en grupos propios y se manejan con el rig.
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, Mesh, SphereGeometry, TorusGeometry, type Matrix4 } from 'three';
import { drawbarBeam, forcedSteerAt, hoodLamps, ladderAt } from './build-boxes';
import type { KzConfig } from '../config/types';
import { buildRear, type RearRig } from './build-rear';
import { buildRunning } from './build-running';
import { aim, chamferBox, hoseGeometry, Kit, mat4, metricBoxUV, strut, type Vec } from './kit';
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

/** Soporte de mangueras sobre la lanza: distancia detrás del ojal, altura y costado (lo usa también el tractor). */
export const HOSE_POST = { back: 0.7, y: 1.25, z: 0.2 };

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export function buildTrailer(cfg: KzConfig, p: Plan, lib: MaterialLib, tier: TierSettings, split = false): TrailerRig {
  const V = cfg.visual_details, T = V.trailer;
  const root = new Group();
  root.name = 'trailer';
  const kit = new Kit(lib, tier, split), C = lib.decals.cells, low = tier.tier === 'low';
  lib.decals.setModel(p.model.name.toUpperCase());
  const b = p.body, c = p.chassis, len = b.x1 - b.x0;
  const side = b.halfOut - b.halfIn, zs = (b.halfIn + b.halfOut) / 2;
  const first = p.axles[0].x, last = p.axles[p.axles.length - 1].x;
  const bogie0 = last - p.tyre.r - 0.25, bogie1 = first + p.tyre.r + 0.25;
  const L = (s: number) => (s < 0 ? 'L' : 'R') as 'L' | 'R';

  // ---------- Chasis: largueros doble T, travesaños, tirantes del piso y cierre trasero ----------
  const cm = (c.x0 + c.x1) / 2, cl = c.x1 - c.x0;
  for (const s of [-1, 1]) {
    kit.box('frame', cl, T.rail_h, T.rail_w * 0.45, cm, (c.top + c.bottom) / 2, s * T.rail_z);
    for (const y of [c.top - 0.013, c.bottom + 0.013]) kit.box('frame', cl, 0.026, T.rail_w, cm, y, s * T.rail_z, 0.008);
  }
  const cross: Matrix4[] = [], joists: Matrix4[] = [], outr: Matrix4[] = [];
  for (let x = c.x0 + 0.2; x < c.x1 - 0.1; x += T.cross_pitch) cross.push(mat4(x, (c.top + c.bottom) / 2, 0));
  kit.scatter(chamferBox(0.1, T.rail_h * 0.7, 2 * T.rail_z - T.rail_w * 0.4, 0.012), 'frame', cross);
  const jy = b.floorY - T.floor_t - T.underframe / 2, ow = b.halfOut - T.rail_z - T.rail_w / 2 - 0.02;
  for (let x = b.x0 + 0.3; x < b.x1 - 0.2; x += T.cross_pitch / 2) {
    joists.push(mat4(x, jy, 0));
    if (x < bogie0 || x > bogie1) for (const s of [-1, 1]) outr.push(mat4(x, jy, s * (T.rail_z + T.rail_w / 2 + ow / 2)));
  }
  kit.scatter(chamferBox(0.08, T.underframe, 2 * T.rail_z + T.rail_w, 0.008), 'frame', joists);
  kit.scatter(chamferBox(0.07, T.underframe, ow, 0.008), 'frame', outr);
  kit.box('frame', 0.05, T.rail_h, 2 * T.rail_z + T.rail_w, c.x0 + 0.025, (c.top + c.bottom) / 2, 0, 0.008);

  // ---------- Lanza: vigas que se afinan hacia el ojal, cabezal, cilindros, pie con manivela y soporte de mangueras ----------
  const d = p.drawbar, { rootY, tipX, tipY, tipZ, dbx0, beamAt, dbH } = drawbarBeam(cfg, p);
  const slope = Math.atan2(tipY - rootY, tipX - dbx0);
  for (const s of [-1, 1]) kit.beam('frame', [dbx0, rootY, s * T.rail_z], [tipX, tipY, s * tipZ], 0.11, T.drawbar_beam * 1.5, T.drawbar_beam, 0.014);
  // chapas de cierre arriba y abajo cerca del cabezal, travesaño y cartelas de la raíz
  const [py0] = beamAt(tipX - 0.3);
  for (const dy of [1, -1]) kit.box('frame', 0.62, 0.016, 0.42, tipX - 0.3, py0 + dy * (dbH(tipX - 0.3) / 2 + 0.006), 0, 0, [0, 0, slope]);
  kit.box('frame', 0.44, T.drawbar_beam * 0.9, 0.34, tipX + 0.06, tipY, 0, 0.025);
  kit.box('steel', 0.2, 0.07, 0.12, d.eyeX - 0.14, d.eyeY, 0, 0.012);
  kit.box('steel', 0.03, 0.2, 0.26, tipX + 0.29, d.eyeY + 0.02, 0, 0.006);
  kit.bolts('steel', [-1, 1].flatMap((sz) => [-1, 1].map((sy) => [tipX + 0.31, d.eyeY + 0.02 + sy * 0.07, sz * 0.1] as Vec)), 0.016, 0.02, 'x');
  kit.add(new TorusGeometry(T.eye_r, T.eye_tube, low ? 8 : 12, low ? 16 : 26).rotateX(Math.PI / 2), 'steel', mat4(d.eyeX, d.eyeY, 0));
  const [my, mz] = beamAt(d.rootX + 0.35);
  kit.box('frame', 0.12, T.drawbar_beam * 0.8, 2 * mz, d.rootX + 0.35, my, 0, 0.012);
  for (const s of [-1, 1]) {
    // cartela de la raíz y cilindro de la lanza hidráulica (uno por viga)
    kit.prism('frame', [[d.rootX - 0.02, c.bottom], [d.rootX + 0.42, beamAt(d.rootX + 0.42)[0] + 0.1], [d.rootX - 0.02, b.floorY - T.floor_t - 0.02]], 0.02, s * (beamAt(d.rootX + 0.2)[1]));
    const [y1, z1] = beamAt(d.rootX + 0.55), ym = lerp(b.floorY, y1, 0.55);
    kit.tube('frame', [d.rootX - 0.02, b.floorY - 0.02, s * z1], [d.rootX + 0.3, ym, s * z1], 0.05);
    kit.tube('chrome', [d.rootX + 0.3, ym, s * z1], [d.rootX + 0.55, y1 + 0.1, s * z1], 0.026);
    kit.box('frame', 0.1, 0.08, 0.09, d.rootX + 0.56, y1 + 0.12, s * z1, 0.01);
  }
  // pie de apoyo: caño exterior con caja reductora y manivela (el caño interior y el patín son móviles)
  const [sy, szb] = beamAt(d.standX);
  const standZ = -(szb + T.drawbar_beam / 2 + T.stand_tube / 2 + 0.01);
  kit.cyl('frame', T.stand_tube * 0.62, T.stand_tube * 0.62, 0.6, d.standX, sy + 0.1, standZ);
  kit.box('frame', 0.14, 0.1, 0.1, d.standX, sy, standZ + T.stand_tube * 0.7, 0.01);
  kit.box('frame', 0.13, 0.11, 0.13, d.standX, sy + 0.43, standZ, 0.015);
  kit.hose('steel', [[d.standX, sy + 0.43, standZ - 0.06], [d.standX, sy + 0.43, standZ - 0.2], [d.standX + 0.02, sy + 0.37, standZ - 0.25], [d.standX + 0.13, sy + 0.31, standZ - 0.25], [d.standX + 0.13, sy + 0.31, standZ - 0.34]], 0.011, { cast: false });
  // soporte de mangueras: poste sobre la viga derecha con peine arriba
  const px = d.eyeX - HOSE_POST.back, [pby] = beamAt(px), pz = HOSE_POST.z;
  kit.tube('frame', [px, pby, pz - 0.02], [px, HOSE_POST.y, pz], 0.022);
  kit.box('frame', 0.05, 0.05, 0.3, px, HOSE_POST.y, pz, 0.008);
  kit.box('frame', 0.12, 0.012, 0.12, px, pby + dbH(px) / 2 + 0.006, pz - 0.02);
  // bloque de válvulas del frente y mangueras: bajan del frente, corren sobre la lanza y suben al peine
  kit.box('frame', 0.16, 0.2, 0.42, d.rootX + 0.07, b.floorY + 0.1, 0.02, 0.012);
  const hoseTop = (i: number): Vec => [px, HOSE_POST.y + 0.02, pz + (i - 3) * 0.028];
  for (let i = 0; i < 7; i++) {
    const z = 0.02 + (i - 3) * 0.05, zp = pz + (i - 3) * 0.028, xm = lerp(d.rootX, px, 0.5), [ymid, zmid] = beamAt(xm);
    const pts: Vec[] = [
      [d.rootX + 0.1, b.floorY + 0.04, z], [d.rootX + 0.3, lerp(b.floorY, ymid, 0.6), lerp(z, zmid * 0.6, 0.5)],
      [xm, ymid + dbH(xm) / 2 + 0.05 + (i % 2) * 0.02, zmid * 0.55 + (i - 3) * 0.02], [px - 0.16, pby + dbH(px) / 2 + 0.07, zp - 0.03], [px - 0.05, lerp(pby, HOSE_POST.y, 0.6), zp], hoseTop(i),
    ];
    if (i === 5) kit.sign(hoseGeometry(pts, 0.011, low), C.lampRed);
    else if (i === 6) kit.sign(hoseGeometry(pts, 0.011, low), C.yellow);
    else kit.hose('rubber', pts, i === 0 ? 0.016 : 0.012, { cast: false });
  }
  kit.part('forced');
  if (p.forcedSteer) {
    // dirección forzada (supuesto): barra de la bola K50 del tractor al cilindro maestro, que manda a los ejes
    const fs = forcedSteerAt(cfg, p), ball = fs.ball, mx1 = fs.mx1, mz = fs.mz, myc = fs.my;
    kit.box('steel', 0.1, 0.06, 0.08, ball[0] - 0.02, ball[1] + 0.01, ball[2], 0.012);
    kit.tube('steel', [ball[0] - 0.05, ball[1], ball[2]], [mx1 + 0.02, myc, mz], 0.016);
    kit.tube('chrome', [mx1 + 0.02, myc, mz], [mx1 - 0.22, myc, mz], 0.02);
    kit.tube('frame', [mx1 - 0.2, myc, mz], [mx1 - 0.72, myc, mz], 0.045);
    kit.tube('steel', [mx1 - 0.2, myc, mz], [mx1 - 0.24, myc, mz], 0.055);
    for (const x of [mx1 - 0.3, mx1 - 0.68]) kit.box('frame', 0.07, 0.1, 0.2, x, myc, mz + 0.09, 0.01);
    const ax = d.rootX + 0.75, [ay, az] = beamAt(ax);
    for (const dx of [0, 0.2]) {
      kit.add(new SphereGeometry(0.075, low ? 10 : 14, low ? 8 : 10), 'steel', mat4(ax + dx, ay + dbH(ax) / 2 + 0.11, -az));
      kit.cyl('frame', 0.03, 0.03, 0.06, ax + dx, ay + dbH(ax) / 2 + 0.02, -az);
    }
    kit.box('frame', 0.34, 0.03, 0.14, ax + 0.1, ay + dbH(ax) / 2 + 0.005, -az);
    kit.hose('rubber', [[mx1 - 0.7, myc + 0.04, mz], [mx1 - 0.9, myc + 0.14, mz + 0.1], [ax + 0.3, ay + dbH(ax) / 2 + 0.05, -az], [ax + 0.1, ay + dbH(ax) / 2 + 0.03, -az + 0.04], [d.rootX + 0.1, c.bottom + 0.1, -az - 0.02]], 0.011, { cast: false });
  }
  kit.part();
  // cadena de seguridad y catadióptricos blancos del frente de la lanza
  kit.hose('steel', [[tipX - 0.1, tipY - 0.08, -0.2], [tipX + 0.1, tipY - 0.26, -0.16], [d.eyeX - 0.02, d.eyeY - 0.12, -0.05]], 0.012, { cast: false });

  // ---------- Caja: piso, laterales, bordes, postes, costillas y puntos de amarre ----------
  kit.boxM('bedSteel', len, T.floor_t, 2 * b.halfIn, 0, b.floorY - T.floor_t / 2, 0);
  const ribH = b.rimY - T.top_rail - b.floorY - 0.08;
  const ribs: Matrix4[] = [], stakes: Matrix4[] = [], lash: Matrix4[] = [];
  const span0 = b.x0 + T.rear_post_w, span1 = b.x1 - T.front_frame;
  const n = Math.max(2, Math.round((span1 - span0) / T.rib_pitch));
  const ribX = (i: number) => span0 + ((i + 0.5) / n) * (span1 - span0);
  const stripX = b.x1 - T.scale_strip_x;
  const extH = b.topY - b.rimY, postH = b.topY - b.floorY + T.bottom_rail_drop, postY = (b.topY + b.floorY - T.bottom_rail_drop) / 2;
  const railY = b.floorY - T.bottom_rail_drop + T.bottom_rail_h / 2, zo = b.halfOut + 0.004;
  const wm = Math.min(0.15, T.bottom_rail_h - 0.03), wmW = wm * C.wordmark.aspect, wmX = b.x1 - T.front_frame - 0.08 - wmW / 2;
  for (const s of [-1, 1]) {
    kit.box('body', len, b.rimY - b.floorY, T.wall, 0, (b.floorY + b.rimY) / 2, s * (b.halfIn + T.wall / 2));
    kit.box('body', len, T.top_rail, side, 0, b.rimY - T.top_rail / 2, s * zs, 0.016);
    kit.box('body', len, T.bottom_rail_h, T.bottom_rail_d, 0, railY, s * (b.halfOut - T.bottom_rail_d / 2), 0.014);
    kit.box('body', len, 0.03, side, 0, b.floorY - T.bottom_rail_drop + 0.015, s * zs);
    kit.box('body', T.rear_post_w, postH, side, b.x0 + T.rear_post_w / 2, postY, s * zs, 0.016);
    kit.box('body', T.front_frame, postH, side, b.x1 - T.front_frame / 2, postY, s * zs, 0.016);
    for (let i = 0; i < n; i++) {
      const x = ribX(i);
      if (Math.abs(x - stripX) > (T.scale_strip_w + T.rib_w) / 2 + 0.02) {
        ribs.push(mat4(x, b.floorY + 0.08 + ribH / 2, s * (b.halfIn + T.wall + T.rib_d / 2)));
        // punto de amarre con su calco, cada tres costillas
        if (i % 3 === 1 && i < n - 2) {
          lash.push(mat4(x, b.rimY - T.top_rail - 0.2, s * (b.halfIn + T.wall + T.rib_d + 0.008)));
          kit.decal(C.hook, 0.075, 0.075, x - T.rib_w / 2 - 0.07, b.rimY - T.top_rail - 0.2, s * (b.halfIn + T.wall + 0.003), L(s), 0, 'sign');
        }
      }
      if (extH > 0 && i % 2 === 0) stakes.push(mat4(x, b.rimY + extH / 2, s * (b.halfIn + T.wall + 0.025)));
    }
    // regla de nivel pintada adelante, emblema, marca en el riel inferior y modelo en el borde superior
    kit.decal(C.scale, T.scale_strip_w, ribH - 0.2, stripX, b.floorY + 0.18 + (ribH - 0.2) / 2, s * (b.halfIn + T.wall + 0.003), L(s), 0, 'sign');
    const ex = (ribX(n - 3) + ribX(n - 2)) / 2, es = Math.min(0.46, T.rib_pitch - T.rib_w - 0.06);
    kit.decal(C.emblem, es, es, ex, b.floorY + (b.rimY - b.floorY) * 0.52, s * (b.halfIn + T.wall + 0.003), L(s));
    kit.decal(C.wordmark, wmW, wm, wmX, railY, s * zo, L(s));
    const mh = wm * 0.82, mw = mh * C.model.aspect, mx = b.x0 + T.rear_post_w + 0.1 + mw / 2;
    kit.decal(C.model, mw, mh, mx, railY, s * zo, L(s));
    // cinta reflectiva amarilla y luces de posición laterales
    const t0 = mx + mw / 2 + 0.12, t1 = wmX - wmW / 2 - 0.12, nt = Math.max(1, Math.round((t1 - t0) / 0.8)), tl = (t1 - t0) / nt;
    for (let k = 0; k < nt; k++) kit.decal(C.tapeYellow, tl - 0.005, 0.05, t0 + (k + 0.5) * tl, railY, s * zo, L(s), 0, 'sign');
    for (const f of [0.06, 0.5, 0.94]) kit.sign(chamferBox(0.1, 0.04, 0.022, 0.008), C.lampAmber, mat4(b.x0 + len * f, railY - T.bottom_rail_h / 2 + 0.035, s * (b.halfOut + 0.01)));
    kit.decal(C.reflWhite, 0.07, 0.07, b.x1 + 0.003, b.floorY + 0.25, s * zs, 'front', 0, 'sign');
    if (extH > 0) {
      // suplementos: chapa sobre el borde original (que queda a la vista como junta), borde nuevo y bisagras
      kit.box('body', len - T.rear_post_w - T.front_frame, extH, T.wall, (span0 + span1) / 2, b.rimY + extH / 2, s * (b.halfIn + T.wall / 2));
      kit.box('body', len, 0.08, side * 0.75, 0, b.topY - 0.04, s * (b.halfIn + side * 0.375), 0.014);
    }
    // tablero de franjas del frente, colgado del poste
    kit.box('frame', 0.014, 0.44, 0.2, b.x1 + 0.03, b.floorY - T.bottom_rail_drop - 0.2, s * (b.halfOut - 0.1), 0.004);
    kit.decal(s < 0 ? C.chevron : lib.decals.mirrored('chevron'), 0.19, 0.43, b.x1 + 0.039, b.floorY - T.bottom_rail_drop - 0.2, s * (b.halfOut - 0.1), 'front', 0, 'sign');
  }
  kit.scatter(chamferBox(T.rib_w, ribH, T.rib_d, 0.014), 'body', ribs);
  // interior: juntas de las chapas de los laterales (una cada tres costillas), tira de desgaste que guía el piso móvil,
  // guías del piso fijo por donde corre el carro y juntas de las chapas del piso
  const seams: [Vec, Vec][] = [], zi = b.halfIn - 0.001, wallTop = (extH > 0 ? b.topY : b.rimY) - 0.01;
  for (const s of [-1, 1]) {
    for (let i = 2; i < n - 1; i += 3) { const x = ribX(i) + T.rib_pitch / 2; seams.push([[x, b.floorY + 0.09, s * zi], [x, wallTop, s * zi]]); }
    if (extH > 0) seams.push([[b.x0 + 0.02, b.rimY, s * zi], [b.x1 - 0.02, b.rimY, s * zi]]);
    kit.box('steel', len - 0.04, 0.085, 0.006, 0, b.floorY + 0.0425, s * (b.halfIn - 0.003));
    kit.box('steel', b.midX - b.x0 - 0.02, 0.012, 0.07, (b.x0 + b.midX) / 2, b.floorY + 0.006, s * b.halfIn * 0.52, 0.003, [0, 0, 0], { cast: false });
  }
  for (let i = 1; b.midX - i * 1.5 > b.x0 + 0.5; i++) seams.push([[b.midX - i * 1.5, b.floorY, -b.halfIn + 0.01], [b.midX - i * 1.5, b.floorY, b.halfIn - 0.01]]);
  kit.struts('rubber', seams, 0.007, false, { cast: false });
  kit.scatter(chamferBox(0.11, 0.17, 0.016, 0.005), 'body', lash);
  if (extH > 0) kit.scatter(chamferBox(0.07, extH, 0.05, 0.01), 'body', stakes);

  // ---------- Frente fijo: bastidor, malla alta, cilindros de empuje con su cuna, visera ----------
  const ff = T.front_frame, fx = b.x1 - ff / 2, midY = b.floorY + 1.0;
  for (const y of [b.floorY + ff / 2 - T.bottom_rail_drop, midY, b.topY - ff / 2]) kit.box('frame', ff, ff, 2 * b.halfIn, fx, y, 0, 0.012);
  for (const z of [-b.halfIn / 3, b.halfIn / 3]) kit.box('frame', ff * 0.7, b.topY - midY, 0.06, fx, (b.topY + midY) / 2, z, 0.008);
  kit.slab('mesh', [b.x1 - 0.03, midY + ff / 2], [b.x1 - 0.03, b.topY - ff], 0.004, 2 * b.halfIn, 0, { cast: false });
  const ramY = [b.floorY + 0.27, b.floorY + 0.62], rx1 = b.x1 + T.ram_len;
  for (const y of ramY) {
    kit.cyl('frame', T.ram_d / 2, T.ram_d / 2, T.ram_len + 0.12, b.x1 + T.ram_len / 2 - 0.06, y, 0, 'x');
    // abrazaderas y prensaestopas en acero: es lo que se distingue del cilindro mirando por la malla
    for (const x of [b.x1 + 0.16, rx1 - 0.3]) kit.cyl('steel', T.ram_d / 2 + 0.014, T.ram_d / 2 + 0.014, 0.05, x, y, 0, 'x');
    kit.cyl('steel', T.ram_d / 2 + 0.01, T.ram_d / 2 + 0.01, 0.03, b.x1 - 0.105, y, 0, 'x');
    kit.cyl('steel', T.ram_d * 0.62, T.ram_d * 0.62, 0.05, rx1 - 0.1, y, 0, 'x');
    kit.bolts('steel', Array.from({ length: 6 }, (_, k) => [rx1 - 0.07, y + Math.sin(k * Math.PI / 3) * T.ram_d * 0.5, Math.cos(k * Math.PI / 3) * T.ram_d * 0.5] as Vec), 0.014, 0.02, 'x');
    kit.tube('steel', [rx1 - 0.3, y + T.ram_d / 2, 0.05], [b.x1 + 0.2, y + T.ram_d / 2 + 0.03, 0.05], 0.012, 5, { cast: false });
  }
  // cuna: columna entre los dos cilindros y patas hasta las vigas de la lanza
  const [by, bz] = beamAt(rx1 - 0.1), sadY = ramY[0] - T.ram_d / 2 - 0.03;
  kit.box('frame', 0.1, ramY[1] - ramY[0] + T.ram_d, 0.06, rx1 - 0.1, (ramY[0] + ramY[1]) / 2, T.ram_d / 2 + 0.03, 0.01);
  kit.box('frame', 0.1, ramY[1] - ramY[0] + T.ram_d, 0.06, rx1 - 0.1, (ramY[0] + ramY[1]) / 2, -T.ram_d / 2 - 0.03, 0.01);
  kit.box('frame', 0.12, 0.06, 0.5, rx1 - 0.1, sadY, 0, 0.012);
  for (const s of [-1, 1]) {
    kit.bar('frame', [rx1 - 0.1, by, s * bz], [rx1 - 0.1, sadY, s * 0.2], 0.07);
    kit.bar('frame', [b.x1 + 0.02, b.floorY - 0.2, s * 0.3], [rx1 - 0.14, sadY, s * 0.2], 0.05);
  }
  const vz = b.halfIn, v0: [number, number] = [b.x1 - 0.04, b.topY + 0.02], v1: [number, number] = [b.x1 + T.visor_depth, b.topY + T.top_extra - 0.02];
  kit.slab('mesh', v0, v1, 0.004, 2 * vz, 0, { cast: false });
  for (const s of [-1, -1 / 3, 1 / 3, 1]) kit.bar('frame', [v0[0], v0[1], s * vz], [v1[0], v1[1], s * vz], 0.035);
  for (const q of [v0, v1]) kit.bar('frame', [q[0], q[1], -vz], [q[0], q[1], vz], 0.035);
  for (const s of [-1, 1]) kit.bar('frame', [b.x1 + 0.02, b.topY - 0.3, s * (vz - 0.05)], [v1[0] - 0.03, v1[1] - 0.02, s * (vz - 0.05)], 0.025);

  // ---------- Escalera (adelante a la izquierda), agarradera y plataforma ----------
  // Sin plataforma sube pegada al frente hasta el borde de la caja; con plataforma va por delante de ella, llega
  // al piso de rejilla por un vano de la baranda y los largueros siguen como pasamanos.
  const { platform, deckY, pdx, x: lx, y0: ly0, y1: ly1, z: lz, w: lw } = ladderAt(cfg, p);
  kit.part(platform ? 'platform' : '');
  for (const s of [-1, 1]) kit.box('steel', 0.045, ly1 - ly0, 0.022, lx, (ly0 + ly1) / 2, lz + s * lw / 2, 0.006);
  const rungs: Matrix4[] = [];
  for (let y = ly0 + 0.08; y < (platform ? deckY - 0.12 : ly1 - 0.05); y += T.rung_pitch) rungs.push(mat4(lx, y, lz));
  // peldaños planos (antideslizantes)
  kit.scatter(chamferBox(0.06, 0.022, lw, 0.006), 'steel', rungs);
  if (platform) {
    // la escalera cuelga del borde de la plataforma y se apoya en dos brazos que salen del frente de la caja
    for (const s of [-1, 1]) {
      kit.bar('steel', [pdx - 0.02, deckY - 0.02, lz + s * lw / 2], [lx, deckY - 0.02, lz + s * lw / 2], 0.03);
      kit.bar('steel', [b.x1, b.floorY + 0.1, lz + s * lw / 2], [lx, b.floorY + 0.1, lz + s * lw / 2], 0.03);
    }
  } else {
    for (const y of [b.floorY + 0.1, b.topY - 0.3]) for (const s of [-1, 1]) kit.bar('steel', [b.x1, y, lz + s * lw / 2], [lx, y, lz + s * lw / 2], 0.025);
    kit.hose('steel', [[b.x1 + 0.01, b.topY - 0.75, -b.halfIn - side / 2], [b.x1 + 0.07, b.topY - 0.7, -b.halfIn - side / 2], [b.x1 + 0.07, b.topY - 0.3, -b.halfIn - side / 2], [b.x1 + 0.01, b.topY - 0.25, -b.halfIn - side / 2]], 0.013, { cast: false });
  }
  if (platform) {
    const x0 = b.x1 + 0.01, x1 = pdx, z = b.halfIn, pr = T.platform_rail;
    // piso de metal desplegado (UV métrico: una baldosa de 0,24 m) sobre travesaños
    kit.add(metricBoxUV(new BoxGeometry(x1 - x0, 0.012, 2 * z - 0.05), x1 - x0, 0.012, 2 * z - 0.05, 1 / 0.24), 'grating', mat4((x0 + x1) / 2, deckY - 0.006, 0));
    for (const zc of [-z / 3, z / 3]) kit.box('frame', x1 - x0 - 0.04, 0.04, 0.04, (x0 + x1) / 2, deckY - 0.035, zc, 0.006, [0, 0, 0], { cast: false });
    for (const s of [-1, 1]) {
      kit.bar('frame', [x0, deckY - 0.04, s * z], [x1, deckY - 0.04, s * z], 0.05);
      kit.bar('frame', [x1 - 0.05, deckY - 0.04, s * (z - 0.1)], [b.x1, deckY - 0.55, s * (z - 0.1)], 0.04);
      for (const y of [0.55, pr]) kit.tube('steel', [x0, deckY + y, s * z], [x1, deckY + y, s * z], 0.018);
      kit.tube('steel', [x1, deckY, s * z], [x1, deckY + pr, s * z], 0.02);
      kit.box('steel', x1 - x0, 0.1, 0.012, (x0 + x1) / 2, deckY + 0.06, s * z);
    }
    kit.bar('frame', [x1, deckY - 0.04, -z], [x1, deckY - 0.04, z], 0.05);
    // baranda del frente con el vano de la escalera (lo cierra una cadena)
    const g0 = lz - lw / 2, g1 = lz + lw / 2;
    for (const [za, zb] of ([[-z, g0], [g1, z]] as [number, number][]).filter(([u, v]) => v - u > 0.05)) {
      for (const y of [0.55, pr]) kit.tube('steel', [x1, deckY + y, za], [x1, deckY + y, zb], 0.018);
      kit.box('steel', 0.012, 0.1, zb - za, x1, deckY + 0.06, (za + zb) / 2);
    }
    for (const zz of [g1 + (z - g1) / 2]) kit.tube('steel', [x1, deckY, zz], [x1, deckY + pr, zz], 0.018);
    kit.hose('steel', [[x1 + 0.03, deckY + pr - 0.12, g0 + 0.02], [x1 + 0.03, deckY + pr - 0.2, lz], [x1 + 0.03, deckY + pr - 0.12, g1 - 0.02]], 0.007, { cast: false });
  }

  // ---------- Guardabarros: estante sobre las ruedas, arcos con pestaña, faldón y barreros ----------
  kit.part('fenders');
  const fr0 = p.tyre.r + p.fender.gap, fr1 = fr0 + T.fender_t, fa = (T.fender_arc_deg * Math.PI) / 180;
  for (const s of [-1, 1]) {
    const z = s * p.wheelZ, fw = p.tyre.w + 0.04, zl = s * (p.wheelZ + fw / 2 + 0.01);
    kit.box('frame', first - last, T.fender_t, fw, (first + last) / 2, p.fender.top - T.fender_t / 2, z);
    kit.arc('frame', first, p.tyre.r, fr0, fr1, Math.PI / 2 - fa, Math.PI / 2, fw, z);
    kit.arc('frame', last, p.tyre.r, fr0, fr1, Math.PI / 2, Math.PI / 2 + fa, fw, z);
    // pestaña exterior de los arcos y faldón
    kit.arc('frame', first, p.tyre.r, fr0 - 0.045, fr1, Math.PI / 2 - fa, Math.PI / 2, 0.02, zl);
    kit.arc('frame', last, p.tyre.r, fr0 - 0.045, fr1, Math.PI / 2, Math.PI / 2 + fa, 0.02, zl);
    kit.box('frame', first - last, T.skirt_h, 0.02, (first + last) / 2, p.fender.top - T.skirt_h / 2, zl, 0.006);
    kit.box('rubber', 0.015, 0.38, p.tyre.w * 0.94, last - fr1 - 0.02, p.tyre.r - 0.16, z, 0, [0, 0, 0.08]);
    kit.box('steel', 0.02, 0.03, p.tyre.w * 0.94, last - fr1 - 0.035, p.tyre.r + 0.03, z);
    // soportes al chasis
    for (const x of [first, last]) kit.bar('frame', [x, p.fender.top - 0.01, s * (p.wheelZ - fw / 2)], [x, c.bottom + 0.06, s * (T.rail_z + T.rail_w / 2)], 0.04);
  }

  // ---------- Caja de herramientas (izquierda) y calzas en su soporte (derecha) ----------
  kit.part();
  const tb = p.toolbox, tbx = (tb.xMin + tb.xMax) / 2, tby = (tb.yMin + tb.yMax) / 2;
  kit.box('frame', tb.xMax - tb.xMin, tb.yMax - tb.yMin, tb.zMax - tb.zMin, tbx, tby, (tb.zMin + tb.zMax) / 2, 0.025);
  kit.box('frame', tb.xMax - tb.xMin - 0.08, tb.yMax - tb.yMin - 0.08, 0.012, tbx, tby, tb.zMin - 0.004, 0.005);
  for (const dx of [-0.2, 0.2]) kit.box('steel', 0.035, 0.07, 0.016, tbx + dx, tb.yMax - 0.07, tb.zMin - 0.014, 0.004);
  kit.box('steel', 0.12, 0.022, 0.03, tbx, tby, tb.zMin - 0.022, 0.006);
  for (const x of [tb.xMin + 0.12, tb.xMax - 0.12]) kit.bar('frame', [x, tb.yMax, tb.zMax - 0.06], [x, c.bottom + 0.1, -T.rail_z], 0.04);
  const ckx = bogie1 + 0.5, ckz = T.rail_z + T.rail_w / 2 + 0.2, cky = c.bottom - 0.2;
  kit.box('steel', 0.52, 0.012, 0.26, ckx, cky - 0.006, ckz);
  for (const x of [ckx - 0.2, ckx + 0.2]) kit.bar('steel', [x, cky, ckz - 0.12], [x, c.bottom + 0.04, T.rail_z + T.rail_w / 2 - 0.02], 0.025);
  for (const dx of [-0.13, 0.13]) kit.prism('rubber', [[ckx + dx - 0.11, cky], [ckx + dx + 0.11, cky], [ckx + dx + 0.11, cky + 0.05], [ckx + dx - 0.04, cky + 0.17], [ckx + dx - 0.11, cky + 0.17]], 0.2, ckz);

  // ---------- Luces, catadióptricos, portapatente, disco de velocidad y paragolpes ----------
  // Con el esparcidor de discos los discos taparían la barra: las luces pasan a la capota trasera del equipo.
  const lbx = b.x0 + 0.09, lby = p.lightBarY, lh = T.light_bar_h;
  const onHood = p.unit === 'manure_spreader_discs';
  const hl = hoodLamps(cfg, p);
  const lrx = onHood ? hl.x : lbx - 0.054, lry = onHood ? hl.y : lby;
  const zCl = onHood ? hl.zCluster : b.halfOut - 0.22, zTr = onHood ? hl.zTriangle : b.halfOut - 0.52;
  kit.box('frame', 0.1, lh, 2 * b.halfOut - 0.04, lbx, lby, 0, 0.014);
  for (const s of [-1, 1]) {
    kit.bar('frame', [lbx + 0.02, lby, s * T.rail_z], [c.x0 + 0.1, c.bottom + 0.05, s * T.rail_z], 0.05);
    kit.part(onHood ? 'rear' : '');
    kit.box('rubber', 0.05, lh * 0.9, 0.38, lrx - 0.006, lry, s * zCl, 0.012);
    kit.decal(s < 0 ? C.cluster : lib.decals.mirrored('cluster'), 0.35, lh * 0.74, lrx - 0.033, lry, s * zCl, 'rear', 0, 'sign');
    kit.decal(C.triangle, lh * 0.98, lh * 0.98, lrx, lry, s * zTr, 'rear');
    kit.part();
    kit.bar('frame', [b.x0 + 0.05, T.bumper_y, s * 0.6], [c.x0 + 0.25, c.bottom + 0.04, s * T.rail_z], 0.06);
    kit.decal(C.reflRed, 0.09, 0.09, b.x0 - 0.012, T.bumper_y, s * (b.halfOut - 0.2), 'rear', 0, 'sign');
  }
  const zPl = onHood ? 0 : -0.28;
  kit.part(onHood ? 'rear' : '');
  kit.decal(C.plate, 0.5, 0.125, lrx, lry, zPl, 'rear', 0, 'sign');
  kit.box('rubber', 0.03, 0.02, 0.2, lrx - 0.01, lry + lh / 2 - 0.01, zPl);
  kit.decal(C.speed, lh * 0.98, lh * 0.98, lrx, onHood ? lry + 0.24 : lby, onHood ? 0 : 0.26, 'rear');
  kit.part();
  kit.box('frame', 0.1, T.bumper_h, 2 * b.halfOut - 0.24, b.x0 + 0.04, T.bumper_y, 0, 0.025);
  for (const s of [-1, 1]) kit.decal(C.tapeRed, 0.7, 0.045, b.x0 - 0.012, T.bumper_y, s * 0.42, 'rear', 0, 'sign');

  // ---------- Lona con guías, arcos, cinchas y tensores ----------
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
    kit.part('arches');
    kit.struts('steel', segs, 0.03, true, { cast: false });
    for (const s of [-1, 1]) {
      kit.tube('steel', [a0 - 0.1, b.topY + 0.016, s * half], [a1 + 0.1, b.topY + 0.016, s * half], 0.016);
      // tensores de crique sobre el borde, uno por arco
      for (let i = 0; i <= na; i++) kit.box('steel', 0.07, 0.05, 0.03, lerp(a0, a1, i / na), b.topY - 0.09, s * (b.halfOut + 0.018), 0.008);
    }
    kit.part();
    // lona: superficie sobre los arcos con pliegues entre arco y arco, faldón lateral y cinchas; anclada adelante
    // (se recoge hacia el frente en la secuencia)
    const sub = low ? 2 : 4, nx = na * sub, nz = low ? 10 : 14, pos: number[] = [], uvs: number[] = [], idx: number[] = [], Lt = a1 - a0;
    const zOf = (k: number) => (k === 0 ? -1 : k === nz ? 1 : (k - 1) / (nz - 2) * 2 - 1);
    for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) {
      const flap = k === 0 || k === nz, zn = zOf(k), z = zn * (half + 0.035);
      const ph = (i % sub) / sub, sag = 0.02 * Math.sin(ph * Math.PI) * (0.6 + 0.4 * Math.cos(zn * 2.4 + i));
      const wr = flap ? 0 : 0.006 * Math.sin(i * 1.9 + k * 2.3);
      const y = flap ? b.topY - 0.075 - 0.012 * Math.sin(ph * Math.PI) : Math.max(b.topY + 0.03, arcY(Math.min(half, Math.abs(z)) * Math.sign(z)) + 0.024 - sag + wr);
      pos.push(-Lt * (1 - i / nx), y, flap ? zn * (b.halfOut + 0.012) : z);
      uvs.push(i / nx, k / nz);
    }
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const q = i * (nz + 1) + k; idx.push(q, q + 1, q + nz + 1, q + 1, q + nz + 2, q + nz + 1); }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new Mesh(g, lib.m.tarp);
    m.castShadow = tier.shadows; m.receiveShadow = tier.shadows;
    m.name = 'cover:tarp';
    tarp = new Group();
    tarp.name = 'cover';
    tarp.position.x = a1;
    tarp.add(m);
    // cinchas sobre cada arco (van con la lona)
    const tk = new Kit(lib, tier), straps: [Vec, Vec][] = [];
    for (let i = 0; i <= na; i++) {
      const x = -Lt * (1 - i / na);
      for (let k = 0; k < 8; k++) { const z0 = lerp(-half, half, k / 8), z1 = lerp(-half, half, (k + 1) / 8); straps.push([[x, arcY(z0) + 0.046, z0], [x, arcY(z1) + 0.046, z1]]); }
      for (const s of [-1, 1]) straps.push([[x, arcY(s * half) + 0.046, s * half], [x, b.topY - 0.085, s * (b.halfOut + 0.016)]]);
    }
    for (const [u, v] of straps) tk.beam('rubber', u, v, 0.05, 0.008, 0.008, 0, { cast: false });
    tarp.add(tk.build('cover:straps'));
  }

  buildRunning(kit, cfg, p);
  kit.part('rear');
  const rear = buildRear(cfg, p, lib, tier, kit);
  kit.part();
  const stat = kit.build('trailer:static');
  root.add(stat);
  if (tarp) root.add(tarp);
  root.add(rear.root);

  // ---------- Partes móviles: pared corrediza, mitad delantera del piso, vástagos, pie de apoyo y mangueras sueltas ----------
  const wk = new Kit(lib, tier);
  const wy0 = b.floorY + 0.035, wy1 = b.topY - 0.03, wx = b.wallX - T.wall_t / 2, wzh = b.halfIn - 0.012, wxr = b.wallX - T.wall_t + 0.015;
  // chapa de empuje abajo, ventanas de malla arriba, burletes amarillos a los lados y rascador
  // la ventana del medio baja hasta la horquilla: desde adentro deja ver los cilindros de empuje y sus vástagos
  const winY = lerp(wy0, wy1, 0.68), cwY = ramY[1] + 0.12, cwz = 0.25;
  wk.box('wallPlate', 0.03, cwY - wy0, 2 * cwz, wxr, (wy0 + cwY) / 2, 0);
  wk.slab('mesh', [wxr, cwY], [wxr, wy1 - 0.08], 0.004, 2 * cwz, 0, { cast: false });
  for (const s of [-1, 1]) {
    wk.box('wallPlate', 0.03, winY - wy0, wzh - cwz, wxr, (wy0 + winY) / 2, s * (wzh + cwz) / 2);
    wk.box('wallPlate', 0.03, wy1 - winY, 0.16, wxr, (winY + wy1) / 2, s * (wzh - 0.08));
    wk.slab('mesh', [wxr, winY], [wxr, wy1 - 0.08], 0.004, wzh - 0.16 - 0.25, s * (0.25 + (wzh - 0.16 - 0.25) / 2), { cast: false });
    wk.sign(chamferBox(0.035, wy1 - wy0 - 0.06, 0.03, 0.006), C.yellow, mat4(wxr - 0.004, (wy0 + wy1) / 2, s * (wzh - 0.004)));
  }
  wk.box('frame', 0.03, 0.08, 2 * wzh, wxr, wy1 - 0.04, 0);
  // cara de carga: marco perimetral, marcos de las ventanas, nervios estampados, deflector arriba, flejes de los burletes
  const lf = wxr - 0.015, wh = wy1 - wy0, bolt: Vec[] = [];
  for (const s of [-1, 1]) {
    wk.box('frame', 0.022, wh - 0.1, 0.07, lf - 0.011, (wy0 + wy1) / 2 + 0.02, s * (wzh - 0.075), 0.006);
    const z0 = s * 0.25, z1 = s * (wzh - 0.16), zc = (z0 + z1) / 2, ww = Math.abs(z1 - z0);
    for (const y of [winY, wy1 - 0.08]) wk.box('frame', 0.026, 0.05, ww + 0.05, lf - 0.013, y, zc, 0.006);
    wk.box('frame', 0.026, wy1 - 0.08 - winY, 0.05, lf - 0.013, (winY + wy1 - 0.08) / 2, z1, 0.006);
    // parante entre la ventana lateral y la del medio, que sigue hasta el antepecho de la central
    wk.box('frame', 0.026, wy1 - 0.08 - cwY, 0.05, lf - 0.013, (cwY + wy1 - 0.08) / 2, z0, 0.006);
    // barrotes de la ventana
    for (const k of [0.25, 0.5, 0.75]) wk.tube('steel', [lf - 0.008, winY, lerp(z0, z1, k)], [lf - 0.008, wy1 - 0.08, lerp(z0, z1, k)], 0.008, 5, { cast: false });
    wk.box('steel', 0.004, wh - 0.14, 0.03, lf - 0.002, (wy0 + wy1) / 2 + 0.02, s * (wzh - 0.036));
    for (let y = wy0 + 0.16; y < wy1 - 0.1; y += 0.3) bolt.push([lf - 0.006, y, s * (wzh - 0.036)]);
    // detrás de la chapa: tornapuntas de la horquilla de empuje al travesaño superior (se ven por la malla)
    wk.bar('frame', [wx + 0.015, ramY[1] + 0.1, s * 0.1], [wx + 0.015, wy1 - 0.1, s * (wzh - 0.22)], 0.06);
  }
  wk.box('frame', 0.022, 0.07, 2 * wzh - 0.08, lf - 0.011, wy1 - 0.035, 0, 0.006);
  // antepecho y barrotes de la ventana del medio
  wk.box('frame', 0.026, 0.05, 2 * cwz + 0.05, lf - 0.013, cwY, 0, 0.006);
  for (const k of [-0.5, 0, 0.5]) wk.tube('steel', [lf - 0.008, cwY, k * cwz], [lf - 0.008, wy1 - 0.08, k * cwz], 0.008, 5, { cast: false });
  // nervios estampados: el de arriba se interrumpe en la ventana del medio
  const rib = (y: number, w: number, z: number) => wk.prism('wallPlate', [[lf, y - 0.07], [lf, y + 0.07], [lf - 0.028, y + 0.03], [lf - 0.028, y - 0.03]], w, z);
  const ribY = [lerp(wy0, cwY, 0.5), lerp(cwY, winY, 0.5)];
  rib(ribY[0], 2 * wzh - 0.3, 0);
  for (const s of [-1, 1]) rib(ribY[1], wzh - 0.15 - cwz - 0.06, s * (cwz + 0.06 + (wzh - 0.15 - cwz - 0.06) / 2));
  wk.prism('wallPlate', [[lf, wy1 - 0.16], [lf, wy1], [lf - 0.12, wy1], [lf - 0.12, wy1 - 0.03]], 2 * wzh - 0.02, 0);
  wk.box('steel', 0.004, 0.035, 2 * wzh - 0.2, lf - 0.002, wy0 + 0.075, 0);
  for (let z = -wzh + 0.2; z < wzh - 0.15; z += 0.3) bolt.push([lf - 0.006, wy0 + 0.075, z]);
  wk.bolts('steel', bolt, 0.011, 0.012, 'x', { cast: false });
  // horquilla del vástago de la segunda etapa, con su perno
  wk.box('frame', 0.07, 0.2, 0.22, b.wallX - 0.035 + 0.02, ramY[1], 0, 0.012);
  wk.cyl('steel', 0.022, 0.022, 0.26, b.wallX + 0.0, ramY[1], 0, 'z');
  wk.box('rubber', 0.05, 0.05, 2 * wzh, wxr - 0.02, wy0 + 0.005, 0);
  for (const y of [wy0 + 0.06, lerp(wy0, wy1, 0.36), winY, wy1 - 0.05]) wk.box('frame', T.wall_t - 0.03, 0.1, 2 * wzh, wx + 0.015, y, 0, 0.012);
  for (const z of [-wzh + 0.05, -wzh * 0.34, wzh * 0.34, wzh - 0.05]) wk.box('frame', T.wall_t - 0.03, wy1 - wy0, 0.09, wx + 0.015, (wy0 + wy1) / 2, z, 0.012);
  // patines que corren sobre el borde superior (guías)
  for (const s of [-1, 1]) {
    wk.box('steel', 0.3, 0.05, side * 0.7, wx, b.topY + 0.027, s * zs, 0.01);
    wk.box('frame', 0.12, 0.09, 0.1, wx, b.topY - 0.02, s * (b.halfIn - 0.05), 0.01);
    for (const dx of [-0.1, 0.1]) wk.cyl('steel', 0.03, 0.03, 0.03, wx + dx, b.topY + 0.0, s * (b.halfIn + 0.02), 'z');
  }
  const wall = wk.build('wall');
  const fk = new Kit(lib, tier);
  fk.boxM('bedSteel', b.wallX - b.midX, 0.03, 2 * b.halfIn - 0.02, (b.wallX + b.midX) / 2, b.floorY + 0.015, 0);
  fk.box('frame', 0.12, 0.2, 0.5, b.wallX + 0.02, b.floorY + 0.16, 0, 0.012);
  // torre del carro: de ahí sale el vástago de la segunda etapa
  for (const s of [-1, 1]) {
    fk.box('frame', 0.04, ramY[1] + 0.1 - (b.floorY + 0.25), 0.03, b.wallX + 0.07, (ramY[1] + 0.1 + b.floorY + 0.25) / 2, s * 0.1, 0.006);
    fk.bar('frame', [b.wallX + 0.07, ramY[1] - 0.05, s * 0.125], [b.wallX + 0.07, b.floorY + 0.24, s * 0.22], 0.035);
  }
  fk.box('frame', 0.04, 0.12, 0.2, b.wallX + 0.07, ramY[1], 0, 0.008);
  // junta entre las dos partes: labio en cuña que barre el piso fijo, con su fleje atornillado
  fk.prism('steel', [[b.midX - 0.07, b.floorY + 0.001], [b.midX, b.floorY + 0.001], [b.midX, b.floorY + 0.031]], 2 * b.halfIn - 0.02, 0);
  fk.box('steel', 0.05, 0.006, 2 * b.halfIn - 0.06, b.midX + 0.05, b.floorY + 0.033, 0);
  fk.bolts('steel', Array.from({ length: 8 }, (_, i) => [b.midX + 0.05, b.floorY + 0.036, lerp(-b.halfIn + 0.12, b.halfIn - 0.12, i / 7)] as Vec), 0.011, 0.01, 'y', { cast: false });
  const fseams: [Vec, Vec][] = [];
  for (let x = b.midX + 1.5; x < b.wallX - T.wall_t - 0.4; x += 1.5) fseams.push([[x, b.floorY + 0.03, -b.halfIn + 0.02], [x, b.floorY + 0.03, b.halfIn - 0.02]]);
  fk.struts('rubber', fseams, 0.007, false, { cast: false });
  const floorFront = fk.build('floor-front');
  const rod1 = strut(lib, tier, 'chrome', T.ram_d * 0.3), rod2 = strut(lib, tier, 'chrome', T.ram_d * 0.24);
  const sk = new Kit(lib, tier);
  sk.cyl('steel', T.stand_tube * 0.45, T.stand_tube * 0.45, sy + 0.1, d.standX, (sy + 0.1) / 2 + 0.02, standZ);
  sk.box('steel', T.stand_foot, 0.025, T.stand_foot * 0.8, d.standX, 0.0125, standZ, 0.008);
  const stand = sk.build('stand');
  // sin tractor: las puntas de las mangueras cuelgan del peine con sus acoples
  const hk = new Kit(lib, tier);
  for (let i = 0; i < 7; i++) {
    const t = hoseTop(i), zz = t[2], drop = 0.3 + (i % 3) * 0.05;
    const pts: Vec[] = [t, [t[0] + 0.07, t[1] + 0.02, zz], [t[0] + 0.13, t[1] - 0.1, zz], [t[0] + 0.14, t[1] - drop, zz]];
    if (i === 5) hk.sign(hoseGeometry(pts, 0.011, low), C.lampRed);
    else if (i === 6) hk.sign(hoseGeometry(pts, 0.011, low), C.yellow);
    else hk.hose('rubber', pts, i === 0 ? 0.016 : 0.012, { cast: false });
    hk.cyl('steel', 0.017, 0.017, 0.06, t[0] + 0.14, t[1] - drop - 0.03, zz, 'y', 6, false, { cast: false });
  }
  const parked = hk.build('hoses:parked');
  root.add(wall, floorFront, rod1, rod2, stand, parked);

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
    setHitched(h) { stand.position.y = h ? T.stand_raise : 0; parked.visible = !h; },
    run(dt, speed) { rear.run(dt, speed); },
  };
  rig.setPose(0, 0, 0);
  rig.setHitched(true);
  return rig;
}
