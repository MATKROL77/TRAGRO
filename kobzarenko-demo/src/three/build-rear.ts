// Equipo trasero: portón hidráulico de serie, sinfín de recarga, esparcidor de estiércol (común o con discos),
// cinta remolachera recta y cargador de remolacha. Lo fijo va al kit del remolque; lo que se mueve (portón o
// compuerta, cilindros, batidores, discos) queda en un grupo propio.
import { BoxGeometry, Group, SphereGeometry, type Matrix4 } from 'three';
import type { KzConfig } from '../config/types';
import { aim, Kit, mat4, metricBoxUV, strut, type Vec } from './kit';
import type { MaterialLib } from './materials';
import type { P3, Plan } from './plan';
import type { TierSettings } from './quality';

export interface RearRig {
  root: Group;
  setOpen(open: number): void;
  run(dt: number, speed: number): void;
}

type XY = [number, number];

export function buildRear(cfg: KzConfig, p: Plan, lib: MaterialLib, tier: TierSettings, kit: Kit): RearRig {
  const V = cfg.visual_details, T = V.trailer, R = V.rear, S = cfg.shared;
  const b = p.body, c = p.chassis, r = p.rear;
  const root = new Group();
  root.name = 'rear';
  const side = b.halfOut - b.halfIn, zs = (b.halfIn + b.halfOut) / 2;
  const spinners: { g: Group; axis: 'y' | 'z'; rate: number }[] = [];
  let belt = 0;
  let setOpen: (o: number) => void;

  if (r.unit === 'tailgate') {
    // Portón tipo capota, abisagrado arriba, con un cilindro por lado.
    const px = b.x0 + 0.12, py = b.topY + 0.05, sh = T.gate_sheet;
    for (const s of [-1, 1]) kit.box('frame', 0.18, 0.1, side, px, py, s * zs, 0.01);
    const rel = (q: XY): XY => [q[0] - px, q[1] - py];
    const A = rel([b.x0 - 0.02, b.topY + 0.04]), B = rel([r.rearX + 0.14, b.topY + 0.04]), C = rel([r.rearX + sh / 2, b.topY - 0.12]);
    const D = rel([r.rearX + sh / 2, b.floorY + T.gate_lower]), E = rel([b.x0 - 0.035, b.floorY - 0.07]);
    const gk = new Kit(lib, tier);
    for (const [u, v] of [[A, B], [B, C], [C, D], [D, E]] as [XY, XY][]) gk.slab('frame', u, v, sh, 2 * b.halfOut);
    for (const s of [-1, 1]) {
      gk.prism('frame', [A, B, C, D, E], sh, s * (b.halfOut - sh / 2));
      gk.bar('frame', [A[0] + 0.05, A[1] + 0.02, s * (b.halfOut - 0.1)], [0, 0, s * (b.halfOut - 0.1)], 0.08);
    }
    // refuerzos de la cara trasera
    for (const z of [-b.halfOut * 0.5, 0, b.halfOut * 0.5]) gk.box('frame', 0.05, C[1] - D[1] - 0.1, 0.07, C[0] - 0.045, (C[1] + D[1]) / 2, z, 0.01);
    gk.box('frame', 0.05, 0.08, 2 * b.halfOut - 0.1, C[0] - 0.045, (C[1] + D[1]) / 2, 0, 0.01);
    const ag0: XY = rel([b.x0 - 0.15, b.floorY + 0.95]);
    for (const s of [-1, 1]) gk.box('frame', 0.12, 0.12, 0.05, ag0[0], ag0[1], s * (b.halfOut + 0.01));
    const gate = gk.build('tailgate');
    gate.position.set(px, py, 0);
    root.add(gate);
    const zc = b.halfOut + 0.035, ab: XY = [b.x0 + 1.3, b.floorY + 0.55];
    const cyl = [-1, 1].map((s) => {
      kit.box('frame', 0.12, 0.12, 0.06, ab[0], ab[1], s * (b.halfOut + 0.01));
      const barrel = strut(lib, tier, 'frame', T.gate_cyl_d / 2), rod = strut(lib, tier, 'chrome', T.gate_cyl_d * 0.28);
      root.add(barrel, rod);
      return { s, barrel, rod };
    });
    const open = (T.gate_open_deg * Math.PI) / 180;
    setOpen = (o) => {
      const a = -o * open, cs = Math.cos(a), sn = Math.sin(a);
      gate.rotation.z = a;
      const gx = px + ag0[0] * cs - ag0[1] * sn, gy = py + ag0[0] * sn + ag0[1] * cs;
      for (const q of cyl) {
        const z = q.s * zc;
        aim(q.rod, [ab[0], ab[1], z], [gx, gy, z]);
        aim(q.barrel, [ab[0], ab[1], z], [gx, gy, z], 1.3);
      }
    };
  } else {
    // Compuerta de guillotina (slide valve) que cierra la caja delante del equipo; sube con dos cilindros.
    const gk = new Kit(lib, tier);
    const gx = b.x0 - T.slide_gate_t / 2 - 0.005, y0 = b.floorY + 0.01, y1 = b.topY - 0.02;
    gk.box('frame', T.slide_gate_t, y1 - y0, 2 * b.halfIn - 0.03, gx, (y0 + y1) / 2, 0, 0.008);
    for (const y of [y0 + 0.25, (y0 + y1) / 2, y1 - 0.2]) gk.box('frame', 0.05, 0.08, 2 * b.halfIn - 0.2, gx - 0.04, y, 0);
    const gate = gk.build('slide-gate');
    root.add(gate);
    const rods = [-1, 1].map((s) => {
      const z = s * (b.halfIn + side / 2);
      kit.cyl('frame', 0.04, 0.04, 0.9, b.x0 - 0.07, b.floorY + 0.95, z);
      const rod = strut(lib, tier, 'chrome', 0.02);
      root.add(rod);
      return { z, rod };
    });
    setOpen = (o) => {
      gate.position.y = o * T.slide_gate_lift;
      for (const q of rods) aim(q.rod, [b.x0 - 0.07, b.floorY + 1.3, q.z], [b.x0 - 0.07, b.topY - 0.06 + o * T.slide_gate_lift, q.z]);
    };
    for (const s of [-1, 1]) kit.box('frame', 0.1, 0.08, side + 0.12, b.x0 - 0.07, b.topY - 0.04, s * (b.halfIn + side / 2 - 0.06));
  }

  if (r.unit === 'reloading_auger') {
    const [base, tip] = r.path, D = S.auger.diameter, hd = R.hopper_depth, yb = b.floorY - R.auger_drop;
    const sidePts: XY[] = [[b.x0, b.topY - 0.25], [b.x0 - hd, b.floorY + 0.75], [b.x0 - hd, yb], [b.x0, yb]];
    for (const s of [-1, 1]) kit.prism('frame', sidePts, 0.04, s * (b.halfIn + 0.02));
    kit.slab('frame', [b.x0 - hd, yb], [b.x0 - hd, b.floorY + 0.75], 0.04, 2 * b.halfIn + 0.08);
    kit.slab('frame', [b.x0, yb], [b.x0 - hd, yb], 0.04, 2 * b.halfIn + 0.08);
    // sinfín transversal del fondo y caño inclinado
    kit.cyl('steel', D * 0.36, D * 0.36, 2 * b.halfIn, base.x, base.y - 0.02, 0, 'z');
    const sd = tip.z < base.z ? -1 : 1;
    const at = (k: number): Vec => [base.x + (tip.x - base.x) * k, base.y + (tip.y - base.y) * k, base.z + (tip.z - base.z) * k];
    kit.tube('body', at(-0.03), at(1), D / 2, kit.segs);
    for (const k of [0.16, 0.5, 0.84]) kit.tube('frame', at(k - 0.012), at(k + 0.012), D / 2 + 0.018, kit.segs);
    kit.add(new SphereGeometry(D / 2, kit.segs, 10), 'body', mat4(tip.x, tip.y, tip.z));
    kit.tube('steel', [tip.x, tip.y - 0.05, tip.z + sd * D * 0.25], [r.outlet.x, r.outlet.y, r.outlet.z], D * 0.42, kit.segs);
    kit.cyl('frame', 0.09, 0.09, 0.26, tip.x, tip.y + D * 0.5, tip.z - sd * 0.12, 'z');
    // apoyo sobre el costado de la tolva y cilindro de plegado
    const m = at(0.5), q = at(0.3), zs = sd * (b.halfIn + 0.02);
    for (const dx of [-0.2, 0.2]) kit.bar('frame', [base.x + dx, b.floorY + 0.7, zs], [m[0] + dx * 0.4, m[1] - D * 0.4, m[2]], 0.05);
    kit.tube('frame', [base.x, b.floorY + 0.2, sd * 0.25], [q[0], q[1] - 0.36, q[2] - sd * 0.22], 0.045);
    kit.tube('chrome', [q[0], q[1] - 0.36, q[2] - sd * 0.22], [q[0], q[1] - 0.2, q[2] - sd * 0.06], 0.022);
  }

  if (r.drop === 'fan') {
    const discs = r.unit === 'manure_spreader_discs', dep = R.spreader_depth, yb = b.floorY - 0.15, xr = b.x0 - dep;
    const pts: XY[] = [[b.x0, yb], [xr, yb], [xr, b.topY - 0.45], [b.x0 - 0.35, b.topY], [b.x0, b.topY]];
    for (const s of [-1, 1]) kit.prism('frame', pts, 0.05, s * (b.halfOut - 0.03));
    kit.box('frame', 0.1, 0.1, 2 * b.halfOut - 0.1, xr + 0.05, yb + 0.05, 0);
    // batidores horizontales con dientes en hélice
    const len = 2 * b.halfIn - 0.06, rb = R.beater_d / 2;
    [[b.x0 - 0.42, b.floorY + rb + 0.06], [b.x0 - 0.52, b.floorY + rb * 3 + 0.14]].forEach(([x, y], n) => {
      const bk = new Kit(lib, tier);
      bk.cyl('steel', 0.09, 0.09, len, 0, 0, 0, 'z');
      const teeth: Matrix4[] = [];
      const nt = tier.tier === 'low' ? 18 : 30;
      for (let i = 0; i < nt; i++) {
        const a = i * 2.4 + n, z = -len / 2 + 0.06 + (i / (nt - 1)) * (len - 0.12);
        teeth.push(mat4(Math.cos(a) * (rb + 0.09) / 2, Math.sin(a) * (rb + 0.09) / 2, z, 0, 0, a));
      }
      bk.inst(new BoxGeometry(rb - 0.09, 0.05, R.tooth), 'frame', teeth, { name: 'beater:teeth' });
      const g = bk.build('beater');
      g.position.set(x, y, 0);
      root.add(g);
      spinners.push({ g, axis: 'z', rate: n ? -9 : 9 });
      for (const s of [-1, 1]) kit.cyl('frame', 0.12, 0.12, 0.06, x, y, s * (b.halfOut - 0.03), 'z');
    });
    // capota: deflector superior; con discos baja por detrás y lleva el material a los discos
    const h0: XY = [b.x0 - 0.02, b.topY + 0.02], h1: XY = [xr - 0.1, b.topY - 0.32];
    kit.slab('frame', h0, h1, 0.04, 2 * b.halfOut);
    if (discs) {
      const dy = r.outlet.y, h2: XY = [xr - 0.1, b.floorY + 0.2], h3: XY = [xr + 0.2, dy + 0.3];
      kit.slab('frame', h1, h2, 0.04, 2 * b.halfOut);
      kit.slab('frame', h2, h3, 0.04, 2 * b.halfOut);
      const rd = R.disc_d / 2;
      for (const s of [-1, 1]) {
        const dk = new Kit(lib, tier);
        dk.cyl('steel', rd, rd, 0.03, 0, 0, 0);
        dk.cyl('frame', 0.1, 0.14, 0.12, 0, 0.07, 0);
        for (let i = 0; i < 4; i++) dk.box('steel', rd - 0.12, 0.07, 0.02, Math.cos(i * Math.PI / 2) * (rd + 0.1) / 2, 0.05, -Math.sin(i * Math.PI / 2) * (rd + 0.1) / 2, 0, [0, i * Math.PI / 2, 0]);
        const g = dk.build('disc');
        g.position.set(xr, dy, s * rd * 1.06);
        root.add(g);
        spinners.push({ g, axis: 'y', rate: s * 14 });
        kit.box('frame', 0.24, 0.2, 0.24, xr, dy - 0.12, s * rd * 1.06, 0.02);
        kit.bar('frame', [xr + 0.05, dy - 0.16, s * 0.42], [c.x0 + 0.12, c.bottom + 0.05, s * T.rail_z], 0.07);
      }
      kit.box('frame', 0.12, 0.12, R.disc_d * 2.1, xr, dy - 0.16, 0);
    }
  }

  if (r.unit === 'beet_clamp' || r.unit === 'beet_reloader') {
    const bw = S.beet_conveyor.belt_width, fz = bw / 2 + 0.07, cd = R.chute_depth, st = r.path[0];
    const a0 = Math.atan2(r.path[1].y - st.y, st.x - r.path[1].x);
    const beltAtChute = st.y + (cd - 0.2) * Math.tan(a0);
    // tolva de recepción: laterales, alas que llevan a la banda y chapa trasera
    const pts: XY[] = [[b.x0, b.rimY - 0.5], [b.x0 - cd, b.floorY + 0.4], [b.x0 - cd, st.y - 0.05], [b.x0, st.y - 0.2]];
    for (const s of [-1, 1]) {
      kit.prism('frame', pts, 0.04, s * (b.halfIn + 0.02));
      const yt = b.floorY + 0.3, ybm = st.y + 0.1, dz = b.halfIn - bw / 2;
      kit.box('frame', cd, 0.03, Math.hypot(dz, yt - ybm), b.x0 - cd / 2, (yt + ybm) / 2, s * (b.halfIn + bw / 2) / 2, 0, [Math.atan2(-(yt - ybm), s * dz) + (s < 0 ? Math.PI : 0), 0, 0]);
    }
    kit.slab('frame', [b.x0 - cd, b.floorY + 0.4], [b.x0 - cd, beltAtChute + 0.5], 0.04, 2 * b.halfIn + 0.08);
    for (let i = 0; i + 1 < r.path.length; i++) {
      const u = r.path[i], v = r.path[i + 1], L = Math.hypot(v.x - u.x, v.y - u.y), ang = Math.atan2(v.y - u.y, v.x - u.x);
      const mid: XY = [(u.x + v.x) / 2, (u.y + v.y) / 2], nx = Math.sin(ang), ny = -Math.cos(ang); // normal hacia abajo (la banda sube hacia −X)
      const dn = ny < 0 ? 1 : -1;
      kit.add(metricBoxUV(new BoxGeometry(L, 0.03, bw), L, 0.03, bw, 1), 'belt', mat4(mid[0], mid[1], 0, 0, 0, ang));
      kit.add(new BoxGeometry(L, 0.02, bw), 'belt', mat4(mid[0] + nx * dn * 0.2, mid[1] + ny * dn * 0.2, 0, 0, 0, ang));
      for (const s of [-1, 1]) kit.slab('frame', [u.x, u.y], [v.x, v.y], R.conveyor_side_h, 0.05, s * fz);
      const idlers: Matrix4[] = [];
      for (let k = 1; k < Math.round(L / 0.7); k++) { const f = k / Math.round(L / 0.7); idlers.push(mat4(u.x + (v.x - u.x) * f + nx * dn * 0.08, u.y + (v.y - u.y) * f + ny * dn * 0.08, 0, Math.PI / 2, 0, 0)); }
      kit.inst(new BoxGeometry(0.07, bw + 0.06, 0.07), 'steel', idlers, { name: 'conveyor:idlers', cast: false });
    }
    for (const q of r.path) kit.cyl('steel', R.roller_d / 2, R.roller_d / 2, bw + 0.06, q.x, q.y - R.roller_d * 0.42, 0, 'z');
    // apoyos: tirantes al chasis y cilindros de levante
    const at = (u: P3, v: P3, k: number): Vec => [u.x + (v.x - u.x) * k, u.y + (v.y - u.y) * k - 0.1, 0];
    const main0 = r.path[0], main1 = r.path[1];
    for (const s of [-1, 1]) {
      const m = at(main0, main1, 0.5), q = at(main0, main1, 0.24);
      kit.bar('frame', [c.x0 + 0.12, c.bottom + 0.05, s * T.rail_z], [m[0], m[1], s * fz], 0.07);
      kit.tube('frame', [b.x0 + 0.04, T.bumper_y + 0.05, s * 0.36], [q[0] + 0.3, q[1] - 0.22, s * 0.44], 0.045);
      kit.tube('chrome', [q[0] + 0.3, q[1] - 0.22, s * 0.44], [q[0], q[1], s * fz], 0.022);
    }
    if (r.path.length > 2) {
      // nariz articulada
      const h = r.path[1], e = r.path[2];
      for (const s of [-1, 1]) {
        kit.cyl('frame', 0.09, 0.09, 0.06, h.x, h.y, s * (fz + 0.03), 'z');
        const k = at(main0, main1, 0.78);
        kit.tube('frame', [k[0], k[1] - 0.05, s * (fz + 0.05)], [h.x - 0.1, h.y - 0.3, s * (fz + 0.05)], 0.035);
        kit.tube('chrome', [h.x - 0.1, h.y - 0.3, s * (fz + 0.05)], [(h.x + e.x) / 2, (h.y + e.y) / 2 - 0.12, s * (fz + 0.05)], 0.018);
      }
    }
    belt = 1;
  }

  const period = 1.2;
  return {
    root, setOpen,
    run(dt, speed) {
      for (const sp of spinners) sp.g.rotation[sp.axis] += sp.rate * dt * speed;
      const map = lib.beltMap;
      if (belt && map) map.offset.x = (map.offset.x - (1.6 * dt * speed) / period) % 1;
    },
  };
}
