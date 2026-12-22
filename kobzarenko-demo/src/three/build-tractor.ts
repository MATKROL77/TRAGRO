// Tractor genérico de 250–300 hp, sin marca ni emblemas (blanco y gris oscuro), enganchado al ojal de la lanza.
// Capó y techo por secciones, cabina con parantes y vidrios que dejan ver el interior (asiento, volante, consola),
// guardabarros, contrapesos, escalones, espejos, luces, escape, tres puntos, barra de tiro y toma de fuerza.
// Origen del grupo: el piso bajo el eje trasero; adelante = +X. Incluye el juego de cardanes (grupo aparte).
import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import type { KzConfig } from '../config/types';
import { wheelSegs } from './build-running';
import { HOSE_POST } from './build-trailer';
import { agTyreGeometry, rimGeometry, tyrePair, wheelPair } from './build-wheels';
import { chamferBox, hoseGeometry, Kit, loft, mat4, segmentMatrix, type Vec } from './kit';
import type { MaterialLib } from './materials';
import type { Plan } from './plan';
import type { TierSettings } from './quality';

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Paño plano de cuatro puntos, con la cara hacia `out`. */
function pane(a: Vec, b: Vec, c: Vec, d: Vec, out: Vec): BufferGeometry {
  const g = new BufferGeometry();
  const n = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]));
  const q = n.dot(new Vector3(out[0], out[1], out[2])) >= 0 ? [a, b, c, d] : [a, d, c, b];
  g.setAttribute('position', new Float32BufferAttribute(q.flat(), 3));
  g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}

export function buildTractor(cfg: KzConfig, p: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const V = cfg.visual_details, TR = V.tractor, T = V.trailer;
  const kit = new Kit(lib, tier), C = lib.decals.cells, low = tier.tier === 'low';
  const R = TR.rear_tyre_d / 2, rf = TR.front_tyre_d / 2, wb = TR.wheelbase;
  const ws = wheelSegs(kit.segs);
  kit.inst(agTyreGeometry(R, TR.rear_tyre_w, TR.rear_rim_d / 2, ws, TR.lug_count), 'tyreAg', tyrePair(0, R, TR.rear_track_z), { name: 'tractor:rear-tyres' });
  kit.inst(rimGeometry(TR.rear_rim_d / 2, TR.rear_tyre_w * 0.8, ws, 10, { hub: 0.15, ring: 12 }), 'rimTractor', wheelPair(0, R, TR.rear_track_z), { name: 'tractor:rear-rims' });
  kit.inst(agTyreGeometry(rf, TR.front_tyre_w, TR.front_rim_d / 2, ws, Math.round(TR.lug_count * 0.85)), 'tyreAg', tyrePair(wb, rf, TR.front_track_z), { name: 'tractor:front-tyres' });
  kit.inst(rimGeometry(TR.front_rim_d / 2, TR.front_tyre_w * 0.8, ws, 8, { hub: 0.12, ring: 10 }), 'rimTractor', wheelPair(wb, rf, TR.front_track_z), { name: 'tractor:front-rims' });

  // ---------- Chasis, ejes y motor ----------
  const cy = TR.chassis_y, ch = TR.chassis_h, cw = TR.chassis_w;
  const cabX0 = TR.cab_x - TR.cab_len / 2, cabX1 = TR.cab_x + TR.cab_len / 2, hoodX1 = cabX1 + TR.hood_len;
  const hy = TR.hood_y, hd = TR.hood_drop;
  kit.box('tractorDark', wb + 0.95, ch, cw, wb / 2 - 0.1, cy + ch / 2, 0, 0.05);
  kit.cyl('tractorDark', 0.19, 0.19, 2 * TR.rear_track_z - TR.rear_tyre_w * 0.5, 0, R, 0, 'z');
  kit.cyl('tractorDark', 0.3, 0.3, 0.7, 0, R, 0, 'z');
  for (const s of [-1, 1]) kit.cyl('tractorDark', 0.25, 0.19, 0.24, 0, R, s * 0.47, 'z');
  // eje delantero con soporte, puntas, barra de dirección y cilindro
  const fz = TR.front_track_z - TR.front_tyre_w * 0.5 - 0.07;
  kit.box('tractorDark', 0.22, 0.2, 2 * fz, wb, rf, 0, 0.03);
  kit.box('tractorDark', 0.56, cy + 0.1 - rf, 0.44, wb, (cy + 0.1 + rf) / 2, 0, 0.04);
  kit.cyl('tractorDark', 0.2, 0.2, 0.36, wb, rf, 0, 'z');
  for (const s of [-1, 1]) {
    kit.cyl('tractorDark', 0.085, 0.085, 0.42, wb, rf, s * fz);
    kit.cyl('tractorDark', 0.13, 0.1, 0.14, wb, rf, s * (fz + 0.09), 'z');
    kit.bar('steel', [wb - 0.02, rf - 0.04, s * fz], [wb - 0.26, rf - 0.04, s * (fz - 0.03)], 0.045);
  }
  kit.tube('steel', [wb - 0.26, rf - 0.04, -fz + 0.03], [wb - 0.26, rf - 0.04, fz - 0.03], 0.02);
  kit.tube('chrome', [wb - 0.3, rf + 0.02, -0.3], [wb - 0.3, rf + 0.02, 0.3], 0.018);
  kit.cyl('tractorDark', 0.04, 0.04, 0.34, wb - 0.3, rf + 0.02, 0, 'z');
  // block del motor bajo el capó, cárter y caja
  const engY0 = cy + ch - 0.04, engY1 = hy - 0.56;
  kit.box('tractorDark', TR.hood_len - 0.14, engY1 - engY0 + 0.1, TR.hood_w - 0.16, cabX1 + TR.hood_len / 2 - 0.07, (engY0 + engY1) / 2, 0, 0.03);
  kit.box('tractorDark', 1.1, 0.16, 0.5, wb - 0.7, cy - 0.06, 0, 0.05);
  kit.box('tractorDark', 0.9, 0.2, 0.56, 0.5, cy - 0.06, 0, 0.06);

  // ---------- Capó: secciones con hombros redondeados que bajan y se afinan hacia la trompa ----------
  const rc = 0.15, nq = low ? 2 : 4;
  const hoodSec = (x: number, hw: number, ht: number, yb: number): Vec[] => {
    const pts: Vec[] = [[x, yb, -hw]];
    for (let i = 0; i <= nq; i++) { const a = (i / nq) * Math.PI / 2; pts.push([x, ht - rc + Math.sin(a) * rc, -hw + rc - Math.cos(a) * rc]); }
    pts.push([x, ht + 0.03, 0]);
    for (let i = nq; i >= 0; i--) { const a = (i / nq) * Math.PI / 2; pts.push([x, ht - rc + Math.sin(a) * rc, hw - rc + Math.cos(a) * rc]); }
    pts.push([x, yb, hw]);
    return pts;
  };
  const hw0 = TR.hood_w / 2, hw1 = hw0 - 0.05, htN = hy - hd, ybN = htN - 0.66;
  const secs: Vec[][] = [];
  const ns = low ? 4 : 7;
  for (let i = 0; i <= ns; i++) {
    const t = i / ns;
    secs.push(hoodSec(lerp(cabX1 - 0.03, hoodX1 - 0.04, t), lerp(hw0, hw1, t * t), hy - hd * t ** 1.7, lerp(hy - 0.6, ybN, t)));
  }
  secs.push(hoodSec(hoodX1 + 0.03, hw1 - 0.035, htN - 0.045, ybN + 0.03));
  secs.push(hoodSec(hoodX1 + 0.055, hw1 - 0.09, htN - 0.11, ybN + 0.08));
  kit.add(loft(secs, { flip: true, capEnd: true }), 'tractorBody');
  // parrilla, faros y rejillas laterales (sin emblema)
  kit.decal(C.grille, 2 * hw1 - 0.3, 0.36, hoodX1 + 0.062, htN - 0.33, 0, 'front', 0, 'sign');
  for (const s of [-1, 1]) {
    kit.decal(C.headlamp, 0.3, 0.12, hoodX1 + 0.062, ybN + 0.17, s * 0.2, 'front', 0, 'sign');
    kit.decal(C.grille, 0.8, 0.2, cabX1 + TR.hood_len * 0.7, hy - hd * 0.5 - 0.36, s * (lerp(hw0, hw1, 0.49) + 0.004), s < 0 ? 'L' : 'R', 0, 'sign');
  }
  kit.box('tractorDark', 0.12, 0.3, TR.hood_w + 0.02, hoodX1 - 0.02, ybN - 0.12, 0, 0.03);
  // contrapesos delanteros: valijas una al lado de la otra sobre su soporte
  const wx = hoodX1 + 0.14 + TR.weight_len / 2, wy = cy + TR.weight_h / 2 + 0.02, nw = 11, wz = TR.weight_w / nw;
  kit.scatter(chamferBox(TR.weight_len, TR.weight_h, wz * 0.9, 0.025), 'tractorDark', Array.from({ length: nw }, (_, i) => mat4(wx, wy, (i - (nw - 1) / 2) * wz)));
  kit.box('tractorDark', 0.34, 0.14, 0.5, hoodX1 + 0.02, cy + 0.22, 0, 0.02);
  kit.tube('steel', [wx, wy + TR.weight_h * 0.32, -TR.weight_w / 2 - 0.02], [wx, wy + TR.weight_h * 0.32, TR.weight_w / 2 + 0.02], 0.018);

  // ---------- Cabina: piso y zócalo huecos, marco de cintura, parantes, vidrios y techo ----------
  const beltY = TR.rear_tyre_d + 0.12, glassTop = TR.roof_y - TR.roof_t, gw = TR.cab_w / 2;
  const tubW = 2 * (TR.rear_track_z - TR.rear_tyre_w / 2 - 0.04), by = TR.cab_base_y;
  kit.box('tractorDark', TR.cab_len, 0.08, tubW, TR.cab_x, by + 0.04, 0, 0.02);
  for (const x of [cabX0 + 0.04, cabX1 - 0.04]) kit.box('tractorDark', 0.08, beltY - by, tubW, x, (beltY + by) / 2, 0, 0.02);
  for (const s of [-1, 1]) kit.box('tractorDark', TR.cab_len, beltY - by, 0.06, TR.cab_x, (beltY + by) / 2, s * (tubW / 2 - 0.03), 0.02);
  // cintura: marco blanco entre el zócalo y los vidrios
  const ring = gw - tubW / 2 + 0.08;
  for (const s of [-1, 1]) kit.box('tractorBody', TR.cab_len + 0.04, 0.11, ring, TR.cab_x, beltY + 0.025, s * (gw + 0.02 - ring / 2), 0.03);
  for (const x of [cabX0 + 0.06, cabX1 - 0.06]) kit.box('tractorBody', 0.16, 0.11, TR.cab_w + 0.04, x, beltY + 0.025, 0, 0.03);
  // esquina delantera de la cabina (base de la puerta), delante del guardabarros
  for (const s of [-1, 1]) kit.box('tractorBody', 0.34, beltY - by, gw - tubW / 2 + 0.02, cabX1 - 0.17, (beltY + by) / 2, s * (tubW / 2 + (gw - tubW / 2) / 2), 0.04);
  const tin = 0.07, rake = 0.12, back = 0.1; // los vidrios se cierran hacia el techo
  const cA = (s: number): [Vec, Vec] => [[cabX1 - 0.04, beltY + 0.06, s * (gw - 0.04)], [cabX1 - 0.04 - rake, glassTop, s * (gw - 0.04 - tin)]];
  const cC = (s: number): [Vec, Vec] => [[cabX0 + 0.04, beltY + 0.06, s * (gw - 0.04)], [cabX0 + 0.04 + back, glassTop, s * (gw - 0.04 - tin)]];
  const along = (u: [Vec, Vec], v: [Vec, Vec], k: number): [Vec, Vec] => [
    [lerp(u[0][0], v[0][0], k), u[0][1], u[0][2]], [lerp(u[1][0], v[1][0], k), u[1][1], u[1][2]],
  ];
  for (const s of [-1, 1]) {
    const A = cA(s), Cc = cC(s), B = along(Cc, A, 0.36);
    kit.bar('tractorDark', A[0], A[1], 0.085);
    kit.bar('tractorDark', Cc[0], Cc[1], 0.085);
    kit.bar('tractorDark', B[0], B[1], 0.06);
    kit.bar('tractorDark', A[1], Cc[1], 0.07);
    // vidrios laterales (puerta y ventanilla), apenas hacia adentro de los parantes
    const o: Vec = [0, 0, s];
    const sh = (q: Vec): Vec => [q[0], q[1], q[2] - s * 0.012];
    kit.add(pane(sh(Cc[0]), sh(A[0]), sh(A[1]), sh(Cc[1]), o), 'glass', undefined, { cast: false });
    // manija de la puerta y espejo
    kit.box('tractorDark', 0.14, 0.03, 0.03, lerp(B[0][0], A[0][0], 0.2), beltY + 0.2, s * (gw - 0.02));
    kit.tube('tractorDark', [A[0][0] - 0.03, glassTop - 0.45, s * (gw - 0.07)], [cabX1 + 0.14, glassTop - 0.4, s * (gw + 0.32)], 0.014);
    kit.box('tractorDark', 0.045, 0.36, 0.2, cabX1 + 0.15, glassTop - 0.52, s * (gw + 0.33), 0.02);
    kit.decal(C.reflWhite, 0.16, 0.3, cabX1 + 0.126, glassTop - 0.52, s * (gw + 0.33), 'rear', 0, 'sign');
  }
  const fl = cA(-1), fr = cA(1), rl = cC(-1), rr = cC(1);
  kit.bar('tractorDark', fl[1], fr[1], 0.07);
  kit.bar('tractorDark', rl[1], rr[1], 0.07);
  kit.add(pane(fl[0], fr[0], fr[1], fl[1], [1, 0, 0]), 'glass', undefined, { cast: false });
  kit.add(pane(rl[0], rr[0], rr[1], rl[1], [-1, 0, 0]), 'glass', undefined, { cast: false });
  // techo: losa con canto redondeado, tapa superior y visera con luces de trabajo
  const roofX = (cabX0 + back + cabX1 - rake) / 2 + 0.02, roofL = TR.cab_len - rake - back + 0.44, roofW = TR.cab_w - 2 * tin + 0.26;
  kit.box('tractorBody', roofL, TR.roof_t, roofW, roofX, TR.roof_y - TR.roof_t / 2, 0, 0.055);
  kit.box('tractorBody', roofL * 0.7, 0.05, roofW * 0.78, roofX - 0.03, TR.roof_y + 0.012, 0, 0.022);
  kit.box('tractorDark', roofL - 0.1, 0.03, roofW - 0.1, roofX, glassTop - 0.005, 0);
  for (const s of [-1, 1]) for (const z of [0.3, 0.56]) {
    kit.decal(C.lampWhite, 0.16, 0.07, roofX + roofL / 2 + 0.004, TR.roof_y - TR.roof_t / 2, s * z, 'front', 0, 'sign');
    if (z > 0.4) kit.decal(C.lampWhite, 0.16, 0.07, roofX - roofL / 2 - 0.004, TR.roof_y - TR.roof_t / 2, s * z, 'rear', 0, 'sign');
  }
  kit.cyl('tractorDark', 0.05, 0.05, 0.03, cabX0 + 0.35, TR.roof_y + 0.045, -gw + 0.32);
  kit.cyl('beacon', 0.055, 0.06, 0.12, cabX0 + 0.35, TR.roof_y + 0.11, -gw + 0.32, 'y', 12, false, { cast: false });

  // ---------- Interior: asiento, apoyabrazos con palanca, columna y volante, tablero, monitor ----------
  const sx = TR.cab_x - 0.22, seatY = by + 0.56;
  kit.box('tractorDark', 0.34, seatY - by - 0.1, 0.34, sx, (seatY + by) / 2 - 0.02, 0, 0.03);
  kit.box('seat', 0.5, 0.13, 0.5, sx, seatY, 0, 0.045);
  kit.box('seat', 0.13, 0.66, 0.48, sx - 0.27, seatY + 0.4, 0, 0.045, [0, 0, 0.14]);
  kit.box('seat', 0.1, 0.17, 0.26, sx - 0.33, seatY + 0.84, 0, 0.04, [0, 0, 0.14]);
  kit.box('tractorDark', 0.52, 0.09, 0.15, sx + 0.06, seatY + 0.24, 0.34, 0.03);
  kit.tube('tractorDark', [sx + 0.26, seatY + 0.28, 0.34], [sx + 0.29, seatY + 0.42, 0.34], 0.018);
  kit.add(new CylinderGeometry(0.03, 0.022, 0.06, 8), 'rubber', mat4(sx + 0.295, seatY + 0.45, 0.34));
  kit.box('tractorDark', 0.07, 0.07, 0.12, sx + 0.02, seatY + 0.22, -0.3, 0.02);
  const colA: Vec = [cabX1 - 0.3, by + 0.5, 0], colB: Vec = [cabX1 - 0.52, by + 0.92, 0];
  kit.tube('tractorDark', colA, colB, 0.04);
  const dir = new Vector3(colB[0] - colA[0], colB[1] - colA[1], 0).normalize();
  const wm = new Matrix4().compose(new Vector3(colB[0], colB[1], 0), new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), dir), new Vector3(1, 1, 1));
  kit.add(new TorusGeometry(0.2, 0.02, 6, low ? 14 : 22), 'rubber', wm);
  kit.add(new CylinderGeometry(0.02, 0.02, 0.38, 6).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), 'rubber', wm.clone());
  kit.box('tractorDark', 0.3, 0.34, tubW - 0.2, cabX1 - 0.24, by + 0.58, 0, 0.05);
  kit.box('tractorDark', 0.05, 0.2, 0.26, cabX1 - 0.4, beltY + 0.42, gw - 0.3, 0.015, [0, -0.4, 0]);
  kit.tube('tractorDark', [cabX1 - 0.4, beltY + 0.05, gw - 0.3], [cabX1 - 0.4, beltY + 0.34, gw - 0.3], 0.012);

  // ---------- Guardabarros, luces traseras, tanques, escape, escalones ----------
  const fa0 = 0.5, fa1 = 2.9, fw = TR.rear_tyre_w + 0.08;
  for (const s of [-1, 1]) {
    const zt = s * TR.rear_track_z;
    kit.arc('tractorBody', 0, R, R + 0.07, R + 0.115, fa0, fa1, fw, zt);
    // cachas del guardabarros: interior hasta la cabina y pestaña exterior
    kit.arc('tractorBody', 0, R, R * 0.62, R + 0.115, fa0, fa1, 0.03, s * (TR.rear_track_z - fw / 2 + 0.015));
    kit.arc('tractorBody', 0, R, R + 0.0, R + 0.115, fa0, fa1, 0.025, s * (TR.rear_track_z + fw / 2 - 0.012));
    const la = fa1 - 0.22, lx = Math.cos(la) * (R + 0.115) - 0.03, ly = R + Math.sin(la) * (R + 0.115);
    kit.box('tractorDark', 0.06, 0.16, 0.3, lx, ly, s * (TR.rear_track_z + 0.08), 0.02);
    kit.decal(s < 0 ? C.cluster : lib.decals.mirrored('cluster'), 0.26, 0.11, lx - 0.032, ly, s * (TR.rear_track_z + 0.08), 'rear', 0, 'sign');
    // guardabarros delanteros con su soporte
    kit.arc('tractorDark', wb, rf, rf + 0.07, rf + 0.1, 0.45, 2.7, TR.front_tyre_w * 0.9, s * TR.front_track_z);
    kit.bar('tractorDark', [wb - 0.02, 2 * rf + 0.08, s * (TR.front_track_z - TR.front_tyre_w * 0.42)], [wb - 0.02, rf + 0.12, s * (fz - 0.04)], 0.04);
    // tanques bajo la cabina
    kit.box('tractorDark', 1.05, 0.5, 0.3, TR.cab_x + 0.62, cy + 0.3, s * (cw / 2 + 0.17), 0.09);
  }
  kit.cyl('steel', 0.05, 0.05, 0.04, TR.cab_x + 0.3, cy + 0.57, cw / 2 + 0.2);
  const ex = cabX1 + 0.1, ez = gw - 0.1;
  kit.cyl('tractorDark', TR.exhaust_d / 2, TR.exhaust_d / 2, TR.roof_y - hy + 0.3, ex, (TR.roof_y + hy + 0.1) / 2, ez);
  kit.cyl('tractorDark', TR.exhaust_d * 0.72, TR.exhaust_d * 0.72, 0.6, ex, hy + 0.42, ez);
  kit.tube('chrome', [ex, TR.roof_y + 0.18, ez], [ex - 0.09, TR.roof_y + 0.3, ez], TR.exhaust_d * 0.42);
  kit.tube('tractorDark', [ex, hy + 0.1, ez], [ex, hy - 0.3, lerp(hw0, hw1, 0.05) - 0.05], TR.exhaust_d * 0.4);
  // escalones a la izquierda, con largueros y pasamanos
  const stx = TR.cab_x + 0.64;
  for (let i = 0; i < 3; i++) kit.box('tractorDark', 0.44, 0.035, 0.24, stx, 0.52 + i * 0.32, -(cw / 2 + 0.42 + (2 - i) * 0.05), 0.012);
  for (const dx of [-0.22, 0.22]) kit.bar('tractorDark', [stx + dx, 0.5, -(cw / 2 + 0.62)], [stx + dx, 1.3, -(cw / 2 + 0.36)], 0.03);
  kit.hose('steel', [[cabX1 - 0.02, by + 0.1, -(gw + 0.03)], [cabX1 + 0.02, by + 0.5, -(gw + 0.06)], [cabX1 - 0.03, beltY + 0.5, -(gw + 0.05)], [cabX1 - 0.07, beltY + 0.56, -(gw - 0.02)]], 0.015, { cast: false });

  // ---------- Enganche trasero: tres puntos, barra de tiro con horquilla y perno, toma de fuerza, acoples ----------
  // el tractor se escala entero según su porte: lo que tiene que calzar con el remolque se divide por la escala
  const K = p.tractor.scale;
  const hx = -TR.hitch_back, hy0 = T.hitch_height / K;
  for (const s of [-1, 1]) {
    kit.bar('tractorDark', [-0.45, cy + 0.06, s * 0.42], [hx + 0.12, hy0 + 0.16, s * 0.52], 0.07);
    kit.add(new CylinderGeometry(0.06, 0.06, 0.05, 10).rotateX(Math.PI / 2), 'steel', mat4(hx + 0.12, hy0 + 0.16, s * 0.52));
    kit.tube('steel', [-0.9, hy0 + 0.2, s * 0.49], [-0.6, cy + ch + 0.08, s * 0.42], 0.022);
    kit.bar('tractorDark', [-0.4, cy + ch + 0.1, s * 0.3], [-0.62, cy + ch + 0.08, s * 0.42], 0.06);
  }
  kit.tube('steel', [-0.5, cy + ch + 0.02, 0], [-0.98, cy + ch - 0.1, 0], 0.028);
  kit.box('tractorDark', TR.hitch_back - 0.3, 0.07, 0.12, (hx - 0.42) / 2 + 0.05, hy0 - 0.11, 0, 0.01);
  for (const dy of [-0.075, 0.075]) kit.box('tractorDark', 0.24, 0.03, 0.14, hx + 0.02, hy0 + dy, 0, 0.008);
  kit.box('tractorDark', 0.05, 0.2, 0.14, hx + 0.16, hy0, 0, 0.01);
  kit.cyl('steel', 0.028, 0.028, 0.27, hx, hy0, 0);
  kit.cyl('steel', 0.045, 0.045, 0.015, hx, hy0 + 0.14, 0);
  kit.cyl('steel', 0.035, 0.035, 0.2, -0.64, TR.pto_y, 0, 'x');
  kit.add(new CylinderGeometry(0.1, 0.1, 0.16, 12, 1, true).rotateZ(Math.PI / 2), 'tractorDark', mat4(-0.62, TR.pto_y, 0));
  // bloque de acoples hidráulicos, neumáticos y eléctrico; de ahí salen las mangueras hasta el soporte de la lanza
  const qy = cy + ch + 0.22, qx = -0.6;
  kit.box('tractorDark', 0.1, 0.2, 0.62, qx, qy, 0.1, 0.02);
  const post: Vec = [hx - HOSE_POST.back / K, HOSE_POST.y / K, HOSE_POST.z / K];
  for (let i = 0; i < 7; i++) {
    const z = 0.1 + (i - 3) * 0.08, sag = 0.34 + (i % 3) * 0.05;
    kit.add(new CylinderGeometry(0.02, 0.02, 0.07, 8).rotateZ(Math.PI / 2), 'steel', mat4(qx - 0.08, qy, z));
    const pts: Vec[] = [[post[0] + 0.03, post[1] + 0.02, post[2] + (i - 3) * 0.028], [lerp(post[0], qx, 0.36), post[1] - sag, lerp(post[2], z, 0.4)], [lerp(post[0], qx, 0.72), qy - sag * 0.55, lerp(post[2], z, 0.85)], [qx - 0.11, qy, z]];
    if (i === 5) kit.sign(hoseGeometry(pts, 0.011, low), C.lampRed);
    else if (i === 6) kit.sign(hoseGeometry(pts, 0.011, low), C.yellow);
    else kit.hose('rubber', pts, i === 0 ? 0.016 : 0.012, { cast: false });
  }
  // bolas K50 a los lados del enganche (para la barra de la dirección forzada del remolque)
  for (const s of [-1, 1]) {
    kit.box('tractorDark', 0.1, 0.05, 0.1, hx + 0.1, hy0 + 0.02, s * 0.25 / K, 0.008);
    kit.add(new SphereGeometry(0.03, 10, 8), 'steel', mat4(hx + 0.06, hy0 + 0.08, s * 0.25 / K));
  }
  const g = kit.build('tractor');
  g.scale.setScalar(K);
  g.position.x = p.tractor.x;
  return g;
}

/** Juego de cardanes: de la toma de fuerza del tractor a la caja de mando del remolque, con protector. */
export function buildShaft(cfg: KzConfig, p: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const V = cfg.visual_details, TR = V.tractor, T = V.trailer;
  const kit = new Kit(lib, tier);
  const a: Vec = [p.tractor.x - 0.72 * p.tractor.scale, TR.pto_y * p.tractor.scale, 0];
  const gx = p.body.x1 + 0.5, gy = T.hitch_height + 0.52;
  const bq: Vec = [gx + 0.17, gy, 0];
  const at = (k: number): Vec => [a[0] + (bq[0] - a[0]) * k, a[1] + (bq[1] - a[1]) * k, 0];
  kit.tube('steel', a, bq, 0.03);
  kit.tube('ptoGuard', at(0.08), at(0.56), 0.075, 14);
  kit.tube('ptoGuard', at(0.5), at(0.92), 0.062, 14);
  kit.add(new CylinderGeometry(0.075, 0.115, 1, 14, 1, true), 'ptoGuard', segmentMatrix(at(0.08), at(0.0)));
  kit.add(new CylinderGeometry(0.105, 0.062, 1, 14, 1, true), 'ptoGuard', segmentMatrix(at(1), at(0.92)));
  // cadenitas de retención del protector
  kit.tube('steel', at(0.12), [at(0.12)[0], at(0.12)[1] + 0.16, 0.06], 0.005, 5, { cast: false });
  kit.tube('steel', at(0.88), [at(0.88)[0], at(0.88)[1] - 0.14, 0.05], 0.005, 5, { cast: false });
  // caja de mando sobre la lanza, con su soporte y la salida hacia el frente de la caja
  kit.box('frame', 0.34, 0.3, 0.3, gx, gy, 0, 0.03);
  kit.cyl('steel', 0.05, 0.05, 0.08, gx + 0.2, gy, 0, 'x');
  kit.box('frame', 0.1, 0.06, 0.9, gx, gy - 0.18, 0, 0.012);
  for (const s of [-1, 1]) kit.bar('frame', [gx, gy - 0.18, s * 0.4], [gx, p.chassis.bottom - 0.35, s * 0.36], 0.05);
  kit.tube('steel', [gx - 0.17, gy, 0], [p.body.x1 + 0.02, gy, 0], 0.025);
  return kit.build('shaft');
}
