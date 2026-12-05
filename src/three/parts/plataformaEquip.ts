/**
 * Equipamiento de la plataforma: twistlocks embutidos en el piso (con un contenedor de
 * demostración que se puede ocultar), guinche frontal detrás del frontal y kit de amarre (cintas
 * con trinquete y cantoneras sobre una carga de demostración). Las cargas de demostración van en
 * nodos "demo_<grupo>": el modelo las muestra u oculta según el panel (ui.demos).
 */
import * as THREE from 'three';
import { ISO } from '@/core/equipo';
import type { BuildCtx } from '../build';
import { boxUV, box, cyl, geoMode, lathe, pipe, rbox, stubGeometry } from '../kit/geo';
import { buildContainer } from '../bodies/portacontenedor';

function plain(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return geoMode.stub ? stubGeometry() : new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

/** Cinta plana en el plano YZ (a lo ancho en X) entre dos puntos [y, z]. */
function strapYZ(x: number, a: [number, number], b: [number, number], w = 0.05, t = 0.004): THREE.BufferGeometry {
  if (geoMode.stub) return stubGeometry();
  const dy = b[0] - a[0];
  const dz = b[1] - a[1];
  const g = new THREE.BoxGeometry(w, Math.hypot(dy, dz), t);
  g.rotateX(Math.atan2(dz, dy));
  return g.translate(x, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
}

/** Lugar libre a lo largo del piso para un contenedor (detrás del guinche y delante de rampas o elevadora). */
export function platformContainerSpan(L: BuildCtx['L'], sel: BuildCtx['sel']): [number, number] {
  const rearBusy = sel.rampas === true || sel.plataformaElevadora === 'rebatible' || sel.plataformaElevadora === 'retractil';
  return [L.rearX + (rearBusy ? 0.16 : 0.08), L.frontX - (sel.guinche === true ? 0.64 : 0.12)];
}

export function buildPlatformEquipment(ctx: BuildCtx): void {
  const { asm, L, sel } = ctx;
  const fy = L.floorY;
  const hw = L.W / 2;
  asm.into('sprung');

  // --- Twistlocks embutidos ------------------------------------------------------------------
  const tw = String(sel.twistlocks ?? 'sin');
  if (tw !== 'sin') {
    const [a, b] = platformContainerSpan(L, sel);
    const place = (len: number): [number, number] => {
      const c = b - a >= len ? (a + b) / 2 : a + len / 2;
      return [c - len / 2, c + len / 2];
    };
    const spans: [number, number][] = [];
    if (tw === '40' || tw === '2040') spans.push(place(ISO.len40));
    if (tw === '20' || tw === '2040') spans.push(place(ISO.len20));
    const locks: { x: number; z: number }[] = [];
    for (const [c0, c1] of spans) for (const x of [c0 + ISO.cornerX, c1 - ISO.cornerX]) for (const z of [ISO.cornerZ, -ISO.cornerZ]) locks.push({ x, z });
    for (const { x, z } of locks) {
      // Caja embutida al ras del piso, con la cabeza del twistlock levantada y la manija al costado.
      asm.add('galvanized', rbox(0.36, 0.016, 0.26, x, fy - 0.004, z, 0.004));
      asm.add('blackSteel', plain(0.25, 0.003, 0.16, x, fy + 0.0055, z));
      asm.add('galvanized', rbox(0.13, 0.03, 0.075, x, fy + 0.02, z, 0.006));
      asm.add('galvanized', lathe([[0, 0], [0.032, 0], [0.032, 0.016], [0.02, 0.048], [0, 0.054]], 'y', x, fy + 0.034, z, 12));
      const s = Math.sign(z);
      asm.add('galvanized', cyl(0.012, hw - Math.abs(z) + 0.02, 'z', x, fy - 0.2, s * ((hw + Math.abs(z)) / 2 + 0.01), 8));
      asm.add('yellowPaint', rbox(0.03, 0.12, 0.03, x, fy - 0.24, s * (hw + 0.025), 0.008), cyl(0.022, 0.04, 'z', x, fy - 0.3, s * (hw + 0.03), 10));
    }
    const front = locks.reduce((p, q) => (q.x > p.x || (q.x === p.x && q.z > p.z) ? q : p));
    ctx.anchors.twistlocks = [front.x, fy + 0.05, front.z + 0.05];
    // Contenedor de demostración (40' si los twistlocks lo admiten; si no, 20').
    const [c0, c1] = spans[0];
    asm.node('demo_twistlocks', 'sprung', [(c0 + c1) / 2, fy, 0]);
    asm.into('demo_twistlocks');
    buildContainer(ctx, c0, c1, fy + 0.003, ISO.high);
    asm.into('sprung');
  }

  // --- Guinche frontal: malacate de 8 t detrás del frontal, cable por el piso hasta el gancho ---
  if (sel.guinche === true) {
    const x1 = L.frontX;
    const xw = x1 - 0.33;
    const yd = fy + 0.19;
    asm.add('blackSteel', rbox(0.4, 0.02, 0.98, xw, fy + 0.01, 0, 0.005));
    for (const z of [-0.31, 0.31]) {
      asm.add('chassisPaint', rbox(0.34, 0.36, 0.03, xw, fy + 0.19, z, 0.01));
      for (const bx of [xw - 0.12, xw + 0.12]) asm.add('galvanized', cyl(0.012, 0.03, 'y', bx, fy + 0.026, z + Math.sign(z) * 0.06, 6));
    }
    // Tambor con brida y cable enrollado en espiras.
    asm.add('blackSteel', cyl(0.11, 0.58, 'z', xw, yd, 0, 22));
    for (const z of [-0.285, 0.285]) asm.add('blackSteel', cyl(0.17, 0.02, 'z', xw, yd, z, 26));
    for (let i = 0; i < 17; i++) asm.add('galvanized', cyl(0.134, 0.028, 'z', xw, yd, -0.24 + i * 0.03, 20));
    // Reductor planetario de un lado, motor hidráulico del otro y la palanca de embrague.
    asm.add('chassisPaint', cyl(0.15, 0.1, 'z', xw, yd, 0.38, 24));
    asm.add('blackSteel', cyl(0.075, 0.16, 'z', xw, yd, -0.41, 16), rbox(0.1, 0.12, 0.08, xw + 0.06, yd + 0.1, -0.4, 0.01));
    asm.add('galvanized', cyl(0.012, 0.16, 'y', xw - 0.06, yd + 0.2, 0.39, 8));
    asm.add('redPaint', cyl(0.025, 0.05, 'y', xw - 0.06, yd + 0.3, 0.39, 12));
    for (const dz of [-0.03, 0.03]) asm.add('rubber', pipe([[xw + 0.1, yd + 0.12, -0.4 + dz], [x1 - 0.12, yd + 0.05, -0.42 + dz], [x1 - 0.12, fy - 0.05, -0.42 + dz]], 0.012, 6, true));
    // Tensores entre placas.
    for (const [dx, dy] of [[-0.13, 0.33], [0.13, 0.33]]) asm.add('blackSteel', cyl(0.02, 0.62, 'z', xw + dx, fy + dy, 0, 10));
    // Guía de rodillos (fairlead).
    const xf = xw - 0.24;
    asm.add('galvanized', rbox(0.05, 0.03, 0.34, xf, fy + 0.05, 0, 0.006), rbox(0.05, 0.03, 0.34, xf, fy + 0.24, 0, 0.006));
    for (const z of [-0.155, 0.155]) asm.add('galvanized', rbox(0.05, 0.22, 0.03, xf, fy + 0.145, z, 0.006));
    for (const y of [fy + 0.085, fy + 0.205]) asm.add('chrome', cyl(0.022, 0.24, 'z', xf, y, 0, 12));
    for (const z of [-0.11, 0.11]) asm.add('chrome', cyl(0.022, 0.1, 'y', xf, fy + 0.145, z, 12));
    // Cable: sale del tambor por abajo, pasa la guía y queda tendido sobre el piso con el gancho.
    const xh = x1 - 3.3;
    asm.add('galvanized', pipe([[xw - 0.04, yd - 0.134, 0.06], [xf, fy + 0.11, 0.02], [xf - 0.4, fy + 0.012, -0.02], [xh + 0.12, fy + 0.012, 0.05]], 0.008, 6, true));
    // Gancho con traba y grillete.
    asm.add('galvanized', rbox(0.1, 0.035, 0.04, xh + 0.06, fy + 0.02, 0.05, 0.008));
    const hook: [number, number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const t = (i / 10) * Math.PI * 1.25;
      hook.push([xh - 0.03 - Math.sin(t) * 0.05, fy + 0.02, 0.05 + 0.05 - Math.cos(t) * 0.05]);
    }
    asm.add('galvanized', pipe(hook, 0.014, 8, true));
    asm.add('yellowPaint', box(0.05, 0.006, 0.012, xh - 0.02, fy + 0.03, 0.08));
    ctx.anchors.guinche = [xw, fy + 0.22, 0.4];
  }

  // --- Kit de amarre: cintas con trinquete y cantoneras sobre una carga de demostración ----------
  if (sel.kitAmarre === true) {
    asm.node('demo_kitAmarre', 'sprung', [0, fy, 0]);
    asm.into('demo_kitAmarre');
    const xm = (L.rearX + L.frontX) / 2 - 0.4;
    const cw = 1.5;
    const ch = 1.15;
    const cz = 0.85;
    const zh = hw - 0.12;
    const top = fy + 0.1 + ch;
    for (const dx of [-2.2, 0, 2.2]) {
      const cx = xm + dx;
      // Cajón de madera sobre dos patines, con listones en las aristas.
      for (const z of [-0.6, 0.6]) asm.add('wood', boxUV(box(cw, 0.1, 0.12, cx, fy + 0.05, z), 0.6));
      asm.add('wood', boxUV(box(cw, ch, 2 * cz, cx, fy + 0.1 + ch / 2, 0), 0.8));
      for (const ex of [-cw / 2, cw / 2]) for (const ez of [-cz, cz]) asm.add('wood', plain(0.08, ch, 0.08, cx + ex * 0.97, fy + 0.1 + ch / 2, ez * 0.98));
      for (const ex of [-cw / 2, cw / 2]) asm.add('wood', plain(0.08, 0.08, 2 * cz, cx + ex * 0.97, top - 0.04, 0));
      for (const sx of [-0.4, 0.4]) {
        const x = cx + sx;
        // Cinta: argolla del piso (izquierda) → cantonera → por arriba → cantonera → trinquete → argolla (derecha).
        asm.add('yellowPaint', strapYZ(x, [fy + 0.025, -zh], [top, -cz - 0.012]), strapYZ(x, [top + 0.012, -cz], [top + 0.012, cz]), strapYZ(x, [top, cz + 0.012], [fy + 0.025, zh]));
        for (const s of [-1, 1]) {
          // Cantonera plástica en la arista superior.
          asm.add('plastic', rbox(0.09, 0.18, 0.014, x, top - 0.09, s * (cz + 0.007), 0.004), rbox(0.09, 0.014, 0.18, x, top + 0.007, s * (cz - 0.09), 0.004));
          // Argolla embutida en el piso (queda aunque se oculte la carga).
          asm.into('sprung');
          asm.add('galvanized', rbox(0.1, 0.012, 0.07, x, fy + 0.006, s * zh, 0.003), cyl(0.012, 0.05, 'x', x, fy + 0.022, s * zh, 8));
          asm.into('demo_kitAmarre');
        }
        // Trinquete a media altura del lado derecho.
        const k = 0.42;
        const ry = fy + 0.025 + (top - fy - 0.025) * k;
        const rz = zh + (cz + 0.012 - zh) * k;
        asm.add('galvanized', rbox(0.08, 0.14, 0.05, x, ry, rz + 0.02, 0.008));
        asm.add('blackSteel', rbox(0.03, 0.16, 0.03, x + 0.03, ry - 0.02, rz + 0.05, 0.006), cyl(0.018, 0.08, 'x', x, ry + 0.03, rz + 0.02, 10));
      }
    }
    ctx.anchors.kitAmarre = [xm + 2.2 + 0.4, top - 0.2, cz + 0.02];
    asm.into('sprung');
  }
}
