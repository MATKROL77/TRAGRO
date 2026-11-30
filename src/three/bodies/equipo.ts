/**
 * Equipos montados sobre una plataforma de chapa antideslizante:
 *   - Perforadora: mástil reticulado rebatible (8–20 m) con cabezal y corona, torre de pivote,
 *     dos cilindros de elevación, apoyo delantero, compresor, cabina de mando, porta barras y
 *     cuatro gatos niveladores. Acción: bajan los gatos hasta el piso y sube el mástil.
 *   - Hormigonera: tambor mezclador inclinado (6–12 m³) con pista de rodadura, tolva de carga,
 *     canaleta articulada, motor auxiliar y tanque de agua. Acción: se despliega la canaleta y
 *     gira el tambor. En la ruta el tambor gira con el avance.
 *   - Plataforma de equipos: grupo electrógeno, contenedor de oficina y tanque, con medidas y
 *     posición editables. Acción: se abren las puertas de los módulos.
 *
 * Todo es genérico (sin marca). Para reemplazarlos por los equipos de una fábrica ver el README.
 */
import * as THREE from 'three';
import type { DrumPlan, MastPlan, ModulePlan } from '@/core/equipo';
import type { BuildCtx } from '../build';
import { stage } from '../build';
import { bar, box, boxUV, corrugatedSheet, cyl, geoMode, pipe, rbox, stubGeometry } from '../kit/geo';

export function buildEquipo(ctx: BuildCtx): void {
  const { asm, L } = ctx;
  const e = L.equipo;
  if (!e) return;
  const fy = L.floorY;
  const hw = L.W / 2;
  asm.into('sprung');
  // Plataforma: chapa antideslizante, perfiles perimetrales y cajas para estacas.
  asm.add('diamond', boxUV(box(L.L - 0.1, 0.03, L.W - 0.12, 0, fy - 0.015, 0), 0.32));
  asm.add('chassisPaint', box(L.L - 0.1, 0.028, L.W - 0.12, 0, fy - 0.044, 0));
  for (const s of [1, -1]) {
    asm.add('chassisPaint', rbox(L.L, 0.18, 0.06, 0, fy - 0.09, s * (hw - 0.03), 0.01));
    for (let x = L.rearX + 0.5; x < L.frontX - 0.3; x += 1.2) asm.add('chassisPaint', rbox(0.1, 0.12, 0.03, x, fy - 0.08, s * (hw + 0.005), 0.004));
  }
  asm.add('chassisPaint', rbox(0.06, 0.18, L.W - 0.1, L.frontX - 0.03, fy - 0.09, 0, 0.01), rbox(0.06, 0.18, L.W - 0.1, L.rearX + 0.03, fy - 0.09, 0, 0.01));
  ctx.marking = { y: fy - 0.11, z: hw, x0: L.rearX + 0.1, x1: L.frontX - 0.1 };
  ctx.anchors.caja = [0, fy + 0.5, hw];

  if (e.tipo === 'perforadora' && e.mast) buildDrill(ctx, e.mast);
  else if (e.tipo === 'hormigonera' && e.drum) buildMixer(ctx, e.drum);
  else buildModules(ctx, e.modules ?? []);
}

// --- Perforadora -----------------------------------------------------------------------------------

function buildDrill(ctx: BuildCtx, m: MastPlan): void {
  const { asm, L, sel } = ctx;
  const fy = L.floorY;
  const hw = L.W / 2;
  const P = { x: m.pivotX, y: m.pivotY };
  const d = m.depth;
  const w = m.width;
  const x0 = P.x - 0.3;
  const x1 = P.x + m.length - 0.3;

  // Torre del pivote (atrás) y apoyo delantero del mástil plegado.
  for (const s of [1, -1]) {
    const z = s * (w / 2 + 0.1);
    asm.add('bodyPaint', bar({ x: P.x - 0.45, y: fy, z }, { x: P.x, y: P.y, z }, 0.12, 0.12), bar({ x: P.x + 0.55, y: fy, z }, { x: P.x, y: P.y, z }, 0.12, 0.12));
    asm.add('galvanized', cyl(0.07, 0.08, 'z', P.x, P.y, z + s * 0.07, 16));
  }
  asm.add('galvanized', cyl(0.045, w + 0.4, 'z', P.x, P.y, 0, 14));
  const restX = Math.min(L.frontX - 0.35, x1 - 0.8);
  for (const s of [1, -1]) asm.add('bodyPaint', bar({ x: restX - 0.4, y: fy, z: s * 0.6 }, { x: restX, y: P.y - d / 2 - 0.08, z: s * 0.42 }, 0.1, 0.1), bar({ x: restX + 0.3, y: fy, z: s * 0.6 }, { x: restX, y: P.y - d / 2 - 0.08, z: s * 0.42 }, 0.1, 0.1));
  asm.add('rubber', rbox(0.3, 0.08, w + 0.3, restX, P.y - d / 2 - 0.04, 0, 0.01));
  // Mesa de perforación en la cola.
  asm.add('blackSteel', rbox(0.7, 0.12, 0.9, L.rearX + 0.35, fy + 0.06, 0, 0.02));

  // Mástil reticulado (nodo que gira sobre el pivote).
  asm.node('mast', 'sprung', [P.x, P.y, 0]);
  asm.into('mast');
  const len = x1 - x0;
  for (const sy of [1, -1]) for (const sz of [1, -1]) asm.add('bodyPaint', rbox(len, 0.08, 0.08, (x0 + x1) / 2, P.y + sy * (d / 2 - 0.04), sz * (w / 2 - 0.04), 0.01));
  const step = 0.55;
  for (const sz of [1, -1]) {
    let up = true;
    for (let x = x0 + 0.05; x + step <= x1; x += step) {
      const ya = P.y + (up ? -1 : 1) * (d / 2 - 0.08);
      const yb = P.y + (up ? 1 : -1) * (d / 2 - 0.08);
      asm.add('bodyPaint', bar({ x, y: ya, z: sz * (w / 2 - 0.04) }, { x: x + step, y: yb, z: sz * (w / 2 - 0.04) }, 0.035, 0.035));
      up = !up;
    }
  }
  for (let x = x0 + 0.3; x < x1; x += 1.1) for (const sy of [1, -1]) asm.add('bodyPaint', box(0.05, 0.05, w - 0.12, x, P.y + sy * (d / 2 - 0.04), 0));
  // Guías del cabezal, cabezal de rotación y corona con poleas.
  for (const sz of [1, -1]) asm.add('galvanized', box(len - 0.6, 0.03, 0.05, (x0 + x1) / 2 + 0.3, P.y + d / 2 + 0.015, sz * 0.18));
  asm.add('blackSteel', rbox(0.9, 0.42, 0.62, x0 + 1.6, P.y + d / 2 + 0.24, 0, 0.04));
  asm.add('bodyPaint', rbox(0.5, 0.3, 0.5, x0 + 1.6, P.y + d / 2 + 0.55, 0, 0.04));
  asm.add('galvanized', cyl(0.06, 0.5, 'x', x0 + 1.0, P.y + d / 2 + 0.22, 0, 14));
  asm.add('bodyPaint', rbox(0.5, d + 0.1, w + 0.06, x1 - 0.2, P.y, 0, 0.03));
  for (const dz of [-0.15, 0.15]) asm.add('blackSteel', cyl(0.22, 0.06, 'z', x1 - 0.1, P.y + d / 2 + 0.05, dz, 24));
  // Cable del malacate a lo largo del mástil.
  asm.add('blackSteel', pipe([[x0 + 1.6, P.y + d / 2 + 0.45, 0], [x1 - 0.1, P.y + d / 2 + 0.27, 0]], 0.009, 5));
  asm.into('sprung');

  // Sarta de perforación: solo con el mástil arriba.
  asm.node('drillString', 'sprung', [P.x, 0, 0]);
  asm.into('drillString');
  asm.add('galvanized', cyl(0.06, P.y + 2.6, 'y', P.x, (P.y + 2.6) / 2, 0, 14));
  asm.into('sprung');

  // Cilindros de elevación: camisa que apunta al punto de enganche y vástago que se estira.
  const B = { x: P.x + 2.2, y: fy + 0.22 };
  const A0 = { x: P.x + 1.8 - P.x, y: -d / 2 };
  for (const s of [1, -1]) {
    const z = s * (w / 2 + 0.16);
    const n = s > 0 ? 'ramR' : 'ramL';
    asm.add('bodyPaint', rbox(0.2, 0.16, 0.12, B.x, B.y - 0.06, z, 0.01));
    asm.node(n, 'sprung', [B.x, B.y, z]);
    asm.into(n);
    asm.add('bodyPaint', cyl(0.085, 1.5, 'x', B.x + 0.75, B.y, z, 16));
    asm.node(`${n}Rod`, n, [B.x, B.y, z]);
    asm.into(`${n}Rod`);
    asm.add('chrome', cyl(0.05, 1.0, 'x', B.x + 0.5, B.y, z, 12));
    asm.into('sprung');
  }

  // Gatos niveladores: camisa fija y pata que baja hasta el piso.
  const jackX = [L.rearX + 0.45, Math.min(L.landingX - 0.7, P.x + m.length * 0.5)];
  const topJ = fy - 0.05;
  const botJ = fy - 0.78;
  const drop = botJ - 0.03;
  let j = 0;
  for (const x of jackX) {
    for (const s of [1, -1]) {
      const z = s * (hw - 0.14);
      asm.add('bodyPaint', rbox(0.3, 0.12, 0.26, x, topJ + 0.02, z, 0.01));
      asm.add('bodyPaint', cyl(0.085, topJ - botJ, 'y', x, (topJ + botJ) / 2, z, 16));
      const n = `jack${j++}`;
      asm.node(n, 'sprung', [x, botJ, z]);
      asm.into(n);
      asm.add('galvanized', cyl(0.06, topJ - botJ + 0.02, 'y', x, (topJ + botJ) / 2 - 0.02, z, 14));
      asm.add('blackSteel', cyl(0.2, 0.04, 'y', x, botJ - 0.03, z, 20));
      asm.into('sprung');
    }
  }
  ctx.anchors.gatos = [jackX[0], fy - 0.5, hw + 0.15];

  // Compresor al frente (debajo del mástil plegado).
  if (sel.compresor === true) {
    const cx1 = L.frontX - 0.25;
    const cx0 = Math.max(cx1 - 2.6, P.x + 3);
    const ch = 1.72;
    const cx = (cx0 + cx1) / 2;
    asm.add('bodyPaint', rbox(cx1 - cx0, ch, L.W - 0.3, cx, fy + ch / 2, 0, 0.04));
    for (const s of [1, -1]) {
      for (let k = 0; k < 9; k++) asm.add('plastic', rbox(0.6, 0.035, 0.01, cx1 - 0.5, fy + 0.5 + k * 0.1, s * (hw - 0.145), 0.004));
      asm.add('blackSteel', box(0.012, ch - 0.25, 0.006, cx, fy + ch / 2, s * (hw - 0.147)));
      asm.add('chrome', rbox(0.04, 0.12, 0.03, cx - 0.2, fy + ch * 0.55, s * (hw - 0.14), 0.006));
    }
    asm.add('blackSteel', cyl(0.06, 0.4, 'y', cx0 + 0.4, fy + ch + 0.15, -0.6, 12));
    ctx.livery = { side: [cx, fy + ch / 2, (cx1 - cx0) * 0.6, ch * 0.5], front: null };
  }
  // Cabina de mando (lado derecho, mirando al mástil).
  if (sel.cabinaMando === true) {
    const cx = P.x + 3.7;
    const cz = hw - 0.62;
    asm.add('bodyPaint', rbox(1.5, 1.9, 1.05, cx, fy + 0.95, cz, 0.05));
    asm.add('glass', box(0.02, 0.8, 0.8, cx - 0.76, fy + 1.35, cz), box(1.2, 0.8, 0.02, cx, fy + 1.35, cz + 0.53), box(0.02, 0.8, 0.8, cx + 0.76, fy + 1.35, cz));
    asm.add('blackSteel', rbox(1.6, 0.06, 1.15, cx, fy + 1.93, cz, 0.02));
    asm.add('chrome', rbox(0.04, 0.2, 0.03, cx + 0.5, fy + 0.9, cz + 0.535, 0.006));
  }
  // Porta barras con barras de 6 m (lado izquierdo).
  if (sel.portaBarras === true) {
    const rx0 = P.x + 2.9;
    const rx1 = Math.min(rx0 + 6.2, L.frontX - (sel.compresor === true ? 2.9 : 0.4));
    const z0 = -(hw - 0.5);
    for (const x of [rx0 + 0.2, (rx0 + rx1) / 2, rx1 - 0.2]) {
      asm.add('galvanized', rbox(0.08, 0.75, 0.08, x, fy + 0.375, z0 - 0.33, 0.01), rbox(0.08, 0.75, 0.08, x, fy + 0.375, z0 + 0.33, 0.01), rbox(0.08, 0.06, 0.74, x, fy + 0.06, z0, 0.01));
    }
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) asm.add('galvanized', cyl(0.05, rx1 - rx0 - 0.1, 'x', (rx0 + rx1) / 2, fy + 0.17 + r * 0.12, z0 - 0.22 + c * 0.145, 12));
  }

  ctx.anchors.mastil = [x0 + m.length * 0.45, P.y + d / 2, 0.4];

  const Arel = { x: A0.x, y: A0.y };
  ctx.updaters.push((a, nodes) => {
    const jk = stage(a.accion, 0, 0.35);
    const th = stage(a.accion, 0.38, 1) * (Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const n = nodes[`jack${i}`];
      if (!n) continue;
      const rest = n.userData.rest as { x: number; y: number; z: number };
      n.position.set(rest.x, rest.y - jk * drop, rest.z);
    }
    if (nodes.mast) nodes.mast.rotation.z = th;
    if (nodes.drillString) nodes.drillString.visible = th > Math.PI / 2 - 0.02;
    // Enganche del cilindro en el mástil girado.
    const c = Math.cos(th);
    const s = Math.sin(th);
    const ax = P.x + Arel.x * c - Arel.y * s;
    const ay = P.y + Arel.x * s + Arel.y * c;
    const phi = Math.atan2(ay - B.y, ax - B.x);
    const dist = Math.hypot(ax - B.x, ay - B.y);
    for (const n of ['ramR', 'ramL']) {
      if (nodes[n]) nodes[n].rotation.z = phi;
      if (nodes[`${n}Rod`]) nodes[`${n}Rod`].scale.x = dist;
    }
  });
}

// --- Hormigonera -------------------------------------------------------------------------------------

function buildMixer(ctx: BuildCtx, dp: DrumPlan): void {
  const { asm, L, sel } = ctx;
  const fy = L.floorY;
  const F = { x: dp.fx, y: dp.fy };
  const len = dp.len;
  const R = dp.R;
  const tilt = dp.tilt;
  // Punto del eje (ya inclinado) a una distancia u del frente, hacia la boca.
  const onAxis = (u: number) => ({ x: F.x - u * Math.cos(tilt), y: F.y + u * Math.sin(tilt) });

  // Perfil del tambor (sin inclinar: eje horizontal por F, hacia −X). [radio, x]
  const prof: [number, number][] = [];
  const at = dp.at;
  const N = 16;
  for (let i = 0; i <= N; i++) {
    const u = 1 - i / N; // de la boca (u=1) al frente (u=0)
    let r: number;
    if (u > at) {
      const k = (u - at) / (1 - at);
      r = R - (R - dp.mouth) * Math.pow(k, 1.35);
    } else {
      const k = 1 - u / at;
      r = R - (R - 0.42) * Math.pow(k, 1.6);
    }
    prof.push([r, F.x - u * len]);
  }
  prof.push([0.25, F.x + 0.06], [0, F.x + 0.1]);

  asm.node('drumTilt', 'sprung', [F.x, F.y, 0]);
  asm.node('drum', 'drumTilt', [F.x, F.y, 0]);
  asm.into('drum');
  asm.add('bodyPaint', lathe(prof, F.y, 40));
  // Interior oscuro de la boca y aspas que se ven al girar.
  asm.add('blackSteel', cyl(dp.mouth * 0.96, 0.02, 'x', F.x - len + 0.12, F.y, 0, 24));
  // Franjas helicoidales pintadas.
  for (const ph of [0, Math.PI]) {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const u = 0.06 + t * 0.86;
      const x = F.x - u * len;
      const [r] = prof.reduce((best, p) => (Math.abs(p[1] - x) < Math.abs(best[1] - x) ? p : best));
      const a = ph + t * Math.PI * 3;
      pts.push([x, F.y + Math.sin(a) * (r + 0.008), Math.cos(a) * (r + 0.008)]);
    }
    asm.add('whitePlastic', pipe(pts, 0.03, 6, true));
  }
  // Pista de rodadura.
  const ut = 0.86;
  const rt = R - (R - dp.mouth) * Math.pow((ut - at) / (1 - at), 1.35) + 0.04;
  asm.add('galvanized', cyl(rt, 0.14, 'x', F.x - ut * len, F.y, 0, 40));
  asm.into('drumTilt');
  // Reductor delantero (no gira).
  asm.add('blackSteel', cyl(0.3, 0.35, 'x', F.x + 0.25, F.y, 0, 24), rbox(0.3, 0.5, 0.5, F.x + 0.5, F.y, 0, 0.04));
  asm.into('sprung');

  // Pedestal delantero y bastidor trasero con rodillos.
  asm.add('chassisPaint', bar({ x: F.x + 0.5, y: fy, z: 0.5 }, { x: F.x + 0.5, y: F.y - 0.2, z: 0.25 }, 0.16, 0.16), bar({ x: F.x + 0.5, y: fy, z: -0.5 }, { x: F.x + 0.5, y: F.y - 0.2, z: -0.25 }, 0.16, 0.16));
  const T = onAxis(ut * len);
  for (const s of [1, -1]) {
    const ry = T.y - rt * Math.cos(0.75);
    asm.add('blackSteel', cyl(0.12, 0.12, 'x', T.x, ry - 0.08, s * rt * Math.sin(0.75), 16));
    asm.add('chassisPaint', bar({ x: T.x, y: fy, z: s * 0.95 }, { x: T.x, y: ry - 0.16, z: s * rt * Math.sin(0.75) }, 0.14, 0.14));
  }
  asm.add('chassisPaint', rbox(0.14, 0.14, 1.9, T.x, fy + 0.07, 0, 0.01));
  // Tolva de carga sobre la boca.
  const M = onAxis(len);
  let hopper = stubGeometry();
  if (!geoMode.stub) {
    // Embudo de carga (eje vertical, apenas inclinado hacia atrás), pintado como el tambor.
    hopper = new THREE.LatheGeometry([new THREE.Vector2(dp.mouth * 0.78, 0), new THREE.Vector2(0.7, 0.42), new THREE.Vector2(0.74, 0.48)], 24);
    hopper.rotateZ(0.3);
    hopper.translate(M.x + 0.12, M.y + dp.mouth * 0.35, 0);
    hopper.computeVertexNormals();
  }
  asm.add('bodyPaint', hopper);
  asm.add('chassisPaint', bar({ x: M.x + 0.2, y: fy, z: 0.7 }, { x: M.x + 0.1, y: M.y + 0.3, z: 0.6 }, 0.1, 0.1), bar({ x: M.x + 0.2, y: fy, z: -0.7 }, { x: M.x + 0.1, y: M.y + 0.3, z: -0.6 }, 0.1, 0.1));
  // Colector y canaleta articulada (dos tramos).
  const cp = { x: M.x - 0.35, y: M.y - dp.mouth - 0.18 };
  asm.add('galvanized', bar({ x: M.x - 0.05, y: M.y - dp.mouth * 0.6, z: 0 }, { x: cp.x, y: cp.y, z: 0 }, 0.5, 0.04));
  asm.node('chute', 'sprung', [cp.x, cp.y, 0]);
  asm.into('chute');
  trough(asm, cp.x, cp.y, 1.5);
  asm.node('chute2', 'chute', [cp.x - 1.5, cp.y, 0]);
  asm.into('chute2');
  trough(asm, cp.x - 1.5, cp.y, 1.2);
  asm.into('sprung');
  ctx.anchors.canaleta = [cp.x - 0.6, cp.y, 0.35];
  ctx.anchors.tambor = [F.x - len * 0.4, F.y + R * 0.6, R * 0.8];

  // Motor auxiliar y tanque de agua al frente del tambor.
  const ex = F.x + 1.1;
  asm.add('bodyPaint', rbox(0.9, 1.1, 1.6, ex, fy + 0.55, 0, 0.04));
  for (let k = 0; k < 6; k++) asm.add('plastic', rbox(0.5, 0.03, 0.01, ex, fy + 0.35 + k * 0.1, 0.805, 0.004));
  asm.add('blackSteel', cyl(0.05, 0.5, 'y', ex - 0.25, fy + 1.35, -0.55, 10));
  if (sel.tanqueAguaHormigon === true) {
    asm.add('whitePlastic', cyl(0.46, 1.4, 'z', ex + 1.0, fy + 0.58, 0, 28), cyl(0.465, 0.04, 'z', ex + 1.0, fy + 0.58, 0.55, 28), cyl(0.465, 0.04, 'z', ex + 1.0, fy + 0.58, -0.55, 28));
    for (const dz of [-0.45, 0.45]) asm.add('chassisPaint', rbox(0.7, 0.12, 0.1, ex + 1.0, fy + 0.06, dz, 0.01));
    asm.add('aluBrushed', pipe([[ex + 1.0, fy + 1.0, 0.3], [ex + 1.0, fy + 1.25, 0.3], [F.x + 0.4, F.y + 0.6, 0.2], [M.x + 0.3, M.y + 0.6, 0.2]], 0.02, 6, true));
  }
  ctx.livery = { side: [F.x - len * 0.42, F.y + 0.1, len * 0.45, R * 0.9], front: null };

  // Giro: propio (descarga) + el que le da el avance en la ruta.
  let spin = 0;
  let roll = 0;
  let lastTime = -1;
  let turning = false;
  const apply = (nodes: Record<string, THREE.Group>) => {
    if (nodes.drum) nodes.drum.rotation.x = spin + roll * 0.12;
  };
  ctx.updaters.push((a, nodes) => {
    if (nodes.drumTilt) nodes.drumTilt.rotation.z = -tilt;
    const out = stage(a.accion, 0, 0.45);
    if (nodes.chute) nodes.chute.rotation.z = -1.35 * (1 - out) + 0.32 * out;
    if (nodes.chute2) nodes.chute2.rotation.z = -Math.PI * 0.97 * (1 - stage(a.accion, 0.3, 0.6));
    turning = a.accion > 0.4;
    if (turning && a.time !== lastTime) spin -= a.dt * 1.4;
    lastTime = a.time;
    apply(nodes);
  });
  ctx.busy.push(() => turning);
  ctx.rollers.push((angle, nodes) => {
    roll = angle;
    apply(nodes);
  });
}

/** Canaleta en U de largo `len` que sale hacia −X desde (x, y). */
function trough(asm: BuildCtx['asm'], x: number, y: number, len: number): void {
  const cx = x - len / 2;
  asm.add('galvanized', box(len, 0.014, 0.36, cx, y - 0.1, 0));
  for (const s of [1, -1]) asm.add('galvanized', box(len, 0.16, 0.012, cx, y - 0.03, s * 0.18), box(len, 0.02, 0.04, cx, y + 0.05, s * 0.2));
  asm.add('galvanized', cyl(0.03, 0.44, 'z', x, y, 0, 10));
}

/** Cuerpo de revolución alrededor del eje X, con perfil [radio, x] en orden creciente de x. */
function lathe(profile: [number, number][], yc: number, seg: number): THREE.BufferGeometry {
  if (geoMode.stub) return stubGeometry();
  const g = new THREE.LatheGeometry(
    profile.map(([r, t]) => new THREE.Vector2(Math.max(0, r), t)),
    seg,
  );
  g.rotateZ(-Math.PI / 2);
  g.translate(0, yc, 0);
  g.computeVertexNormals();
  return g;
}

// --- Plataforma de equipos -------------------------------------------------------------------------

function buildModules(ctx: BuildCtx, mods: ModulePlan[]): void {
  const { asm, L } = ctx;
  const fy = L.floorY;
  const doors: { name: string; sign: number }[] = [];
  for (const m of mods) {
    const len = m.x1 - m.x0;
    const cx = (m.x0 + m.x1) / 2;
    const hw = m.w / 2;
    // Esquineros de fijación a la plataforma.
    for (const x of [m.x0 + 0.08, m.x1 - 0.08]) for (const s of [1, -1]) asm.add('blackSteel', rbox(0.16, 0.08, 0.16, x, fy + 0.04, s * (hw - 0.08), 0.006));
    if (m.id === 'gen') {
      asm.add('bodyPaint', rbox(len, m.h - 0.08, m.w, cx, fy + 0.08 + (m.h - 0.08) / 2, 0, 0.04));
      // Rejillas, puertas de servicio (las del lado derecho se abren) y escape.
      const nd = Math.max(1, Math.floor(len / 1.3));
      const dw = (len - 0.4) / nd;
      for (let i = 0; i < nd; i++) {
        const dx = m.x0 + 0.2 + dw * (i + 0.5);
        for (let k = 0; k < 7; k++) asm.add('plastic', rbox(dw * 0.6, 0.035, 0.012, dx, fy + 0.6 + k * 0.12, -(hw + 0.002), 0.004));
        const name = `genDoor${i}`;
        asm.node(name, 'sprung', [dx - dw / 2 + 0.03, fy, hw + 0.01]);
        asm.into(name);
        asm.add('bodyPaint', rbox(dw - 0.06, m.h - 0.4, 0.025, dx, fy + 0.08 + (m.h - 0.08) / 2, hw + 0.013, 0.01));
        asm.add('chrome', rbox(0.04, 0.14, 0.03, dx + dw / 2 - 0.15, fy + m.h * 0.5, hw + 0.035, 0.006));
        asm.into('sprung');
        doors.push({ name, sign: 1 });
        // Motor visible al abrir.
        asm.add('blackSteel', rbox(dw * 0.7, m.h * 0.45, m.w * 0.5, dx, fy + 0.2 + m.h * 0.22, 0, 0.04));
      }
      asm.add('plastic', rbox(0.02, m.h * 0.55, m.w * 0.7, m.x1 + 0.005, fy + m.h * 0.55, 0, 0.01));
      asm.add('blackSteel', cyl(0.08, 0.5, 'y', m.x0 + 0.5, fy + m.h + 0.2, 0.4, 12), cyl(0.12, 0.03, 'y', m.x0 + 0.5, fy + m.h + 0.46, 0.4, 12));
      ctx.livery = { side: [cx, fy + m.h / 2, len * 0.6, m.h * 0.45], front: null };
    } else if (m.id === 'ofi') {
      const y0 = fy + 0.08;
      const y1 = fy + m.h;
      for (const s of [1, -1] as const) {
        asm.add('roof', corrugatedSheet(len - 0.3, y0 + 0.1, y1 - 0.1, hw - 0.004, s, cx, 0.2, 0.02));
        asm.add('roof', rbox(len, 0.12, 0.08, cx, y0 + 0.06, s * (hw - 0.04), 0.01), rbox(len, 0.1, 0.08, cx, y1 - 0.05, s * (hw - 0.04), 0.01));
      }
      for (const x of [m.x0 + 0.08, m.x1 - 0.08]) for (const s of [1, -1]) asm.add('roof', rbox(0.15, y1 - y0, 0.15, x, (y0 + y1) / 2, s * (hw - 0.075), 0.012));
      asm.add('roof', box(len - 0.1, 0.03, m.w - 0.1, cx, y1 - 0.015, 0), box(0.02, y1 - y0 - 0.2, m.w - 0.3, m.x0 + 0.02, (y0 + y1) / 2, 0), box(0.02, y1 - y0 - 0.2, m.w - 0.3, m.x1 - 0.02, (y0 + y1) / 2, 0));
      // Ventana y puerta del lado derecho; equipo de aire en la cabecera.
      const wx = cx + len * 0.18;
      asm.add('aluBrushed', rbox(1.1, 0.95, 0.05, wx, y0 + 1.35, hw + 0.01, 0.01));
      asm.add('glass', box(1.0, 0.85, 0.02, wx, y0 + 1.35, hw + 0.03));
      const dx = m.x0 + 0.75;
      asm.add('aluBrushed', rbox(0.95, 2.05, 0.04, dx, y0 + 1.03, hw + 0.006, 0.01));
      asm.node('ofiDoor', 'sprung', [dx - 0.43, fy, hw + 0.03]);
      asm.into('ofiDoor');
      asm.add('roof', rbox(0.86, 1.98, 0.04, dx, y0 + 1.01, hw + 0.03, 0.01));
      asm.add('chrome', rbox(0.12, 0.03, 0.04, dx + 0.32, y0 + 1.0, hw + 0.06, 0.006));
      asm.into('sprung');
      doors.push({ name: 'ofiDoor', sign: 1 });
      asm.add('whitePlastic', rbox(0.25, 0.45, 0.7, m.x1 + 0.13, y0 + 1.8, 0, 0.03));
    } else {
      // Tanque horizontal con cabezales, cunas, boca de hombre y escalera.
      const r = Math.min(m.w, m.h - 0.3) / 2;
      const yc = fy + 0.2 + r;
      const hd = Math.min(0.25, len * 0.12);
      const prof: [number, number][] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        prof.push([Math.sqrt(Math.max(0, 1 - (1 - t) ** 2)) * r, m.x0 + hd * t]);
      }
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        prof.push([Math.sqrt(Math.max(0, 1 - t * t)) * r, m.x1 - hd + hd * t]);
      }
      asm.add('galvanized', lathe(prof, yc, 36));
      for (const x of [m.x0 + hd + 0.3, m.x1 - hd - 0.3]) asm.add('chassisPaint', rbox(0.2, 0.25 + r * 0.4, m.w * 0.85, x, fy + (0.25 + r * 0.4) / 2, 0, 0.01));
      asm.add('galvanized', cyl(0.25, 0.1, 'y', cx, yc + r + 0.03, 0, 24), cyl(0.27, 0.03, 'y', cx, yc + r + 0.08, 0, 24));
      for (const dz of [-0.2, 0.2]) asm.add('galvanized', pipe([[m.x1 + 0.05, fy + 0.05, dz], [m.x1 + 0.05, yc + r + 0.1, dz]], 0.018, 6));
      for (let y = fy + 0.3; y < yc + r; y += 0.3) asm.add('galvanized', cyl(0.012, 0.4, 'z', m.x1 + 0.05, y, 0, 6));
    }
  }
  ctx.updaters.push((a, nodes) => {
    const k = stage(a.accion, 0, 1);
    for (const d of doors) if (nodes[d.name]) nodes[d.name].rotation.y = -d.sign * k * (d.name === 'ofiDoor' ? 1.65 : 1.75);
  });
}
