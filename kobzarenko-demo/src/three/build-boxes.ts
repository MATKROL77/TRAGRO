// Cajas envolventes de las piezas agregadas al remolque y al tractor (escalera, acumuladores, dirección forzada,
// pórtico del sinfín, mando de los esparcidores, bastidor de las cintas, tres puntos). Las anclas salen de las
// mismas fórmulas que usan los constructores, para que `collisions()` controle lo que de verdad se dibuja.
// Las piezas inclinadas se cubren con una fila de cajitas a lo largo; los tramos que por diseño nacen dentro de
// la caja gruesa de su propio equipo o del chasis se recortan.
import type { KzConfig } from '../config/types';
import type { Box3, Plan } from './plan';

type Vec = [number, number, number];
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Lanza: eje de cada viga (alto y medio ancho) y alto de la sección a lo largo. */
export function drawbarBeam(cfg: KzConfig, p: Plan) {
  const T = cfg.visual_details.trailer, d = p.drawbar;
  const rootY = p.chassis.bottom + T.drawbar_beam / 2 - T.drawbar_root_drop;
  const tipX = d.eyeX - 0.3, tipY = d.eyeY + 0.09, tipZ = 0.08, dbx0 = d.rootX - 0.5;
  const k = (x: number) => Math.min(1, Math.max(0, (x - dbx0) / (tipX - dbx0)));
  const beamAt = (x: number): [number, number] => [lerp(rootY, tipY, k(x)), lerp(T.rail_z, tipZ, k(x))];
  const dbH = (x: number) => lerp(T.drawbar_beam * 1.5, T.drawbar_beam, k(x));
  return { rootY, tipX, tipY, tipZ, dbx0, beamAt, dbH };
}

/** Escalera: plano de los largueros, pie, tope y posición lateral. */
export function ladderAt(cfg: KzConfig, p: Plan) {
  const T = cfg.visual_details.trailer, b = p.body;
  const platform = p.cover === 'platform', deckY = b.rimY - T.platform_drop, pdx = b.x1 + T.platform_depth;
  return {
    platform, deckY, pdx, x: platform ? pdx + 0.05 : b.x1 + 0.09, y0: T.ladder_foot_y + p.lift,
    // con plataforma la escalera queda a la altura del pie de apoyo: se corre hacia afuera para librar su manivela
    y1: platform ? deckY + T.platform_rail : b.topY - 0.12, z: platform ? -(b.halfIn - T.ladder_w / 2) : -T.ladder_z, w: T.ladder_w,
  };
}

/** Suspensión hidráulica: batería de acumuladores y bloque de válvulas detrás del bogie, a cada lado. */
export function accumulatorBank(cfg: KzConfig, p: Plan) {
  const T = cfg.visual_details.trailer, n = p.axles.length;
  const pitch = 0.18, bx = p.axles[n - 1].x - p.tyre.r - p.fender.gap - 0.16, vx = bx - pitch * n + 0.03;
  return { bx, by: p.chassis.bottom - 0.2, z: T.rail_z + T.rail_w / 2 + 0.2, pitch, vx, x0: vx - 0.06, x1: bx + 0.08 };
}

/** Dirección forzada: bola en el tractor, cilindro maestro sobre la viga izquierda y acumuladores. */
export function forcedSteerAt(cfg: KzConfig, p: Plan) {
  const d = p.drawbar, K = p.tractor.scale, db = drawbarBeam(cfg, p);
  const ball: Vec = [d.eyeX + 0.06 * K, d.eyeY + 0.08 * K, -0.25];
  const mx1 = d.eyeX - 0.55, [fy, fz] = db.beamAt(mx1);
  const ax = d.rootX + 0.75, [ay, az] = db.beamAt(ax);
  return { ball, mx1, my: fy + 0.02, mz: -(fz + 0.17), ax, ay: ay + db.dbH(ax) / 2, az: -az };
}

/**
 * Dirección forzada en la zona de ejes: unidad de centrado (bloque, dos acumuladores y manómetro) colgada a la
 * izquierda entre el guardabarros y la caja de herramientas, caños por fuera del larguero izquierdo y un par de
 * cilindros esclavos por delante de cada eje direccional.
 */
export function forcedSteerAxles(cfg: KzConfig, p: Plan) {
  const T = cfg.visual_details.trailer, c = p.chassis, tb = p.toolbox, r = p.tyre.r;
  const x0 = p.axles[0].x + r + p.fender.gap + T.fender_t + 0.07, x1 = tb.xMin - 0.07;
  const uw = Math.max(0.3, Math.min(0.4, x1 - x0)), ux = (x0 + x1) / 2;
  const pipeZ = -(T.rail_z + T.rail_w / 2 + 0.022), pipeY = c.bottom + 0.2;
  const steered = p.axles.filter((a) => a.steer !== 0);
  // medio ancho útil entre las ruedas (hasta el pivote) y posición de los cilindros
  const zz = p.wheelZ - p.tyre.w * 0.5 - 0.06;
  return { ux, uw, uy0: c.bottom - 0.32, uy1: c.bottom + 0.1, uz: -(p.body.halfOut - 0.1), pipeZ, pipeY, pipeX0: steered[steered.length - 1].x + 0.3, pipeX1: p.drawbar.rootX - 0.06, steered, zz, sx: 0.3, sy: r - 0.06 };
}

/** Juego de cardanes en reposo (sin tractor): sale de la caja de mando y descansa en una horquilla sobre la lanza. */
export function parkedShaft(cfg: KzConfig, p: Plan) {
  const T = cfg.visual_details.trailer, db = drawbarBeam(cfg, p);
  const gx = p.body.x1 + 0.5, gy = T.hitch_height + 0.52;
  const a: Vec = [gx + 0.17, gy, 0], len = Math.min(0.95, p.drawbar.eyeX - 0.12 - a[0]);
  const e: Vec = [a[0] + len, gy - 0.1, 0];
  const cx = a[0] + len * 0.62, cy = gy - 0.1 * 0.62, [by] = db.beamAt(cx);
  return { gx, gy, a, e, cx, cy, baseY: by + db.dbH(cx) / 2 };
}

/** Luces sobre la capota del esparcidor de discos (los discos taparían la barra de luces). */
export function hoodLamps(cfg: KzConfig, p: Plan) {
  const V = cfg.visual_details, b = p.body;
  return { x: b.x0 - V.rear.spreader_depth - 0.124, y: b.floorY + 0.55, zCluster: b.halfOut - 0.3, zTriangle: b.halfOut - 0.64 };
}

/** Sinfín: dónde el caño atraviesa el costado de la tolva, y los puntos de la cuna, el cilindro y el tensor (por fuera). */
export function augerSupport(p: Plan) {
  const [base, tip] = p.rear.path, b = p.body;
  const sd = tip.z < base.z ? -1 : 1, kw = (sd * (b.halfIn + 0.02) - base.z) / (tip.z - base.z);
  return { kw, kCradle: Math.min(0.82, kw + 0.17), kRam: Math.min(0.74, kw + 0.08), kStay: 0.92 };
}

/** Mando de los esparcidores: caja angular y árbol, por debajo de la barra de luces. */
export function spreaderDrive(cfg: KzConfig, p: Plan) {
  const T = cfg.visual_details.trailer, b = p.body;
  return { gbx: b.x0 - 0.42, gby: p.lightBarY - T.light_bar_h / 2 - 0.1, frontX: p.chassis.x0 + 1.6 };
}

/** Cintas: bastidor inferior, que pasa entre la barra de luces y el paragolpes. */
export function conveyorFrame(cfg: KzConfig, p: Plan) {
  const V = cfg.visual_details, T = V.trailer, b = p.body;
  const fz = cfg.shared.beet_conveyor.belt_width / 2 + 0.07;
  return { fz, fx: b.x0 - V.rear.chute_depth - 0.25, fy: T.bumper_y + T.bumper_h / 2 + 0.07, postX: p.chassis.x0 + 0.3 };
}

export function extraBoxes(cfg: KzConfig, p: Plan, withTractor: boolean): Box3[] {
  const V = cfg.visual_details, T = V.trailer, R = V.rear, TR = V.tractor;
  const b = p.body, c = p.chassis, r = p.rear, out: Box3[] = [];
  const box = (name: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    if (x1 - x0 < 0.01 || y1 - y0 < 0.01 || z1 - z0 < 0.01) return;
    out.push({ name, xMin: x0, xMax: x1, yMin: y0, yMax: y1, zMin: z0, zMax: z1 });
  };
  const at = (name: string, q: Vec, hx: number, hy: number, hz: number) => box(name, q[0] - hx, q[0] + hx, q[1] - hy, q[1] + hy, q[2] - hz, q[2] + hz);
  // fila de cajitas sobre un tramo inclinado, separadas sobre su eje dominante (no se pisan entre sí)
  const seg = (name: string, u: Vec, v: Vec, h: number, k0 = 0.12, k1 = 0.88) => {
    const dd = [Math.abs(v[0] - u[0]), Math.abs(v[1] - u[1]), Math.abs(v[2] - u[2])], L = Math.max(...dd) * (k1 - k0);
    const n = Math.max(1, Math.floor(L / (2 * h + 0.01)));
    for (let i = 0; i < n; i++) {
      const k = lerp(k0, k1, (i + 0.5) / n);
      at(`${name}:${i}`, [lerp(u[0], v[0], k), lerp(u[1], v[1], k), lerp(u[2], v[2], k)], h, h, h);
    }
  };
  const LR = (s: number) => (s < 0 ? 'L' : 'R');

  // escalera
  const l = ladderAt(cfg, p);
  box('ladder', l.x - 0.03, l.x + 0.03, l.y0, l.y1, l.z - l.w / 2 - 0.011, l.z + l.w / 2 + 0.011);

  // acumuladores de la suspensión hidráulica
  if (p.hydraulic) {
    const a = accumulatorBank(cfg, p);
    for (const s of [-1, 1]) box(`hyd:bank:${LR(s)}`, a.x0, a.x1, a.by - 0.28, a.by + 0.19, s * a.z - 0.09, s * a.z + 0.09);
  }

  // dirección forzada: cilindro maestro, barra a la bola y acumuladores sobre la lanza
  if (p.forcedSteer) {
    const f = forcedSteerAt(cfg, p);
    box('steer:master', f.mx1 - 0.72, f.mx1 + 0.02, f.my - 0.055, f.my + 0.055, f.mz - 0.055, f.mz + 0.19);
    box('steer:accumulators', f.ax - 0.075, f.ax + 0.275, f.ay, f.ay + 0.185, f.az - 0.075, f.az + 0.075);
    // zona de ejes: unidad de centrado, caños del larguero y cilindros esclavos
    const fa = forcedSteerAxles(cfg, p);
    box('steer:unit', fa.ux - fa.uw / 2, fa.ux + fa.uw / 2, fa.uy0, fa.uy1, fa.uz - 0.08, fa.uz + 0.08);
    box('steer:pipes', fa.pipeX0, fa.pipeX1, fa.pipeY - 0.014, fa.pipeY + 0.058, fa.pipeZ - 0.013, fa.pipeZ + 0.013);
    fa.steered.forEach((a, i) => box(`steer:slave:${i}`, a.x + fa.sx - 0.05, a.x + fa.sx + 0.05, fa.sy - 0.05, fa.sy + 0.05, -(fa.zz - 0.03), fa.zz - 0.03));
    if (withTractor) {
      at('steer:ball', [f.ball[0] - 0.02, f.ball[1] + 0.01, f.ball[2]], 0.05, 0.03, 0.04);
      seg('steer:rod', [f.ball[0] - 0.05, f.ball[1], f.ball[2]], [f.mx1 + 0.02, f.my, f.mz], 0.016, 0.2, 0.9);
    }
  }

  // juego de cardanes apoyado en su horquilla cuando no hay tractor
  if (p.shaft && !withTractor) {
    const ps = parkedShaft(cfg, p);
    box('shaft:parked', ps.a[0] + 0.02, ps.e[0], ps.e[1] - 0.08, ps.a[1] + 0.08, -0.08, 0.08);
    box('shaft:cradle', ps.cx - 0.03, ps.cx + 0.03, ps.baseY + 0.02, Math.min(ps.cy - 0.09, ps.e[1] - 0.08), -0.03, 0.03);
  }

  if (r.unit === 'reloading_auger') {
    // pórtico del sinfín sobre el costado de la caja, tensor al lado opuesto y cilindro de plegado
    const [base, tip] = r.path, sd = tip.z < base.z ? -1 : 1, zo = b.halfOut;
    const mastY = b.topY + 0.75;
    for (const dx of [-0.3, 0.3]) seg(`auger:leg:${dx < 0 ? 'a' : 'b'}`, [base.x + dx, b.floorY + 0.5, sd * (zo + 0.06)], [base.x + dx * 0.3, mastY, sd * (zo + 0.06)], 0.05, 0, 0.97);
    seg('auger:stay', [base.x, mastY, sd * (zo + 0.06)], [base.x, b.topY - 0.3, -sd * (zo - 0.05)], 0.016, 0.1, 0.66);
    const au = augerSupport(p), kr = au.kRam;
    const q: Vec = [lerp(base.x, tip.x, kr), lerp(base.y, tip.y, kr) - 0.05, lerp(base.z, tip.z, kr) + sd * 0.05];
    seg('auger:ram', [base.x, b.floorY + 0.55, sd * (zo + 0.2)], q, 0.05, 0.05, 0.9);
  }

  if (r.drop === 'fan') {
    // mando de los batidores: cárter de cadena al costado, caja angular bajo la capota y árbol bajo el chasis
    const rb = R.beater_d / 2, discs = r.unit === 'manure_spreader_discs', xr = b.x0 - R.spreader_depth;
    const b0: [number, number] = [b.x0 - 0.42, b.floorY + rb + 0.06], b1: [number, number] = [b.x0 - 0.52, b.floorY + rb * 3 + 0.14];
    const zc = -(b.halfOut + 0.06), { gbx, gby, frontX } = spreaderDrive(cfg, p);
    box('spreader:chaincase', b1[0] - 0.17, b0[0] + 0.17, b0[1] - 0.2, b1[1] + 0.2, zc - 0.045, zc + 0.045);
    // las cajas del mando cuelgan debajo de la caja gruesa del equipo: se controla lo que asoma
    const unitY0 = discs ? r.outlet.y - 0.1 : b.floorY - 0.15;
    box('spreader:gearbox', gbx - 0.15, gbx + 0.15, gby - 0.14, Math.min(gby + 0.14, unitY0), -0.15, 0.15);
    box('spreader:shaft', gbx + 0.16, frontX, gby - 0.06, gby + 0.06, -0.06, 0.06);
    if (discs) {
      const dy = r.outlet.y;
      box('discs:beam', xr - 0.06, xr + 0.06, dy - 0.26, Math.min(dy - 0.14, unitY0), -R.disc_d * 1.05, R.disc_d * 1.05);
      // los brazos nacen bajo la capota (dentro de la caja gruesa del equipo): se controla lo que sale hacia el chasis
      const ax0 = xr + 0.05, ax1 = c.x0 + 0.12, k0 = Math.min(0.9, (b.x0 + 0.05 - ax0) / (ax1 - ax0));
      for (const s of [-1, 1]) seg(`discs:arm:${LR(s)}`, [ax0, dy - 0.16, s * 0.42], [ax1, c.bottom + 0.14, s * T.rail_z], 0.045, k0, 0.9);
    }
  }

  if (r.unit === 'beet_clamp' || r.unit === 'beet_reloader') {
    // bastidor bajo la cinta: cruceta, brazos al chasis, cilindros de levante y tensores desde lo alto de la caja
    const cd = R.chute_depth, { fz, fx, fy, postX } = conveyorFrame(cfg, p);
    const m0 = r.path[0], m1 = r.path[1];
    const on = (k: number, o: number): Vec => [lerp(m0.x, m1.x, k), lerp(m0.y, m1.y, k) - o, 0];
    box('conveyor:crossbar', fx - 0.06, fx + 0.06, fy - 0.06, fy + 0.06, -(fz + 0.15), fz + 0.15);
    for (const s of [-1, 1]) {
      const zf = s * (fz + 0.08);
      box(`conveyor:post:${LR(s)}`, postX - 0.05, postX + 0.05, fy - 0.05, c.bottom, s * T.rail_z - 0.04, s * T.rail_z + 0.04);
      seg(`conveyor:arm:${LR(s)}`, [postX, fy, s * T.rail_z], [fx, fy, zf], 0.05, 0.06, 0.95);
      const q = on(0.34, 0.14);
      seg(`conveyor:ram:${LR(s)}`, [fx, fy + 0.04, zf], [q[0], q[1], zf], 0.06, 0.2, 0.9);
      const head: Vec = [b.x0 - 0.06, b.topY - 0.08, s * (b.halfOut - 0.06)];
      for (const k of r.unit === 'beet_reloader' ? [0.45, 0.8] : [0.5, 0.86]) {
        const e = on(k, -0.14), end: Vec = [e[0], e[1], s * (fz + 0.03)];
        // el tensor nace en el poste trasero, dentro del volumen de la tolva: se controla desde que sale de ella
        const k0 = Math.min(0.8, (cd + 0.05) / Math.max(0.1, head[0] - end[0]));
        seg(`conveyor:stay:${LR(s)}:${k}`, head, end, 0.014, k0, 0.92);
      }
    }
    if (r.path.length > 2) {
      const h = r.path[1];
      box('conveyor:kingpost', h.x + 0.22, h.x + 0.28, h.y + 0.72, h.y + 0.78, -(fz + 0.05), fz + 0.05);
    }
  }

  if (withTractor) {
    // tres puntos del tractor: lo que asoma detrás del chasis
    const t = p.tractor, k = t.scale, hy0 = T.hitch_height / k;
    box('tractor:linkage', t.x - k * (TR.hitch_back - 0.15), t.x - k * 0.5, k * (hy0 + 0.1), k * (TR.chassis_y + TR.chassis_h + 0.06), -k * 0.55, k * 0.55);
  }
  return out;
}
