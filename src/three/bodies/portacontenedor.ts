/**
 * Portacontenedor (chasis esqueleto): largueros del chasis base más travesaños de apoyo en las
 * esquinas ISO, twistlocks en sus posiciones reales, cuello de ganso con túnel y, en el
 * extensible, la parte telescópica. Lleva un contenedor de muestra (o dos de 20') de chapa
 * corrugada, con su color, puertas, barras de cierre y esquineros.
 *
 * "Ver en acción": los twistlocks giran a "abierto" y el contenedor se levanta.
 */
import { ISO } from '@/core/equipo';
import type { BuildCtx } from '../build';
import { stage } from '../build';
import { box, corrugatedSheet, cyl, rbox } from '../kit/geo';

const LIFT = 1.7;

export function buildPortacontenedor(ctx: BuildCtx): void {
  const { asm, L, sel } = ctx;
  const plan = L.containers;
  if (!plan) return;
  asm.into('sprung');
  const top = L.deckY;
  const hw = ISO.width / 2;

  // --- Travesaños de apoyo (bolsters) donde van los twistlocks ---------------------------------
  const xs = [...new Set(plan.twistlocks.map((tw) => Math.round(tw.x * 1000) / 1000))];
  for (const x of xs) {
    asm.add('chassisPaint', rbox(0.22, 0.2, 2 * hw + 0.02, x, top - 0.1, 0, 0.012));
    for (const s of [1, -1]) asm.add('chassisPaint', rbox(0.3, 0.012, 0.25, x, top - 0.006, s * (hw - 0.1), 0.004));
  }
  // Travesaños intermedios livianos y largueros laterales del cuello.
  for (let x = L.rearX + 0.6; x < L.frontX - 0.6; x += 1.5) if (!xs.some((b) => Math.abs(b - x) < 0.5)) asm.add('chassisPaint', rbox(0.12, 0.12, 1.3, x, top - 0.08, 0, 0.01));
  // Paragolpes trasero tipo cajón (los contenedores 20' van apoyados atrás).
  asm.add('chassisPaint', rbox(0.18, 0.22, 2 * hw, L.rearX + 0.1, top - 0.11, 0, 0.012));

  if (sel.configContenedor === 'extensible') {
    // Telescópico: tubo exterior y la viga interior que se ve en la zona de deslizamiento.
    const xm = L.rearX + (sel.cargaExtensible === 'c20' ? 3.2 : 4.6);
    for (const s of [1, -1]) {
      asm.add('chassisPaint', rbox(2.4, 0.36, 0.2, xm + 1.6, top - 0.19, s * L.railZ, 0.01));
      if (sel.cargaExtensible !== 'c20') asm.add('galvanized', rbox(2.6, 0.26, 0.15, xm - 1.0, top - 0.2, s * L.railZ, 0.008));
      // Pernos de traba del telescópico.
      for (const dx of [0, 0.3, 0.6]) asm.add('yellowPaint', cyl(0.025, 0.06, 'z', xm + 0.5 + dx, top - 0.2, s * (L.railZ + 0.11), 10));
    }
  }

  // --- Twistlocks: base fija y cabeza que gira -------------------------------------------------
  plan.twistlocks.forEach((tw, i) => {
    asm.into('sprung');
    asm.add('galvanized', rbox(0.18, 0.05, 0.16, tw.x, top + 0.005, tw.z, 0.006));
    asm.add('yellowPaint', rbox(0.04, 0.03, 0.14, tw.x, top - 0.05, tw.z + Math.sign(tw.z) * 0.12, 0.006));
    const name = `tw${i}`;
    asm.node(name, 'sprung', [tw.x, top + 0.03, tw.z]);
    asm.into(name);
    asm.add('galvanized', rbox(0.11, 0.05, 0.055, tw.x, top + 0.055, tw.z, 0.008), cyl(0.025, 0.04, 'y', tw.x, top + 0.035, tw.z, 10));
  });
  asm.into('sprung');
  const tw0 = plan.twistlocks.reduce((a, b) => (b.x > a.x || (b.x === a.x && b.z > a.z) ? b : a));
  ctx.anchors.twistlocks = [tw0.x, top + 0.06, tw0.z + 0.05];

  // --- Contenedores de muestra -------------------------------------------------------------------
  asm.node('boxes', 'sprung', [0, plan.y0, 0]);
  asm.into('boxes');
  for (const b of plan.boxes) buildContainer(ctx, b.x0, b.x1, plan.y0, b.h);
  asm.into('sprung');

  ctx.updaters.push((a, nodes) => {
    const turn = stage(a.accion, 0, 0.3) * (Math.PI / 2);
    plan.twistlocks.forEach((_, i) => {
      const n = nodes[`tw${i}`];
      if (n) n.rotation.y = turn;
    });
    const n = nodes.boxes;
    if (!n) return;
    const rest = n.userData.rest as { x: number; y: number; z: number };
    n.position.set(rest.x, rest.y + stage(a.accion, 0.35, 1) * LIFT, rest.z);
  });

  const front = plan.boxes.reduce((p, b) => (b.x1 > p.x1 ? b : p));
  const h = front.h;
  ctx.anchors.caja = [(front.x0 + front.x1) / 2, plan.y0 + h / 2, hw];
  ctx.livery = { side: [(front.x0 + front.x1) / 2, plan.y0 + h / 2, Math.min(front.x1 - front.x0 - 1.2, 9), h - 0.7], front: null };
  ctx.marking = { y: top - 0.12, z: hw + 0.02, x0: L.rearX + 0.12, x1: L.frontX - 0.12 };
}

/** Contenedor ISO: laterales corrugados, techo, frente, puertas con barras, rieles y esquineros. */
export function buildContainer(ctx: BuildCtx, x0: number, x1: number, y0: number, h: number): void {
  const { asm } = ctx;
  const len = x1 - x0;
  const cx = (x0 + x1) / 2;
  const hw = ISO.width / 2;
  const y1 = y0 + h;
  const post = 0.16;
  // Laterales de chapa corrugada (onda de 28 cm), entre los rieles superior e inferior.
  for (const s of [1, -1] as const) {
    asm.add('container', corrugatedSheet(len - 2 * post, y0 + 0.16, y1 - 0.12, hw - 0.005, s, cx, 0.278, 0.036));
    asm.add('container', box(len - 2 * post, h - 0.28, 0.004, cx, (y0 + y1) / 2 + 0.02, s * (hw - 0.05)));
    // Rieles inferior y superior.
    asm.add('container', rbox(len, 0.16, 0.09, cx, y0 + 0.08, s * (hw - 0.045), 0.01), rbox(len, 0.12, 0.08, cx, y1 - 0.06, s * (hw - 0.04), 0.01));
  }
  // Techo (levemente ondulado) y piso.
  asm.add('container', box(len - 0.1, 0.02, 2 * hw - 0.1, cx, y1 - 0.012, 0));
  for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.55) asm.add('container', box(0.18, 0.014, 2 * hw - 0.2, x, y1 + 0.001, 0));
  asm.add('blackSteel', box(len - 0.1, 0.03, 2 * hw - 0.1, cx, y0 + 0.02, 0));
  // Postes de esquina y esquineros ISO (fundición con agujeros).
  for (const x of [x0 + post / 2, x1 - post / 2]) {
    for (const s of [1, -1]) {
      asm.add('container', rbox(post, h - 0.2, post, x, (y0 + y1) / 2, s * (hw - post / 2), 0.012));
      for (const y of [y0 + 0.06, y1 - 0.06]) {
        asm.add('blackSteel', rbox(0.178, 0.118, 0.162, x + (x < cx ? 0.0 - 0.009 : 0.009), y, s * (hw - 0.081), 0.008));
        asm.add('plastic', rbox(0.02, 0.05, 0.07, x + (x < cx ? -0.1 : 0.1), y, s * (hw - 0.081), 0.006));
      }
    }
    // Travesaños de cabecera.
    asm.add('container', rbox(post, 0.12, 2 * hw - 0.1, x, y1 - 0.06, 0, 0.01), rbox(post, 0.16, 2 * hw - 0.1, x, y0 + 0.08, 0, 0.01));
  }
  // Frente: chapa con nervios verticales.
  asm.add('container', box(0.006, h - 0.28, 2 * hw - 2 * post, x1 - 0.03, (y0 + y1) / 2 + 0.02, 0));
  for (let z = -hw + 0.35; z < hw - 0.3; z += 0.28) asm.add('container', rbox(0.04, h - 0.32, 0.1, x1 - 0.02, (y0 + y1) / 2 + 0.02, z, 0.008));
  // Puertas traseras: dos hojas con nervios, 4 barras de cierre con levas y manijas.
  asm.add('container', box(0.03, h - 0.28, 2 * hw - 2 * post, x0 + 0.03, (y0 + y1) / 2 + 0.02, 0));
  for (const s of [1, -1]) {
    for (let k = 1; k <= 3; k++) asm.add('container', rbox(0.025, 0.09, hw - post - 0.06, x0 + 0.005, y0 + 0.18 + ((h - 0.4) * k) / 4, s * (hw - post) / 2, 0.006));
    for (const zf of [0.28, 0.72]) {
      const z = s * zf * (hw - post);
      asm.add('galvanized', cyl(0.018, h - 0.18, 'y', x0 - 0.025, (y0 + y1) / 2, z, 10));
      asm.add('galvanized', rbox(0.04, 0.06, 0.05, x0 - 0.02, y0 + 0.16, z, 0.006), rbox(0.04, 0.06, 0.05, x0 - 0.02, y1 - 0.14, z, 0.006));
      asm.add('galvanized', rbox(0.02, 0.035, 0.3, x0 - 0.045, y0 + 1.05, z + s * 0.12, 0.005));
    }
    asm.add('rubber', box(0.01, h - 0.3, 0.02, x0 - 0.002, (y0 + y1) / 2 + 0.02, s * 0.006));
  }
}
