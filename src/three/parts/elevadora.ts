/**
 * Plataforma elevadora trasera (opcional en furgón, sider y plataforma con barandas).
 *
 * - Rebatible vertical: plataforma en voladizo que, levantada, cierra la cola (reemplaza a las
 *   puertas). Brazos de elevación con dos cilindros de elevación y dos de inclinación.
 * - Retráctil bajo chasis: el mismo mecanismo montado en un carro que corre por rieles bajo el
 *   piso; la plataforma se guarda plegada en tres.
 *
 * Plataforma de aluminio con chapa antideslizante (semilla de melón), bandas reflectivas en los
 * bordes, topes rebatibles, luces de advertencia intermitentes en la punta, botonera fija con
 * mando de cable espiralado (y control remoto si se eligió).
 *
 * "Ver en acción" encadena (velocidades reales, 0,15 m/s en vertical): abrir la caja → desplegar
 * a la altura del piso → subir topes → un operario saca con el transpallet un pallet con dos
 * tambores → bajar al suelo con las luces titilando → bajar topes → la carga queda en el piso →
 * la plataforma vuelve a subir. "Volver a cerrar" recorre lo mismo al revés.
 */
import * as THREE from 'three';
import type { AnimState, BuildCtx } from '../build';
import { ease } from '../build';
import { bar, box, boxUV, cyl, extrudeSide, geoMode, lathe, pipe, rbox, rod, stubGeometry, type P2 } from '../kit/geo';
import type { MatKey } from '../materials';

/** Velocidad vertical máxima de la plataforma (EN 1756-1: 0,15 m/s). */
const V_LIFT = 0.15;
/** Fracción de cada tramo vertical que se usa para acelerar y frenar. */
const RAMP = 0.08;
/** Brazos de elevación: largo, ángulo a la altura del piso (sobre la horizontal) y posición lateral. */
const ARM_R = 0.95;
const ARM_UP = (30 * Math.PI) / 180;
const ARM_Z = 0.32;
const LIFT_CYL_Z = 0.12;
const TILT_CYL_Z = 0.22;

export type LiftKind = 'rebatible' | 'retractil';

interface P {
  x: number;
  y: number;
}

/** Tramos de la secuencia, en segundos. */
interface Seg {
  id: string;
  dur: number;
}

/** Posición normalizada con perfil de velocidad trapezoidal (arranca y frena suave, velocidad constante en el medio). */
function trap(p: number, k = RAMP): number {
  const x = Math.min(1, Math.max(0, p));
  const v = 1 / (1 - k);
  if (x < k) return (0.5 * v * x * x) / k;
  if (x > 1 - k) return 1 - (0.5 * v * (1 - x) * (1 - x)) / k;
  return v * (x - k / 2);
}

function sphere(mat: MatKey, r: number, x: number, y: number, z: number, ws = 12, hs = 8, sy = 1): THREE.BufferGeometry {
  if (geoMode.stub) return stubGeometry();
  const g = new THREE.SphereGeometry(r, ws, hs);
  if (sy !== 1) g.scale(1, sy, 1);
  void mat;
  return g.translate(x, y, z);
}

/** Cilindros hidráulicos de un par (izquierdo y derecho): camisa y vástago cromado que sale. */
interface CylPair {
  set: (base: P, end: P) => void;
}

/** Duración de "Ver en acción" con plataforma (para el reloj de la animación). */
export interface LiftAction {
  seconds: number;
  /** Fracción del recorrido en la que termina la apertura propia de la caja. */
  bodyEnd: number;
}

export function buildLiftGate(ctx: BuildCtx, kind: LiftKind): LiftAction {
  const { asm, L, sel, mats } = ctx;
  const fy = L.floorY;
  const x0 = L.rearX;
  const hw = L.W / 2;
  const furgon = L.tipo === 'furgon';
  const sider = furgon && sel.variante === 'sider';
  const retr = kind === 'retractil';
  const cap = Number(sel.capElevadora ?? 1500);
  const capK = cap >= 2500 ? 2 : cap >= 2000 ? 1 : 0;
  const remoto = sel.mandoElevadora === 'remoto';
  const parent = retr ? 'liftSlide' : 'sprung';

  // --- Medidas -------------------------------------------------------------------------------
  const Wd = Math.min(2.45, L.W - 0.12);
  // Rebatible: en el furgón y el sider cierra la cola, así que tiene el alto del vano de las puertas.
  const D = retr ? 1.8 : furgon ? Math.max(2.0, L.H - 0.12) : 2.0;
  const panel = D / 3;
  const tTop = retr ? 0.03 : 0.045;
  const th = retr ? 0.06 : [0.1, 0.11, 0.12][capK];
  const hinge0: P = { x: x0 - (retr ? 0.12 : 0.1), y: fy - tTop };
  const P0: P = { x: hinge0.x + ARM_R * Math.cos(ARM_UP), y: hinge0.y - ARM_R * Math.sin(ARM_UP) };
  const yGround = th - tTop + 0.005;
  const yStow = retr ? Math.min(0.84, P0.y - 0.02) : hinge0.y;
  const slideOut = retr ? 0.85 : 0;
  const rB = [0.045, 0.05, 0.056][capK];
  const rR = [0.024, 0.028, 0.032][capK];

  const thetaFor = (y: number) => Math.asin(Math.min(1, Math.max(-1, (P0.y - y) / ARM_R)));
  const hingeAt = (theta: number): P => ({ x: P0.x - ARM_R * Math.cos(theta), y: P0.y - ARM_R * Math.sin(theta) });
  const theta0 = -ARM_UP;

  // --- Secuencia ------------------------------------------------------------------------------
  const drop = hinge0.y - yGround;
  const vDur = (h: number) => h / (V_LIFT * (1 - RAMP));
  // Lo que abre la propia caja: puertas (3,3 s), lona del sider (4 s), barandas (4 s).
  const tBody = L.tipo === 'plataforma' ? 4 : sider ? 4 : retr ? 3.3 : 0;
  const offDist = D - 0.15;
  const segs: Seg[] = [{ id: 'body', dur: tBody }];
  if (retr) segs.push({ id: 'slide', dur: 2.6 }, { id: 'unfold', dur: 2.8 }, { id: 'rise', dur: vDur(hinge0.y - yStow) });
  else segs.push({ id: 'tilt', dur: 5 });
  segs.push({ id: 'stopsUp', dur: 0.8 }, { id: 'loadOn', dur: 4.6 }, { id: 'lower', dur: vDur(drop) }, { id: 'stopsDown', dur: 0.8 }, { id: 'loadOff', dur: offDist / 0.62 }, { id: 'raise', dur: vDur(drop) });
  const T = segs.reduce((s, g) => s + g.dur, 0);
  const starts: Record<string, [number, number]> = {};
  {
    let t = 0;
    for (const g of segs) {
      starts[g.id] = [t, g.dur];
      t += g.dur;
    }
  }
  const prog = (id: string, t: number) => {
    const [a, d] = starts[id];
    return d <= 0 ? (t >= a ? 1 : 0) : Math.min(1, Math.max(0, (t - a) / d));
  };

  /** Estado del mecanismo en el instante t (s). */
  interface Pose {
    slide: number;
    hinge: P;
    theta: number;
    tilt: number;
    foldB: number;
    foldC: number;
    stops: number;
    /** Desplazamiento de la carga respecto de su lugar sobre la plataforma a la altura del piso. */
    cargo: { dx: number; y: number; rot: number; walk: number };
  }
  const deckTop = (hinge: P, tilt: number, x: number) => hinge.y + tTop - Math.tan(tilt) * (hinge.x - x);
  const cargoX0 = hinge0.x - 0.25 - 0.6; // centro del pallet sobre la plataforma
  // Adentro de la caja: el pallet a 2 m de la cola y el operario (que va adelante, tirando de la
  // lanza) a 0,35 m, no parado en el aire detrás de la plataforma cerrada.
  const insideDx = 2.9;
  const tipThin = retr ? 0.03 : 0.035;
  // En el piso la bisagra queda un poco más cerca del equipo (los brazos giran hacia abajo).
  const groundShift = P0.x - ARM_R * Math.cos(Math.asin(Math.min(1, (P0.y - yGround) / ARM_R))) - hinge0.x;
  const poseAt = (t: number): Pose => {
    let slide = 0;
    let y = hinge0.y;
    let tilt = 0;
    let foldB = 0;
    let foldC = 0;
    if (retr) {
      slide = slideOut * (1 - ease(prog('slide', t)));
      const u = prog('unfold', t);
      foldB = 1 - ease(Math.min(1, u * 1.9));
      foldC = 1 - ease(Math.max(0, u * 1.9 - 0.9));
      y = yStow + (hinge0.y - yStow) * trap(prog('rise', t));
    } else {
      tilt = (-Math.PI / 2) * (1 - ease(prog('tilt', t)));
    }
    const lo = trap(prog('lower', t));
    const up = trap(prog('raise', t));
    const g = lo * (1 - up);
    if (g > 0) y = hinge0.y - drop * g;
    const theta = thetaFor(y);
    const hinge = hingeAt(theta);
    // Apoyo en el piso: la punta baja hasta tocar (la plataforma se inclina un par de grados).
    const contact = Math.min(1, Math.max(0, (yGround + 0.06 - y) / 0.06));
    tilt += Math.atan((yGround + tTop - tipThin) / D) * contact;
    const stops = ease(prog('stopsUp', t)) * (1 - ease(prog('stopsDown', t)));
    // Carga: adentro → sobre la plataforma → baja con ella → sale al piso y se queda ahí.
    const on = ease(prog('loadOn', t));
    const offP = prog('loadOff', t);
    const off = ease(offP);
    let dx: number;
    if (offP > 0) dx = groundShift - offDist * off;
    else if (on < 1) dx = insideDx * (1 - on);
    else dx = hinge.x - hinge0.x;
    const cx = cargoX0 + dx;
    const tip = hinge.x - D;
    let cy = fy;
    let rot = 0;
    if (offP >= 1) cy = 0;
    else if (on >= 1) {
      // Sobre la plataforma, o bajando de la punta al piso (el pallet pasa la punta de a poco).
      const k = Math.min(1, Math.max(0, (tip - (cx - 0.6)) / 1.2));
      cy = deckTop(hinge, tilt, Math.max(tip, Math.min(cx, hinge.x))) * (1 - k);
      rot = tilt * (1 - k);
    }
    const walk = insideDx * on + offDist * off;
    return { slide, hinge, theta, tilt, foldB, foldC, stops, cargo: { dx, y: cy, rot, walk } };
  };

  // Carrera de los cilindros (para dimensionar camisa y vástago).
  const liftBase: P = { x: P0.x + 0.15, y: P0.y + 0.25 };
  const armPt = (theta: number, along: number, off: number): P => {
    const d = { x: -Math.cos(theta), y: -Math.sin(theta) };
    const n = { x: d.y, y: -d.x };
    return { x: P0.x + d.x * along + n.x * off, y: P0.y + d.y * along + n.y * off };
  };
  const liftEnd = (theta: number) => armPt(theta, 0.6 * ARM_R, 0);
  const tiltBase = (theta: number) => armPt(theta, 0.15 * ARM_R, 0.1);
  const tiltLocal: P = { x: 0.16, y: -0.05 };
  const tiltEnd = (hinge: P, tilt: number): P => {
    const c = Math.cos(tilt);
    const s = Math.sin(tilt);
    // rotation.z = tilt sobre el eje de la bisagra (tilt > 0 baja la punta, que está hacia -x).
    return { x: hinge.x + tiltLocal.x * c - tiltLocal.y * s, y: hinge.y + tiltLocal.x * s + tiltLocal.y * c };
  };
  const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
  let liftMin = Infinity;
  let liftMax = 0;
  let tiltMin = Infinity;
  let tiltMax = 0;
  for (let i = 0; i <= 200; i++) {
    const p = poseAt((T * i) / 200);
    const l = dist(liftBase, liftEnd(p.theta));
    const k = dist(tiltBase(p.theta), tiltEnd(p.hinge, p.tilt));
    liftMin = Math.min(liftMin, l);
    liftMax = Math.max(liftMax, l);
    tiltMin = Math.min(tiltMin, k);
    tiltMax = Math.max(tiltMax, k);
  }

  // --- Piezas fijas: soporte, travesaños, paragolpes, botonera ----------------------------------
  asm.into('sprung');
  if (retr) {
    // Rieles del carro, colgados de los largueros.
    for (const s of [1, -1]) {
      asm.add('galvanized', rbox(1.85, 0.1, 0.06, x0 + 0.95, P0.y + 0.17, s * 0.43, 0.006));
      for (const x of [x0 + 0.15, x0 + 1.05, x0 + 1.8]) asm.add('blackSteel', box(0.06, 0.2, 0.05, x, P0.y + 0.3, s * 0.45));
    }
    asm.node('liftSlide', 'sprung', [0, 0, 0]);
    asm.into('liftSlide');
  }
  // Placas de montaje (abulonadas a los largueros), eje de los brazos y eje de los cilindros.
  for (const s of [1, -1]) {
    const z = s * 0.39;
    asm.add(
      'blackSteel',
      extrudeSide(
        [
          [P0.x - 0.12, P0.y - 0.07],
          [P0.x + 0.1, P0.y - 0.1],
          [liftBase.x + 0.12, liftBase.y - 0.05],
          [liftBase.x + 0.12, P0.y + (retr ? 0.12 : 0.32)],
          [P0.x - 0.2, P0.y + (retr ? 0.12 : 0.28)],
        ],
        0.016,
        z,
      ),
    );
  }
  asm.add('blackSteel', cyl(0.05, 0.8, 'z', P0.x, P0.y, 0, 18), cyl(0.032, 0.8, 'z', liftBase.x, liftBase.y, 0, 14));
  for (const s of [1, -1]) asm.add('galvanized', cyl(0.06, 0.03, 'z', P0.x, P0.y, s * 0.405, 16), cyl(0.04, 0.03, 'z', liftBase.x, liftBase.y, s * 0.405, 12));
  // Mangueras hidráulicas a la central (caja con bomba y tanque al costado del soporte).
  asm.add('blackSteel', rbox(0.36, 0.26, 0.24, P0.x + 0.12, P0.y + 0.08, 0, 0.02));
  asm.add('rubber', pipe([[P0.x + 0.2, P0.y + 0.02, 0.08], [P0.x + 0.05, P0.y - 0.06, 0.12], [P0.x - 0.15, P0.y - 0.02, LIFT_CYL_Z]], 0.012, 6, true));
  asm.add('rubber', pipe([[P0.x + 0.2, P0.y + 0.02, -0.08], [P0.x + 0.05, P0.y - 0.06, -0.12], [P0.x - 0.15, P0.y - 0.02, -LIFT_CYL_Z]], 0.012, 6, true));
  asm.into('sprung');

  // Paragolpes partido (los brazos pasan por el medio), con cinta reflectiva.
  // Con la retráctil, detrás del paquete guardado (llega hasta x0 + 0,66): los soportes no lo cruzan.
  const bx = retr ? x0 + 0.68 : x0 + 0.42;
  for (const s of [1, -1]) {
    const zc = s * 0.82;
    asm.add('chassisPaint', rbox(0.1, 0.12, 0.62, bx, 0.5, zc, 0.012));
    asm.add('reflex', boxUV(box(0.003, 0.05, 0.56, bx - 0.052, 0.5, zc), 0.4));
    asm.add('chassisPaint', rbox(0.07, L.deckY - 0.3 - 0.5, 0.07, bx + 0.03, (L.deckY - 0.3 + 0.5) / 2, s * 0.56, 0.006));
    asm.add('chassisPaint', bar({ x: bx + 0.05, y: 0.56, z: s * 0.56 }, { x: bx + 0.42, y: L.deckY - 0.42, z: s * 0.56 }, 0.05, 0.05));
  }

  // Botonera fija en el lateral derecho y mando colgado con cable espiralado.
  const kx = x0 + 0.32;
  const ky = fy - 0.22;
  const kz = hw - 0.06;
  ctx.slots.push({ side: 1, x0: x0 + 0.05, x1: x0 + 0.6 });
  asm.add('plastic', rbox(0.2, 0.22, 0.09, kx, ky, kz, 0.015));
  asm.add('galvanized', rbox(0.24, 0.03, 0.06, kx, ky + 0.13, kz - 0.02, 0.004));
  asm.add('yellowPaint', rbox(0.15, 0.15, 0.006, kx, ky + 0.005, kz + 0.047, 0.004));
  for (const [i, m] of (['plastic', 'plastic', 'redPaint'] as MatKey[]).entries()) asm.add(m, cyl(0.014, 0.012, 'z', kx - 0.045 + i * 0.045, ky + (i === 2 ? -0.04 : 0.03), kz + 0.053, 10));
  // Llave de habilitación.
  asm.add('chrome', cyl(0.012, 0.014, 'z', kx + 0.05, ky - 0.04, kz + 0.052, 8));
  {
    const top = ky - 0.11;
    const bottom = ky - 0.42;
    const pts: [number, number, number][] = [];
    const turns = 11;
    const n = turns * 8;
    for (let i = 0; i <= n; i++) {
      const a = (i / 8) * Math.PI * 2;
      pts.push([kx + 0.06 + Math.cos(a) * 0.018, top - ((top - bottom) * i) / n, kz + 0.02 + Math.sin(a) * 0.018]);
    }
    asm.add('plastic', pipe(pts, 0.0045, 5));
    // Mando de mano colgado de su gancho.
    asm.add('plastic', rbox(0.07, 0.17, 0.05, kx + 0.06, bottom - 0.09, kz + 0.02, 0.012));
    asm.add('yellowPaint', rbox(0.05, 0.1, 0.006, kx + 0.06, bottom - 0.08, kz + 0.046, 0.004));
    for (const dy of [-0.05, -0.08, -0.11]) asm.add('blackSteel', cyl(0.009, 0.01, 'z', kx + 0.06, bottom + dy + 0.03, kz + 0.05, 8));
  }
  if (remoto) {
    // Receptor del control remoto con su antena corta.
    asm.add('plastic', rbox(0.1, 0.08, 0.05, kx - 0.16, ky + 0.06, kz + 0.005, 0.01));
    asm.add('blackSteel', cyl(0.006, 0.12, 'y', kx - 0.19, ky + 0.15, kz + 0.01, 6));
  }

  // --- Brazos --------------------------------------------------------------------------------
  asm.node('liftArm', parent, [P0.x, P0.y, 0]);
  asm.into('liftArm');
  for (const s of [1, -1]) {
    const z = s * ARM_Z;
    asm.add('blackSteel', bar({ x: P0.x, y: P0.y, z }, { x: hinge0.x, y: hinge0.y, z }, 0.07, 0.13));
    asm.add('galvanized', cyl(0.055, 0.09, 'z', P0.x, P0.y, z, 16), cyl(0.05, 0.09, 'z', hinge0.x, hinge0.y, z, 16));
  }
  {
    const a = liftEnd(theta0);
    asm.add('blackSteel', cyl(0.035, 2 * ARM_Z, 'z', a.x, a.y, 0, 14));
    const b = tiltBase(theta0);
    for (const s of [1, -1]) asm.add('blackSteel', rbox(0.1, 0.12, 0.018, b.x, b.y, s * (TILT_CYL_Z + 0.04), 0.004), rbox(0.1, 0.12, 0.018, b.x, b.y, s * (TILT_CYL_Z - 0.04), 0.004));
  }

  // --- Cilindros ------------------------------------------------------------------------------
  const cylinders = (name: string, base: P, end: P, zs: number[], lenMin: number, lenMax: number, eyeMat: MatKey): CylPair => {
    const len0 = dist(base, end);
    const dir = { x: (end.x - base.x) / len0, y: (end.y - base.y) / len0 };
    const ang0 = Math.atan2(dir.y, dir.x);
    const barrel = Math.max(lenMax - lenMin + 0.04, lenMin - 0.12);
    // El vástago arranca adentro de la camisa lo suficiente para no despegarse nunca.
    const rodStart = barrel - (lenMax - len0) - 0.02;
    asm.node(name, parent, [base.x, base.y, 0]);
    asm.into(name);
    for (const z of zs) {
      const a = { x: base.x, y: base.y, z };
      const b = { x: base.x + dir.x * barrel, y: base.y + dir.y * barrel, z };
      asm.add('blackSteel', rod(a, b, rB, 16));
      asm.add('blackSteel', rod({ x: b.x - dir.x * 0.03, y: b.y - dir.y * 0.03, z }, { x: b.x + dir.x * 0.012, y: b.y + dir.y * 0.012, z }, rB + 0.006, 16));
      asm.add(eyeMat, cyl(rB * 0.8, 0.06, 'z', base.x, base.y, z, 12));
      // Conexión de la manguera en la camisa.
      asm.add('blackSteel', cyl(0.012, 0.03, 'z', base.x + dir.x * 0.1, base.y + dir.y * 0.1, z + rB, 8));
    }
    asm.node(`${name}Rod`, name, [base.x, base.y, 0]);
    asm.into(`${name}Rod`);
    for (const z of zs) {
      const a = { x: base.x + dir.x * rodStart, y: base.y + dir.y * rodStart, z };
      asm.add('chrome', rod(a, { x: end.x, y: end.y, z }, rR, 14));
      asm.add('blackSteel', cyl(rR * 1.6, 0.05, 'z', end.x, end.y, z, 12));
    }
    asm.into('sprung');
    return { set: (b, e) => setCyl(name, b, e, ang0, len0, dir) };
  };
  const cylState: Record<string, { b: P; e: P; ang0: number; len0: number; dir: P }> = {};
  const setCyl = (name: string, b: P, e: P, ang0: number, len0: number, dir: P) => {
    cylState[name] = { b, e, ang0, len0, dir };
  };
  const liftCyl = cylinders('liftCylA', liftBase, liftEnd(theta0), [LIFT_CYL_Z, -LIFT_CYL_Z], liftMin, liftMax, 'blackSteel');
  const tiltCyl = cylinders('liftCylB', tiltBase(theta0), tiltEnd(hinge0, 0), [TILT_CYL_Z, -TILT_CYL_Z], tiltMin, tiltMax, 'blackSteel');

  // --- Plataforma -------------------------------------------------------------------------------
  const { x: hx, y: hy } = hinge0;
  const deckPanel = (node: string, xa: number, xb: number, thick: number, thinTip: number, withTape: boolean) => {
    asm.into(node);
    // Cuerpo de aluminio extruido, más fino hacia la punta.
    const top = hy + tTop;
    const bot = top - thick;
    const prof: P2[] =
      thinTip < thick
        ? [
            [xa, top],
            [xb, top],
            [xb, top - thinTip],
            [xb + Math.min(0.6, (xa - xb) * 0.4), bot],
            [xa, bot],
          ]
        : [
            [xa, top],
            [xb, top],
            [xb, bot],
            [xa, bot],
          ];
    asm.add('aluBrushed', extrudeSide(prof, Wd - 0.01, 0, 0.004));
    // Chapa antideslizante semilla de melón (aluminio) arriba.
    asm.add('diamond', boxUV(box(xa - xb - 0.01, 0.006, Wd - 0.03, (xa + xb) / 2, top + 0.003, 0), 0.32));
    // Perfiles laterales con banda reflectiva roja y blanca.
    for (const s of [1, -1]) {
      asm.add('aluBrushed', rbox(xa - xb, 0.05, 0.03, (xa + xb) / 2, top - 0.022, s * (Wd / 2 - 0.012), 0.006));
      if (withTape) asm.add('reflex', boxUV(box(xa - xb - 0.3, 0.03, 0.003, (xa + xb) / 2 + 0.1, top - 0.022, s * (Wd / 2 + 0.004)), 0.4));
    }
    // Nervios de abajo.
    for (const z of [-0.8, -0.27, 0.27, 0.8]) asm.add('aluBrushed', box(xa - xb - 0.7, 0.025, 0.035, (xa + xb) / 2 + 0.3, bot - 0.012, z));
  };

  asm.node('liftDeck', parent, [hx, hy, 0]);
  const tipPanel = retr ? 'liftDeckC' : 'liftDeck';
  if (retr) {
    deckPanel('liftDeck', hx + 0.05, hx - panel, th, th, false);
    asm.node('liftDeckB', 'liftDeck', [hx - panel, hy + tTop, 0]);
    deckPanel('liftDeckB', hx - panel - 0.004, hx - 2 * panel, th, th, true);
    asm.node('liftDeckC', 'liftDeckB', [hx - 2 * panel, hy + tTop - th, 0]);
    deckPanel('liftDeckC', hx - 2 * panel - 0.004, hx - D, th, 0.03, true);
    // Bisagras entre paños.
    asm.into('liftDeck');
    for (const z of [-0.9, 0, 0.9]) asm.add('galvanized', cyl(0.014, 0.25, 'z', hx - panel, hy + tTop, z, 10));
    asm.into('liftDeckB');
    for (const z of [-0.9, 0, 0.9]) asm.add('galvanized', cyl(0.014, 0.25, 'z', hx - 2 * panel, hy + tTop - th, z, 10));
  } else {
    deckPanel('liftDeck', hx + 0.05, hx - D, th, 0.035, true);
  }
  // Bisagras a los brazos y orejas de los cilindros de inclinación.
  asm.into('liftDeck');
  for (const s of [1, -1]) {
    for (const dz of [-0.06, 0.06]) asm.add('galvanized', rbox(0.2, 0.13, 0.016, hx + 0.02, hy - 0.02, s * ARM_Z + dz, 0.004));
    asm.add('galvanized', cyl(0.022, 0.16, 'z', hx, hy, s * ARM_Z, 12));
    const t = tiltEnd(hinge0, 0);
    for (const dz of [-0.04, 0.04]) asm.add('galvanized', rbox(0.12, 0.1, 0.014, t.x - 0.02, t.y + 0.01, s * TILT_CYL_Z + dz, 0.004));
    asm.add('galvanized', cyl(0.018, 0.11, 'z', t.x, t.y, s * TILT_CYL_Z, 10));
  }
  // Luces de advertencia intermitentes en la punta (a los costados y hacia atrás).
  asm.into(tipPanel);
  const tipX = hx - D;
  const tipTop = hy + tTop;
  for (const s of [1, -1]) {
    asm.add('aluBrushed', rbox(0.13, 0.034, 0.02, tipX + 0.1, tipTop - 0.022, s * (Wd / 2 + 0.004), 0.005));
    asm.add('lensWarn', rbox(0.1, 0.022, 0.008, tipX + 0.1, tipTop - 0.022, s * (Wd / 2 + 0.016), 0.004));
    asm.add('lensWarn', rbox(0.008, 0.016, 0.09, tipX - 0.003, tipTop - 0.016, s * (Wd / 2 - 0.09), 0.003));
  }
  // Topes rebatibles (para que no rueden los carros): dos chapas en la punta.
  asm.node('liftStops', tipPanel, [tipX + 0.03, tipTop + 0.006, 0]);
  asm.into('liftStops');
  for (const s of [1, -1]) {
    asm.add('yellowPaint', rbox(0.13, 0.014, 0.66, tipX + 0.03 + 0.068, tipTop + 0.013, s * 0.52, 0.004));
    asm.add('galvanized', box(0.11, 0.004, 0.08, tipX + 0.1, tipTop + 0.021, s * 0.3), box(0.11, 0.004, 0.08, tipX + 0.1, tipTop + 0.021, s * 0.74));
    asm.add('galvanized', cyl(0.011, 0.66, 'z', tipX + 0.03, tipTop + 0.006, s * 0.52, 10));
  }
  asm.into('sprung');

  // --- Operario, transpallet y carga (pallet con dos tambores de 200 l) ------------------------
  const cx0 = cargoX0;
  const cy0 = fy;
  asm.node('liftCargo', 'sprung', [cx0, cy0, 0]);
  asm.into('liftCargo');
  // Pallet de 1200 × 800.
  const py = cy0 + 0.144;
  for (let i = 0; i < 5; i++) asm.add('wood', boxUV(box(1.2, 0.022, 0.1, cx0, py - 0.011, -0.35 + i * 0.175), 0.6));
  for (const z of [-0.35, 0, 0.35]) {
    asm.add('wood', boxUV(box(1.2, 0.022, 0.1, cx0, cy0 + 0.1, z), 0.6));
    for (const dx of [-0.53, 0, 0.53]) asm.add('wood', boxUV(box(0.145, 0.078, 0.1, cx0 + dx, cy0 + 0.05, z), 0.6));
    asm.add('wood', boxUV(box(1.2, 0.022, 0.1, cx0, cy0 + 0.011, z), 0.6));
  }
  // Tambores con aros de rodadura y tapa con tapones.
  for (const dx of [-0.3, 0.3]) {
    const r = 0.285;
    const h = 0.88;
    const prof: P2[] = [
      [0, 0],
      [r - 0.01, 0],
      [r, 0.012],
      [r, h * 0.31],
      [r + 0.012, h * 0.33],
      [r, h * 0.35],
      [r, h * 0.65],
      [r + 0.012, h * 0.67],
      [r, h * 0.69],
      [r, h - 0.012],
      [r + 0.006, h - 0.004],
      [r - 0.012, h],
      [r - 0.012, h - 0.008],
      [0, h - 0.008],
    ];
    asm.add('redPaint', lathe(prof, 'y', cx0 + dx, py, 0, 22));
    asm.add('galvanized', cyl(0.028, 0.012, 'y', cx0 + dx + 0.16, py + h - 0.004, 0.08, 10), cyl(0.02, 0.012, 'y', cx0 + dx - 0.17, py + h - 0.004, -0.06, 10));
  }
  // Fleje.
  asm.add('galvanized', box(0.006, 0.02, 0.6, cx0 - 0.588, py + 0.55, 0), box(0.006, 0.02, 0.6, cx0 + 0.588, py + 0.55, 0));
  // Transpallet: horquillas bajo el pallet, bomba, ruedas y lanza.
  const jx = cx0 - 0.6;
  for (const s of [1, -1]) {
    asm.add('yellowPaint', rbox(1.15, 0.07, 0.16, cx0 + 0.02, cy0 + 0.04, s * 0.27, 0.006));
    asm.add('rubber', cyl(0.04, 0.07, 'z', cx0 + 0.52, cy0 + 0.04, s * 0.27, 12));
  }
  asm.add('yellowPaint', rbox(0.2, 0.16, 0.7, jx - 0.06, cy0 + 0.1, 0, 0.01));
  asm.add('yellowPaint', cyl(0.06, 0.32, 'y', jx - 0.12, cy0 + 0.33, 0, 14));
  asm.add('galvanized', cyl(0.03, 0.1, 'y', jx - 0.12, cy0 + 0.53, 0, 12));
  for (const s of [1, -1]) asm.add('rubber', cyl(0.09, 0.05, 'z', jx - 0.12, cy0 + 0.09, s * 0.07, 16));
  const handX = jx - 0.62;
  const handY = cy0 + 1.0;
  asm.add('yellowPaint', rod({ x: jx - 0.12, y: cy0 + 0.55, z: 0 }, { x: handX + 0.06, y: handY - 0.02, z: 0 }, 0.016, 10));
  asm.add('plastic', pipe([[handX + 0.06, handY - 0.02, -0.12], [handX, handY + 0.02, -0.12], [handX, handY + 0.02, 0.12], [handX + 0.06, handY - 0.02, 0.12]], 0.016, 8));
  // Operario: pantalón y botines (piernas aparte para caminar), torso con chaleco reflectivo, casco.
  const ox = handX - 0.42;
  const hipY = cy0 + 0.9;
  for (const s of [1, -1]) {
    const name = s > 0 ? 'liftLegR' : 'liftLegL';
    asm.node(name, 'liftCargo', [ox, hipY, s * 0.1]);
    asm.into(name);
    asm.add('plastic', cyl(0.07, 0.48, 'y', ox, hipY - 0.24, s * 0.1, 12, 0.075), cyl(0.06, 0.4, 'y', ox, hipY - 0.66, s * 0.1, 12, 0.068));
    asm.add('rubber', rbox(0.27, 0.11, 0.11, ox + 0.05, cy0 + 0.055, s * 0.1, 0.03));
  }
  asm.into('liftCargo');
  const sh = cy0 + 1.42;
  asm.add('plastic', rbox(0.24, 0.24, 0.34, ox, hipY + 0.05, 0, 0.06));
  asm.add('yellowPaint', rbox(0.26, 0.48, 0.4, ox, hipY + 0.32, 0, 0.08));
  for (const y of [hipY + 0.17, hipY + 0.33]) asm.add('galvanized', box(0.268, 0.04, 0.404, ox, y, 0));
  asm.add('skin', cyl(0.045, 0.08, 'y', ox, sh + 0.05, 0, 10), sphere('skin', 0.095, ox + 0.01, sh + 0.19, 0, 14, 10, 1.15));
  asm.add('whitePlastic', sphere('whitePlastic', 0.112, ox + 0.005, sh + 0.235, 0, 16, 8, 0.85), cyl(0.13, 0.012, 'y', ox + 0.02, sh + 0.215, 0, 18));
  for (const s of [1, -1]) {
    const shoulder = { x: ox + 0.02, y: sh - 0.02, z: s * 0.2 };
    const elbow = { x: ox + 0.22, y: sh - 0.26, z: s * 0.19 };
    const hand = { x: handX + 0.01, y: handY + 0.02, z: s * 0.12 };
    asm.add('yellowPaint', sphere('yellowPaint', 0.065, shoulder.x, shoulder.y, shoulder.z, 10, 8));
    asm.add('plastic', rod(shoulder, elbow, 0.048, 10), rod(elbow, hand, 0.042, 10));
    asm.add('plastic', sphere('plastic', 0.05, hand.x, hand.y, hand.z, 10, 6));
  }
  if (remoto) {
    // Control remoto en el bolsillo del chaleco.
    asm.add('plastic', rbox(0.04, 0.12, 0.06, ox + 0.135, hipY + 0.28, 0.12, 0.01));
    asm.add('plastic', cyl(0.004, 0.07, 'y', ox + 0.135, hipY + 0.37, 0.14, 6));
  }
  asm.into('sprung');

  ctx.anchors.elevadora = [hx - D / 2, fy - 0.2, 0];

  // --- Animación ---------------------------------------------------------------------------------
  const warn = mats.lensWarn as THREE.MeshPhysicalMaterial;
  let lastA = -1;
  ctx.updaters.push((a: AnimState, nodes) => {
    const t = a.accion * T;
    const p = poseAt(t);
    const slideNode = nodes.liftSlide;
    if (slideNode) slideNode.position.x = p.slide;
    const arm = nodes.liftArm;
    if (arm) arm.rotation.z = p.theta - theta0;
    const deck = nodes.liftDeck;
    if (deck) {
      deck.position.set(p.hinge.x, p.hinge.y, 0);
      deck.rotation.z = p.tilt;
    }
    if (nodes.liftDeckB) nodes.liftDeckB.rotation.z = -Math.PI * p.foldB;
    if (nodes.liftDeckC) nodes.liftDeckC.rotation.z = Math.PI * p.foldC;
    if (nodes.liftStops) nodes.liftStops.rotation.z = (Math.PI / 2) * p.stops;
    liftCyl.set(liftBase, liftEnd(p.theta));
    tiltCyl.set(tiltBase(p.theta), tiltEnd(p.hinge, p.tilt));
    for (const [name, c] of Object.entries(cylState)) {
      const n = nodes[name];
      const r = nodes[`${name}Rod`];
      if (!n || !r) continue;
      const len = dist(c.b, c.e);
      n.position.set(c.b.x, c.b.y, 0);
      n.rotation.z = Math.atan2(c.e.y - c.b.y, c.e.x - c.b.x) - c.ang0;
      r.position.set(c.dir.x * (len - c.len0), c.dir.y * (len - c.len0), 0);
    }
    const cargo = nodes.liftCargo;
    if (cargo) {
      cargo.visible = a.accion > 0;
      cargo.position.set(cx0 + p.cargo.dx, p.cargo.y, 0);
      cargo.rotation.z = p.cargo.rot;
      // Pasos cortos (camina para atrás tirando del transpallet).
      const moving = (a.accion > starts.loadOn[0] / T && a.accion < (starts.loadOn[0] + starts.loadOn[1]) / T) || (a.accion > starts.loadOff[0] / T && a.accion < (starts.loadOff[0] + starts.loadOff[1]) / T);
      const swing = moving ? Math.sin((p.cargo.walk / 0.62) * Math.PI) * 0.38 : 0;
      if (nodes.liftLegR) nodes.liftLegR.rotation.z = swing;
      if (nodes.liftLegL) nodes.liftLegL.rotation.z = -swing;
    }
    // Luces: titilan mientras la plataforma se mueve fuera de su lugar; quietas, quedan encendidas si está abierta.
    const deployed = a.accion > (retr ? starts.slide[0] / T : starts.tilt[0] / T) + 1e-4;
    const movingA = Math.abs(a.accion - lastA) > 1e-7 && a.accion > 0 && a.accion < 1;
    lastA = a.accion;
    warn.emissiveIntensity = !deployed ? 0.05 : movingA ? (a.time % 0.8 < 0.4 ? 4.2 : 0.06) : 2.6;
  });

  return { seconds: T, bodyEnd: tBody / T };
}
