/**
 * Furgón térmico / refrigerado: paneles sándwich lisos del espesor elegido, perfiles de esquina,
 * equipo de frío frontal genérico (con o sin motor propio), puertas aisladas (2 hojas traseras o
 * 1 trasera + 1 lateral), cortinas de PVC, piso antideslizante con canaletas o liso y rieles para
 * carne colgada. "Ver en acción" abre las puertas como en el furgón.
 */
import type { BuildCtx } from '../build';
import { stage } from '../build';
import { box, boxUV, cyl, pipe, rbox } from '../kit/geo';

const DOOR_OPEN = (268 * Math.PI) / 180;
const SIDE_OPEN = (100 * Math.PI) / 180;

export function buildTermico(ctx: BuildCtx): void {
  const { asm, L, sel } = ctx;
  const tm = L.termico;
  if (!tm) return;
  const t = tm.t;
  const fy = L.floorY;
  const H = L.H;
  const top = L.bodyTopY;
  const hw = L.W / 2;
  const x0 = L.rearX;
  const x1 = L.frontX;
  const hIn = fy + H; // techo interior
  asm.into('sprung');

  // --- Piso aislado ---------------------------------------------------------------------------
  asm.add('chassisPaint', box(L.L - 0.06, 0.1, L.W - 0.04, 0, fy - 0.08, 0));
  if (sel.pisoTermico === 'liso') {
    asm.add('whitePlastic', box(L.L - 2 * t, 0.02, L.W - 2 * t - 0.02, 0, fy - 0.01, 0));
  } else {
    // Aluminio con canaletas: crestas a lo largo para que circule el aire.
    asm.add('aluBrushed', box(L.L - 2 * t, 0.012, L.W - 2 * t - 0.02, 0, fy - 0.03, 0));
    for (let z = -hw + t + 0.06; z < hw - t - 0.04; z += 0.1) asm.add('diamond', boxUV(box(L.L - 2 * t - 0.02, 0.028, 0.045, 0, fy - 0.014, z), 0.32));
  }
  for (const s of [1, -1]) asm.add('aluBrushed', rbox(L.L, 0.16, 0.05, 0, fy - 0.09, s * (hw - 0.02), 0.01));

  // --- Paneles: piel exterior pintada (color de caja), núcleo y piel interior blanca ------------
  for (const s of [1, -1]) {
    asm.add('bodyPaint', box(L.L - 0.1, top - fy + 0.02, 0.006, 0, (fy + top) / 2 - 0.01, s * (hw - 0.003)));
    asm.add('whitePlastic', box(L.L - 2 * t, H, 0.006, 0, fy + H / 2, s * (hw - t)));
    // Junta de paneles cada 2,4 m (tapajuntas apenas marcado).
    for (let x = x0 + 2.4; x < x1 - 1; x += 2.4) asm.add('bodyPaint', rbox(0.05, top - fy - 0.1, 0.004, x, (fy + top) / 2, s * hw, 0.002));
  }
  asm.add('bodyPaint', box(0.006, top - fy + 0.02, L.W - 0.08, x1 - 0.003, (fy + top) / 2 - 0.01, 0));
  asm.add('whitePlastic', box(0.006, H, L.W - 2 * t, x1 - t, fy + H / 2, 0));
  asm.add('roof', rbox(L.L - 0.04, 0.03, L.W - 0.04, 0, top - 0.005, 0, 0.012));
  asm.add('whitePlastic', box(L.L - 2 * t, 0.006, L.W - 2 * t, 0, hIn, 0));
  // Perfiles de esquina y zócalos de aluminio.
  for (const s of [1, -1]) {
    asm.add('aluBrushed', rbox(0.09, top - fy + 0.06, 0.09, x1 - 0.045, (fy + top) / 2, s * (hw - 0.045), 0.02));
    asm.add('aluBrushed', rbox(L.L - 0.02, 0.09, 0.06, 0, top - 0.02, s * (hw - 0.03), 0.015));
  }
  asm.add('aluBrushed', rbox(0.09, 0.09, L.W - 0.1, x1 - 0.045, top - 0.02, 0, 0.015));
  // Luces de gálibo.
  for (const s of [1, -1]) {
    asm.add('lensWhite', rbox(0.014, 0.03, 0.09, x1 + 0.005, top - 0.06, s * (hw - 0.25), 0.004));
    asm.add('lensRed', rbox(0.014, 0.03, 0.09, x0 - 0.005, top - 0.06, s * (hw - 0.25), 0.004));
  }

  // --- Equipo de frío frontal (genérico, sin marca) ----------------------------------------------
  buildReeferUnit(ctx, { x1, top, own: sel.equipoFrio !== 'sinMotor', ud: tm.unitDepth, tankX: L.landingX - 0.75 });

  // --- Marco trasero, puertas y bisagras -----------------------------------------------------------
  for (const s of [1, -1]) asm.add('galvanized', rbox(0.1, top - fy + 0.04, 0.1, x0 + 0.05, (fy + top) / 2, s * (hw - 0.05), 0.012));
  asm.add('galvanized', rbox(0.1, 0.14, L.W - 0.04, x0 + 0.05, top - 0.05, 0, 0.012), rbox(0.1, 0.1, L.W - 0.04, x0 + 0.05, fy - 0.04, 0, 0.012));
  const dt = t + 0.02;
  // La hoja monta 1 cm sobre el travesaño superior: sin ranura entre puerta y marco.
  const dh = top - fy - 0.13;
  const dy = fy + 0.02 + dh / 2;
  // Bisagras por fuera del lateral (como en los térmicos reales): abiertas, las hojas quedan
  // apoyadas sobre la cara exterior del panel.
  const hingeZ = hw + 0.005;
  const twoLeaves = sel.puertasTermico !== 'unaMasLateral';
  const leaves = twoLeaves ? [1, -1] : [1];
  for (const s of leaves) {
    const name = s === 1 ? 'doorR' : 'doorL';
    const w = twoLeaves ? hingeZ - 0.004 : 2 * hingeZ - 0.008;
    asm.node(name, 'sprung', [x0 - dt - 0.012, fy, s * hingeZ]);
    asm.into(name);
    const zc = s * (hingeZ - w / 2);
    asm.add('bodyPaint', rbox(dt, dh, w, x0 - dt / 2 - 0.004, dy, zc, 0.02));
    // Burlete perimetral.
    asm.add('rubber', box(0.012, dh - 0.02, 0.02, x0 - 0.002, dy, s * (hingeZ - w + 0.012)), box(0.012, 0.02, w - 0.04, x0 - 0.002, dy + dh / 2 - 0.012, zc));
    // Fallebas de inoxidable con levas.
    for (const f of twoLeaves ? [0.3, 0.74] : [0.15, 0.38, 0.62, 0.85]) {
      const z = s * (hingeZ - w * f);
      asm.add('chrome', cyl(0.014, dh + 0.1, 'y', x0 - dt - 0.03, dy, z, 10));
      for (const gy of [dy - dh * 0.36, dy, dy + dh * 0.36]) asm.add('chrome', rbox(0.03, 0.045, 0.05, x0 - dt - 0.025, gy, z, 0.006));
      asm.add('chrome', rbox(0.016, 0.03, 0.3, x0 - dt - 0.045, fy + 1.0, z - s * 0.13, 0.005));
    }
    for (let k = 0; k < 4; k++) {
      const hy = dy - dh / 2 + 0.2 + ((dh - 0.4) * k) / 3;
      asm.add('chrome', rbox(0.014, 0.055, 0.18, x0 - dt - 0.01, hy, s * (hingeZ - 0.09), 0.004), cyl(0.014, 0.08, 'y', x0 - dt - 0.012, hy, s * hingeZ, 8));
    }
  }
  asm.into('sprung');
  // Hoja lateral (repartos): del lado derecho, cerca del frente.
  if (!twoLeaves) {
    const sw = 1.1;
    const sx = x1 - 2.2;
    asm.node('doorSide', 'sprung', [sx + sw / 2, fy, hw + 0.004]);
    asm.into('doorSide');
    asm.add('bodyPaint', rbox(sw, dh, dt * 0.6, sx, dy, hw + dt * 0.3, 0.02));
    for (const f of [0.25, 0.75]) asm.add('chrome', cyl(0.014, dh + 0.08, 'y', sx - sw / 2 + sw * f, dy, hw + dt * 0.6 + 0.03, 10));
    for (let k = 0; k < 3; k++) asm.add('chrome', rbox(0.16, 0.05, 0.014, sx + sw / 2 - 0.05, dy - dh / 2 + 0.25 + ((dh - 0.5) * k) / 2, hw + dt * 0.6 + 0.01, 0.004));
    asm.into('sprung');
    asm.add('galvanized', rbox(sw + 0.12, 0.06, 0.04, sx, fy + dh + 0.06, hw + 0.01, 0.01));
  }

  // --- Cortinas de PVC (detrás de las puertas) ------------------------------------------------------
  if (sel.cortinas === true) {
    const cx = x0 + 0.09;
    for (let z = -hw + 0.15; z < hw - 0.1; z += 0.19) asm.add('glass', box(0.004, H - 0.1, 0.18, cx, fy + (H - 0.1) / 2 + 0.02, z));
    asm.add('galvanized', rbox(0.04, 0.04, L.W - 0.2, cx, hIn - 0.04, 0, 0.006));
  }

  // --- Rieles para carne colgada --------------------------------------------------------------------
  if (sel.rielesCarne === true) {
    for (const z of [-0.65, 0, 0.65]) {
      asm.add('galvanized', rbox(L.L - 2 * t - 0.4, 0.05, 0.035, 0, hIn - 0.12, z, 0.006));
      for (let x = x0 + 0.6; x < x1 - 0.4; x += 1.2) {
        asm.add('galvanized', box(0.02, 0.1, 0.02, x, hIn - 0.06, z));
        asm.add('chrome', pipe([[x + 0.1, hIn - 0.15, z], [x + 0.1, hIn - 0.32, z], [x + 0.16, hIn - 0.38, z]], 0.008, 6, true));
      }
    }
  }

  ctx.updaters.push((a, nodes) => {
    const open = stage(a.accion, 0, 1) * DOOR_OPEN;
    if (nodes.doorR) nodes.doorR.rotation.y = open;
    if (nodes.doorL) nodes.doorL.rotation.y = -open;
    if (nodes.doorSide) nodes.doorSide.rotation.y = -stage(a.accion, 0.2, 0.9) * SIDE_OPEN;
  });

  ctx.anchors.puertas = [x0 - 0.08, fy + H * 0.45, 0.35];
  ctx.anchors.caja = [0, fy + H / 2, hw];
  ctx.anchors.interior = [0, fy + H * 0.5, 0];
  ctx.livery = { side: [0, fy + H / 2 + 0.02, Math.min(L.L - 2.2, 9.5), H - 0.6], front: null };
  ctx.marking = { y: fy - 0.09, z: hw, x0: x0 + 0.1, x1: x1 - 0.1 };
}

/**
 * Equipo de frío frontal genérico (sin marca): carcasa, rejillas del condensador con ventiladores y,
 * con motor propio, panel de control, tanque de gasoil bajo el chasis y escape. También lo usa el
 * furgón con caja isotérmica.
 */
export function buildReeferUnit(ctx: BuildCtx, o: { x1: number; top: number; own: boolean; ud: number; tankX: number }): void {
  const { asm, L } = ctx;
  const { x1, top, own, ud } = o;
  const hw = L.W / 2;
  const uh = own ? 1.75 : 1.3;
  const uw = own ? 2.05 : 1.8;
  const uy = top - 0.12 - uh / 2;
  const ux = x1 + ud / 2;
  asm.add('whitePlastic', rbox(ud, uh, uw, ux, uy, 0, 0.06));
  // Rejillas del condensador y ventiladores.
  asm.add('plastic', rbox(0.02, uh * 0.42, uw * 0.8, x1 + ud + 0.004, uy + uh * 0.2, 0, 0.01));
  for (const dz of own ? [-0.42, 0.42] : [0]) {
    asm.add('plastic', cyl(0.27, 0.02, 'x', x1 + ud + 0.012, uy + uh * 0.2, dz, 28));
    asm.add('blackSteel', cyl(0.05, 0.03, 'x', x1 + ud + 0.02, uy + uh * 0.2, dz, 12));
    for (let k = 0; k < 5; k++) asm.add('blackSteel', box(0.006, 0.5, 0.012).rotateX((k * Math.PI) / 5).translate(x1 + ud + 0.022, uy + uh * 0.2, dz));
  }
  asm.add('plastic', rbox(0.02, uh * 0.25, uw * 0.6, x1 + ud + 0.004, uy - uh * 0.28, 0, 0.01));
  if (own) {
    // Panel de control, tanque de gasoil del equipo y escape.
    asm.add('blackSteel', rbox(0.03, 0.18, 0.28, x1 + ud + 0.006, uy - uh * 0.05, uw / 2 - 0.3, 0.01));
    const tx = o.tankX;
    asm.add('aluBrushed', rbox(0.7, 0.42, 0.5, tx, L.deckY - 0.4, -(hw - 0.3), 0.06));
    asm.add('blackSteel', cyl(0.06, 0.05, 'y', tx + 0.2, L.deckY - 0.17, -(hw - 0.3), 14));
    ctx.slots.push({ side: -1, x0: tx - 0.4, x1: tx + 0.4 });
    asm.add('blackSteel', pipe([[x1 + ud * 0.5, uy - uh / 2, uw / 2 - 0.15], [x1 + ud * 0.5, uy - uh / 2 - 0.12, uw / 2 - 0.05]], 0.025, 8));
  }
  ctx.anchors.equipoFrio = [x1 + ud, uy + uh * 0.2, 0.5];
}
