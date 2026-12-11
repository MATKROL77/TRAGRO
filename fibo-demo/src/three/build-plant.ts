// Planta: F/FS (bastidor, tolvas, mezclador, módulo de extremo) o FP (cuerpo + Inliner).
import { BoxGeometry, BufferGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, PlaneGeometry, Shape, TorusGeometry, type Group, type Matrix4 } from 'three';
import type { FiboConfig, Selection } from '../config/types';
import { heapGeometry, hopperGeometry, Kit, mat4, segmentMatrix, type Vec } from './kit';
import type { MatKey, MaterialLib } from './materials';
import { BYPASS, bypassZ } from './pipes';
import type { Plan } from './plan';
import { dustFilterSpot } from './scene-constants';
import type { TierSettings } from './quality';

/** Anclajes de la planta en coordenadas de la escena (quedan en `group.userData.anchors`). */
export interface PlantAnchors {
  /** Centro de la compuerta de descarga, en el fondo del tambor del mezclador. */
  mixerGate: [number, number, number];
  /** Boca inferior de la manga de la compuerta (por donde la mezcla cae a la tolva de la cinta). */
  mixerOutlet: [number, number, number];
  /** Lado de la boca cuadrada de la compuerta. */
  gateSize: number;
}

interface Ctx { cfg: FiboConfig; sel: Selection; plan: Plan; kit: Kit; lib: MaterialLib; tier: TierSettings; pause: () => Promise<void>; anchors: PlantAnchors }

/** Patas con riostras diagonales entre pares de patas consecutivas a lo largo de Z. */
function legsAndBraces(c: Ctx, xs: number[], zs: number[], legTopY: number) {
  const P = c.cfg.parts.plant_frame;
  const ls = P.leg_section.value;
  const legs: [Vec, Vec][] = [];
  const braces: [Vec, Vec][] = [];
  for (const x of xs) {
    for (const z of zs) legs.push([[x, 0, z], [x, legTopY, z]]);
    for (let i = 0; i < zs.length - 1; i++) {
      const z0 = zs[i], z1 = zs[i + 1];
      if (Math.abs(z1 - z0) < 0.4) continue;
      braces.push([[x, 0.12, z0 + ls / 2], [x, legTopY - 0.05, z1 - ls / 2]]);
    }
  }
  c.kit.bars('paint', legs, ls);
  c.kit.bars('paint', braces, c.cfg.visual_details.frame.brace_section);
  basePlates(c, legs.map(([a]) => [a[0], a[2]] as [number, number]), ls * 2.2);
}

/**
 * Orienta las caras de una tolva (geometría sin índices) hacia afuera o hacia adentro respecto de un punto interior.
 * Las pasadas con material de reemplazo (oclusión ambiental) descartan las caras traseras aunque el material sea
 * de doble cara: con caras mal orientadas se "veía" el árido a través de la chapa, como una arruga.
 */
function orient<T extends BufferGeometry>(g: T, cx: number, cy: number, cz: number, outward: boolean): T {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i += 3) {
    const ax = p.getX(i), ay = p.getY(i), az = p.getZ(i);
    const ux = p.getX(i + 1) - ax, uy = p.getY(i + 1) - ay, uz = p.getZ(i + 1) - az;
    const vx = p.getX(i + 2) - ax, vy = p.getY(i + 2) - ay, vz = p.getZ(i + 2) - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (ax + p.getX(i + 1) + p.getX(i + 2)) / 3 - cx, my = (ay + p.getY(i + 1) + p.getY(i + 2)) / 3 - cy, mz = (az + p.getZ(i + 1) + p.getZ(i + 2)) / 3 - cz;
    if ((nx * mx + ny * my + nz * mz > 0) !== outward) {
      const bx = p.getX(i + 1), by = p.getY(i + 1), bz = p.getZ(i + 1);
      p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
      p.setXYZ(i + 2, bx, by, bz);
      if (uv) { const tu = uv.getX(i + 1), tv = uv.getY(i + 1); uv.setXY(i + 1, uv.getX(i + 2), uv.getY(i + 2)); uv.setXY(i + 2, tu, tv); }
    }
  }
  g.computeVertexNormals();
  return g;
}

/** Placas base con 4 bulones de anclaje bajo cada apoyo. */
function basePlates(c: Ctx, pts: [number, number][], size: number) {
  const plates: Matrix4[] = [], bolts: Matrix4[] = [];
  for (const [x, z] of pts) {
    plates.push(mat4(x, 0.008, z));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bolts.push(mat4(x + sx * (size / 2 - 0.035), 0.024, z + sz * (size / 2 - 0.035)));
  }
  c.kit.inst(new BoxGeometry(size, 0.016, size), 'steel', plates, { cast: false });
  if (c.tier.tier !== 'low') c.kit.inst(new CylinderGeometry(0.014, 0.014, 0.02, 6), 'galvP', bolts, { cast: false });
}

/** Barandas: postes instanciados + pasamanos, travesaño intermedio y rodapié. */
function railing(c: Ctx, path: Vec[], height: number, postSpacing: number, tube: number, toe = false, mat: MatKey = 'galvP') {
  const posts: [Vec, Vec][] = [];
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(len / postSpacing));
    for (let k = 0; k <= n; k++) {
      if (i > 0 && k === 0) continue;
      const t = k / n;
      const p: Vec = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      posts.push([p, [p[0], p[1] + height, p[2]]]);
    }
    for (const f of [1, 0.5]) c.kit.tube(mat, [a[0], a[1] + height * f, a[2]], [b[0], b[1] + height * f, b[2]], tube / 2);
    if (toe) {
      // rodapié de 10 cm
      c.kit.box(mat, len, 0.1, 0.008, (a[0] + b[0]) / 2, a[1] + 0.05, (a[2] + b[2]) / 2, 0, [0, -Math.atan2(b[2] - a[2], b[0] - a[0]), 0], { cast: false });
    }
  }
  c.kit.bars(mat, posts, tube, true);
}

/**
 * Mezclador planetario sobre su bastidor (abierto del lado +X, por donde sale la cinta), compuerta y manga de
 * descarga sobre la tolva de la cinta, accionamiento y tapa de inspección, y del lado −X la plataforma de
 * servicio con un tramo de escalera (como en la foto oficial: barandas pintadas del color de la planta).
 */
function mixer(c: Ctx, W: number, Lz: number) {
  const { kit, cfg, plan } = c;
  const M = cfg.parts.mixer;
  const VM = cfg.visual_details.mixer;
  const PF = cfg.parts.plant_frame;
  const d = plan.model.geometry_3d.mixer_drum_diameter, r = d / 2;
  const top = M.drum_top_y.value, h = M.drum_height.value, bot = top - h;
  const ls = PF.leg_section.value, fr = cfg.visual_details.frame.corner_radius, beam = cfg.visual_details.frame.beam_depth;
  const frameTop = PF.top_y.value, under = PF.underside_y.value;
  const ringH = 0.15, ringTop = bot + ringH, ringMid = bot + ringH / 2;
  const segs = kit.segs;
  const lx = W / 2 - ls / 2, lz = Lz / 2 - 0.04;

  // Bastidor: 4 columnas, anillo de vigas a la altura del fondo del tambor y largueros que lo abrazan
  const cols: [number, number][] = [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]];
  kit.bars('paint', cols.map(([x, z]) => [[x, 0, z], [x, ringTop, z]] as [Vec, Vec]), ls);
  basePlates(c, cols, ls * 2.2);
  // el lado +X no lleva viga ni larguero: por ahí sale la cinta, con cualquier pendiente y también al pivotar
  kit.box('paint', ls, ringH, Lz, -lx, ringMid, 0, fr);
  for (const sz of [-1, 1]) kit.box('paint', W, ringH, 0.08, 0, ringMid, sz * lz, fr);
  const bx = r + 0.09;
  if (bx < lx - ls) kit.box('paint', 0.1, ringH, Lz - 0.16, -bx, ringMid, 0, fr);
  // arriostrado bajo: travesaños en −X y ±Z y cruz en −X. El lado +X queda libre para la cinta.
  kit.box('paint', ls, beam, Lz - 0.08, -lx, (frameTop + under) / 2, 0, fr);
  for (const sz of [-1, 1]) kit.box('paint', W - ls, beam, 0.08, 0, (frameTop + under) / 2, sz * lz, fr);
  kit.bars('paint', [[[-lx, 0.1, -lz + 0.06], [-lx, under, lz - 0.06]], [[-lx, 0.1, lz - 0.06], [-lx, under, -lz + 0.06]]], cfg.visual_details.frame.brace_section);

  // Tambor: virola con zunchos, nervios verticales, fondo y tapa apenas cónica
  kit.cyl('paint', r, r, h, 0, top - h / 2, 0, 'y', segs);
  kit.cyl('paint', r + 0.025, r + 0.025, 0.07, 0, top - 0.035, 0, 'y', segs);
  kit.cyl('paint', r + 0.025, r + 0.025, 0.07, 0, bot + 0.035, 0, 'y', segs);
  kit.cyl('paint', r * 0.35, r - 0.01, 0.06, 0, top + 0.03, 0, 'y', segs);
  const ribs: Matrix4[] = [];
  const nRibs = 12;
  for (let i = 0; i < nRibs; i++) { const a = (i + 0.5) * (Math.PI * 2 / nRibs); ribs.push(mat4(Math.cos(a) * (r + 0.012), top - h / 2, Math.sin(a) * (r + 0.012), 0, -a, 0)); }
  kit.inst(new BoxGeometry(0.03, h - 0.14, 0.05), 'paint', ribs, { cast: false });
  // cierres de palanca en el borde de la tapa
  const latches: Matrix4[] = [];
  for (let i = 0; i < 8; i++) { const a = (i + 0.25) * (Math.PI / 4); latches.push(mat4(Math.cos(a) * (r + 0.04), top - 0.05, Math.sin(a) * (r + 0.04), 0, -a, 0)); }
  kit.inst(new BoxGeometry(0.03, 0.14, 0.05), 'steel', latches, { cast: false });
  // 3 apoyos con celda de carga (publicado: 3 × 5.000 kg)
  for (const a of [Math.PI, Math.PI / 3, -Math.PI / 3]) {
    const px = Math.cos(a) * (r + 0.09), pz = Math.sin(a) * (r + 0.09);
    kit.box('paint', 0.2, 0.05, 0.16, px, ringTop + 0.115, pz, 0.01, [0, -a, 0]);
    kit.box('paint', 0.012, 0.16, 0.16, px, ringTop + 0.19, pz, 0, [0, -a, 0], { cast: false });
    kit.cyl('steel', 0.045, 0.045, 0.09, px, ringTop + 0.045, pz, 'y', 10, false, { cast: false });
  }

  // Accionamiento sobre la tapa: reductor planetario + motor vertical con tapa de ventilador y caja de bornes
  const ds = M.drive_size;
  const dx = -d * VM.drive_offset_ratio;
  const gearTop = top + 0.06 + (M.drive_top_y.value - top - 0.06) * 0.42;
  kit.cyl('motorBlack', ds.w * 0.62, ds.w * 0.66, gearTop - top - 0.05, dx, (gearTop + top + 0.05) / 2, 0, 'y', segs);
  kit.cyl('motorBlack', ds.w * 0.7, ds.w * 0.7, 0.03, dx, top + 0.075, 0, 'y', segs);
  const mr = ds.w * 0.36, mTop = M.drive_top_y.value;
  kit.cyl('motorBlack', mr, mr, mTop - gearTop - 0.08, dx, (mTop - 0.08 + gearTop) / 2, 0, 'y', segs);
  kit.cyl('motorBlack', mr * 1.06, mr * 1.06, 0.08, dx, mTop - 0.04, 0, 'y', segs);
  const fins: Matrix4[] = [];
  for (let i = 0; i < 5; i++) fins.push(mat4(dx, gearTop + 0.08 + i * ((mTop - gearTop - 0.24) / 4), 0));
  kit.inst(new CylinderGeometry(mr * 1.08, mr * 1.08, 0.012, Math.max(10, Math.round(segs / 2))), 'motorBlack', fins, { cast: false });
  kit.box('steel', 0.12, 0.12, 0.09, dx, (mTop + gearTop) / 2, -(mr + 0.04), 0.012);
  // acometida eléctrica en caño: sube por la columna +X/−Z, sigue la viga y la virola hasta la caja de bornes
  {
    const zs = -Math.sqrt(Math.max(0.01, r * r - dx * dx)) - 0.03;
    const pts: Vec[] = [[lx - 0.08, under - 0.06, -lz - 0.05], [lx - 0.08, ringTop + 0.03, -lz - 0.05], [dx, ringTop + 0.03, -lz - 0.05], [dx, ringTop + 0.03, zs], [dx, top + 0.1, zs], [dx, top + 0.1, -(mr + 0.04)], [dx, (mTop + gearTop) / 2 - 0.06, -(mr + 0.04)]];
    for (let i = 0; i < pts.length - 1; i++) kit.tube('galvP', pts[i], pts[i + 1], 0.014, 6, { cast: false });
  }
  // tapa de inspección con bisagras, manija e interruptor de seguridad, del lado de la plataforma
  {
    const ha = Math.PI + (plan.stairs[0].zTop > 0 ? -0.85 : 0.85), hr = r * 0.6;
    const hx = Math.cos(ha) * hr, hz = Math.sin(ha) * hr;
    kit.box('paint', 0.56, 0.05, 0.44, hx, top + 0.075, hz, 0.02, [0, -ha, 0]);
    kit.box('paint', 0.6, 0.02, 0.48, hx, top + 0.045, hz, 0.008, [0, -ha, 0], { cast: false });
    const ux = Math.cos(ha), uz = Math.sin(ha), tx = -uz, tz = ux;
    kit.tube('galvP', [hx + ux * 0.2 + tx * 0.1, top + 0.13, hz + uz * 0.2 + tz * 0.1], [hx + ux * 0.2 - tx * 0.1, top + 0.13, hz + uz * 0.2 - tz * 0.1], 0.011, 6);
    for (const sd of [-1, 1]) {
      kit.box('steel', 0.05, 0.035, 0.07, hx - ux * 0.27 + tx * sd * 0.14, top + 0.085, hz - uz * 0.27 + tz * sd * 0.14, 0, [0, -ha, 0], { cast: false });
      kit.tube('galvP', [hx + ux * 0.2 + tx * sd * 0.1, top + 0.1, hz + uz * 0.2 + tz * sd * 0.1], [hx + ux * 0.2 + tx * sd * 0.1, top + 0.13, hz + uz * 0.2 + tz * sd * 0.1], 0.011, 6);
    }
    kit.box('capYellow', 0.07, 0.05, 0.05, hx + ux * 0.3 + tx * 0.2, top + 0.09, hz + uz * 0.3 + tz * 0.2, 0.008, [0, -ha, 0], { cast: false });
  }
  // venteo de la tapa
  kit.cyl('paint', 0.08, 0.08, 0.22, r * 0.45, top + 0.16, -r * 0.5, 'y', 12);
  kit.cyl('paint', 0.1, 0.1, 0.02, r * 0.45, top + 0.27, -r * 0.5, 'y', 12, false, { cast: false });

  // Compuerta de descarga bajo el tambor, centrada sobre la tolva de recepción de la cinta: marco, cilindro
  // neumático, tolvín de chapa y manga de goma que entra en la tolva (por ahí cae la mezcla a la cinta)
  {
    const gate = VM.gate_size;
    const conv = plan.conveyor, fi = cfg.visual_details.conveyor.funnel_inlet;
    const gx = Math.max(-r + gate / 2 + 0.08, Math.min(r - gate / 2 - 0.08, conv.inlet.x + 0.1 + fi.l / 2));
    const gz = Math.max(-r + gate / 2 + 0.08, Math.min(r - gate / 2 - 0.08, conv.inlet.z));
    kit.cyl('paint', r - 0.02, r - 0.02, 0.03, 0, bot - 0.015, 0, 'y', segs, false, { cast: false });
    kit.box('steel', gate + 0.16, 0.08, gate + 0.16, gx, bot - 0.06, gz, 0.012);
    kit.cyl('galvP', 0.04, 0.04, 0.42, gx - 0.1, bot - 0.06, gz - gate / 2 - 0.15, 'x', 10);
    kit.cyl('galvP', 0.014, 0.014, 0.3, gx + 0.22, bot - 0.06, gz - gate / 2 - 0.15, 'x', 6);
    kit.box('steel', 0.05, 0.07, 0.08, gx - 0.33, bot - 0.06, gz - gate / 2 - 0.12, 0);
    const y0 = conv.inlet.y + 0.38; // boca de la tolva de la cinta (supuesto visual)
    const ch = Math.max(0.05, bot - 0.1 - y0);
    kit.box('rubber', gate + 0.06, ch, gate + 0.06, gx, bot - 0.1 - ch / 2, gz, 0.008);
    // faldón semicircular bajo el tambor, del lado de la cinta
    kit.add(new CylinderGeometry(r - 0.04, r - 0.04, 0.16, segs, 1, true, 0, Math.PI), 'paint', mat4(0, bot - 0.08, 0), { cast: false });
    for (const sd of [-1, 1]) {
      kit.box('rubberDS', gate + 0.04, 0.2, 0.01, gx, y0 - 0.08, gz + sd * (gate / 2 + 0.02), 0, [0, 0, 0], { cast: false });
      kit.box('rubberDS', 0.01, 0.2, gate + 0.04, gx + sd * (gate / 2 + 0.02), y0 - 0.08, gz, 0, [0, 0, 0], { cast: false });
    }
    kit.boxM('galvP', gate + 0.1, 0.03, gate + 0.1, gx, y0 + 0.02, gz, [0, 0, 0], { cast: false });
    c.anchors.mixerGate = [gx, bot, gz];
    c.anchors.mixerOutlet = [gx, y0 - 0.18, gz];
    c.anchors.gateSize = gate;
  }

  // Plataforma de servicio (lado −X): piso de rejilla recortado contra el tambor, bastidor, postes a la losa,
  // baranda con rodapié y un tramo de escalera paralelo a la planta
  {
    const sv = plan.service, st = plan.stairs[0];
    const m = st.dir < 0 ? 1 : -1; // la escalera baja hacia +Z (m = 1) o −Z (m = −1)
    const th = 0.03, y = sv.deckY;
    const xo = sv.xOut, xi = sv.xIn, zE = Lz / 2;
    const xs = st.x + st.width / 2 + 0.02; // borde interior del tramo
    const zT = Math.abs(st.zTop);
    const ext = zT - zE > 0.02;
    const rc = r + 0.03, zc = Math.sqrt(rc * rc - xi * xi);
    const shape = new Shape();
    shape.moveTo(xo, -m * zE);
    shape.lineTo(xi, -m * zE);
    shape.lineTo(xi, -m * zc);
    const a0 = Math.atan2(-m * zc, xi), a1 = Math.atan2(m * zc, xi);
    shape.absarc(0, 0, rc, a0, a1, m > 0);
    shape.lineTo(xi, m * zE);
    if (ext) { shape.lineTo(xs, m * zE); shape.lineTo(xs, m * zT); }
    shape.lineTo(xo, m * zT);
    shape.closePath();
    const deck = new ExtrudeGeometry(shape, { depth: th, bevelEnabled: false, curveSegments: Math.max(10, Math.round(segs / 2)) });
    deck.rotateX(Math.PI / 2);
    const uv = deck.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * 1.6);
    kit.add(deck, 'mesh', mat4(0, y, 0), { cast: true });
    // bastidor del piso: perfil de borde y viguetas
    const yb = y - th - 0.06;
    const zA = -m * zE, zB = m * zT;
    kit.box('paint', 0.06, 0.12, Math.abs(zB - zA), xo + 0.03, yb, (zA + zB) / 2, 0.008);
    const joists = Math.max(2, Math.round(Math.abs(zB - zA) / 0.6));
    for (let i = 0; i <= joists; i++) {
      const z = zA + ((zB - zA) * i) / joists;
      const x1 = Math.abs(z) > zE - 0.01 && ext && Math.sign(z) === m && Math.abs(z) > zE + 0.01 ? xs : -lx;
      kit.box('paint', x1 - xo, 0.1, 0.05, (x1 + xo) / 2, yb + 0.01, z - Math.sign(z - (zA + zB) / 2) * 0.025, 0.006, [0, 0, 0], { cast: false });
    }
    // postes del borde exterior con placa base y cartela
    const posts: [number, number][] = [[xo + 0.06, zA + m * 0.06], [xo + 0.06, zB - m * 0.06]];
    if (Math.abs(zB - zA) > 2.6) posts.push([xo + 0.06, (zA + zB) / 2]);
    kit.bars('paint', posts.map(([px, pz]) => [[px, 0, pz], [px, y - th - 0.12, pz]] as [Vec, Vec]), 0.08);
    basePlates(c, posts, 0.2);
    for (const [px, pz] of posts) kit.bar('paint', [px, y - th - 0.5, pz], [px + 0.38, y - th - 0.1, pz], 0.045, { cast: false });
    // baranda: todo el borde exterior y los extremos, abierta solo en la llegada de la escalera
    const e = 0.035, rh = VM.railing_height;
    const B: Vec[] = [[xo + e, y, m * (zT - e)], [xo + e, y, -m * (zE - e)], [xi - 0.02, y, -m * (zE - e)]];
    const A: Vec[] = ext ? [[xs, y, m * (zT - e)], [xs, y, m * (zE - e)], [xi - 0.02, y, m * (zE - e)]] : [[xs, y, m * (zE - e)], [xi - 0.02, y, m * (zE - e)]];
    railing(c, B, rh, VM.railing_post_spacing, VM.rail_tube_d, true, 'paint');
    railing(c, A, rh, VM.railing_post_spacing, VM.rail_tube_d, true, 'paint');

    // Escalera: zancas, peldaños de rejilla y pasamanos a ambos lados; arranca sobre la losa
    const zFoot = st.zTop + m * st.run;
    const n = Math.max(3, Math.round(st.topY / 0.22));
    const treads: Matrix4[] = [];
    for (let i = 1; i < n; i++) treads.push(mat4(st.x, (st.topY * i) / n - 0.015, st.zTop + m * st.run * (1 - i / n)));
    kit.inst(new BoxGeometry(st.width - 0.07, 0.03, 0.21), 'mesh', treads);
    kit.inst(new BoxGeometry(st.width - 0.07, 0.035, 0.02), 'paint', treads.map((t) => t.clone().multiply(mat4(0, 0, m * 0.105))), { cast: false });
    const slope = Math.hypot(st.run, st.topY);
    for (const sd of [-1, 1]) {
      const sx = st.x + sd * (st.width / 2 - 0.018);
      kit.add(new BoxGeometry(0.035, 1, 0.17), 'paint', segmentMatrix([sx, 0.06, zFoot], [sx, st.topY - 0.06, st.zTop]));
      // pasamanos paralelo a la zanca + travesaño intermedio y 3 postes
      const hr = 0.95;
      const p0: Vec = [sx, 0.02, zFoot], p1: Vec = [sx, st.topY, st.zTop];
      const at = (t: number, dy: number): Vec => [sx, p0[1] + (p1[1] - p0[1]) * t + dy, p0[2] + (p1[2] - p0[2]) * t];
      for (const f of [1, 0.5]) kit.tube('paint', at(0.04, hr * f), at(1, hr * f + (f === 1 ? rh - hr : 0)), VM.rail_tube_d / 2);
      kit.bars('paint', [0.04, 0.52, 1].map((t) => [at(t, 0.02), at(t, t === 1 ? rh : hr)] as [Vec, Vec]), VM.rail_tube_d, true);
      kit.box('steel', 0.1, 0.012, 0.16, sx, 0.006, zFoot + m * 0.02, 0, [0, 0, 0], { cast: false });
    }
    void slope;
  }

  // opcionales sobre el mezclador
  const SE = cfg.parts.small_equipment;
  if (c.sel.dust_filter === true) {
    const { x: fx, z: fz } = dustFilterSpot(cfg, plan);
    {
      // UV en metros ×3: la flor del galvanizado no se estira sobre el cuerpo del filtro
      const fg = new CylinderGeometry(SE.dust_filter.diameter / 2, SE.dust_filter.diameter / 2, SE.dust_filter.h, segs);
      const fuv = fg.attributes.uv;
      for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * SE.dust_filter.diameter * 9.4, fuv.getY(i) * SE.dust_filter.h * 3);
      kit.add(fg, 'galvP', mat4(fx, top + 0.06 + SE.dust_filter.h / 2, fz));
    }
    kit.cyl('galvP', SE.dust_filter.diameter / 2 + 0.03, SE.dust_filter.diameter / 2 + 0.03, 0.06, fx, top + 0.09 + SE.dust_filter.h, fz, 'y', segs);
  }
  if (c.sel.fibre_dispenser === true) {
    // dosificador de fibras sobre la plataforma, contra la baranda exterior
    const f = SE.fibre_dispenser, sv = plan.service;
    const fx = sv.xOut + f.w / 2 + 0.1, fz = -Math.sign(plan.stairs[0].zTop) * (Lz / 2 - f.d / 2 - 0.1);
    kit.boxOn('paint', f.w, f.h, f.d, fx, sv.deckY, fz, 0.04);
    kit.boxOn('steel', f.w * 0.7, 0.06, f.d * 0.7, fx, sv.deckY + f.h, fz, 0.02);
  }
}

/** Unidad de tolvas: 2 tolvas lado a lado en X. */
function hopperUnit(c: Ctx, zc: number, unitLen: number, frameW: number, hopperIndex: { n: number }) {
  const { kit, cfg, plan, sel } = c;
  const HU = cfg.parts.hopper_unit;
  const VH = cfg.visual_details.hopper;
  const frameTop = cfg.parts.plant_frame.top_y.value;
  const rimTop = plan.rimTop;
  const over = HU.rim_overhang.value;
  const straight = VH.straight_wall_height + (rimTop - HU.rim_top_y.value);
  const yb = rimTop - straight;
  const perUnit = HU.hoppers_per_unit.value;
  const wx = frameW / perUnit;
  const lz = unitLen + over * 2;
  const r = VH.corner_radius;
  const cover = String(sel.hopper_cover);
  const grid: Matrix4[] = [];
  for (let i = 0; i < perUnit; i++) {
    const hx = -frameW / 2 + wx * (i + 0.5);
    const midY = (rimTop + HU.outlet_y.value) / 2 + 0.3;
    kit.add(orient(hopperGeometry(wx, lz, rimTop, straight, HU.outlet_y.value, VH.outlet_size, VH.outlet_size), 0, midY, 0, false), 'paintFlat', mat4(hx, 0, zc));
    // chapa interior con las caras hacia adentro y piel exterior con las caras hacia afuera (ver orient)
    kit.add(orient(hopperGeometry(wx + 0.12, lz + 0.12, rimTop - 0.004, straight, HU.outlet_y.value - 0.06, VH.outlet_size + 0.12, VH.outlet_size + 0.12), 0, midY, 0, true), 'paintFlat', mat4(hx, 0, zc));
    // contenido
    if (cover === 'none') {
      const heap = heapGeometry(wx - 0.12, lz - 0.12, 0.22, Math.max(6, Math.round(kit.segs / 3)));
      kit.add(heap, hopperIndex.n % 2 === 0 ? 'sand' : 'gravel', mat4(hx, rimTop - VH.fill_below_rim, zc), { cast: false });
      // rejilla de protección sobre la boca (barras transversales + 2 largueros)
      const nb = Math.max(4, Math.round(lz / 0.3));
      for (let b = 1; b < nb; b++) grid.push(mat4(hx, rimTop - 0.05, zc - lz / 2 + (lz * b) / nb));
      for (const gx of [-wx / 6, wx / 6]) kit.box('steel', 0.014, 0.04, lz - 0.08, hx + gx, rimTop - 0.075, zc, 0, [0, 0, 0], { cast: false });
    }
    // vibrador en la pared exterior recta
    const k = hopperIndex.n;
    if (k < Number(sel.vibrators)) {
      const v = cfg.parts.small_equipment.vibrator;
      const sx = i === 0 ? -1 : 1;
      // vibrador: cuerpo rojo con tapas de las masas excéntricas y placa de fijación
      const vx = hx + sx * (wx / 2 + v.d / 2), vy = yb + v.h / 2 + 0.08, vz = zc - lz / 4;
      kit.cyl('vibRed', v.h * 0.46, v.h * 0.46, v.w * 0.62, vx, vy, vz, 'z', 12);
      for (const se of [-1, 1]) kit.cyl('steel', v.h * 0.5, v.h * 0.5, v.w * 0.19, vx, vy, vz + se * v.w * 0.405, 'z', 12);
      kit.box('steel', 0.02, v.h * 1.2, v.w * 0.7, hx + sx * (wx / 2 + 0.012), vy, vz, 0.004, [0, 0, 0], { cast: false });
    }
    if (k < Number(sel.bulk_bag_splitters)) {
      // cuchilla rompe-bolsas: perfil en A a lo largo de Z sobre la tolva
      const bl = lz * 0.7;
      kit.add(new BoxGeometry(0.03, 0.42, bl), 'galvP', mat4(hx, rimTop - 0.12, zc, 0, 0, 0));
      kit.bar('galvP', [hx - wx / 2 + 0.05, rimTop - 0.3, zc], [hx, rimTop + 0.1, zc], 0.05);
      kit.bar('galvP', [hx + wx / 2 - 0.05, rimTop - 0.3, zc], [hx, rimTop + 0.1, zc], 0.05);
    }
    if (cover === 'automated') {
      kit.box('coverAuto', wx - 0.02, 0.04, lz - 0.02, hx, rimTop + 0.02, zc, 0.015);
      kit.cyl('steel', 0.09, 0.09, wx - 0.04, hx, rimTop + 0.1, zc + lz / 2 - 0.1, 'x', kit.segs);
    } else if (cover === 'pvc_manual') {
      kit.box('coverPvc', wx + 0.04, 0.03, lz + 0.04, hx, rimTop + 0.04, zc, 0.012);
      kit.cyl('galvP', 0.05, 0.05, 0.25, hx + wx / 2 - 0.2, rimTop - 0.25, zc + lz / 2 + 0.05, 'x', 10);
    }
    hopperIndex.n++;
  }
  kit.inst(new BoxGeometry(wx - 0.1, 0.03, 0.014), 'steel', grid, { cast: false });
  // borde superior: labio plegado e inclinado hacia afuera (como en las fotos), nítido y sin sombra propia
  const lip = 0.16, la = 0.6;
  const lo = (lip / 2) * Math.sin(la), lu = (lip / 2) * Math.cos(la);
  for (const sz of [-1, 1]) kit.box('paint', frameW + 0.12 + lo * 4, lip, 0.014, 0, rimTop + lu - 0.01, zc + sz * (lz / 2 + 0.06 + lo), 0, [sz * la, 0, 0], { cast: false });
  for (const sx of [-1, 1]) kit.box('paint', 0.014, lip, lz + 0.12 + lo * 4, sx * (frameW / 2 + 0.06 + lo), rimTop + lu - 0.01, zc, 0, [0, 0, -sx * la], { cast: false });
  kit.box('paint', 0.14, 0.03, lz + 0.1, 0, rimTop - 0.01, zc, 0.008, [0, 0, 0], { cast: false });
  for (const sx of [-1, 1]) kit.box('paint', 0.07, 0.03, lz + 0.14, sx * (frameW / 2 + 0.03), rimTop - 0.012, zc, 0, [0, 0, 0], { cast: false });
  for (const sz of [-1, 1]) kit.box('paint', frameW + 0.14, 0.03, 0.07, 0, rimTop - 0.012, zc + sz * (lz / 2 + 0.03), 0, [0, 0, 0], { cast: false });
  // columnas de esquina
  const cs = cfg.parts.plant_frame.leg_section.value * 0.9;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    kit.box('paint', cs, yb - frameTop + 0.05, cs, sx * (frameW / 2 - cs / 2), (yb + frameTop) / 2, zc + sz * (unitLen / 2 - cs / 2), r);
  }
  // Laterales como en la foto de Videbaek: guarda de malla en diagonal (triángulo que sube hacia el mezclador),
  // paneles cerrados con cruz de refuerzo hasta casi el piso, patín inferior y cáncamos en las esquinas
  const sgn = Math.sign(zc) || 1;
  const zIn = zc - sgn * (unitLen / 2 - cs), zOut = zc + sgn * (unitLen / 2 - cs);
  const ls2 = cfg.parts.plant_frame.leg_section.value, underY = cfg.parts.plant_frame.underside_y.value;
  for (const sx of [-1, 1]) {
    const px = sx * (frameW / 2 - 0.012);
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([px, frameTop, zOut, px, frameTop, zIn, px, yb, zIn], 3));
    g.setAttribute('uv', new Float32BufferAttribute([zOut / 0.6, frameTop / 0.6, zIn / 0.6, frameTop / 0.6, zIn / 0.6, yb / 0.6], 2));
    g.computeVertexNormals();
    kit.add(g, 'mesh', undefined, { cast: false });
    kit.bar('paint', [px, frameTop, zOut], [px, yb, zIn], 0.04, { cast: false });
    // panel inferior cerrado con cruz estampada
    const pl = unitLen - ls2 * 2 - 0.04, py = (underY + 0.14) / 2, ph = underY - 0.14;
    kit.box('paintFlat', 0.015, ph, pl, sx * (frameW / 2 - ls2 / 2), py, zc, 0.004);
    for (const d of [-1, 1]) kit.bar('paint', [sx * (frameW / 2 - ls2 / 2 + 0.012), py - d * (ph / 2 - 0.04), zc - pl / 2 + 0.04], [sx * (frameW / 2 - ls2 / 2 + 0.012), py + d * (ph / 2 - 0.04), zc + pl / 2 - 0.04], 0.025, { cast: false });
    // patín
    kit.box('paint', ls2, 0.1, unitLen + 0.1, sx * (frameW / 2 - ls2 / 2), 0.05, zc, 0.01);
  }
  kit.box('paint', frameW - ls2 * 2, underY - 0.14, 0.015, 0, (underY + 0.14) / 2, zOut + sgn * (cs - ls2 / 2), 0.004);
  const lugs: Matrix4[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lugs.push(mat4(sx * (frameW / 2 + 0.085), rimTop - 0.2, zc + sz * (lz / 2 - 0.25), 0, Math.PI / 2, 0));
  kit.inst(new TorusGeometry(0.05, 0.016, 6, 12), 'steel', lugs, { cast: false });
  // rótulo en las dos caras largas: recuadro oscuro con "fibo" en blanco (provisorio, sin isotipo) en la esquina
  // exterior de la franja superior y, al lado, el número de la tolva de esa cara
  const firstN = hopperIndex.n - perUnit;
  for (const sx of [-1, 1]) {
    const px = sx * (frameW / 2 + 0.066), py = yb + straight * 0.5;
    const ph = Math.min(0.46, straight - 0.2), pw = ph * 1.3;
    const zl = zc + sgn * (lz / 2 - 0.45 - pw / 2);
    kit.add(new PlaneGeometry(pw, ph), 'siloLabel', mat4(px, py, zl, 0, sx * Math.PI / 2, 0), { cast: false });
    const n = firstN + (sx < 0 ? 0 : perUnit - 1);
    const dg = new PlaneGeometry(ph * 0.72, ph * 0.72);
    const duv = dg.attributes.uv;
    for (let i = 0; i < duv.count; i++) duv.setX(i, (Math.min(7, n) + duv.getX(i)) / 8);
    kit.add(dg, 'digits', mat4(px, py, zl - sgn * (pw / 2 + ph * 0.5), 0, sx * Math.PI / 2, 0), { cast: false });
  }
}

async function buildFFS(c: Ctx) {
  const { kit, cfg, plan } = c;
  const g = plan.ffs!;
  const PF = cfg.parts.plant_frame;
  const frameTop = PF.top_y.value, under = PF.underside_y.value;
  const ls = PF.leg_section.value;
  const fw = g.plant_frame_width;
  const beam = cfg.visual_details.frame.beam_depth;
  const fr = cfg.visual_details.frame.corner_radius;
  // vigas longitudinales (unidades de tolvas) y de la sección del mezclador
  const legX = fw / 2 - ls / 2;
  const hopperIndex = { n: 0 };
  for (const zc of g.hopper_unit_z_centers) {
    const z0 = zc - g.hopper_unit_length / 2, z1 = zc + g.hopper_unit_length / 2;
    for (const sx of [-1, 1]) kit.box('paint', ls, beam, g.hopper_unit_length, sx * legX, (frameTop + under) / 2, zc, fr);
    for (const z of [z0 + ls / 2, z1 - ls / 2]) kit.box('paint', fw, beam, ls, 0, (frameTop + under) / 2, z, fr);
    const n = cfg.parts.plant_frame.legs_per_hopper_unit.value / 2;
    const zs: number[] = [];
    for (let i = 0; i < n; i++) zs.push(z0 + ls / 2 + (g.hopper_unit_length - ls) * (n === 1 ? 0 : i / (n - 1)));
    legsAndBraces(c, [-legX, legX], zs, under);
    hopperUnit(c, zc, g.hopper_unit_length, fw, hopperIndex);
    await c.pause();
  }
  // sección del mezclador
  mixer(c, g.mixer_section_width, g.mixer_section_length);
  await c.pause();
  // Cinta de pesaje bajo cada unidad de tolvas (bastidor galvanizado, banda, motorreductor azul como en las
  // fotos) y elevación cerrada hasta la tapa del mezclador (supuesto: fibo no publica cómo sube el árido)
  const top = cfg.parts.mixer.drum_top_y.value, ml = g.mixer_section_length;
  for (const zc of g.hopper_unit_z_centers) {
    const sg = Math.sign(zc) || 1;
    const zIn = sg * (ml / 2 - 0.02), zOut = zc + sg * (g.hopper_unit_length / 2 - 0.2);
    const len = Math.abs(zOut - zIn), zm = (zIn + zOut) / 2;
    const wb = 1.56; // cubre las bocas de las dos tolvas de la unidad (supuesto)
    for (const sx of [-1, 1]) kit.boxM('galvP', 0.012, 0.18, len, sx * (wb / 2 + 0.03), 0.9, zm);
    kit.box('belt', wb, 0.02, len - 0.06, 0, 0.975, zm);
    kit.box('rubber', wb, 0.012, len - 0.1, 0, 0.83, zm, 0, [0, 0, 0], { cast: false });
    for (const ze of [zIn + sg * 0.05, zOut - sg * 0.02]) kit.cyl('steel', 0.07, 0.07, wb + 0.04, 0, 0.905, ze, 'x', 12);
    kit.cyl('gearBlue', 0.075, 0.075, 0.26, wb / 2 + 0.2, 0.905, zOut - sg * 0.02, 'x', 12);
    kit.box('gearBlue', 0.12, 0.16, 0.16, wb / 2 + 0.07, 0.905, zOut - sg * 0.02, 0.015);
    kit.box('paint', 0.8, top + 0.22 - 0.8, 0.2, 0, (top + 0.22 + 0.8) / 2, sg * (ml / 2 - 0.1), 0.02);
    // cubierta de chapa antideslizante que baja en pendiente desde la unidad de tolvas hasta la tapa del mezclador
    {
      const z0 = sg * (ml / 2 + 0.05), y0c = plan.rimTop - 0.25, z1 = sg * (ml / 2 - 0.5), y1c = top + 0.1;
      const cl = Math.hypot(z1 - z0, y1c - y0c);
      kit.boxM('chequer', 1.5, 0.02, cl, 0, (y0c + y1c) / 2, (z0 + z1) / 2, [Math.atan2(-(y1c - y0c), z1 - z0), 0, 0]);
      for (const sx of [-1, 1]) kit.box('paint', 0.02, 0.3, cl, sx * 0.75, (y0c + y1c) / 2 - 0.12, (z0 + z1) / 2, 0, [Math.atan2(-(y1c - y0c), z1 - z0), 0, 0]);
    }
  }
  // módulo de extremo
  const em = cfg.parts.end_module.size_by_family[plan.family as 'F' | 'FS'];
  const eh = cfg.parts.end_module.height.value;
  const ez = g.end_module_z_center;
  kit.boxOn('paint', em.x, eh, em.z, 0, 0, ez, 0.05);
  kit.boxM('chequer', em.x + 0.04, 0.04, em.z + 0.04, 0, eh + 0.02, ez);
  for (const sx of [-0.25, 0.25]) kit.box('steel', 0.01, eh * 0.75, 0.02, sx * em.x, eh * 0.48, ez + em.z / 2 + 0.006);
  kit.box('steel', em.x * 0.9, 0.3, 0.02, 0, eh * 0.18, ez + em.z / 2 + 0.006, 0.005);
  // Tablero eléctrico en el extremo −Z: gabinete claro con puerta, manija y seccionador, sobre ménsulas; bandeja
  // portacables galvanizada por el lado +X hasta la sección del mezclador
  const eb = cfg.parts.electrical_box;
  const ex = fw / 2 - eb.size.w / 2 - 0.05, ey = eb.bottom_y.value + eb.size.h / 2, ez2 = g.plant_z_min - eb.size.d / 2 - 0.04;
  kit.box('kioskWhite', eb.size.w, eb.size.h, eb.size.d, ex, ey, ez2, 0.015);
  kit.box('kioskWhite', eb.size.w - 0.04, eb.size.h - 0.04, 0.012, ex, ey, ez2 - eb.size.d / 2 - 0.004, 0.008, [0, 0, 0], { cast: false });
  kit.box('steel', 0.02, 0.09, 0.02, ex - eb.size.w / 2 + 0.05, ey, ez2 - eb.size.d / 2 - 0.02, 0.004, [0, 0, 0], { cast: false });
  kit.box('capYellow', 0.07, 0.07, 0.012, ex + 0.07, ey + 0.1, ez2 - eb.size.d / 2 - 0.014, 0.006, [0, 0, 0], { cast: false });
  kit.cyl('vibRed', 0.022, 0.022, 0.03, ex + 0.07, ey + 0.1, ez2 - eb.size.d / 2 - 0.03, 'z', 10, false, { cast: false });
  for (const sy of [-1, 1]) kit.box('steel', eb.size.w * 0.8, 0.03, 0.04, ex, ey + sy * (eb.size.h / 2 - 0.06), ez2 + eb.size.d / 2 + 0.02, 0, [0, 0, 0], { cast: false });
  const trayX = fw / 2 + 0.07, trayY = under - 0.09;
  const tz0 = g.plant_z_min - 0.04, tz1 = -g.mixer_section_length / 2 + 0.04;
  kit.tube('rubber', [ex, eb.bottom_y.value, ez2], [ex, trayY + 0.03, ez2], 0.016, 6, { cast: false });
  kit.tube('rubber', [ex, trayY + 0.03, ez2], [trayX, trayY + 0.03, tz0 + 0.05], 0.016, 6, { cast: false });
  if (tz1 - tz0 > 0.3) {
    const tl = tz1 - tz0, tm = (tz0 + tz1) / 2;
    kit.boxM('galvP', 0.12, 0.012, tl, trayX, trayY, tm, [0, 0, 0], { cast: false });
    for (const sx of [-1, 1]) kit.boxM('galvP', 0.01, 0.05, tl, trayX + sx * 0.06, trayY + 0.02, tm, [0, 0, 0], { cast: false });
    for (const dx of [-0.03, 0, 0.03]) kit.tube('rubber', [trayX + dx, trayY + 0.022, tz0 + 0.05], [trayX + dx, trayY + 0.022, tz1], 0.011, 5, { cast: false });
    const brk: Matrix4[] = [];
    for (let i = 0; i <= Math.round(tl / 1.1); i++) brk.push(mat4(trayX - 0.03, trayY - 0.02, tz0 + 0.1 + ((tl - 0.2) * i) / Math.max(1, Math.round(tl / 1.1))));
    kit.inst(new BoxGeometry(0.14, 0.03, 0.03), 'galvP', brk, { cast: false });
  }
}

async function buildFP(c: Ctx) {
  const { kit, cfg, plan, sel } = c;
  const g = plan.fp!;
  const ls = cfg.parts.plant_frame.leg_section.value;
  const w = g.body_w_x, l = g.body_l_z;
  mixer(c, w, l);
  await c.pause();
  // gabinete técnico compacto en −Z
  {
    const gw = Math.min(1.2, w * 0.5), gx = Math.min(w / 4, w / 2 - gw / 2), gz = -l / 2 - 0.3;
    kit.boxOn('paint', gw, 1.6, 0.5, gx, 0, gz, 0.04);
    kit.boxM('chequer', gw + 0.03, 0.03, 0.53, gx, 1.615, gz);
    for (const sd of [-0.5, 0.5]) kit.box('kioskWhite', gw / 2 - 0.05, 1.3, 0.012, gx + sd * (gw / 2 - 0.01), 0.82, gz - 0.254, 0.008, [0, 0, 0], { cast: false });
    for (const sd of [-1, 1]) kit.box('steel', 0.02, 0.1, 0.02, gx + sd * 0.04, 0.95, gz - 0.27, 0.004, [0, 0, 0], { cast: false });
    kit.box('capYellow', 0.07, 0.07, 0.012, gx + gw / 4, 1.3, gz - 0.262, 0.006, [0, 0, 0], { cast: false });
    kit.cyl('vibRed', 0.022, 0.022, 0.03, gx + gw / 4, 1.3, gz - 0.275, 'z', 10, false, { cast: false });
  }

  // Inliner: cajas en una fila a lo largo de +Z
  const inl = plan.inliner!;
  const VH = cfg.visual_details.hopper;
  const boxL = inl.boxLength;
  const straight = VH.straight_wall_height * 1.6;
  const boxGeom = orient(hopperGeometry(inl.width, boxL - 0.06, inl.height, straight, inl.beltY + 0.35, inl.width * 0.3, boxL * 0.75), 0, inl.height - 0.3, 0, false);
  const mats: Matrix4[] = [];
  const legs: [Vec, Vec][] = [];
  const heaps: Matrix4[] = [];
  const heapsB: Matrix4[] = [];
  const logos: Matrix4[] = [];
  const legTop = inl.height - straight;
  for (let i = 0; i < inl.boxes; i++) {
    const zc = inl.startZ + boxL * (i + 0.5);
    mats.push(mat4(0, 0, zc));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push([[sx * (inl.width / 2 - ls / 2), 0, zc + sz * (boxL / 2 - ls / 2 - 0.03)], [sx * (inl.width / 2 - ls / 2), legTop, zc + sz * (boxL / 2 - ls / 2 - 0.03)]]);
    if (String(sel.hopper_cover) === 'none') (i % 2 === 0 ? heaps : heapsB).push(mat4(0, inl.height - VH.fill_below_rim, zc));
    for (const sx of [-1, 1]) logos.push(mat4(sx * (inl.width / 2 + 0.066), inl.height - straight / 2, zc, 0, sx * Math.PI / 2, 0));
    if (i < Number(sel.vibrators)) {
      const v = cfg.parts.small_equipment.vibrator;
      kit.box('vibRed', v.d, v.h, v.w, inl.width / 2 + v.d / 2, legTop + v.h / 2 + 0.1, zc - boxL / 4, 0.03);
    }
    if (String(sel.hopper_cover) === 'automated') {
      kit.box('coverAuto', inl.width - 0.02, 0.04, boxL - 0.08, 0, inl.height + 0.02, zc, 0.015);
      kit.cyl('steel', 0.09, 0.09, inl.width - 0.04, 0, inl.height + 0.1, zc + boxL / 2 - 0.12, 'x', kit.segs);
    }
    if (i < Number(sel.bulk_bag_splitters)) {
      kit.add(new BoxGeometry(0.03, 0.42, boxL * 0.6), 'galvP', mat4(0, inl.height - 0.12, zc));
    }
  }
  kit.inst(boxGeom, 'paintFlat', mats);
  kit.inst(orient(hopperGeometry(inl.width + 0.12, boxL - 0.02, inl.height - 0.004, straight, inl.beltY + 0.29, inl.width * 0.3 + 0.12, boxL * 0.75 + 0.04), 0, inl.height - 0.3, 0, true), 'paintFlat', mats);
  kit.bars('paint', legs, ls);
  const hs = Math.max(4, Math.round(kit.segs / 4));
  kit.inst(heapGeometry(inl.width - 0.12, boxL - 0.2, 0.35, hs), 'sand', heaps, { cast: false });
  kit.inst(heapGeometry(inl.width - 0.12, boxL - 0.2, 0.35, hs), 'gravel', heapsB, { cast: false });
  kit.inst(new PlaneGeometry(0.6, 0.46), 'siloLabel', logos, { cast: false });
  // cinta de pesaje
  const beltLen = inl.weighing_belt_length;
  kit.boxM('galvP', cfg.inliner.feed_conveyor.width + 0.15, 0.22, beltLen, 0, inl.beltY - 0.11, inl.startZ + beltLen / 2);
  kit.box('belt', cfg.inliner.feed_conveyor.width, 0.02, beltLen, 0, inl.beltY + 0.01, inl.startZ + beltLen / 2);
  // tramo inclinado hasta la boca del mezclador
  const fc = cfg.inliner.feed_conveyor;
  const a: Vec = [0, inl.beltY, fc.from_z], b: Vec = [0, fc.outlet_y, fc.to_z];
  const len = Math.hypot(b[1] - a[1], b[2] - a[2]);
  const ang = Math.atan2(b[1] - a[1], a[2] - b[2]);
  const mid: Vec = [0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  kit.boxM('galvP', fc.width + 0.15, 0.22, len, mid[0], mid[1] - 0.11, mid[2], [ang, 0, 0]);
  kit.box('belt', fc.width, 0.02, len, mid[0], mid[1] + 0.01, mid[2], 0, [ang, 0, 0]);
  kit.bars('galvP', [[[-(fc.width / 2 + 0.05), 0, (a[2] + b[2]) / 2], [-(fc.width / 2 + 0.05), mid[1] - 0.2, (a[2] + b[2]) / 2]], [[fc.width / 2 + 0.05, 0, (a[2] + b[2]) / 2], [fc.width / 2 + 0.05, mid[1] - 0.2, (a[2] + b[2]) / 2]]], 0.1);
  kit.box('paint', 0.6, 0.5, 0.6, 0, fc.outlet_y - 0.3, fc.to_z - 0.15, 0.03);

  // Cinta bypass de áridos sueltos (publicado: "Add loose aggregates", venta directa desde el Inliner). Supuesto
  // visual: un desviador sobre la cinta pesadora vuelca por una canaleta lateral a la cola del bypass, que sube
  // por el lado −X (el opuesto al carril) hasta una manga sobre un punto de retiro marcado en la losa.
  if (sel.aggregate_bypass_conveyor === true) {
    const BP = cfg.visual_details.bypass_conveyor;
    const bz = bypassZ(inl.startZ, inl.boxLength, inl.boxes, BP.from_inliner_ratio);
    const bw = BP.belt_width, hw = bw / 2 + 0.06;
    const x0 = -BYPASS.tailX, y0 = BYPASS.tailY;
    const dy = BP.outlet_y - y0, Lb = BP.length;
    const an = Math.asin(dy / Lb), co = Math.cos(an), si = Math.sin(an);
    const at = (sd: number, nn = 0, zz = 0): Vec => [x0 - sd * co + nn * si, y0 + sd * si + nn * co, bz + zz];
    const rot: Vec = [0, 0, -an];
    // largueros, banda, retorno, rodillos y tambores (mismo lenguaje que la cinta de descarga)
    for (const sd of [-1, 1]) {
      const c0 = at(Lb / 2, -0.07, sd * hw);
      kit.boxM('galvP', Lb + 0.3, 0.22, 0.012, c0[0], c0[1], c0[2], rot);
      const c1 = at(Lb / 2, 0.04, sd * (hw + 0.022));
      kit.boxM('galvP', Lb + 0.3, 0.012, 0.045, c1[0], c1[1], c1[2], rot, { cast: false });
    }
    const cb = at(Lb / 2, 0.005), cr = at(Lb / 2, -0.2);
    kit.box('belt', Lb, 0.02, bw, cb[0], cb[1], cb[2], 0, rot);
    kit.box('rubber', Lb - 0.2, 0.012, bw * 0.96, cr[0], cr[1], cr[2], 0, rot, { cast: false });
    const idl: Matrix4[] = [];
    for (let sd = 0.5; sd < Lb - 0.3; sd += 0.9) { const q = at(sd, -0.045); idl.push(mat4(q[0], q[1], q[2], Math.PI / 2, 0, 0)); }
    kit.inst(new CylinderGeometry(0.04, 0.04, bw + 0.04, 8), 'steel', idl, { cast: false });
    for (const sd of [0, Lb]) { const q = at(sd, -0.1); kit.cyl('steel', 0.1, 0.1, bw + 0.03, q[0], q[1], q[2], 'z', 14); }
    const hd = at(Lb, -0.1);
    for (const sd of [-1, 1]) kit.cyl('capYellow', 0.075, 0.075, 0.05, hd[0], hd[1], hd[2] + sd * (hw + 0.03), 'z', 12);
    // cola: canaleta desde el borde de la cinta pesadora, tolvín con faldones y desviador con su cilindro
    {
      const wbHalf = cfg.inliner.feed_conveyor.width / 2;
      const sl = Math.hypot(BYPASS.tailX - wbHalf + 0.1, inl.beltY - y0 - 0.12);
      kit.boxM('galvP', sl, 0.012, bw + 0.2, -(wbHalf + BYPASS.tailX) / 2 + 0.02, (inl.beltY + y0 + 0.14) / 2, bz, [0, 0, Math.atan2(inl.beltY - y0 - 0.12, BYPASS.tailX - wbHalf + 0.1)]);
      for (const sd of [-1, 1]) {
        kit.boxM('galvP', BYPASS.tailX - wbHalf + 0.5, 0.34, 0.012, -(wbHalf + BYPASS.tailX + 0.4) / 2, y0 + 0.24, bz + sd * (bw / 2 + 0.1));
        const q = at(0.55, 0.11, sd * (bw / 2 - 0.04));
        kit.boxM('galvP', 0.9, 0.14, 0.01, q[0], q[1], q[2], rot);
        const q2 = at(0.55, 0.03, sd * (bw / 2 - 0.05));
        kit.box('rubberDS', 0.9, 0.06, 0.01, q2[0], q2[1], q2[2], 0, rot, { cast: false });
      }
      // desviador: pala oblicua sobre la cinta pesadora, brazo a un pivote y cilindro neumático
      kit.box('steel', 0.02, 0.13, wbHalf * 2 + 0.25, 0, inl.beltY + 0.09, bz, 0, [0, 0.62, 0]);
      kit.tube('galvP', [wbHalf + 0.12, inl.beltY + 0.16, bz - 0.5], [0, inl.beltY + 0.16, bz], 0.02, 6);
      kit.cyl('galvP', 0.035, 0.035, 0.42, wbHalf + 0.3, inl.beltY + 0.16, bz - 0.2, 'z', 10);
      kit.boxOn('steel', 0.08, inl.beltY + 0.2, 0.08, wbHalf + 0.3, 0, bz - 0.5, 0.008);
    }
    // dos caballetes en A con cruz y placas base
    const feet: [number, number][] = [];
    for (const f of [0.42, 0.82]) {
      const top = at(Lb * f, -0.19), H = top[1];
      const zt2 = hw - 0.02, zf = zt2 + 0.1 + 0.09 * H;
      for (const sd of [-1, 1]) {
        kit.bar('galvP', [top[0], 0.016, bz + sd * zf], [top[0], top[1], bz + sd * zt2], 0.07);
        kit.bar('galvP', [top[0], H * 0.14, bz - sd * (zf + (zt2 - zf) * 0.14)], [top[0], H * 0.88, bz + sd * (zf + (zt2 - zf) * 0.88)], 0.045, { cast: false });
        const up = at(Lb * f - Math.min(1.3, H * 0.6), -0.19);
        kit.bar('galvP', [top[0], 0.03, bz + sd * zf], [up[0], up[1], bz + sd * zt2], 0.045);
        feet.push([top[0], bz + sd * zf]);
      }
      kit.bar('galvP', [top[0], top[1], bz - zt2 - 0.05], [top[0], top[1], bz + zt2 + 0.05], 0.07, { cast: false });
      kit.bar('galvP', [top[0], H * 0.08, bz - zf * 0.97], [top[0], H * 0.08, bz + zf * 0.97], 0.045, { cast: false });
    }
    basePlates(c, feet, 0.2);
    // cabezal: capota negra y manga vertical hasta 1,6 m sobre el punto de retiro
    const sx2 = hd[0] - 0.2, sTop = hd[1] - 0.05, sBot = BYPASS.sockBottom;
    kit.add(new CylinderGeometry(0.28, 0.28, hw * 2 + 0.03, 14, 1, true, Math.PI, Math.PI * 0.9).rotateX(Math.PI / 2), 'rubberDS', mat4(hd[0], hd[1], hd[2], 0, 0, -an));
    for (const sd of [-1, 1]) kit.box('rubberDS', 0.5, 0.42, 0.01, hd[0] - 0.02, hd[1] - 0.02, bz + sd * (hw + 0.015), 0, rot, { cast: false });
    kit.add(new CylinderGeometry(0.3, 0.2, 0.24, 16, 1, true), 'rubberDS', mat4(sx2, sTop - 0.12, bz));
    kit.add(new CylinderGeometry(0.2, 0.2, Math.max(0.2, sTop - 0.24 - sBot), 16, 1, true), 'rubberDS', mat4(sx2, (sTop - 0.24 + sBot) / 2, bz));
    kit.cyl('galvP', 0.212, 0.212, 0.04, sx2, sTop - 0.27, bz, 'y', 16, true, { cast: false });
    // punto de retiro: recuadro cebrado en la losa y un big bag sobre tarima bajo la manga
    // V-011: rayas recortadas al interior del recuadro (antes se salían por los lados)
    {
      const ra = 0.6, dx = Math.cos(ra), dz = -Math.sin(ra), nx = -dz, nz = dx, hx = 1.0, hz = 1.15;
      for (let i = -4; i <= 4; i++) {
        const cx = nx * i * 0.48, cz = nz * i * 0.48;
        let t0 = -Infinity, t1 = Infinity;
        for (const [p0, d0, h] of [[cx, dx, hx], [cz, dz, hz]] as const) {
          const a = (-h - p0) / d0, b = (h - p0) / d0;
          t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
        }
        if (t1 - t0 < 0.3) continue;
        const tm = (t0 + t1) / 2;
        kit.box('marking', t1 - t0 - 0.1, 0.004, 0.14, sx2 + cx + dx * tm, 0.006, bz + cz + dz * tm, 0, [0, ra, 0], { cast: false, receive: false });
      }
    }
    for (const sd of [-1, 1]) {
      kit.box('marking', 2.2, 0.004, 0.09, sx2, 0.006, bz + sd * 1.25, 0, [0, 0, 0], { cast: false, receive: false });
      kit.box('marking', 0.09, 0.004, 2.5, sx2 + sd * 1.1, 0.006, bz, 0, [0, 0, 0], { cast: false, receive: false });
    }
    kit.boxOn('galvP', 1.1, 0.14, 1.1, sx2, 0.006, bz, 0.01);
    kit.boxOn('bigBag', 0.94, 1.0, 0.94, sx2, 0.146, bz, 0.09);
    for (const sxx of [-1, 1]) for (const szz of [-1, 1]) kit.tube('bigBag', [sx2 + sxx * 0.4, 1.12, bz + szz * 0.4], [sx2 + sxx * 0.3, 1.34, bz + szz * 0.3], 0.018, 5, { cast: false });
  }
}

/** La planta se arma en varias tareas (unidades de tolvas, mezclador, unión) para no bloquear el hilo. */
export async function buildPlant(cfg: FiboConfig, sel: Selection, plan: Plan, lib: MaterialLib, tier: TierSettings, pause: () => Promise<void>): Promise<Group> {
  const kit = new Kit(lib, tier);
  const c: Ctx = { cfg, sel, plan, kit, lib, tier, pause, anchors: { mixerGate: [0, 0, 0], mixerOutlet: [0, 0, 0], gateSize: 0 } };
  if (plan.ffs) await buildFFS(c);
  else await buildFP(c);
  await pause();
  const group = kit.build('plant');
  group.userData.anchors = c.anchors;
  return group;
}

