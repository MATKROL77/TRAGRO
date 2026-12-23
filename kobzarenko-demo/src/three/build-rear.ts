// Equipo trasero: portón hidráulico de serie, sinfín de recarga, esparcidor de estiércol (común o con discos),
// cinta remolachera recta y cargador de remolacha. Lo fijo va al kit del remolque; lo que se mueve (portón o
// compuerta, cilindros, batidores, discos) queda en un grupo propio.
import { BoxGeometry, CylinderGeometry, Group, InstancedMesh, SphereGeometry, type Matrix4 } from 'three';
import { augerSupport, conveyorFrame, spreaderDrive } from './build-boxes';
import type { KzConfig } from '../config/types';
import { aim, chamferBox, Kit, mat4, metricBoxUV, strut, type Vec } from './kit';
import type { MaterialLib } from './materials';
import type { P3, Plan } from './plan';
import type { TierSettings } from './quality';

export interface RearRig {
  root: Group;
  setOpen(open: number): void;
  run(dt: number, speed: number): void;
}

type XY = [number, number];
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Cilindro hidráulico fijo entre dos puntos: camisa, vástago cromado y horquillas en las puntas. */
function ram(kit: Kit, a: Vec, b: Vec, r: number, split = 0.6): void {
  const m: Vec = [lerp(a[0], b[0], split), lerp(a[1], b[1], split), lerp(a[2], b[2], split)];
  kit.tube('frame', a, m, r);
  kit.tube('steel', [lerp(a[0], b[0], split - 0.04), lerp(a[1], b[1], split - 0.04), lerp(a[2], b[2], split - 0.04)], m, r + 0.012);
  kit.tube('chrome', m, b, r * 0.5);
  for (const q of [a, b]) kit.add(new SphereGeometry(r * 1.05, 8, 6), 'steel', mat4(q[0], q[1], q[2]));
}

export function buildRear(cfg: KzConfig, p: Plan, lib: MaterialLib, tier: TierSettings, kit: Kit): RearRig {
  const V = cfg.visual_details, T = V.trailer, R = V.rear, S = cfg.shared;
  const b = p.body, c = p.chassis, r = p.rear, C = lib.decals.cells, low = tier.tier === 'low';
  const root = new Group();
  root.name = 'rear';
  const side = b.halfOut - b.halfIn, zs = (b.halfIn + b.halfOut) / 2;
  const spinners: { g: Group; axis: 'y' | 'z'; rate: number }[] = [];
  let belt = 0;
  let moveCleats: ((d: number) => void) | null = null;
  let setOpen: (o: number) => void;

  if (r.unit === 'tailgate') {
    // Portón tipo capota, abisagrado arriba, con un cilindro por lado.
    const px = b.x0 + 0.12, py = b.topY + 0.05, sh = T.gate_sheet;
    for (const s of [-1, 1]) {
      kit.box('frame', 0.2, 0.1, side, px, py, s * zs, 0.012);
      kit.cyl('steel', 0.028, 0.028, side + 0.06, px, py, s * zs, 'z');
    }
    const rel = (q: XY): XY => [q[0] - px, q[1] - py];
    const A = rel([b.x0 - 0.02, b.topY + 0.04]), B = rel([r.rearX + 0.14, b.topY + 0.04]), Cc = rel([r.rearX + sh / 2, b.topY - 0.12]);
    const D = rel([r.rearX + sh / 2, b.floorY + T.gate_lower]), E = rel([b.x0 - 0.035, b.floorY - 0.07]);
    const gk = new Kit(lib, tier), W = 2 * b.halfOut;
    for (const [u, v] of [[A, B], [B, Cc], [Cc, D], [D, E]] as [XY, XY][]) gk.slab('frame', u, v, sh, W);
    for (const s of [-1, 1]) {
      gk.prism('frame', [A, B, Cc, D, E], sh, s * (b.halfOut - sh / 2));
      gk.bar('frame', [A[0] + 0.05, A[1] + 0.02, s * (b.halfOut - 0.1)], [0, 0, s * (b.halfOut - 0.1)], 0.08);
      // marco del costado, por fuera
      const zo = s * (b.halfOut + 0.012);
      for (const [u, v] of [[A, B], [B, Cc], [Cc, D], [D, E], [E, A]] as [XY, XY][]) gk.beam('frame', [u[0], u[1], zo], [v[0], v[1], zo], 0.03, 0.07, 0.07, 0.008);
      gk.beam('frame', [A[0] - 0.02, (A[1] + E[1]) / 2, zo], [D[0] + 0.02, (Cc[1] + D[1]) / 2 - 0.2, zo], 0.03, 0.06, 0.06, 0.008);
    }
    // cara trasera: marco perimetral, costillas verticales y travesaños (relieve), también en el faldón inferior
    const xf = Cc[0] - sh / 2 - 0.028, hr = Cc[1] - D[1];
    for (const y of [Cc[1] - 0.05, D[1] + 0.05]) gk.box('frame', 0.056, 0.1, W - 0.02, xf, y, 0, 0.012);
    gk.box('frame', 0.05, 0.08, W - 0.1, xf, D[1] + hr * 0.36, 0, 0.012);
    const nr = 6, yMid = D[1] + hr * 0.36;
    for (let i = 0; i <= nr; i++) {
      const z = lerp(-b.halfOut + 0.05, b.halfOut - 0.05, i / nr), full = i === 0 || i === nr || i === nr / 2;
      // arriba quedan dos paños anchos para el rotulado; abajo, costillas en todos los paños
      const y1 = full ? Cc[1] - 0.05 : yMid;
      gk.box('frame', 0.056, y1 - D[1] - 0.05, i === 0 || i === nr ? 0.1 : 0.07, xf, (y1 + D[1] + 0.05) / 2, z, 0.012);
      const k0: Vec = [lerp(D[0], E[0], 0.06), lerp(D[1], E[1], 0.06) - 0.03, z], k1: Vec = [lerp(D[0], E[0], 0.94), lerp(D[1], E[1], 0.94) - 0.03, z];
      gk.beam('frame', k0, k1, 0.07, 0.05, 0.05, 0.01);
      gk.beam('frame', [lerp(B[0], Cc[0], 0.1) - 0.02, lerp(B[1], Cc[1], 0.1) + 0.02, z], [lerp(B[0], Cc[0], 0.9) - 0.02, lerp(B[1], Cc[1], 0.9) + 0.02, z], 0.07, 0.04, 0.04, 0.008);
    }
    // rotulado de la cara trasera, tableros de franjas y catadióptricos (van con el portón)
    const xs = xf + 0.024, xd = xf - 0.03, yTop = yMid + 0.04, pw = b.halfOut - 0.2, yc = (yTop + Cc[1] - 0.1) / 2;
    const eh = Math.min(0.5, Cc[1] - 0.1 - yTop - 0.16);
    gk.decal(C.emblem, eh, eh, xs, yc, -b.halfOut / 2, 'rear');
    const wmw = pw - 0.12, wmh = wmw / C.wordmark.aspect;
    gk.decal(C.wordmark, wmw, wmh, xs, yc + 0.09, b.halfOut / 2, 'rear');
    const mh = Math.min(0.1, (pw - 0.3) / C.model.aspect);
    gk.decal(C.model, mh * C.model.aspect, mh, xs, yc - 0.1, b.halfOut / 2, 'rear');
    for (const s of [-1, 1]) {
      const zb = s * (b.halfOut - 0.16), yb = D[1] + hr * 0.18;
      gk.box('steel', 0.012, hr * 0.3, 0.2, xd + 0.004, yb, zb, 0.004);
      gk.decal(s < 0 ? C.chevron : lib.decals.mirrored('chevron'), 0.19, hr * 0.3 - 0.01, xd - 0.004, yb, zb, 'rear', 0, 'sign');

      // ganchos de cierre abajo
      gk.box('steel', 0.1, 0.16, 0.03, E[0] - 0.03, E[1] + 0.12, s * (b.halfOut + 0.03), 0.01);
    }
    const ag0: XY = rel([b.x0 - 0.15, b.floorY + 0.95]);
    for (const s of [-1, 1]) {
      gk.box('frame', 0.14, 0.14, 0.05, ag0[0], ag0[1], s * (b.halfOut + 0.02), 0.012);
      gk.cyl('steel', 0.022, 0.022, 0.1, ag0[0], ag0[1], s * (b.halfOut + 0.045), 'z');
    }
    const gate = gk.build('tailgate');
    gate.position.set(px, py, 0);
    root.add(gate);
    const zc = b.halfOut + 0.045, ab: XY = [b.x0 + 1.3, b.floorY + 0.55];
    const cyl = [-1, 1].map((s) => {
      kit.box('frame', 0.14, 0.14, 0.05, ab[0], ab[1], s * (b.halfOut + 0.02), 0.012);
      kit.cyl('steel', 0.022, 0.022, 0.1, ab[0], ab[1], s * (b.halfOut + 0.045), 'z');
      // caño hidráulico del cilindro, por el borde inferior de la caja, y pestillo fijo del cierre
      kit.hose('rubber', [[ab[0] + 0.08, ab[1] + 0.03, s * (b.halfOut + 0.03)], [ab[0] + 0.2, ab[1] - 0.2, s * (b.halfOut + 0.02)], [ab[0] + 0.24, b.floorY - 0.02, s * (b.halfOut + 0.015)], [ab[0] + 0.5, b.floorY - T.bottom_rail_drop - 0.02, s * (b.halfOut - 0.03)]], 0.011, { cast: false });
      kit.box('steel', 0.09, 0.07, 0.035, b.x0 + 0.03, b.floorY + 0.04, s * (b.halfOut + 0.02), 0.008);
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
    // Compuerta de guillotina (slide valve) que cierra la caja delante del equipo; sube con dos cilindros por guías.
    const gk = new Kit(lib, tier);
    const gx = b.x0 - T.slide_gate_t / 2 - 0.005, y0 = b.floorY + 0.01, y1 = b.topY - 0.02;
    gk.box('frame', T.slide_gate_t, y1 - y0, 2 * b.halfIn - 0.03, gx, (y0 + y1) / 2, 0, 0.008);
    for (const y of [y0 + 0.25, (y0 + y1) / 2, y1 - 0.2]) gk.box('frame', 0.05, 0.08, 2 * b.halfIn - 0.2, gx - 0.04, y, 0, 0.01);
    for (const z of [-b.halfIn * 0.5, 0, b.halfIn * 0.5]) gk.box('frame', 0.045, y1 - y0 - 0.1, 0.06, gx - 0.038, (y0 + y1) / 2, z, 0.01);
    for (const s of [-1, 1]) gk.box('steel', 0.08, 0.1, 0.08, b.x0 - 0.07, b.topY - 0.06, s * (b.halfIn + side / 2), 0.01);
    const gate = gk.build('slide-gate');
    root.add(gate);
    const rods = [-1, 1].map((s) => {
      const z = s * (b.halfIn + side / 2);
      kit.cyl('frame', 0.045, 0.045, 0.9, b.x0 - 0.07, b.floorY + 0.95, z);
      kit.cyl('steel', 0.055, 0.055, 0.04, b.x0 - 0.07, b.floorY + 1.39, z);
      kit.box('frame', 0.1, 0.08, 0.1, b.x0 - 0.07, b.floorY + 0.5, z, 0.01);
      // guía de la compuerta sobre el poste trasero
      kit.box('frame', 0.05, b.topY - b.floorY + T.slide_gate_lift * 0.25, 0.05, b.x0 - 0.03, (b.topY + b.floorY) / 2 + T.slide_gate_lift * 0.125, s * (b.halfIn + 0.03), 0.008);
      const rod = strut(lib, tier, 'chrome', 0.022);
      root.add(rod);
      return { z, rod };
    });
    setOpen = (o) => {
      gate.position.y = o * T.slide_gate_lift;
      for (const q of rods) aim(q.rod, [b.x0 - 0.07, b.floorY + 1.3, q.z], [b.x0 - 0.07, b.topY - 0.06 + o * T.slide_gate_lift, q.z]);
    };
    for (const s of [-1, 1]) kit.box('frame', 0.1, 0.08, side + 0.12, b.x0 - 0.07, b.topY - 0.04, s * (b.halfIn + side / 2 - 0.06), 0.01);
  }

  if (r.unit === 'reloading_auger') {
    const [base, tip] = r.path, D = S.auger.diameter, hd = R.hopper_depth, yb = b.floorY - R.auger_drop;
    const sidePts: XY[] = [[b.x0, b.topY - 0.25], [b.x0 - hd, b.floorY + 0.75], [b.x0 - hd, yb], [b.x0, yb]];
    for (const s of [-1, 1]) {
      kit.prism('frame', sidePts, 0.04, s * (b.halfIn + 0.02));
      // borde reforzado de la tolva
      kit.beam('frame', [b.x0, b.topY - 0.25, s * (b.halfIn + 0.02)], [b.x0 - hd, b.floorY + 0.75, s * (b.halfIn + 0.02)], 0.07, 0.07, 0.07, 0.01);
    }
    kit.slab('frame', [b.x0 - hd, yb], [b.x0 - hd, b.floorY + 0.75], 0.04, 2 * b.halfIn + 0.08);
    kit.slab('frame', [b.x0, yb], [b.x0 - hd, yb], 0.04, 2 * b.halfIn + 0.08);
    kit.box('frame', 0.07, 0.07, 2 * b.halfIn + 0.1, b.x0 - hd, b.floorY + 0.75, 0, 0.01);
    for (const z of [-b.halfIn * 0.5, 0, b.halfIn * 0.5]) kit.box('frame', 0.05, b.floorY + 0.7 - yb, 0.06, b.x0 - hd - 0.04, (b.floorY + 0.75 + yb) / 2, z, 0.01);
    // sinfín transversal del fondo, con su mando a un costado
    kit.cyl('steel', D * 0.36, D * 0.36, 2 * b.halfIn, base.x, base.y - 0.02, 0, 'z');
    const sd = tip.z < base.z ? -1 : 1;
    kit.box('frame', 0.3, 0.3, 0.16, base.x, base.y - 0.02, -sd * (b.halfIn + 0.12), 0.02);
    kit.cyl('steel', 0.05, 0.05, 0.1, base.x + 0.18, base.y - 0.02, -sd * (b.halfIn + 0.12), 'x');
    const at = (k: number): Vec => [base.x + (tip.x - base.x) * k, base.y + (tip.y - base.y) * k, base.z + (tip.z - base.z) * k];
    const dz = tip.z - base.z, dy = tip.y - base.y;
    // caño inclinado: tramo de pie con la articulación de plegado, bridas y cabezal de descarga
    kit.tube('body', at(-0.03), at(1), D / 2, kit.segs);
    for (const k of [0.16, 0.5, 0.84]) kit.tube('frame', at(k - 0.012), at(k + 0.012), D / 2 + 0.018, kit.segs);
    const au = augerSupport(p), kw = au.kw;
    // pasamuros: collar y chapa donde el caño sale por el costado de la tolva
    kit.tube('frame', at(kw - 0.035), at(kw + 0.035), D / 2 + 0.045, kit.segs);
    kit.box('frame', 0.9, 0.75, 0.05, base.x, at(kw)[1], sd * (b.halfIn + 0.035), 0.02);
    kit.add(new SphereGeometry(D / 2, kit.segs, 10), 'body', mat4(tip.x, tip.y, tip.z));
    kit.tube('steel', [tip.x, tip.y - 0.05, tip.z + sd * D * 0.25], [r.outlet.x, r.outlet.y + 0.12, r.outlet.z], D * 0.42, kit.segs);
    kit.tube('rubber', [r.outlet.x, r.outlet.y + 0.14, r.outlet.z], [r.outlet.x, r.outlet.y, r.outlet.z], D * 0.45, kit.segs);
    // motor hidráulico del cabezal
    kit.cyl('frame', 0.09, 0.09, 0.26, tip.x, tip.y + D * 0.5, tip.z - sd * 0.12, 'z');
    kit.cyl('steel', 0.05, 0.05, 0.1, tip.x, tip.y + D * 0.5, tip.z - sd * 0.3, 'z');
    // brazo de apoyo: pórtico sobre el costado de la caja con cuna bajo el caño, y tensor desde el pórtico
    const zp = sd * (b.halfOut + 0.06), mastTop: Vec = [base.x + 0.06, b.topY + 0.75, zp];
    const cr = at(au.kCradle);
    for (const dx of [-0.3, 0.3]) {
      kit.beam('frame', [base.x + dx, b.floorY + 0.5, zp], [base.x + dx * 0.3, mastTop[1], zp], 0.08, 0.1, 0.08, 0.012);
      kit.box('frame', 0.12, 0.2, 0.04, base.x + dx, b.floorY + 0.5, sd * (b.halfOut + 0.02), 0.01);
    }
    kit.box('frame', 0.3, 0.1, 0.1, base.x, mastTop[1], zp, 0.015);
    kit.beam('frame', [base.x, b.topY - 0.3, zp], [base.x, cr[1] - D * 0.62, cr[2]], 0.1, 0.12, 0.1, 0.014);
    kit.box('frame', 0.34, 0.06, 0.4, cr[0], cr[1] - D * 0.56, cr[2], 0.015, [Math.atan2(dy, dz), 0, 0]);
    const stay = at(au.kStay);
    kit.tube('steel', mastTop, [stay[0], stay[1] + D * 0.5, stay[2]], 0.016);
    kit.tube('steel', [base.x, mastTop[1], zp], [base.x, b.topY - 0.3, -sd * (b.halfOut - 0.05)], 0.016);
    kit.box('frame', 0.2, 0.12, 0.12, base.x, b.topY - 0.3, -sd * (b.halfOut - 0.02), 0.012);
    kit.box('frame', 0.12, 0.08, 0.1, stay[0], stay[1] + D * 0.5 + 0.02, stay[2], 0.01);
    // cilindro de plegado, del pie del pórtico al caño
    const q = at(au.kRam);
    // va por fuera del plano del pórtico, entre sus dos patas, apoyado en un travesaño al pie
    ram(kit, [base.x, b.floorY + 0.55, sd * (b.halfOut + 0.2)], [q[0], q[1] - 0.05, q[2] + sd * 0.05], 0.05, 0.62);
    kit.box('frame', 0.7, 0.08, 0.2, base.x, b.floorY + 0.47, sd * (b.halfOut + 0.14), 0.012);
    kit.box('frame', 0.1, 0.14, 0.12, q[0], q[1] - 0.05, q[2], 0.012);
  }

  if (r.drop === 'fan') {
    const discs = r.unit === 'manure_spreader_discs', dep = R.spreader_depth, yb = b.floorY - 0.15, xr = b.x0 - dep;
    const pts: XY[] = [[b.x0, yb], [xr, yb], [xr, b.topY - 0.45], [b.x0 - 0.35, b.topY], [b.x0, b.topY]];
    for (const s of [-1, 1]) {
      const z = s * (b.halfOut - 0.03);
      kit.prism('frame', pts, 0.05, z);
      // marco y refuerzos del costado
      for (let i = 0; i < pts.length; i++) { const u = pts[i], v = pts[(i + 1) % pts.length]; kit.beam('frame', [u[0], u[1], z + s * 0.035], [v[0], v[1], z + s * 0.035], 0.03, 0.07, 0.07, 0.008); }
    }
    kit.box('frame', 0.1, 0.1, 2 * b.halfOut - 0.1, xr + 0.05, yb + 0.05, 0, 0.012);
    // batidores horizontales: tubo con espiras de paletas atornilladas
    const len = 2 * b.halfIn - 0.06, rb = R.beater_d / 2;
    const beaters: XY[] = [[b.x0 - 0.42, b.floorY + rb + 0.06], [b.x0 - 0.52, b.floorY + rb * 3 + 0.14]];
    beaters.forEach(([x, y], n) => {
      const bk = new Kit(lib, tier);
      bk.cyl('steel', 0.09, 0.09, len, 0, 0, 0, 'z');
      const teeth: Matrix4[] = [], holders: Matrix4[] = [];
      const nt = low ? 18 : 30;
      for (let i = 0; i < nt; i++) {
        const a = i * 2.4 + n, z = -len / 2 + 0.06 + (i / (nt - 1)) * (len - 0.12);
        teeth.push(mat4(Math.cos(a) * (rb + 0.09) / 2, Math.sin(a) * (rb + 0.09) / 2, z, 0.35, 0, a));
        holders.push(mat4(Math.cos(a) * 0.12, Math.sin(a) * 0.12, z, 0, 0, a));
      }
      bk.scatter(chamferBox(rb - 0.09, 0.03, R.tooth, 0.008), 'frame', teeth);
      bk.scatter(new BoxGeometry(0.1, 0.07, 0.03), 'steel', holders);
      const g = bk.build('beater');
      g.position.set(x, y, 0);
      root.add(g);
      spinners.push({ g, axis: 'z', rate: n ? -9 : 9 });
      for (const s of [-1, 1]) {
        kit.cyl('frame', 0.12, 0.12, 0.06, x, y, s * (b.halfOut - 0.03), 'z');
        kit.bolts('steel', [0, 1, 2, 3].map((k) => [x + Math.cos(k * Math.PI / 2 + 0.78) * 0.09, y + Math.sin(k * Math.PI / 2 + 0.78) * 0.09, s * (b.halfOut + 0.005)] as Vec), 0.014, 0.02, 'z');
      }
    });
    // mando de los batidores: cárter de cadena a la izquierda, caja angular y árbol que viene por debajo del chasis
    const zc = -(b.halfOut + 0.06), [b0, b1] = beaters;
    kit.beam('frame', [b0[0], b0[1] - 0.2, zc], [b1[0], b1[1] + 0.2, zc], 0.09, 0.34, 0.34, 0.03);
    // la caja angular y el árbol van por debajo de la barra de luces (no la atraviesan ni cruzan el travesaño del chasis)
    const { gbx, gby, frontX } = spreaderDrive(cfg, p);
    kit.box('frame', 0.3, 0.3, 0.26, b0[0], gby, zc + 0.14, 0.025);
    kit.beam('frame', [b0[0], b0[1] - 0.15, zc], [b0[0], gby + 0.1, zc], 0.09, 0.2, 0.2, 0.02);
    kit.tube('steel', [gbx, gby, zc + 0.26], [gbx, gby, 0], 0.03);
    kit.box('frame', 0.3, 0.28, 0.3, gbx, gby, 0, 0.03);
    kit.tube('steel', [gbx + 0.15, gby, 0], [frontX, gby, 0], 0.028);
    kit.tube('ptoGuard', [gbx + 0.3, gby, 0], [frontX - 0.3, gby, 0], 0.06, 12);
    for (const x of [c.x0 + 0.5, frontX]) {
      kit.box('frame', 0.1, 0.16, 0.16, x, gby, 0, 0.012);
      for (const s of [-1, 1]) kit.bar('frame', [x, gby + 0.06, s * 0.06], [x, c.bottom + 0.05, s * (T.rail_z - 0.06)], 0.04);
    }
    // capota: deflector superior; con discos baja por detrás y lleva el material a los discos
    const h0: XY = [b.x0 - 0.02, b.topY + 0.02], h1: XY = [xr - 0.1, b.topY - 0.32];
    kit.slab('frame', h0, h1, 0.04, 2 * b.halfOut);
    for (const z of [-b.halfOut * 0.6, 0, b.halfOut * 0.6]) kit.beam('frame', [h0[0] - 0.05, h0[1] + 0.03, z], [h1[0] + 0.03, h1[1] + 0.035, z], 0.06, 0.04, 0.04, 0.008);
    if (discs) {
      const dy = r.outlet.y, h2: XY = [xr - 0.1, b.floorY + 0.2], h3: XY = [xr + 0.2, dy + 0.3];
      kit.slab('frame', h1, h2, 0.04, 2 * b.halfOut);
      kit.slab('frame', h2, h3, 0.04, 2 * b.halfOut);
      for (const z of [-b.halfOut + 0.035, -b.halfOut * 0.33, b.halfOut * 0.33, b.halfOut - 0.035]) kit.box('frame', 0.05, h1[1] - h2[1] - 0.06, 0.07, h1[0] - 0.045, (h1[1] + h2[1]) / 2, z, 0.012);
      kit.box('frame', 0.05, 0.08, 2 * b.halfOut - 0.02, h1[0] - 0.045, h1[1] - 0.06, 0, 0.012);
      const rd = R.disc_d / 2, zd = rd * 1.06;
      for (const s of [-1, 1]) {
        const dk = new Kit(lib, tier);
        dk.cyl('steel', rd, rd, 0.03, 0, 0, 0);
        dk.cyl('frame', 0.1, 0.14, 0.12, 0, 0.07, 0);
        dk.add(new CylinderGeometry(rd, rd, 0.05, kit.segs, 1, true), 'steel', mat4(0, -0.01, 0));
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2;
          // paleta en L, algo atrasada respecto del radio
          dk.box('steel', rd - 0.12, 0.09, 0.012, Math.cos(a) * (rd + 0.1) / 2, 0.06, -Math.sin(a) * (rd + 0.1) / 2, 0, [0, a + 0.12, 0]);
          dk.box('steel', rd - 0.12, 0.012, 0.07, Math.cos(a) * (rd + 0.1) / 2 + Math.sin(a) * 0.03, 0.021, -Math.sin(a) * (rd + 0.1) / 2 + Math.cos(a) * 0.03, 0, [0, a + 0.12, 0]);
        }
        const g = dk.build('disc');
        g.position.set(xr, dy, s * zd);
        root.add(g);
        spinners.push({ g, axis: 'y', rate: s * 14 });
        // caja angular de cada disco, árbol transversal y brazos al chasis
        kit.box('frame', 0.26, 0.22, 0.26, xr, dy - 0.13, s * zd, 0.03);
        kit.cyl('steel', 0.035, 0.035, 0.06, xr, dy - 0.02, s * zd);
        kit.beam('frame', [xr + 0.05, dy - 0.16, s * 0.42], [c.x0 + 0.12, c.bottom + 0.14, s * T.rail_z], 0.07, 0.09, 0.09, 0.012);
        kit.beam('frame', [xr + 0.08, dy - 0.16, s * zd], [b.x0 - 0.02, yb - 0.02, s * (b.halfOut - 0.12)], 0.06, 0.07, 0.07, 0.01);
      }
      kit.box('frame', 0.12, 0.12, R.disc_d * 2.1, xr, dy - 0.2, 0, 0.014);
      kit.tube('steel', [xr + 0.02, dy - 0.11, -zd], [xr + 0.02, dy - 0.11, zd], 0.028);
      kit.box('frame', 0.3, 0.26, 0.28, xr + 0.04, dy - 0.11, 0, 0.03);
      // cardán de los discos: de la caja central a la caja de los batidores
      kit.tube('steel', [xr + 0.19, dy - 0.11, 0], [gbx - 0.15, gby, 0], 0.028);
      kit.tube('ptoGuard', [xr + 0.26, lerp(dy - 0.11, gby, 0.2), 0], [gbx - 0.2, lerp(dy - 0.11, gby, 0.9), 0], 0.06, 12);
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
      kit.beam('frame', [pts[0][0], pts[0][1], s * (b.halfIn + 0.02)], [pts[1][0], pts[1][1], s * (b.halfIn + 0.02)], 0.07, 0.07, 0.07, 0.01);
      const yt = b.floorY + 0.3, ybm = st.y + 0.1, dz = b.halfIn - bw / 2;
      kit.box('frame', cd, 0.03, Math.hypot(dz, yt - ybm), b.x0 - cd / 2, (yt + ybm) / 2, s * (b.halfIn + bw / 2) / 2, 0, [Math.atan2(-(yt - ybm), s * dz) + (s < 0 ? Math.PI : 0), 0, 0]);
    }
    kit.slab('frame', [b.x0 - cd, b.floorY + 0.4], [b.x0 - cd, beltAtChute + 0.5], 0.04, 2 * b.halfIn + 0.08);
    kit.box('frame', 0.07, 0.07, 2 * b.halfIn + 0.1, b.x0 - cd, b.floorY + 0.4, 0, 0.01);
    const truss: [Vec, Vec][] = [], idlers: Matrix4[] = [];
    const drop = 0.34; // alto de la viga reticulada bajo la banda
    for (let i = 0; i + 1 < r.path.length; i++) {
      const u = r.path[i], v = r.path[i + 1], L = Math.hypot(v.x - u.x, v.y - u.y), ang = Math.atan2(v.y - u.y, v.x - u.x);
      const mid: XY = [(u.x + v.x) / 2, (u.y + v.y) / 2], nx = Math.sin(ang), ny = -Math.cos(ang); // normal hacia abajo (la banda sube hacia −X)
      const dn = ny < 0 ? 1 : -1;
      kit.add(metricBoxUV(new BoxGeometry(L, 0.03, bw), L, 0.03, bw, 1), 'belt', mat4(mid[0], mid[1], 0, 0, 0, ang));
      // ramal de retorno: misma goma con UV métrico invertido (corre al revés que el de arriba)
      const back = metricBoxUV(new BoxGeometry(L, 0.02, bw), L, 0.02, bw, 1), buv = back.attributes.uv;
      for (let q = 0; q < buv.count; q++) buv.setX(q, -buv.getX(q));
      kit.add(back, 'belt', mat4(mid[0] + nx * dn * 0.2, mid[1] + ny * dn * 0.2, 0, 0, 0, ang));
      // rodillos de retorno, colgados de los costados
      const nr = Math.max(1, Math.round(L / 1.3));
      for (let k = 0; k < nr; k++) {
        const f = (k + 0.5) / nr, px = u.x + (v.x - u.x) * f, py = u.y + (v.y - u.y) * f;
        idlers.push(mat4(px + nx * dn * 0.245, py + ny * dn * 0.245, 0, Math.PI / 2, 0, 0));
        for (const s of [-1, 1]) truss.push([[px + nx * dn * 0.12, py + ny * dn * 0.12, s * fz], [px + nx * dn * 0.275, py + ny * dn * 0.275, s * fz]]);
      }
      for (const s of [-1, 1]) {
        kit.slab('frame', [u.x, u.y], [v.x, v.y], R.conveyor_side_h, 0.05, s * fz);
        // baranda de contención sobre el costado
        kit.slab('frame', [u.x - nx * dn * 0.22, u.y - ny * dn * 0.22], [v.x - nx * dn * 0.22, v.y - ny * dn * 0.22], 0.2, 0.012, s * (fz + 0.03));
      }
      const ni = Math.round(L / 0.7);
      for (let k = 1; k < ni; k++) { const f = k / ni; idlers.push(mat4(u.x + (v.x - u.x) * f + nx * dn * 0.08, u.y + (v.y - u.y) * f + ny * dn * 0.08, 0, Math.PI / 2, 0, 0)); }
      // viga reticulada: cordón inferior y diagonales en zigzag a cada lado
      const k0 = i === 0 ? 0.1 : 0.04, k1 = i === 0 && r.path.length > 2 ? 0.98 : 0.9, np = Math.max(2, Math.round((L * (k1 - k0)) / 0.75));
      const top = (k: number, s: number): Vec => [lerp(u.x, v.x, k) + nx * dn * 0.12, lerp(u.y, v.y, k) + ny * dn * 0.12, s * fz];
      const bot = (k: number, s: number): Vec => { const e = Math.min(1, Math.min(k - k0, k1 - k) / ((k1 - k0) * 0.25)); const o = 0.12 + (i === 0 ? drop : drop * 0.5) * (0.35 + 0.65 * e); return [lerp(u.x, v.x, k) + nx * dn * o, lerp(u.y, v.y, k) + ny * dn * o, s * fz]; };
      for (const s of [-1, 1]) for (let k = 0; k < np; k++) {
        const ka = lerp(k0, k1, k / np), kb = lerp(k0, k1, (k + 1) / np), km = (ka + kb) / 2;
        truss.push([bot(ka, s), bot(kb, s)], [top(ka, s), bot(km, s)], [bot(km, s), top(kb, s)]);
        if (s < 0 && k % 2 === 0) truss.push([bot(km, -1), bot(km, 1)]);
      }
    }
    kit.struts('frame', truss, 0.045, false);
    kit.scatter(new CylinderGeometry(0.035, 0.035, bw + 0.06, 8), 'steel', idlers, { cast: false });
    for (const q of r.path) kit.cyl('steel', R.roller_d / 2, R.roller_d / 2, bw + 0.06, q.x, q.y - R.roller_d * 0.42, 0, 'z');
    // punta: capota de descarga y motor del rodillo
    const tipP = r.path[r.path.length - 1], prev = r.path[r.path.length - 2], ta = Math.atan2(tipP.y - prev.y, tipP.x - prev.x);
    kit.box('frame', 0.3, 0.02, bw + 0.14, tipP.x - 0.1, tipP.y + 0.2, 0, 0, [0, 0, ta - 0.5]);
    kit.cyl('frame', 0.09, 0.09, 0.2, tipP.x, tipP.y - R.roller_d * 0.42, -(fz + 0.1), 'z');
    // apoyos: bastidor que sale del chasis, cilindros de levante y tensores desde lo alto de la caja
    const at = (u: P3, v: P3, k: number, o = 0.1): Vec => [u.x + (v.x - u.x) * k, u.y + (v.y - u.y) * k - o, 0];
    const main0 = r.path[0], main1 = r.path[1];
    const { fx, fy, postX } = conveyorFrame(cfg, p);
    kit.box('frame', 0.12, 0.12, 2 * fz + 0.3, fx, fy, 0, 0.014);
    for (const s of [-1, 1]) {
      const zf = s * (fz + 0.08);
      // bastidor inferior: del larguero del chasis a la cruceta de los cilindros, con puntal a la tolva
      // baja del larguero con un poste y pasa entre la barra de luces y el paragolpes
      kit.box('frame', 0.1, c.bottom - fy + 0.1, 0.08, postX, (c.bottom + fy - 0.05 + 0.05) / 2, s * T.rail_z, 0.012);
      kit.beam('frame', [postX, fy, s * T.rail_z], [fx, fy, zf], 0.08, 0.1, 0.1, 0.014);
      kit.prism('frame', [[postX - 0.05, c.bottom], [postX - 0.26, c.bottom], [postX - 0.05, fy + 0.08]], 0.012, s * T.rail_z);
      kit.beam('frame', [fx, fy, zf], [b.x0 - cd + 0.02, st.y - 0.02, zf], 0.06, 0.08, 0.08, 0.012);
      const q = at(main0, main1, 0.34, 0.14);
      ram(kit, [fx, fy + 0.04, zf], [q[0], q[1], zf], 0.06, 0.58);
      kit.box('frame', 0.14, 0.12, 0.1, q[0], q[1] + 0.03, zf, 0.012);
      // articulación de la cinta al pie de la tolva
      kit.cyl('steel', 0.05, 0.05, 0.08, main0.x, main0.y - 0.1, s * (fz + 0.05), 'z');
      kit.beam('frame', [main0.x, main0.y - 0.1, s * (fz + 0.06)], [b.x0 - 0.02, c.bottom + 0.1, s * (fz + 0.06)], 0.05, 0.1, 0.1, 0.012);
      // tensores: del poste trasero de la caja, arriba, a dos puntos de la cinta
      const head: Vec = [b.x0 - 0.06, b.topY - 0.08, s * (b.halfOut - 0.06)];
      kit.box('frame', 0.16, 0.14, 0.1, head[0], head[1], head[2], 0.012);
      for (const k of r.unit === 'beet_reloader' ? [0.45, 0.8] : [0.5, 0.86]) {
        const e = at(main0, main1, k, -0.14);
        kit.tube('steel', head, [e[0], e[1], s * (fz + 0.03)], 0.014);
        kit.box('steel', 0.1, 0.07, 0.05, e[0], e[1], s * (fz + 0.04), 0.008);
      }
    }
    if (r.path.length > 2) {
      // nariz articulada: bisagra, cilindros y mástil con tensores a la punta
      const h = r.path[1], e = r.path[2];
      const kp: Vec = [h.x + 0.25, h.y + 0.75, 0];
      for (const s of [-1, 1]) {
        kit.cyl('frame', 0.09, 0.09, 0.06, h.x, h.y, s * (fz + 0.03), 'z');
        const k = at(main0, main1, 0.8);
        ram(kit, [k[0], k[1] - 0.24, s * (fz + 0.06)], [lerp(h.x, e.x, 0.4), lerp(h.y, e.y, 0.4) - 0.2, s * (fz + 0.06)], 0.045, 0.6);
        const foot = at(main0, main1, 0.9, -0.14);
        kit.beam('frame', [foot[0], foot[1], s * (fz + 0.02)], [kp[0], kp[1], s * (fz + 0.02)], 0.05, 0.07, 0.06, 0.01);
        kit.tube('steel', [kp[0], kp[1], s * (fz + 0.02)], [lerp(h.x, e.x, 0.85), lerp(h.y, e.y, 0.85) + 0.14, s * (fz + 0.02)], 0.012);
        const back = at(main0, main1, 0.62, -0.14);
        kit.tube('steel', [kp[0], kp[1], s * (fz + 0.02)], [back[0], back[1], s * (fz + 0.02)], 0.012);
      }
      kit.box('frame', 0.06, 0.06, 2 * fz + 0.1, kp[0], kp[1], 0, 0.01);
    }
    // tacos de la banda: piezas instanciadas sobre el tramo de arriba, que avanzan hacia la punta con la banda
    const pitch = 0.3, lens = r.path.slice(1).map((v, i) => Math.hypot(v.x - r.path[i].x, v.y - r.path[i].y));
    const total = lens.reduce((a, n) => a + n, 0) - 0.1, nc = Math.floor(total / pitch);
    const cleats = new InstancedMesh(chamferBox(0.03, 0.036, bw - 0.08, 0.006), lib.m.rubber, nc * 2);
    cleats.name = 'belt:cleats';
    cleats.castShadow = false;
    cleats.receiveShadow = true;
    let phase = 0;
    const place = () => {
      for (let k = 0; k < nc; k++) {
        let d = 0.05 + ((k * pitch + phase) % (nc * pitch)), i = 0;
        while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
        const u = r.path[i], v = r.path[i + 1], L = lens[i], dx = (v.x - u.x) / L, dy = (v.y - u.y) / L;
        cleats.setMatrixAt(k, mat4(u.x + dx * d + dy * 0.032, u.y + dy * d - dx * 0.032, 0, 0, 0, Math.atan2(dy, dx)));
      }
      // ramal de retorno: los mismos tacos, colgando, que vuelven hacia la tolva
      for (let k = 0; k < nc; k++) {
        let d = 0.05 + ((((k + 0.5) * pitch - phase) % (nc * pitch)) + nc * pitch) % (nc * pitch), i = 0;
        while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
        const u = r.path[i], v = r.path[i + 1], L = lens[i], dx = (v.x - u.x) / L, dy = (v.y - u.y) / L;
        cleats.setMatrixAt(nc + k, mat4(u.x + dx * d - dy * 0.228, u.y + dy * d + dx * 0.228, 0, 0, 0, Math.atan2(dy, dx)));
      }
      cleats.instanceMatrix.needsUpdate = true;
    };
    place();
    root.add(cleats);
    moveCleats = (d) => { phase = (phase + d) % pitch; place(); };
    belt = 1;
  }

  const period = 1.2;
  return {
    root, setOpen,
    run(dt, speed) {
      for (const sp of spinners) sp.g.rotation[sp.axis] += sp.rate * dt * speed;
      const map = lib.beltMap;
      if (belt && map) map.offset.x = (map.offset.x - (1.6 * dt * speed) / period) % 1;
      if (moveCleats && dt * speed > 0) moveCleats(1.6 * dt * speed);
    },
  };
}
