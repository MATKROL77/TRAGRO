/**
 * Rampas traseras para máquinas (plataforma): dos rampas de aluminio plegables en dos tramos,
 * paradas en la cola cuando no se usan (cierran la parte trasera en lugar de la baranda).
 *
 * "Ver en acción": las rampas se inclinan hacia atrás, se despliega el segundo tramo, apoyan la
 * punta en el piso y una mini excavadora de demostración sube a la plataforma por las rampas;
 * después las rampas vuelven a pararse. "Volver a cerrar" hace todo al revés (la máquina baja).
 */
import * as THREE from 'three';
import type { BuildCtx } from '../build';
import { stage } from '../build';
import { bar, box, cyl, geoMode, pipe, rbox, rod, stubGeometry } from '../kit/geo';
import type { LiftAction } from './elevadora';

/** Tramo de rampa (m), ancho, espesor y centro de cada rampa. */
const SEG = 1.7;
const RW = 0.45;
const RT = 0.08;
const RZ = 0.55;
/** Medio largo de la oruga de la máquina (apoyo en el piso). */
const TRACK_HALF = 0.72;
/** Velocidad de la máquina (m/s): marcha lenta de una mini excavadora subiendo rampas. */
const DRIVE_MS = 0.5;

/** Avance normalizado con aceleración y frenado suaves (perfil trapezoidal de velocidad). */
function travel(k: number): number {
  const a = 0.12;
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  if (k < a) return (k * k) / (2 * a * (1 - a));
  if (k > 1 - a) return 1 - ((1 - k) * (1 - k)) / (2 * a * (1 - a));
  return (k - a / 2) / (1 - a);
}

function plain(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return geoMode.stub ? stubGeometry() : new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

interface P {
  x: number;
  y: number;
}

export function buildRamps(ctx: BuildCtx): LiftAction {
  const { asm, L } = ctx;
  const fy = L.floorY;
  const x0 = L.rearX;

  // Pendiente: la punta (cara inferior) apoya en el piso.
  let alpha = Math.asin(Math.min(0.9, fy / (2 * SEG)));
  for (let i = 0; i < 4; i++) alpha = Math.asin(Math.min(0.9, (fy - RT * Math.cos(alpha)) / (2 * SEG)));

  // --- Rampas ----------------------------------------------------------------------------------
  for (const s of [1, -1]) {
    const zc = s * RZ;
    const tag = s === 1 ? 'R' : 'L';
    // Bisagras fijas en el borde trasero del piso.
    asm.into('sprung');
    for (const dz of [-RW / 2 + 0.06, RW / 2 - 0.06]) asm.add('galvanized', cyl(0.022, 0.08, 'z', x0 - 0.012, fy - 0.01, zc + dz, 12), rbox(0.08, 0.06, 0.07, x0 + 0.03, fy - 0.035, zc + dz, 0.006));
    // Tramo inferior: parado detrás de la cola; la cara de rodadura mira al piso de la plataforma.
    const nA = `ramp${tag}A`;
    asm.node(nA, 'sprung', [x0, fy, zc]);
    asm.into(nA);
    segment(ctx, x0 - RT, x0, fy, zc, 1);
    // Tramo superior: plegado sobre el inferior (del lado del piso), con la punta para apoyar.
    const nB = `ramp${tag}B`;
    asm.node(nB, nA, [x0, fy + SEG, zc]);
    asm.into(nB);
    segment(ctx, x0, x0 + RT, fy, zc, -1);
    // Punta biselada (queda abajo en el tramo plegado).
    asm.add('aluBrushed', box(RT * 0.5, 0.12, RW - 0.02, x0 + RT * 0.75, fy + 0.06, zc));
    // Traba de transporte: pasador con cadena al tramo inferior.
    asm.into(nA);
    asm.add('galvanized', cyl(0.012, 0.12, 'z', x0 - RT / 2, fy + SEG - 0.22, zc + s * (RW / 2 + 0.04), 8));
    asm.add('galvanized', pipe([[x0 - RT / 2, fy + SEG - 0.22, zc + s * (RW / 2 + 0.09)], [x0 - RT / 2 - 0.03, fy + SEG - 0.35, zc + s * (RW / 2 + 0.03)], [x0 - RT / 2, fy + SEG - 0.48, zc + s * (RW / 2)]], 0.005, 5, true));
  }
  asm.into('sprung');
  ctx.anchors.rampas = [x0 - 0.1, fy + 0.9, RZ + 0.4];

  // --- Mini excavadora de demostración -----------------------------------------------------------
  const tipX = x0 - 2 * SEG * Math.cos(alpha);
  const path: P[] = [
    { x: tipX - 2.2, y: 0 },
    { x: tipX, y: RT * Math.cos(alpha) },
    { x: x0, y: fy },
    { x: x0 + 1.75, y: fy },
  ];
  const segLen = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y));
  const total = segLen.reduce((a, b) => a + b, 0);
  const at = (d: number): P => {
    // Fuera del recorrido se prolonga el primer y el último tramo.
    if (d <= 0) {
      const [a, b] = [path[0], path[1]];
      const k = d / segLen[0];
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    }
    let acc = 0;
    for (let i = 0; i < segLen.length; i++) {
      if (d <= acc + segLen[i] || i === segLen.length - 1) {
        const k = (d - acc) / segLen[i];
        return { x: path[i].x + (path[i + 1].x - path[i].x) * k, y: path[i].y + (path[i + 1].y - path[i].y) * k };
      }
      acc += segLen[i];
    }
    return path[path.length - 1];
  };
  /** Pose de la máquina (centro inferior de las orugas y cabeceo) a `d` metros del arranque. */
  const pose = (d: number): { x: number; y: number; pitch: number } => {
    const r = at(d - TRACK_HALF);
    const f = at(d + TRACK_HALF);
    const pitch = Math.atan2(f.y - r.y, f.x - r.x);
    const c = { x: (r.x + f.x) / 2, y: (r.y + f.y) / 2 };
    // La oruga se apoya en el quiebre (cresta del borde del piso): no lo atraviesa.
    let lift = 0;
    for (const v of path) {
      if (v.x <= r.x || v.x >= f.x) continue;
      const lineY = r.y + ((v.x - r.x) / (f.x - r.x)) * (f.y - r.y);
      lift = Math.max(lift, v.y - lineY);
    }
    return { x: c.x, y: c.y + lift, pitch };
  };
  const mx = path[0].x;
  asm.node('rampMachine', 'sprung', [mx, 0, 0]);
  asm.into('rampMachine');
  buildMiniExcavator(ctx, mx);
  asm.into('sprung');

  // --- Tiempos -----------------------------------------------------------------------------------
  const tTilt = 3.0;
  const tUnfold = 2.6;
  const tLower = 2.2;
  const tDrive = total / DRIVE_MS;
  const parts = [0.4, tTilt, tUnfold, tLower, 0.6, tDrive, 0.8, tLower, tUnfold, tTilt, 0.3];
  const T = parts.reduce((a, b) => a + b, 0);
  const cum: number[] = [];
  parts.reduce((a, b, i) => ((cum[i] = a), a + b), 0);
  const f = (i: number): [number, number] => [cum[i] / T, (cum[i] + parts[i]) / T];

  ctx.updaters.push((a, nodes) => {
    const p = a.accion;
    // Bajar: inclinar, desplegar y apoyar la punta; subir: lo mismo al revés.
    const down = [stage(p, ...f(1)), stage(p, ...f(2)), stage(p, ...f(3))];
    const up = [stage(p, ...f(7)), stage(p, ...f(8)), stage(p, ...f(9))];
    const tilt = (down[0] - up[2]) * (Math.PI / 2) + (down[2] - up[0]) * alpha;
    const unfold = (down[1] - up[1]) * Math.PI;
    for (const tag of ['R', 'L']) {
      const nA = nodes[`ramp${tag}A`];
      const nB = nodes[`ramp${tag}B`];
      if (nA) nA.rotation.z = tilt;
      if (nB) nB.rotation.z = unfold;
    }
    const m = nodes.rampMachine;
    if (m) {
      m.visible = p > 0;
      const [d0, d1] = f(5);
      const k = (p - d0) / (d1 - d0);
      // Arranca y frena suave; en el medio, velocidad constante.
      const e = travel(k);
      const q = pose(e * total);
      m.position.set(q.x, q.y, 0);
      m.rotation.z = q.pitch;
    }
  });

  return { seconds: T, bodyEnd: 0 };
}

/** Un tramo de rampa parado: largueros, peldaños antideslizantes y travesaños. `face` = lado de rodadura (+1: +X). */
function segment(ctx: BuildCtx, xa: number, xb: number, fy: number, zc: number, face: 1 | -1): void {
  const { asm } = ctx;
  const xm = (xa + xb) / 2;
  const xf = face === 1 ? xb : xa;
  const y0 = fy;
  const y1 = fy + SEG;
  const ym = (y0 + y1) / 2;
  // Largueros laterales (perfil C de aluminio) con borde de contención.
  for (const e of [-1, 1]) {
    asm.add('aluBrushed', rbox(RT, SEG, 0.04, xm, ym, zc + e * (RW / 2 - 0.02), 0.008));
    asm.add('aluBrushed', rbox(0.02, SEG - 0.04, 0.03, xf + face * 0.008, ym, zc + e * (RW / 2 - 0.015), 0.006));
  }
  // Peldaños dentados cada 9 cm y dos travesaños por debajo.
  for (let y = y0 + 0.06; y < y1 - 0.04; y += 0.09) asm.add('aluBrushed', plain(0.022, 0.05, RW - 0.08, xf - face * 0.011, y, zc));
  for (const y of [y0 + 0.3, y1 - 0.3]) asm.add('aluBrushed', plain(RT - 0.03, 0.06, RW - 0.08, xm - face * 0.01, y, zc));
  // Bisagra intermedia.
  for (const dz of [-RW / 2 + 0.05, RW / 2 - 0.05]) asm.add('galvanized', cyl(0.02, 0.06, 'z', face === 1 ? xb : xa, y1 - 0.02, zc + dz, 10));
}

/** Mini excavadora genérica de 1,7 t (sin marca), en su lugar de arranque: centro inferior de las orugas en (mx, 0, 0). */
function buildMiniExcavator(ctx: BuildCtx, mx: number): void {
  const { asm } = ctx;
  const X = (x: number) => mx + x;
  // --- Tren de orugas ---
  for (const s of [1, -1]) {
    const z = s * RZ;
    asm.add('rubber', rbox(1.5, 0.34, 0.23, X(0), 0.17, z, 0.15));
    // Tacos de la oruga (arriba y en las puntas, lo que se ve).
    for (let i = 0; i < 10; i++) asm.add('rubber', plain(0.05, 0.018, 0.22, X(-0.55 + i * 0.122), 0.346, z));
    asm.add('blackSteel', rbox(1.18, 0.16, 0.1, X(0), 0.18, z - s * 0.16, 0.02));
    asm.add('blackSteel', cyl(0.13, 0.08, 'z', X(-0.6), 0.17, z - s * 0.12, 16), cyl(0.12, 0.08, 'z', X(0.6), 0.17, z - s * 0.12, 16));
    // Motor de traslación (atrás).
    asm.add('blackSteel', cyl(0.09, 0.1, 'z', X(-0.6), 0.17, z - s * 0.2, 14));
    for (const dx of [-0.3, 0, 0.3]) asm.add('blackSteel', cyl(0.035, 0.06, 'z', X(dx), 0.07, z - s * 0.12, 10));
  }
  asm.add('blackSteel', rbox(0.7, 0.2, 0.72, X(0), 0.27, 0, 0.03));
  // Hoja topadora (atrás) con sus brazos y cilindro.
  asm.add('yellowPaint', rbox(0.1, 0.3, 1.36, X(-0.93), 0.2, 0, 0.02));
  asm.add('blackSteel', plain(0.04, 0.03, 1.34, X(-0.95), 0.06, 0));
  for (const z of [-0.36, 0.36]) asm.add('yellowPaint', bar({ x: X(-0.35), y: 0.28, z }, { x: X(-0.9), y: 0.26, z }, 0.08, 0.1));
  asm.add('blackSteel', rod({ x: X(-0.3), y: 0.36, z: 0 }, { x: X(-0.62), y: 0.33, z: 0 }, 0.04, 10));
  asm.add('chrome', rod({ x: X(-0.62), y: 0.33, z: 0 }, { x: X(-0.86), y: 0.3, z: 0 }, 0.022, 8));
  // --- Superestructura ---
  asm.add('blackSteel', cyl(0.42, 0.06, 'y', X(0), 0.4, 0, 28));
  asm.add('yellowPaint', rbox(1.2, 0.5, 1.18, X(-0.1), 0.68, 0, 0.06));
  // Contrapeso redondeado atrás.
  asm.add('yellowPaint', rbox(0.36, 0.56, 1.2, X(-0.64), 0.7, 0, 0.14));
  asm.add('blackSteel', plain(0.3, 0.04, 1.18, X(-0.64), 0.43, 0));
  // Capot del motor con rejillas.
  for (let i = 0; i < 5; i++) asm.add('blackSteel', plain(0.3, 0.012, 0.03, X(-0.45), 0.936, 0.2 + i * 0.07));
  // Piso del operador, asiento, consolas y palancas.
  asm.add('diamond', plain(0.62, 0.02, 0.6, X(0.02), 0.94, -0.28));
  asm.add('plastic', rbox(0.42, 0.1, 0.42, X(-0.25), 1.02, -0.28, 0.03), rbox(0.1, 0.5, 0.42, X(-0.46), 1.3, -0.28, 0.04));
  for (const dz of [-0.28, 0.28]) {
    asm.add('plastic', rbox(0.36, 0.18, 0.12, X(-0.15), 1.04, -0.28 + dz, 0.02));
    asm.add('blackSteel', cyl(0.012, 0.16, 'y', X(-0.06), 1.2, -0.28 + dz, 8));
    asm.add('plastic', cyl(0.025, 0.06, 'y', X(-0.06), 1.3, -0.28 + dz, 10));
  }
  for (const dz of [-0.08, 0.08]) asm.add('blackSteel', rod({ x: X(0.25), y: 0.95, z: -0.28 + dz }, { x: X(0.18), y: 1.35, z: -0.28 + dz }, 0.012, 8));
  // Techo de protección (TOPS) sobre cuatro parantes y baliza.
  for (const px of [-0.62, 0.24]) for (const pz of [-0.6, 0.04]) asm.add('blackSteel', cyl(0.03, 1.22, 'y', X(px), 1.54, pz, 10));
  asm.add('blackSteel', rbox(1.0, 0.06, 0.76, X(-0.19), 2.17, -0.28, 0.02));
  asm.add('lensAmber', cyl(0.06, 0.1, 'y', X(-0.5), 2.25, -0.5, 14));
  asm.add('lensWhite', box(0.04, 0.08, 0.12, X(0.27), 1.95, 0.08));
  // --- Brazo: base giratoria, pluma, balancín, balde y cilindros ---
  const zb = 0.3;
  asm.add('blackSteel', rbox(0.22, 0.28, 0.26, X(0.56), 0.72, zb, 0.02));
  const boomA = { x: X(0.62), y: 0.82, z: zb };
  const boomK = { x: X(1.02), y: 1.72, z: zb };
  const boomT = { x: X(1.42), y: 1.58, z: zb };
  asm.add('yellowPaint', bar(boomA, boomK, 0.14, 0.2), bar(boomK, boomT, 0.13, 0.18));
  const armE = { x: X(1.32), y: 0.86, z: zb };
  asm.add('yellowPaint', bar(boomT, armE, 0.12, 0.15));
  // Balde de 40 cm con dientes.
  asm.add('blackSteel', rbox(0.34, 0.3, 0.38, X(1.38), 0.68, zb, 0.07));
  for (const dz of [-0.13, -0.045, 0.045, 0.13]) asm.add('galvanized', plain(0.07, 0.03, 0.04, X(1.57), 0.56, zb + dz));
  // Cilindros: pluma, balancín y balde (camisa y vástago cromado).
  const cylinder = (a: { x: number; y: number }, b: { x: number; y: number }, z: number, r: number) => {
    const m = { x: a.x + (b.x - a.x) * 0.58, y: a.y + (b.y - a.y) * 0.58 };
    asm.add('blackSteel', rod({ x: a.x, y: a.y, z }, { x: m.x, y: m.y, z }, r, 12));
    asm.add('chrome', rod({ x: m.x, y: m.y, z }, { x: b.x, y: b.y, z }, r * 0.55, 10));
  };
  cylinder({ x: X(0.7), y: 0.66 }, { x: X(0.94), y: 1.42 }, zb, 0.045);
  cylinder({ x: X(0.98), y: 1.86 }, { x: X(1.5), y: 1.72 }, zb, 0.04);
  cylinder({ x: X(1.5), y: 1.45 }, { x: X(1.48), y: 0.95 }, zb, 0.035);
  // Mangueras por la pluma.
  for (const dz of [-0.04, 0.04]) asm.add('rubber', pipe([[X(0.58), 0.95, zb + dz], [X(0.95), 1.86, zb + dz], [X(1.4), 1.72, zb + dz], [X(1.5), 1.5, zb + dz]], 0.012, 6, true));
}
