/** Gráfica del video: cartel de cada paso, cotas, marca y ficha final. Todo en canvas 2D. */
import { brand } from '@/core/catalog';
import type { Caption, FinalCard } from '@/core/videoTexts';

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Zonas del cuadro (fracciones). En vertical se dejan libres las franjas que tapa Instagram. */
export const LAYOUT = {
  horizontal: { shot: { x0: 0.04, y0: 0.06, x1: 0.96, y1: 0.76 }, final: { x0: 0.38, y0: 0.08, x1: 0.98, y1: 0.92 } },
  vertical: { shot: { x0: 0.03, y0: 0.38, x1: 0.97, y1: 0.8 }, final: { x0: 0.03, y0: 0.55, x1: 0.97, y1: 0.82 } },
} as const satisfies Record<string, { shot: Rect; final: Rect }>;

export type VideoFormat = keyof typeof LAYOUT;

export interface Theme {
  text: string;
  display: string;
  mark: HTMLImageElement | null;
}

export async function loadTheme(): Promise<Theme> {
  const cs = getComputedStyle(document.documentElement);
  const text = cs.getPropertyValue('--fuente').trim() || 'sans-serif';
  const display = cs.getPropertyValue('--display').trim() || text;
  await Promise.all([`800 40px ${display}`, `500 30px ${text}`, `700 30px ${text}`].map((f) => document.fonts?.load(f).catch(() => undefined)));
  const mark = await new Promise<HTMLImageElement | null>((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = brand.marca;
  });
  return { text, display, mark };
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, lines: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && ctx.measureText(next).width > max) {
      out.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) out.push(cur);
  if (out.length > lines) {
    out.length = lines;
    let last = out[lines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > max) last = last.slice(0, -1);
    out[lines - 1] = `${last.trimEnd()}…`;
  }
  return out;
}

/** Achica la letra hasta que el renglón entre. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, px: number, family: string, max: number): number {
  let s = px;
  ctx.font = `${weight} ${s}px ${family}`;
  const w = ctx.measureText(text).width;
  if (w > max) s = Math.max(px * 0.55, (px * max) / w);
  ctx.font = `${weight} ${s}px ${family}`;
  return s;
}

export class Overlay {
  private readonly u: number;
  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly W: number,
    private readonly H: number,
    private readonly format: VideoFormat,
    private readonly theme: Theme,
  ) {
    this.u = Math.min(W, H) / 1080;
  }

  private panel(x: number, y: number, w: number, h: number) {
    const { ctx, u } = this;
    ctx.save();
    ctx.shadowColor = 'rgba(28,35,51,0.20)';
    ctx.shadowBlur = 36 * u;
    ctx.shadowOffsetY = 10 * u;
    ctx.fillStyle = 'rgba(250,248,244,0.96)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 24 * u);
    ctx.fill();
    ctx.restore();
  }

  /** Marca arriba y leyenda de demostración. */
  brand(legend: string) {
    const { ctx, u, W, H, theme } = this;
    const v = this.format === 'vertical';
    const x = 48 * u;
    const y = v ? H * 0.115 : 46 * u;
    const h = 40 * u;
    ctx.save();
    ctx.textBaseline = 'middle';
    let tx = x;
    // Fondo claro propio: se lee igual sobre una caja oscura o roja.
    const chip = (cx: number, cy: number, w: number, ch: number) => {
      ctx.fillStyle = 'rgba(250,248,244,0.92)';
      ctx.beginPath();
      ctx.roundRect(cx, cy, w, ch, 14 * u);
      ctx.fill();
    };
    ctx.font = `800 ${34 * u}px ${theme.display}`;
    const markW = theme.mark ? h * 1.6 + 14 * u : 0;
    chip(x - 16 * u, y - 10 * u, markW + ctx.measureText(brand.nombre).width + 32 * u, h + 20 * u);
    if (theme.mark) {
      const w = h * 1.6;
      ctx.drawImage(theme.mark, x, y, w, h);
      tx += w + 14 * u;
    }
    ctx.fillStyle = brand.colores.acento;
    ctx.font = `800 ${34 * u}px ${theme.display}`;
    ctx.fillText(brand.nombre, tx, y + h / 2);
    ctx.font = `500 ${22 * u}px ${theme.text}`;
    ctx.textAlign = 'right';
    const lw = ctx.measureText(legend).width + 28 * u;
    const ly = v ? y + h / 2 : H - 48 * u;
    chip(W - 48 * u - lw + 14 * u, ly - 19 * u, lw, 38 * u);
    ctx.fillStyle = brand.colores.textoSuave;
    ctx.fillText(legend, W - 48 * u, ly + 1 * u);
    ctx.restore();
  }

  /** Avance por pasos: una raya por cosa agregada. */
  steps(i: number, n: number) {
    if (n < 1) return;
    const { ctx, u, W, H } = this;
    const v = this.format === 'vertical';
    const x0 = 48 * u;
    const w = W - 96 * u;
    const y = v ? H * 0.115 + 62 * u : H - 16 * u;
    const gap = Math.min(8 * u, (w / n) * 0.2);
    const s = (w - gap * (n - 1)) / n;
    ctx.save();
    for (let k = 0; k < n; k++) {
      ctx.fillStyle = k < i ? brand.colores.acento : 'rgba(27,39,71,0.18)';
      ctx.beginPath();
      ctx.roundRect(x0 + k * (s + gap), y, s, 6 * u, 3 * u);
      ctx.fill();
    }
    ctx.restore();
  }

  caption(c: Caption, alpha: number, index?: string) {
    if (alpha <= 0) return;
    const { ctx, u, W, H, theme } = this;
    const v = this.format === 'vertical';
    const pad = 34 * u;
    const maxW = v ? W - 96 * u : W * 0.62;
    const inner = maxW - pad * 2;
    const hero = c.detail || c.title;
    const over = c.detail ? c.title : '';
    ctx.save();
    ctx.globalAlpha = clamp(alpha);
    ctx.textBaseline = 'alphabetic';
    const overPx = 34 * u;
    const heroPx = fitFont(ctx, hero, 800, (v ? 68 : 58) * u, theme.display, inner);
    const heroW = ctx.measureText(hero).width;
    ctx.font = `700 ${overPx}px ${theme.text}`;
    const head = [index, over].filter(Boolean).join('  ·  ');
    const headL = head ? wrap(ctx, head, inner, 1) : [];
    const headW = headL.length ? ctx.measureText(headL[0]).width : 0;
    const notePx = (v ? 34 : 31) * u;
    ctx.font = `500 ${notePx}px ${theme.text}`;
    const notes = c.notes.slice(0, 5).flatMap((n) => wrap(ctx, n, inner, 2)).slice(0, v ? 5 : 3);
    const noteW = Math.max(0, ...notes.map((n) => ctx.measureText(n).width));
    const w = v ? maxW : Math.max(heroW, headW, noteW, 260 * u) + pad * 2;
    const h = pad * 1.7 + (headL.length ? overPx * 1.35 : 0) + heroPx * 1.05 + notes.length * notePx * 1.34 + (notes.length ? 10 * u : 0);
    const x = 48 * u;
    const y = (v ? H * 0.17 : H - 78 * u - h) + (1 - clamp(alpha)) * 18 * u;
    this.panel(x, y, w, h);
    let ty = y + pad * 0.85;
    if (headL.length) {
      ty += overPx;
      ctx.font = `700 ${overPx}px ${theme.text}`;
      ctx.fillStyle = brand.colores.textoSuave;
      ctx.fillText(headL[0], x + pad, ty);
      ty += overPx * 0.35;
    }
    ty += heroPx * 0.92;
    ctx.font = `800 ${heroPx}px ${theme.display}`;
    ctx.fillStyle = brand.colores.acento;
    ctx.fillText(hero, x + pad, ty);
    ty += heroPx * 0.13 + 10 * u;
    ctx.font = `500 ${notePx}px ${theme.text}`;
    ctx.fillStyle = brand.colores.textoSuave;
    for (const n of notes) {
      ty += notePx * 1.34;
      ctx.fillText(n, x + pad, ty - notePx * 0.22);
    }
    ctx.restore();
  }

  /** Cota con flechas entre dos puntos de la pantalla. */
  dimension(a: [number, number], b: [number, number], label: string, alpha: number) {
    if (alpha <= 0) return;
    const { ctx, u, theme } = this;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    ctx.save();
    ctx.globalAlpha = clamp(alpha);
    ctx.strokeStyle = ctx.fillStyle = brand.colores.acento;
    ctx.lineWidth = 4 * u;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    for (const [p, s] of [[a, 1], [b, -1]] as const) {
      ctx.moveTo(p[0] - uy * 16 * u, p[1] + ux * 16 * u);
      ctx.lineTo(p[0] + uy * 16 * u, p[1] - ux * 16 * u);
      ctx.moveTo(p[0] + (ux * s - uy * 0.5) * 18 * u, p[1] + (uy * s + ux * 0.5) * 18 * u);
      ctx.lineTo(p[0], p[1]);
      ctx.lineTo(p[0] + (ux * s + uy * 0.5) * 18 * u, p[1] + (uy * s - ux * 0.5) * 18 * u);
    }
    ctx.stroke();
    ctx.font = `800 ${38 * u}px ${theme.display}`;
    const w = ctx.measureText(label).width + 36 * u;
    const h = 58 * u;
    // El número nunca se corta contra el borde.
    const cx = Math.min(this.W - w / 2 - 12 * u, Math.max(w / 2 + 12 * u, (a[0] + b[0]) / 2));
    const cy = (a[1] + b[1]) / 2;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 14 * u);
    ctx.fill();
    ctx.fillStyle = brand.colores.acentoTexto;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + 2 * u);
    ctx.restore();
  }

  /** Anillo que marca dónde quedó la pieza. */
  pulse(p: [number, number], k: number, radius: number) {
    if (k <= 0 || k >= 1) return;
    const { ctx, u } = this;
    ctx.save();
    ctx.globalAlpha = (1 - k) * 0.9;
    ctx.strokeStyle = brand.colores.acento;
    ctx.lineWidth = 7 * u * (1 - k * 0.6);
    ctx.beginPath();
    ctx.arc(p[0], p[1], radius * (0.75 + 0.55 * (1 - Math.pow(1 - k, 2))), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** Línea del barrido entre lo de antes y lo nuevo. */
  wipeLine(x: number) {
    const { ctx, u, H } = this;
    ctx.save();
    ctx.shadowColor = 'rgba(28,35,51,0.35)';
    ctx.shadowBlur = 18 * u;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 3 * u, 0, 6 * u, H);
    ctx.restore();
  }

  final(card: FinalCard, labels: { head: string; none: string; more: (n: number) => string }, k: number) {
    if (k <= 0) return;
    const { ctx, u, W, H, theme } = this;
    const v = this.format === 'vertical';
    const x = 48 * u;
    const w = v ? W - 96 * u : W * 0.37 - 48 * u;
    const top = v ? H * 0.17 : H * 0.13;
    const maxH = v ? H * 0.38 : H * 0.76;
    const pad = 34 * u;
    const inner = w - pad * 2;
    ctx.save();
    ctx.globalAlpha = clamp(k * 3);
    ctx.textBaseline = 'alphabetic';
    const titlePx = fitFont(ctx, card.title, 800, 50 * u, theme.display, inner);
    ctx.font = `500 ${28 * u}px ${theme.text}`;
    const sub = wrap(ctx, card.subtitle, inner, 3);
    const headH = pad + titlePx + sub.length * 38 * u + 28 * u + 44 * u;
    const n = card.items.length;
    const room = maxH - headH - pad * 0.7;
    // Cada renglón: nombre y valor en la misma línea si entran; si no, el valor va abajo.
    let px = 30 * u;
    const lay = () =>
      card.items.map((it) => {
        ctx.font = `700 ${px}px ${theme.text}`;
        const dw = it.detail ? ctx.measureText(it.detail).width : 0;
        ctx.font = `500 ${px}px ${theme.text}`;
        const two = dw > 0 && ctx.measureText(it.title).width + dw + px * 1.9 > inner;
        return { it, two, h: px * (two ? 2.65 : 1.55) };
      });
    let rows = lay();
    const total = () => rows.reduce((q, r) => q + r.h, 0);
    while (total() > room && px > 21 * u) {
      px -= u;
      rows = lay();
    }
    let shown = n;
    if (total() > room) {
      let acc = px * 1.55;
      shown = 0;
      while (shown < n && acc + rows[shown].h <= room) acc += rows[shown++].h;
    }
    const listH = rows.slice(0, shown).reduce((q, r) => q + r.h, 0) + (shown < n ? px * 1.55 : 0);
    this.panel(x, top, w, headH + listH + pad * 0.7);
    let y = top + pad + titlePx * 0.8;
    ctx.font = `800 ${titlePx}px ${theme.display}`;
    ctx.fillStyle = brand.colores.acento;
    ctx.fillText(card.title, x + pad, y);
    ctx.font = `500 ${28 * u}px ${theme.text}`;
    ctx.fillStyle = brand.colores.textoSuave;
    for (const q of sub) ctx.fillText(q, x + pad, (y += 38 * u));
    y += 52 * u;
    ctx.font = `700 ${27 * u}px ${theme.text}`;
    ctx.fillStyle = brand.colores.texto;
    ctx.fillText(n ? labels.head : labels.none, x + pad, y);
    y += 8 * u;
    const base = ctx.globalAlpha;
    for (let i = 0; i < shown; i++) {
      const { it, two, h } = rows[i];
      ctx.globalAlpha = base * clamp(k * 3 - 0.35 - (i / shown) * 1.2);
      const ry = y + px * 1.1;
      const cx = x + pad + px * 0.34;
      const cy = ry - px * 0.34;
      ctx.strokeStyle = it.off ? brand.colores.textoSuave : brand.colores.ok;
      ctx.lineWidth = px * 0.15;
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - px * 0.3, cy);
      if (!it.off) ctx.lineTo(cx - px * 0.06, cy + px * 0.24);
      ctx.lineTo(cx + px * 0.34, it.off ? cy : cy - px * 0.26);
      ctx.stroke();
      const tx = cx + px * 0.75;
      const max = x + w - pad - tx;
      ctx.font = `500 ${px}px ${theme.text}`;
      ctx.fillStyle = brand.colores.texto;
      ctx.fillText(wrap(ctx, it.title, max, 1)[0], tx, ry);
      if (it.detail) {
        ctx.font = `700 ${px}px ${theme.text}`;
        ctx.fillStyle = brand.colores.acento;
        if (two) ctx.fillText(wrap(ctx, it.detail, max, 1)[0], tx, ry + px * 1.15);
        else {
          ctx.textAlign = 'right';
          ctx.fillText(it.detail, x + w - pad, ry);
          ctx.textAlign = 'left';
        }
      }
      y += h;
    }
    if (shown < n) {
      ctx.globalAlpha = base * clamp(k * 3 - 1.4);
      ctx.font = `700 ${px}px ${theme.text}`;
      ctx.fillStyle = brand.colores.textoSuave;
      ctx.fillText(labels.more(n - shown), x + pad, y + px * 1.1);
    }
    ctx.restore();
  }
}
