/**
 * Texturas del lote (trigo / soja) generadas por código, sin archivos externos.
 *
 * Se dibujan dos veces con la misma semilla: una en color (sobre un fondo del tono medio, para que los
 * mipmaps no se oscurezcan en los bordes) y otra en blanco sobre negro como alfa; se combinan en un
 * DataTexture RGBA con mipmaps. Sin `document` (pruebas en node) devuelven una textura 1×1.
 *
 * - `cardAtlas`: 4 variantes de tarjeta vertical (tallos + espigas con barbas / plantas de soja con vainas),
 *   lado a lado; v = 0 abajo (base de la planta), v = 1 arriba.
 * - `canopyTop`: el cultivo visto desde arriba (espigas / vainas sobre fondo en sombra), mosaico de 1 m.
 * - `strawTex`: paja y granza desparramadas sobre el suelo (con alfa), mosaico de 2 m.
 */
import * as THREE from 'three';

export type CropType = 'wheat' | 'soy';

type Ctx = CanvasRenderingContext2D;
type Mode = 'color' | 'alpha';
type Painter = (ctx: Ctx, mode: Mode, rnd: () => number) => void;

const hasDom = () => typeof document !== 'undefined' && typeof document.createElement === 'function';

function rng(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function placeholder(): THREE.DataTexture {
  const t = new THREE.DataTexture(new Uint8Array([200, 170, 100, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
}

/** Pinta color y alfa con la misma secuencia aleatoria y los junta (alfa = luminancia del segundo). */
function paint(w: number, h: number, bg: string, seed: number, draw: Painter, opaque = false): THREE.DataTexture {
  const make = () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c.getContext('2d', { willReadFrequently: true }) as Ctx;
  };
  const cc = make();
  cc.fillStyle = bg;
  cc.fillRect(0, 0, w, h);
  draw(cc, 'color', rng(seed));
  const col = cc.getImageData(0, 0, w, h).data;
  let alpha: Uint8ClampedArray | null = null;
  if (!opaque) {
    const ac = make();
    ac.fillStyle = '#000';
    ac.fillRect(0, 0, w, h);
    draw(ac, 'alpha', rng(seed));
    alpha = ac.getImageData(0, 0, w, h).data;
  }
  const out = new Uint8Array(w * h * 4);
  // fila 0 del canvas = arriba; en la textura v = 0 es abajo
  for (let y = 0; y < h; y++) {
    const src = y * w * 4;
    const dst = (h - 1 - y) * w * 4;
    for (let x = 0; x < w * 4; x += 4) {
      out[dst + x] = col[src + x];
      out[dst + x + 1] = col[src + x + 1];
      out[dst + x + 2] = col[src + x + 2];
      out[dst + x + 3] = alpha ? alpha[src + x] : 255;
    }
  }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

const pick = <T,>(rnd: () => number, a: T[]) => a[Math.floor(rnd() * a.length) % a.length];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** color o blanco (alfa), consumiendo siempre lo mismo del generador */
const C = (mode: Mode, c: string) => (mode === 'alpha' ? '#fff' : c);

/* ------------------------------ trigo ------------------------------ */

const STEM = ['#c99f4c', '#d2aa58', '#bd9445', '#d6b262', '#c49a45'];
const EAR_D = ['#a17a33', '#94702c', '#a8823a'];
const EAR_L = ['#d9b25a', '#e2bd66', '#d3a94f', '#e6c574'];
const AWN = ['#e0c07a', '#d6b268', '#e8cf90'];
const LEAF = ['#c2a873', '#b59c6b', '#cdb683', '#a99068'];

/** Espiga con espiguillas alternadas y barbas; (x, y) base de la espiga, (dx, dy) dirección unitaria. */
function ear(ctx: Ctx, mode: Mode, rnd: () => number, x: number, y: number, dx: number, dy: number, len: number, wid: number) {
  const px = -dy;
  const py = dx;
  const n = Math.round(len / 6.2);
  const dark = C(mode, pick(rnd, EAR_D));
  const light = C(mode, pick(rnd, EAR_L));
  const awn = C(mode, pick(rnd, AWN));
  const awnLen = len * lerp(0.75, 1.05, rnd());
  // barbas primero (quedan detrás de las espiguillas)
  ctx.lineCap = 'round';
  ctx.strokeStyle = awn;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const s = i % 2 ? 1 : -1;
    const cx = x + dx * len * t + px * s * wid * 0.3;
    const cy = y + dy * len * t + py * s * wid * 0.3;
    const ang = s * lerp(0.12, 0.32, rnd()) + (rnd() - 0.5) * 0.08;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const ax = dx * ca - dy * sa;
    const ay = dx * sa + dy * ca;
    const L = awnLen * lerp(0.6, 1, t) * lerp(0.85, 1.1, rnd());
    ctx.lineWidth = mode === 'alpha' ? 1.3 : 1.1;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + ax * L * 0.5 + px * s * 2, cy + ay * L * 0.5 + py * s * 2, cx + ax * L, cy + ay * L);
    ctx.stroke();
  }
  // raquis
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx * len, y + dy * len);
  ctx.stroke();
  // espiguillas: elipse oscura (contorno/sombra) + clara corrida hacia la luz
  const rot = Math.atan2(dy, dx);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const s = i % 2 ? 1 : -1;
    const taper = 1 - Math.pow(Math.abs(t - 0.45) * 1.6, 2) * 0.45;
    const cx = x + dx * len * t + px * s * wid * 0.22;
    const cy = y + dy * len * t + py * s * wid * 0.22;
    const rx = wid * 0.33 * taper;
    const ry = len / n * 0.95;
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.ellipse(cx, cy, ry * 1.08, rx * 1.12, rot + s * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.ellipse(cx - px * s * 0.6 - 0.5, cy - py * s * 0.6 - 0.5, ry * 0.85, rx * 0.78, rot + s * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
}

function wheatVariant(ctx: Ctx, mode: Mode, rnd: () => number, x0: number, W: number, H: number) {
  const n = 13;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let k = 0; k < n; k++) {
    const back = k < 5; // las de atrás un poco más bajas y oscuras
    const bx = x0 + lerp(0.07, 0.93, rnd()) * W;
    const top = H * (1 - lerp(back ? 0.78 : 0.82, back ? 0.9 : 0.97, rnd()));
    const lean = (rnd() - 0.5) * 0.16 * W;
    const tx = bx + lean;
    const cx = bx + lean * 0.25 + (rnd() - 0.5) * 10;
    const cy = lerp(H, top, 0.55);
    const earLen = lerp(78, 100, rnd());
    const stemTop = top + earLen * 0.92;
    const stemCol = C(mode, pick(rnd, STEM));
    // hojas secas (1–2), del nudo hacia afuera y abajo
    const nl = 1 + (rnd() < 0.6 ? 1 : 0);
    for (let j = 0; j < nl; j++) {
      const ty = lerp(H * 0.82, H * 0.48, rnd());
      const t = (H - ty) / (H - stemTop);
      const lx = lerp(bx, tx, t);
      const s = rnd() < 0.5 ? -1 : 1;
      const L = lerp(70, 150, rnd());
      const droop = lerp(-0.2, 0.9, rnd());
      ctx.strokeStyle = C(mode, pick(rnd, LEAF));
      ctx.lineWidth = lerp(3.5, 5.5, rnd());
      ctx.beginPath();
      ctx.moveTo(lx, ty);
      ctx.quadraticCurveTo(lx + s * L * 0.5, ty - L * 0.35, lx + s * L * 0.8, ty + L * droop * 0.5);
      ctx.stroke();
    }
    // tallo: dos tramos (más grueso abajo)
    ctx.strokeStyle = stemCol;
    ctx.lineWidth = back ? 2.6 : 3.2;
    ctx.beginPath();
    ctx.moveTo(bx, H + 2);
    ctx.quadraticCurveTo(cx, cy, tx, stemTop);
    ctx.stroke();
    // nudos
    if (mode === 'color') {
      ctx.fillStyle = '#9a7a3e';
      for (const f of [0.22, 0.42, 0.6]) {
        const yy = lerp(H, stemTop, f);
        const xx = lerp(bx, tx, f * f * 0.6 + f * 0.4);
        ctx.fillRect(xx - 2, yy - 1.5, 4, 3);
      }
    }
    // espiga: sigue la dirección del tallo arriba, apenas cabeceando
    let dx = tx - cx;
    let dy = stemTop - cy;
    const l = Math.hypot(dx, dy);
    dx /= l;
    dy /= l;
    const nod = (rnd() - 0.5) * 0.35;
    const ca = Math.cos(nod);
    const sa = Math.sin(nod);
    ear(ctx, mode, rnd, tx, stemTop, dx * ca - dy * sa, dx * sa + dy * ca, earLen, lerp(13, 16, rnd()));
  }
}

/* ------------------------------ soja ------------------------------ */

const SOY_STEM = ['#5d4a36', '#665240', '#54432f'];
const POD_D = ['#4f4031', '#5a4936', '#463829'];
const POD = ['#8a7559', '#7c6850', '#938063', '#6f5d47', '#9c8a6d'];

function pod(ctx: Ctx, mode: Mode, rnd: () => number, x: number, y: number, ang: number, len: number) {
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const w = len * 0.25;
  const dark = C(mode, pick(rnd, POD_D));
  const col = C(mode, pick(rnd, POD));
  const seeds = 2 + (rnd() < 0.6 ? 1 : 0);
  ctx.fillStyle = dark;
  for (let i = 0; i < seeds; i++) {
    const t = (i + 0.5) / seeds;
    ctx.beginPath();
    ctx.ellipse(x + dx * len * t, y + dy * len * t, len / seeds * 0.62, w * 0.62, ang, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = col;
  for (let i = 0; i < seeds; i++) {
    const t = (i + 0.5) / seeds;
    ctx.beginPath();
    ctx.ellipse(x + dx * len * t - 0.6, y + dy * len * t - 0.8, len / seeds * 0.5, w * 0.46, ang, 0, Math.PI * 2);
    ctx.fill();
  }
  // pelusa clara en el borde
  if (mode === 'color') {
    ctx.strokeStyle = 'rgba(205,190,160,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - dy * w * 0.5, y + dx * w * 0.5 - 1);
    ctx.lineTo(x + dx * len - dy * w * 0.5, y + dy * len + dx * w * 0.5 - 1);
    ctx.stroke();
  }
}

function soyVariant(ctx: Ctx, mode: Mode, rnd: () => number, x0: number, W: number, H: number) {
  const n = 4;
  ctx.lineCap = 'round';
  for (let k = 0; k < n; k++) {
    const bx = x0 + lerp(0.15, 0.85, rnd()) * W;
    const top = H * (1 - lerp(0.78, 0.95, rnd()));
    const tx = bx + (rnd() - 0.5) * 0.2 * W;
    const stem = C(mode, pick(rnd, SOY_STEM));
    const pts: [number, number, number][] = []; // nudos con vainas: x, y, dirección
    // ramas
    const nb = 2 + Math.floor(rnd() * 3);
    for (let b = 0; b < nb; b++) {
      const f = lerp(0.15, 0.5, rnd());
      const sx = lerp(bx, tx, f);
      const sy = lerp(H, top, f);
      const s = rnd() < 0.5 ? -1 : 1;
      const ex = sx + s * lerp(50, 120, rnd());
      const ey = sy - lerp(110, 260, rnd());
      ctx.strokeStyle = stem;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + s * 30, sy - 40, ex, ey);
      ctx.stroke();
      for (let q = 1; q <= 3; q++) pts.push([lerp(sx, ex, q / 3.3), lerp(sy, ey, q / 3.3), s]);
    }
    ctx.strokeStyle = stem;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(bx, H + 2);
    ctx.quadraticCurveTo(lerp(bx, tx, 0.4), lerp(H, top, 0.5), tx, top);
    ctx.stroke();
    for (let f = 0.14; f < 1; f += lerp(0.07, 0.1, rnd())) pts.push([lerp(bx, tx, f), lerp(H, top, f), rnd() < 0.5 ? -1 : 1]);
    // pecíolos secos (restos de hojas)
    for (let q = 0; q < 4; q++) {
      const f = lerp(0.3, 0.9, rnd());
      const s = rnd() < 0.5 ? -1 : 1;
      const sx = lerp(bx, tx, f);
      const sy = lerp(H, top, f);
      ctx.strokeStyle = C(mode, '#4a3a2a');
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + s * lerp(25, 55, rnd()), sy - lerp(10, 50, rnd()));
      ctx.stroke();
    }
    // vainas: 2–4 por nudo
    for (const [px, py, s] of pts) {
      const m = 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < m; i++) {
        const ang = -Math.PI / 2 + s * lerp(0.3, 1.4, rnd()) + (rnd() - 0.5) * 0.9 + (rnd() < 0.3 ? Math.PI : 0);
        pod(ctx, mode, rnd, px + (rnd() - 0.5) * 6, py + (rnd() - 0.5) * 6, ang, lerp(36, 50, rnd()));
      }
    }
  }
}

/* ------------------------------ atlas ------------------------------ */

export const ATLAS_VARIANTS = 4;

/** Atlas de tarjetas verticales: 4 variantes de `vw`×`vh` px. */
export function cardAtlas(crop: CropType, scale = 1): THREE.DataTexture {
  if (!hasDom()) return placeholder();
  const vw = Math.round(512 * scale);
  const vh = Math.round(1024 * scale);
  const W = vw * ATLAS_VARIANTS;
  return paint(W, vh, crop === 'wheat' ? '#b8964f' : '#5e4c38', crop === 'wheat' ? 11 : 23, (ctx, mode, rnd) => {
    ctx.save();
    ctx.scale(scale, scale);
    for (let v = 0; v < ATLAS_VARIANTS; v++) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(v * 512 + 4, 0, 504, 1024);
      ctx.clip();
      if (crop === 'wheat') wheatVariant(ctx, mode, rnd, v * 512, 512, 1024);
      else soyVariant(ctx, mode, rnd, v * 512, 512, 1024);
      ctx.restore();
    }
    ctx.restore();
  });
}

/** Repite el dibujo en los bordes para que el mosaico no tenga costura. */
function wrapDraw(S: number, x: number, y: number, r: number, fn: (x: number, y: number) => void) {
  for (const ox of [-S, 0, S])
    for (const oy of [-S, 0, S]) {
      const xx = x + ox;
      const yy = y + oy;
      if (xx < -r || yy < -r || xx > S + r || yy > S + r) continue;
      fn(xx, yy);
    }
}

/** El cultivo visto desde arriba: mosaico de 1 m (`size` px). */
export function canopyTop(crop: CropType, size = 512): THREE.DataTexture {
  if (!hasDom()) return placeholder();
  const S = size;
  const k = S / 512;
  return paint(S, S, crop === 'wheat' ? '#6a5530' : '#3f3326', crop === 'wheat' ? 5 : 6, (ctx, mode, rnd) => {
    ctx.lineCap = 'round';
    if (crop === 'wheat') {
      // tallos y hojas en sombra
      for (let i = 0; i < 500; i++) {
        const x = rnd() * S;
        const y = rnd() * S;
        const a = rnd() * Math.PI * 2;
        const L = (10 + rnd() * 30) * k;
        const col = pick(rnd, ['#8c7140', '#7b6338', '#957a48']);
        wrapDraw(S, x, y, L, (xx, yy) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2 * k;
          ctx.beginPath();
          ctx.moveTo(xx, yy);
          ctx.lineTo(xx + Math.cos(a) * L, yy + Math.sin(a) * L);
          ctx.stroke();
        });
      }
      // espigas (≈ 450/m²) con barbas
      for (let i = 0; i < 450; i++) {
        const x = rnd() * S;
        const y = rnd() * S;
        const a = rnd() * Math.PI * 2;
        const L = (30 + rnd() * 14) * k;
        const w = (5 + rnd() * 2.5) * k;
        const lit = pick(rnd, EAR_L);
        const dk = pick(rnd, EAR_D);
        const aw = pick(rnd, AWN);
        wrapDraw(S, x, y, L * 2, (xx, yy) => {
          const dx = Math.cos(a);
          const dy = Math.sin(a);
          ctx.strokeStyle = aw;
          ctx.lineWidth = 0.9 * k;
          for (let j = 0; j < 6; j++) {
            const t = j / 5;
            const s = j % 2 ? 1 : -1;
            const b = a + s * 0.25;
            ctx.beginPath();
            ctx.moveTo(xx + dx * L * t, yy + dy * L * t);
            ctx.lineTo(xx + dx * L * t + Math.cos(b) * L * 0.8, yy + dy * L * t + Math.sin(b) * L * 0.8);
            ctx.stroke();
          }
          ctx.fillStyle = 'rgba(40,30,15,0.45)';
          ctx.beginPath();
          ctx.ellipse(xx + dx * L * 0.5 + 2 * k, yy + dy * L * 0.5 + 3 * k, L * 0.55, w * 0.7, a, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = dk;
          ctx.beginPath();
          ctx.ellipse(xx + dx * L * 0.5, yy + dy * L * 0.5, L * 0.52, w * 0.6, a, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = lit;
          ctx.beginPath();
          ctx.ellipse(xx + dx * L * 0.5 - k, yy + dy * L * 0.5 - k, L * 0.45, w * 0.42, a, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    } else {
      for (let i = 0; i < 260; i++) {
        const x = rnd() * S;
        const y = rnd() * S;
        const a = rnd() * Math.PI * 2;
        const L = (20 + rnd() * 50) * k;
        wrapDraw(S, x, y, L, (xx, yy) => {
          ctx.strokeStyle = pick(rnd, SOY_STEM);
          ctx.lineWidth = 2.5 * k;
          ctx.beginPath();
          ctx.moveTo(xx, yy);
          ctx.lineTo(xx + Math.cos(a) * L, yy + Math.sin(a) * L);
          ctx.stroke();
        });
      }
      for (let i = 0; i < 700; i++) {
        const x = rnd() * S;
        const y = rnd() * S;
        const a = rnd() * Math.PI * 2;
        const L = (17 + rnd() * 7) * k;
        wrapDraw(S, x, y, L, (xx, yy) => pod(ctx, mode, rnd, xx, yy, a, L));
      }
    }
  }, true);
}

/** Paja y granza sobre el suelo (con alfa): mosaico de 2 m (`size` px). */
export function strawTex(crop: CropType, size = 1024): THREE.DataTexture {
  if (!hasDom()) return placeholder();
  const S = size;
  const k = S / 1024;
  const pal = crop === 'wheat' ? ['#dccb9e', '#cbb486', '#e8dcb8', '#b8a074', '#d4bf8e', '#c2ab7c'] : ['#8f7e66', '#a39379', '#7a6a55', '#b2a387', '#6b5c49'];
  return paint(S, S, crop === 'wheat' ? '#c8b386' : '#8a7a62', crop === 'wheat' ? 31 : 37, (ctx, mode, rnd) => {
    ctx.lineCap = 'round';
    const n = Math.round(2600 * k * k);
    for (let i = 0; i < n; i++) {
      const x = rnd() * S;
      const y = rnd() * S;
      const a = rnd() * Math.PI * 2;
      const L = (14 + rnd() * rnd() * 110) * k;
      const w = (1.6 + rnd() * 2.6) * k;
      const col = C(mode, pick(rnd, pal));
      const bend = (rnd() - 0.5) * L * 0.2;
      const dx = Math.cos(a) * L;
      const dy = Math.sin(a) * L;
      wrapDraw(S, x, y, L, (xx, yy) => {
        const cx = xx + dx / 2 - (dy / L) * bend;
        const cy = yy + dy / 2 + (dx / L) * bend;
        if (mode === 'color') {
          ctx.strokeStyle = 'rgba(60,45,25,0.5)';
          ctx.lineWidth = w + 1.2 * k;
          ctx.beginPath();
          ctx.moveTo(xx + k, yy + 1.4 * k);
          ctx.quadraticCurveTo(cx + k, cy + 1.4 * k, xx + dx + k, yy + dy + 1.4 * k);
          ctx.stroke();
        }
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(xx, yy);
        ctx.quadraticCurveTo(cx, cy, xx + dx, yy + dy);
        ctx.stroke();
      });
    }
    // granza: motas chicas
    const m = Math.round(5000 * k * k);
    for (let i = 0; i < m; i++) {
      const x = rnd() * S;
      const y = rnd() * S;
      ctx.fillStyle = C(mode, pick(rnd, pal));
      ctx.fillRect(x, y, (1 + rnd() * 2.5) * k, (1 + rnd() * 1.5) * k);
    }
  });
}
