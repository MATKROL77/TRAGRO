/**
 * Equipamiento opcional común a todos los tipos (equipamiento.json): báscula de a bordo, control
 * de presión de neumáticos (indicador y central; los sensores van en las ruedas), GPS con
 * telemetría y cámara de retroceso con sensores. Sin ninguna de estas opciones no agrega nada:
 * la geometría de las configuraciones de siempre no cambia.
 */
import type { BuildCtx } from '../build';
import { BELLOWS_BASE_Y, BELLOWS_HEIGHT } from './running';
import * as THREE from 'three';
import { box, cyl, geoMode, lathe, pipe, rbox, stubGeometry, tf } from '../kit/geo';

/** Caja de aristas vivas (piezas ocultas o chicas: no vale la pena el redondeo). */
function plain(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return geoMode.stub ? stubGeometry() : new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

export interface RearInfo {
  beamY: number;
  beamH: number;
  /** Con plataforma elevadora: travesaño partido y sin paragolpes central. */
  lift: boolean;
}

/** Altura de la cara superior de la caja en el frente (para la antena y el indicador). */
function frontTopY(ctx: BuildCtx): number {
  const { L } = ctx;
  if (L.tipo === 'plataforma') return L.floorY + Math.max(L.H + 0.5, 1.4);
  if (L.tipo === 'portacontenedor' || L.tipo === 'equipo') return L.deckY + 0.06;
  return L.bodyTopY;
}

export function buildCommonEquipment(ctx: BuildCtx, rear: RearInfo): void {
  const { asm, L, sel, chassis } = ctx;
  asm.into('sprung');
  const hw = L.W / 2;
  const tolva = L.tipo === 'tolva';
  // Mismas referencias que los accesorios colgados (cajones, tanque de agua).
  const topY = tolva ? L.deckY - 0.33 : L.tipo === 'batea' ? L.deckY - 0.16 : L.floorY - 0.18;
  const frameY = tolva ? L.deckY - 0.3 : L.tipo === 'batea' ? L.deckY - 0.02 : L.floorY - 0.16;
  const zFace = hw - 0.035;

  // --- Báscula de a bordo: transductor en cada fuelle e indicador en el lateral derecho ---------
  // (del lado de la vereda: se lee mientras se carga).
  if (sel.bascula === true) {
    const x0 = L.landingX - 0.78;
    const x1 = L.landingX - 0.4;
    ctx.slots.push({ side: 1, x0, x1 });
    const bx = (x0 + x1) / 2;
    const by = topY - 0.17;
    const bz = zFace - 0.07;
    asm.add('whitePlastic', rbox(0.3, 0.24, 0.1, bx, by, bz, 0.02));
    // Pantalla con marco, teclas y prensacables.
    asm.add('blackSteel', rbox(0.22, 0.1, 0.008, bx, by + 0.035, bz + 0.052, 0.006));
    asm.add('glass', box(0.19, 0.075, 0.004, bx, by + 0.035, bz + 0.057));
    asm.add('lensAmber', box(0.13, 0.03, 0.002, bx - 0.012, by + 0.035, bz + 0.0605));
    for (let i = 0; i < 4; i++) asm.add('plastic', rbox(0.035, 0.026, 0.01, bx - 0.075 + i * 0.05, by - 0.05, bz + 0.052, 0.006));
    asm.add('plastic', cyl(0.012, 0.03, 'y', bx + 0.09, by - 0.135, bz, 8), cyl(0.012, 0.03, 'y', bx - 0.09, by - 0.135, bz, 8));
    // Soportes al chasis.
    for (const dx of [-0.11, 0.11]) asm.add('galvanized', box(0.04, Math.max(0.03, frameY - (by + 0.12) + 0.02), 0.008, bx + dx, (frameY + by + 0.12) / 2, bz - 0.054));
    ctx.anchors.bascula = [bx, by, hw];
    if (L.suspension === 'neumatica') {
      // Transductor en la placa superior de cada fuelle y el cable por dentro del larguero derecho.
      const topBellows = BELLOWS_BASE_Y + BELLOWS_HEIGHT + 0.03;
      const zc = L.railZ - 0.1;
      for (const a of L.axles) {
        const sx = a.x - 0.4;
        for (const s of [1, -1]) {
          const z = s * L.railZ;
          asm.add('galvanized', cyl(0.016, 0.05, 'y', sx + 0.07, topBellows + 0.02, z - s * 0.05, 10));
          asm.add('rubber', pipe([[sx + 0.07, topBellows + 0.045, z - s * 0.05], [sx + 0.14, topBellows + 0.07, z - s * 0.12], [sx + 0.3, chassis.frameBottomY - 0.02, zc]], 0.006, 5, true));
        }
      }
      const xa = Math.min(...L.axles.map((a) => a.x)) - 0.1;
      asm.add('rubber', pipe([[xa, chassis.frameBottomY - 0.02, zc], [bx - 0.05, chassis.frameBottomY - 0.02, zc], [bx, frameY - 0.02, bz - 0.04], [bx, by + 0.12, bz]], 0.007, 5));
    }
  }

  // --- Control de presión: central en el chasis e indicador en la esquina delantera izquierda ----
  if (sel.presionNeumaticos === true) {
    const xa = Math.max(...L.axles.map((a) => a.x)) + 0.75;
    asm.add('blackSteel', rbox(0.18, 0.12, 0.06, xa, chassis.frameBottomY - 0.06, -L.railZ - 0.04, 0.01));
    asm.add('rubber', pipe([[xa - 0.09, chassis.frameBottomY - 0.08, -L.railZ - 0.04], [xa - 0.6, chassis.frameBottomY - 0.02, -L.railZ - 0.02]], 0.005, 5));
    // Indicador a la vista del chofer (por el espejo izquierdo): lámpara con visera.
    const ix = L.frontX - 0.06;
    const iy = Math.min(frontTopY(ctx) - 0.25, L.deckY + 1.2);
    const iz = -(hw - 0.05);
    asm.add('blackSteel', rbox(0.1, 0.12, 0.09, ix - 0.02, iy, iz, 0.01), rbox(0.03, 0.02, 0.1, ix + 0.04, iy + 0.06, iz, 0.004));
    asm.add('lensAmber', cyl(0.036, 0.016, 'x', ix + 0.035, iy, iz, 16), tf(cyl(0.02, 0.012, 'z', 0, 0, 0, 12), { x: ix - 0.02, y: iy, z: iz - 0.048 }));
    ctx.anchors.presionNeumaticos = [ix, iy, iz];
  }

  // --- GPS con telemetría: caja en el larguero derecho y antena arriba del frente -------------
  if (sel.gps === true) {
    // En la tolva ese tramo lo ocupan los tanques de aire: va más adelante.
    const gx = L.landingX + (tolva ? 1.05 : 0.55);
    const gy = chassis.frameBottomY + 0.1;
    const gz = L.railZ + 0.11;
    asm.add('plastic', rbox(0.22, 0.13, 0.1, gx, gy, gz, 0.015));
    asm.add('galvanized', rbox(0.28, 0.02, 0.1, gx, gy + 0.075, gz, 0.004));
    asm.add('lensWhite', box(0.012, 0.012, 0.004, gx - 0.07, gy + 0.03, gz + 0.052));
    // Donde la lona tapa el borde de arriba, la antena va en una ménsula por delante del frente.
    const lona = tolva || L.tipo === 'batea';
    const ty = frontTopY(ctx) - (lona ? 0.12 : 0);
    const tz = tolva ? 0.45 : hw - 0.3; // al lado de la escalera
    const tx = lona ? L.frontX + 0.09 : L.frontX - 0.14;
    if (lona) asm.add('galvanized', rbox(0.17, 0.006, 0.12, L.frontX + 0.075, ty - 0.003, tz, 0.002), rbox(0.006, 0.09, 0.12, L.frontX + 0.006, ty - 0.045, tz, 0.002));
    // Antena tipo "hongo" con base de goma.
    asm.add('plastic', lathe([[0, 0], [0.06, 0], [0.062, 0.006], [0.05, 0.03], [0.03, 0.045], [0, 0.05]], 'y', tx, ty, tz, 20));
    asm.add('rubber', cyl(0.064, 0.006, 'y', tx, ty + 0.003, tz, 20));
    // Cable: baja por el frente, sigue por debajo del piso y entra a la caja.
    const uy = L.deckY - 0.06;
    asm.add('rubber', pipe([[lona ? tx - 0.05 : tx + 0.04, ty + 0.005, tz], [L.frontX + 0.012, ty - 0.03, tz], [L.frontX + 0.012, uy + 0.05, tz], [L.frontX - 0.06, uy, tz], [gx + 0.3, uy, gz], [gx + 0.11, gy + 0.03, gz - 0.03]], 0.005, 5));
    ctx.anchors.gps = [tx, ty + 0.03, tz];
    ctx.anchors.gpsCaja = [gx, gy, gz];
  }

  // --- Portapallets: cajón galvanizado de lado a lado debajo del chasis -----------------------
  // Detrás de las patas (y del tanque del equipo de frío, si lo hay). Ocupa el lugar de las
  // defensas laterales en ese tramo: el propio cajón hace de protección.
  if (L.tipo === 'furgon' && sel.portapallets === true) {
    const len = 1.4;
    const x1 = L.landingX - 1.25;
    const x0 = x1 - len;
    const frontAxle = Math.max(...L.axles.map((a) => a.x)) + L.wheelR + 0.25;
    if (x0 > frontAxle) {
      for (const side of [1, -1] as const) ctx.slots.push({ side, x0: x0 - 0.06, x1: x1 + 0.06 });
      const xc = (x0 + x1) / 2;
      const h = 0.6;
      const top = chassis.frameBottomY - 0.03;
      const yc = top - h / 2;
      const wz = 2 * zFace - 0.02;
      const hz = wz / 2;
      // Bastidor: parantes en las esquinas y marcos arriba y abajo.
      for (const ex of [x0 + 0.025, x1 - 0.025]) for (const s of [1, -1]) asm.add('galvanized', rbox(0.05, h, 0.05, ex, yc, s * (hz - 0.025), 0.006));
      for (const y of [top - 0.025, top - h + 0.025]) {
        for (const ex of [x0 + 0.025, x1 - 0.025]) asm.add('galvanized', plain(0.05, 0.05, wz - 0.1, ex, y, 0));
        for (const s of [1, -1]) asm.add('galvanized', plain(len - 0.1, 0.05, 0.05, xc, y, s * (hz - 0.025)));
      }
      // Paredes delantera y trasera de chapa estampada.
      for (const [ex, d] of [[x0 + 0.012, -1], [x1 - 0.012, 1]] as const) {
        asm.add('galvanized', plain(0.004, h - 0.1, wz - 0.1, ex, yc, 0));
        for (const f of [0.25, 0.5, 0.75]) asm.add('galvanized', plain(0.014, 0.05, wz - 0.24, ex + d * 0.006, top - 0.05 - (h - 0.1) * f, 0));
      }
      // Piso de planchuelas y techo cerrado.
      for (let i = 0; i < 6; i++) asm.add('galvanized', plain(0.1, 0.012, wz - 0.1, x0 + 0.13 + ((len - 0.26) * i) / 5, top - h + 0.04, 0));
      asm.add('galvanized', plain(len - 0.1, 0.004, wz - 0.1, xc, top - 0.012, 0));
      // Pallets apilados adentro (se ven por las rejillas de las puertas).
      for (const s of [1, -1]) {
        for (let k = 0; k < 3; k++) {
          const py = top - h + 0.07 + k * 0.144;
          asm.add('wood', plain(1.0, 0.022, 1.18, xc, py + 0.122, s * 0.6), plain(1.0, 0.022, 1.18, xc, py + 0.011, s * 0.6));
          for (const dz of [-0.52, 0, 0.52]) asm.add('wood', plain(1.0, 0.078, 0.1, xc, py + 0.061, s * 0.6 + dz));
        }
      }
      // Puerta rebatible hacia abajo en cada lado: bisagra a piano, rejillas y dos cierres.
      for (const s of [1, -1]) {
        const dz = s * (hz + 0.012);
        asm.add('galvanized', rbox(len - 0.12, h - 0.1, 0.02, xc, yc, dz, 0.008));
        for (let r = 0; r < 5; r++) asm.add('blackSteel', plain(len - 0.4, 0.022, 0.004, xc, top - 0.13 - r * 0.07, dz + s * 0.0105));
        asm.add('galvanized', cyl(0.012, len - 0.14, 'x', xc, top - h + 0.06, dz + s * 0.014, 8));
        for (const ex of [-len / 2 + 0.16, len / 2 - 0.16]) {
          asm.add('chrome', rbox(0.1, 0.03, 0.02, xc + ex, top - 0.075, dz + s * 0.016, 0.008));
          asm.add('blackSteel', cyl(0.012, 0.02, 'z', xc + ex + Math.sign(ex) * 0.035, top - 0.075, dz + s * 0.028, 10));
        }
        // Catadióptricos ámbar en las esquinas (gálibo lateral).
        for (const ex of [x0 + 0.06, x1 - 0.06]) asm.add('lensAmber', cyl(0.03, 0.008, 'z', ex, top - h + 0.11, s * (hz + 0.006), 14));
        // Soportes al larguero: planchuela vertical con escuadra y bulones.
        for (const ex of [x0 + 0.18, x1 - 0.18]) {
          const zr = s * (L.railZ + 0.07);
          asm.add('galvanized', box(0.12, chassis.frameBottomY + 0.18 - top, 0.012, ex, (chassis.frameBottomY + 0.18 + top) / 2, zr));
          asm.add('galvanized', box(0.12, 0.012, 0.14, ex, top + 0.006, zr - s * 0.06));
          for (const by of [chassis.frameBottomY + 0.05, chassis.frameBottomY + 0.13]) asm.add('galvanized', cyl(0.012, 0.03, 'z', ex, by, zr + s * 0.01, 6));
        }
      }
      ctx.anchors.portapallets = [xc, yc, hw];
    }
  }

  // --- Cámara de retroceso y sensores de distancia ----------------------------------------------
  if (sel.camaraRetroceso === true) {
    const x = L.rearX;
    const box3 = L.tipo === 'furgon' || L.tipo === 'termico';
    // En las cajas cerradas, arriba en el dintel; en los demás, sobre el travesaño de luces.
    const cy = box3 ? L.bodyTopY - 0.11 : rear.beamY + rear.beamH / 2 + 0.06;
    const cz = !box3 && rear.lift ? -0.7 : 0;
    const cx = x - (box3 ? 0.03 : 0.0);
    const tilt = box3 ? 0.42 : 0.25;
    const cam = (g: Parameters<typeof tf>[0]) => tf(g, { rz: tilt, x: cx - 0.05, y: cy, z: cz });
    asm.add('blackSteel', cam(rbox(0.11, 0.08, 0.1, 0, 0, 0, 0.012)), cam(rbox(0.13, 0.008, 0.11, -0.01, 0.045, 0, 0.003)));
    asm.add('glass', cam(cyl(0.022, 0.01, 'x', -0.057, -0.004, 0, 16)));
    asm.add('lensWhite', cam(box(0.004, 0.008, 0.06, -0.056, 0.026, 0)));
    asm.add('galvanized', rbox(0.05, 0.05, 0.06, cx + 0.01, cy - 0.06, cz, 0.004));
    ctx.anchors.camaraRetroceso = [cx - 0.08, cy, cz];
    // Cuatro sensores ultrasónicos: en el paragolpes, o debajo del travesaño si hay plataforma elevadora.
    const sx = rear.lift ? x - 0.008 : x + 0.03 - 0.056;
    const sy = rear.lift ? rear.beamY - rear.beamH / 2 - 0.035 : 0.5;
    const zs = rear.lift ? [-(hw - 0.15), -0.72, 0.72, hw - 0.15] : [-0.82, -0.3, 0.3, 0.82];
    for (const z of zs) {
      asm.add('plastic', cyl(0.021, 0.014, 'x', sx, sy, z, 14));
      asm.add('blackSteel', cyl(0.025, 0.006, 'x', sx + 0.006, sy, z, 14));
      if (rear.lift) asm.add('blackSteel', box(0.03, 0.035, 0.03, sx + 0.02, sy + 0.03, z));
    }
  }
}
