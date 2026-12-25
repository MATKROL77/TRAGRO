// Tren rodante: cubiertas y llantas (torneadas e instanciadas), ejes, ballestas con barras de reacción o
// suspensión hidráulica, y la timonería de los ejes direccionales.
import { BoxGeometry, SphereGeometry, type Matrix4 } from 'three';
import { accumulatorBank, forcedSteerAxles } from './build-boxes';
import type { KzConfig } from '../config/types';
import { rimGeometry, tyreGeometry, tyrePair, wheelPair } from './build-wheels';
import { mat4, metricBoxUV, type Kit } from './kit';
import type { MatKey } from './materials';
import type { Plan } from './plan';

/** Segmentos de las ruedas según el nivel de calidad (más que el resto: se miran de cerca). */
export const wheelSegs = (segs: number) => (segs <= 14 ? 30 : segs <= 24 ? 38 : 52);

export function buildRunning(kit: Kit, cfg: KzConfig, p: Plan): void {
  const V = cfg.visual_details, G = V.running, T = V.trailer;
  const { r, w, rim } = p.tyre;
  const wheels: Matrix4[] = [], tyres: Matrix4[] = [];
  for (const a of p.axles) { wheels.push(...wheelPair(a.x, r, p.wheelZ, a.steer)); tyres.push(...tyrePair(a.x, r, p.wheelZ, a.steer)); }
  const ws = wheelSegs(kit.segs);
  kit.lib.setTyreLabel(cfg.shared.tyres[p.tyre.id]?.label ?? '');
  kit.inst(tyreGeometry(r, w, rim, ws), 'tyre', tyres, { name: 'wheels:tyre', wheelR: r });
  kit.inst(rimGeometry(rim, w * 0.84, ws), 'rim', wheels, { name: 'wheels:rim', wheelR: r });

  const sz = T.rail_z, beam = G.axle_beam, low = kit.tier.tier === 'low';
  const seat = r + beam / 2;
  const springTop = seat + 0.02 + G.leaf_count * G.leaf_t;
  const dark: MatKey = 'frame';
  const SL = G.spring_len, cam = 0.05, lt = G.leaf_t, yc = springTop - lt / 2, yEnd = yc + cam;
  const nseg = low ? 2 : 6;
  kit.part('susp');
  if (p.hydraulic) {
    // Suspensión hidráulica: batería de acumuladores de nitrógeno (uno por eje) y bloque de nivelación, a la vista
    // detrás del bogie a cada lado, con los caños que van a los cilindros de cada eje.
    const { bx, by, pitch, vx, x0, x1 } = accumulatorBank(cfg, p);
    for (const s of [-1, 1]) {
      const z = s * (sz + T.rail_w / 2 + 0.2);
      kit.box(dark, x1 - x0, 0.05, 0.2, (x0 + x1) / 2, p.chassis.bottom - 0.025, s * (sz + T.rail_w / 2 + 0.1), 0.01);
      p.axles.forEach((_, i) => {
        const x = bx - i * pitch;
        kit.cyl('steel', 0.08, 0.08, 0.26, x, by - 0.02, z);
        kit.add(new SphereGeometry(0.08, low ? 10 : 14, low ? 6 : 8), 'steel', mat4(x, by - 0.15, z));
        kit.add(new SphereGeometry(0.08, low ? 10 : 14, low ? 6 : 8), 'steel', mat4(x, by + 0.11, z));
        kit.cyl(dark, 0.025, 0.025, 0.06, x, by - 0.25, z);
      });
      kit.box(dark, 0.12, 0.2, 0.12, vx, by + 0.02, z, 0.015);
      kit.cyl('chrome', 0.035, 0.035, 0.02, vx, by + 0.04, z + s * 0.07, 'z');
      kit.tube('steel', [vx, by - 0.27, z], [bx + 0.05, by - 0.27, z], 0.012, 5, { cast: false });
      kit.hose('rubber', [[bx + 0.05, by - 0.27, z], [bx + 0.3, by - 0.2, z - s * 0.1], [p.axles[p.axles.length - 1].x - 0.1, p.chassis.bottom - 0.06, s * (sz + 0.02)]], 0.012, { cast: false });
    }
  }
  kit.part('forced');
  if (p.forcedSteer) {
    // dirección forzada, zona de ejes: unidad de centrado a la vista (placa, bloque, dos acumuladores y manómetro)
    // y dos caños de acero por fuera del larguero izquierdo, de la lanza a los ejes direccionales
    const F = forcedSteerAxles(cfg, p), um = (F.uy0 + F.uy1) / 2, uz = F.uz;
    kit.box(dark, F.uw, F.uy1 - F.uy0, 0.02, F.ux, um, uz + 0.06, 0.006);
    for (const dx of [-0.12, 0.12]) kit.bar(dark, [F.ux + dx, F.uy1 - 0.03, uz + 0.06], [F.ux + dx, p.chassis.bottom + 0.1, -(sz + T.rail_w / 2)], 0.04);
    kit.box(dark, Math.min(0.26, F.uw - 0.06), 0.1, 0.1, F.ux, F.uy0 + 0.07, uz, 0.012);
    for (const dx of [-0.075, 0.075]) {
      kit.cyl('steel', 0.055, 0.055, 0.16, F.ux + dx, um + 0.03, uz);
      kit.add(new SphereGeometry(0.055, low ? 10 : 14, low ? 6 : 8), 'steel', mat4(F.ux + dx, um + 0.11, uz));
      kit.cyl(dark, 0.022, 0.022, 0.07, F.ux + dx, um - 0.07, uz);
      kit.box('rubber', 0.016, 0.03, 0.125, F.ux + dx, um + 0.04, uz + 0.005);
    }
    kit.cyl('chrome', 0.034, 0.034, 0.02, F.ux, F.uy0 + 0.075, uz - 0.058, 'z');
    kit.cyl('lens', 0.028, 0.028, 0.006, F.ux, F.uy0 + 0.075, uz - 0.07, 'z');
    for (const dy of [0, 0.044]) kit.tube('steel', [F.pipeX0, F.pipeY + dy, F.pipeZ], [F.pipeX1, F.pipeY + dy, F.pipeZ], 0.011, 6, { cast: false });
    const nclamp = Math.max(2, Math.round((F.pipeX1 - F.pipeX0) / 0.9));
    kit.scatter(metricBoxUV(new BoxGeometry(0.035, 0.085, 0.03), 0.035, 0.085, 0.03), dark, Array.from({ length: nclamp + 1 }, (_, i) => mat4(F.pipeX0 + 0.05 + (i / nclamp) * (F.pipeX1 - F.pipeX0 - 0.1), F.pipeY + 0.022, F.pipeZ + 0.004)), { cast: false });
    kit.hose('rubber', [[F.ux + 0.06, F.uy0 + 0.06, uz + 0.05], [F.ux + 0.12, F.uy0 - 0.02, uz + 0.25], [F.ux + 0.16, F.pipeY - 0.12, F.pipeZ - 0.1], [F.ux + 0.2, F.pipeY, F.pipeZ]], 0.011, { cast: false });
    kit.hose('rubber', [[F.ux - 0.06, F.uy0 + 0.06, uz + 0.05], [F.ux - 0.1, F.uy0 - 0.02, uz + 0.25], [F.ux - 0.14, F.pipeY - 0.1, F.pipeZ - 0.1], [F.ux - 0.18, F.pipeY + 0.044, F.pipeZ]], 0.011, { cast: false });
  }
  p.axles.forEach((a, ai) => {
    kit.part();
    // viga del eje, de campana a campana, con sus asientos
    kit.box(dark, beam, beam, 2 * p.wheelZ - w * 0.5, a.x, r, 0, 0.016);
    for (const s of [-1, 1]) {
      const z = s * sz;
      kit.part();
      // cámara de freno, soporte y árbol de leva hasta la campana
      kit.cyl(dark, 0.08, 0.08, 0.1, a.x - 0.2, r + 0.04, s * 0.3, 'x');
      kit.cyl('steel', 0.085, 0.085, 0.014, a.x - 0.2, r + 0.04, s * 0.3, 'x');
      kit.box(dark, 0.14, 0.05, 0.08, a.x - 0.11, r + 0.04, s * 0.3);
      kit.tube('steel', [a.x - 0.13, r + 0.04, s * 0.3], [a.x - 0.13, r + 0.04, s * (p.wheelZ - w * 0.4)], 0.016);
      kit.part('susp');
      if (p.hydraulic) {
        // brazo oscilante con su soporte, cilindro hidráulico con horquillas y acumulador con caño
        const pivot: [number, number, number] = [a.x + 0.62, p.chassis.bottom - 0.14, z];
        kit.beam(dark, pivot, [a.x, r, z], 0.1, 0.13, 0.11, 0.014);
        kit.prism(dark, [[pivot[0] - 0.14, p.chassis.bottom], [pivot[0] + 0.14, p.chassis.bottom], [pivot[0] + 0.07, pivot[1] - 0.08], [pivot[0] - 0.07, pivot[1] - 0.08]], 0.14, z);
        kit.cyl('steel', 0.035, 0.035, 0.17, pivot[0], pivot[1], z, 'z');
        const cx = a.x - 0.1, top = p.chassis.bottom + 0.04, mid = seat + 0.34;
        kit.cyl(dark, G.hyd_cyl_d / 2, G.hyd_cyl_d / 2, top - mid, cx, (top + mid) / 2, z);
        kit.cyl(dark, G.hyd_cyl_d / 2 + 0.012, G.hyd_cyl_d / 2 + 0.012, 0.04, cx, mid + 0.02, z);
        kit.cyl('chrome', G.hyd_cyl_d * 0.3, G.hyd_cyl_d * 0.3, mid - seat, cx, (mid + seat) / 2, z);
        kit.box(dark, 0.09, 0.07, 0.12, cx, seat + 0.02, z, 0.01);
        const acc: [number, number, number] = [a.x + 0.3, p.chassis.bottom - 0.02, s * (sz - T.rail_w / 2 - 0.1)];
        kit.add(new SphereGeometry(0.1, low ? 10 : 16, low ? 8 : 12), 'steel', mat4(acc[0], acc[1], acc[2]));
        kit.cyl('steel', 0.03, 0.03, 0.05, acc[0], acc[1] + 0.11, acc[2]);
        kit.hose('rubber', [[acc[0], acc[1] - 0.1, acc[2]], [acc[0] - 0.15, acc[1] - 0.16, acc[2] + s * 0.05], [cx + 0.08, top - 0.1, z - s * 0.06], [cx + 0.07, top - 0.03, z]], 0.012, { cast: false });
      } else {
        // paquete de ballestas con flecha (la hoja maestra arriba), ojos, abrazaderas, asiento y barra de reacción
        for (let k = 0; k < G.leaf_count; k++) {
          const hl = (SL / 2) * (1 - 0.13 * k);
          for (let q = 0; q < nseg; q++) {
            const x0 = -hl + (2 * hl * q) / nseg, x1 = -hl + (2 * hl * (q + 1)) / nseg;
            const y = (x: number) => yc - k * lt + cam * ((2 * x) / SL) ** 2;
            kit.beam(dark, [a.x + x0, y(x0), z], [a.x + x1, y(x1), z], G.leaf_w, lt * 0.88, lt * 0.88, 0);
          }
        }
        for (const e of [-1, 1]) kit.cyl('steel', 0.032, 0.032, G.leaf_w + 0.02, a.x + e * SL / 2, yEnd, z, 'z');
        for (const dx of [-0.09, 0.09]) kit.box('steel', 0.022, springTop - r + beam / 2 + 0.03, G.leaf_w + 0.04, a.x + dx, (springTop + r - beam / 2) / 2, z, 0.006);
        kit.box('steel', 0.24, 0.022, G.leaf_w + 0.07, a.x, r - beam / 2 - 0.012, z, 0.005);
        kit.box('steel', 0.22, 0.02, G.leaf_w + 0.02, a.x, seat + 0.01, z);
        // soportes: en las puntas del bogie van al chasis; entre ejes, un balancín reparte la carga
        const hang = (hx: number) => {
          kit.prism(dark, [[hx - 0.12, p.chassis.bottom], [hx + 0.12, p.chassis.bottom], [hx + 0.055, yEnd - 0.06], [hx - 0.055, yEnd - 0.06]], G.leaf_w + 0.06, z);
        };
        if (ai === 0) hang(a.x + SL / 2);
        if (ai === p.axles.length - 1) hang(a.x - SL / 2);
        if (ai > 0) {
          const xa = p.axles[ai - 1].x - SL / 2, xb = a.x + SL / 2, xm = (xa + xb) / 2;
          kit.prism(dark, [[xb - 0.03, yEnd - 0.05], [xa + 0.03, yEnd - 0.05], [xa + 0.03, yEnd + 0.03], [xm + 0.05, yEnd + 0.09], [xm - 0.05, yEnd + 0.09], [xb - 0.03, yEnd + 0.03]], G.leaf_w + 0.03, z);
          kit.prism(dark, [[xm - 0.11, p.chassis.bottom], [xm + 0.11, p.chassis.bottom], [xm + 0.05, yEnd + 0.02], [xm - 0.05, yEnd + 0.02]], G.leaf_w + 0.09, z);
          kit.cyl('steel', 0.03, 0.03, G.leaf_w + 0.12, xm, yEnd + 0.045, z, 'z');
        }
        kit.tube('steel', [a.x + SL / 2 - 0.04, yEnd - 0.14, s * (sz - 0.12)], [a.x + 0.06, r - 0.02, s * (sz - 0.12)], 0.022);
      }
    }
    kit.part('steer');
    if (a.steer) {
      // eje direccional: barra de acoplamiento con rótulas y fuelles, brazos, pivotes y cilindro
      const d = a.x - 0.3, zz = p.wheelZ - w * 0.5 - 0.06;
      kit.tube('steel', [d, r - 0.02, -zz + 0.05], [d, r - 0.02, zz - 0.05], 0.022);
      for (const s of [-1, 1]) {
        kit.bar('steel', [a.x - 0.04, r - 0.02, s * zz], [d, r - 0.02, s * zz], 0.05);
        kit.cyl('steel', 0.05, 0.05, beam + 0.14, a.x, r, s * (p.wheelZ - w * 0.5 - 0.02));
        kit.add(new SphereGeometry(0.04, low ? 8 : 12, low ? 6 : 8), 'steel', mat4(d, r - 0.02, s * zz));
        kit.cyl('rubber', 0.026, 0.034, 0.07, d, r - 0.02, s * (zz - 0.07), 'z', 8);
        kit.cyl('steel', 0.014, 0.014, 0.05, d, r + 0.03, s * zz, 'y', 6);
      }
      kit.part('forced');
      if (p.forcedSteer) {
        // dirección forzada (supuesto): dos cilindros esclavos por delante del eje, del soporte central a los
        // brazos delanteros de las manguetas, con sus rótulas y las mangueras que bajan del larguero izquierdo
        const F = forcedSteerAxles(cfg, p), fx = a.x + F.sx, fy = F.sy, zb = Math.min(0.47, zz - 0.14);
        kit.box(dark, F.sx - beam / 2 + 0.06, 0.09, 0.22, a.x + beam / 2 + (F.sx - beam / 2 + 0.06) / 2 - 0.01, fy, 0, 0.012);
        for (const s of [-1, 1]) {
          kit.tube(dark, [fx, fy, s * 0.11], [fx, fy, s * zb], 0.045);
          kit.tube('steel', [fx, fy, s * (zb - 0.03)], [fx, fy, s * zb], 0.054);
          kit.tube('chrome', [fx, fy, s * zb], [fx, fy, s * (zz - 0.03)], 0.02);
          kit.add(new SphereGeometry(0.04, low ? 8 : 12, low ? 6 : 8), 'steel', mat4(fx, fy, s * zz));
          kit.bar('steel', [a.x + 0.04, r - 0.02, s * zz], [fx, fy, s * zz], 0.05);
          kit.cyl('steel', 0.016, 0.016, 0.03, fx, fy + 0.05, s * 0.18, 'y', 6);
        }
        kit.hose('rubber', [[fx + 0.2, F.pipeY, F.pipeZ], [fx + 0.14, F.pipeY - 0.18, F.pipeZ + 0.06], [fx + 0.03, fy + 0.2, -0.3], [fx, fy + 0.06, -0.18]], 0.011, { cast: false });
        kit.hose('rubber', [[fx, fy + 0.06, -0.18], [fx + 0.05, fy + 0.11, 0], [fx, fy + 0.06, 0.18]], 0.011, { cast: false });
      }
      kit.part('steer');
      kit.cyl(dark, 0.05, 0.05, 0.5, d - 0.09, r + 0.03, -0.25, 'z');
      kit.cyl('chrome', 0.022, 0.022, 0.55, d - 0.09, r + 0.03, 0.25, 'z');
      kit.bar('steel', [d - 0.09, r + 0.03, 0.5], [d, r - 0.02, 0.56], 0.03);
    }
  });
  kit.part();
}
