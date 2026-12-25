import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import { runtime, touchInteraction } from '../three/runtime';
import { videoState, type VideoCaption } from './videoState';

const FADE_MS = 900;
let logo: HTMLImageElement | null = null;
function getLogo() {
  if (!logo && typeof Image !== 'undefined') {
    logo = new Image();
    logo.src = `${import.meta.env.BASE_URL}brand/piersanti-logo.png`;
  }
  return logo;
}

const FONT = '"Figtree Variable", "Open Sans Variable", system-ui, sans-serif';
const BLUE = '#214d80';

/** Recorte "cover" centrado del lienzo 3D al cuadrado de salida. */
function drawCover(ctx: CanvasRenderingContext2D, src: CanvasImageSource & { width: number; height: number }, S: number) {
  const s = Math.min(src.width, src.height);
  ctx.drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, S, S);
}

function ease(u: number) {
  return u < 0 ? 0 : u > 1 ? 1 : 1 - Math.pow(1 - u, 3);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawCaption(ctx: CanvasRenderingContext2D, c: VideoCaption, S: number, now: number) {
  const a = ease((now - c.t0) / 450);
  const k = S / 1080;
  ctx.save();
  ctx.globalAlpha = a;
  if (c.kind === 'step') {
    // banda inferior: etiqueta del paso, nombre de la opción y para qué sirve
    ctx.font = `700 ${46 * k}px ${FONT}`;
    const titleLines = wrap(ctx, c.title, S - 140 * k);
    ctx.font = `500 ${30 * k}px ${FONT}`;
    const subLines = c.sub ? wrap(ctx, c.sub, S - 140 * k).slice(0, 2) : [];
    const h = (70 + titleLines.length * 54 + subLines.length * 40 + 34) * k;
    const y0 = S - h - 40 * k + (1 - a) * 30 * k;
    ctx.fillStyle = 'rgba(255,255,255,0.93)';
    roundRect(ctx, 40 * k, y0, S - 80 * k, h, 22 * k);
    ctx.fill();
    ctx.fillStyle = BLUE;
    roundRect(ctx, 40 * k, y0, 12 * k, h, 6 * k);
    ctx.fill();
    let y = y0 + 52 * k;
    ctx.fillStyle = '#5b6b7d';
    ctx.font = `700 ${24 * k}px ${FONT}`;
    ctx.fillText((c.step && c.total ? `OPCIONAL ${c.step} DE ${c.total}` : 'OPCIONAL').toUpperCase(), 76 * k, y);
    y += 56 * k;
    ctx.fillStyle = '#17263a';
    ctx.font = `700 ${46 * k}px ${FONT}`;
    for (const l of titleLines) {
      ctx.fillText(l, 76 * k, y);
      y += 54 * k;
    }
    ctx.fillStyle = '#3b4a5c';
    ctx.font = `500 ${30 * k}px ${FONT}`;
    for (const l of subLines) {
      ctx.fillText(l, 76 * k, y - 6 * k);
      y += 40 * k;
    }
  } else {
    // portada y cierre: velo claro arriba con título, subtítulo y lista
    const g = ctx.createLinearGradient(0, 0, 0, S * 0.55);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S * 0.55);
    let y = 230 * k;
    ctx.fillStyle = '#17263a';
    ctx.font = `800 ${64 * k}px ${FONT}`;
    for (const l of wrap(ctx, c.title, S - 140 * k)) {
      ctx.fillText(l, 70 * k, y);
      y += 74 * k;
    }
    if (c.sub) {
      ctx.fillStyle = '#3b4a5c';
      ctx.font = `500 ${34 * k}px ${FONT}`;
      for (const l of wrap(ctx, c.sub, S - 140 * k)) {
        ctx.fillText(l, 70 * k, y);
        y += 44 * k;
      }
    }
    if (c.list?.length) {
      y += 10 * k;
      ctx.font = `600 ${30 * k}px ${FONT}`;
      for (const l of c.list.slice(0, 7)) {
        ctx.fillStyle = BLUE;
        ctx.beginPath();
        ctx.arc(80 * k, y - 10 * k, 7 * k, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#17263a';
        ctx.fillText(l, 100 * k, y);
        y += 42 * k;
      }
    }
  }
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Dentro del lienzo 3D: mientras se graba, después de cada cuadro dibujado copia la imagen al lienzo de salida
 * cuadrado, con un fundido cuando la máquina se reconstruye (la pieza nueva "aparece"), el logo y los textos.
 */
export function VideoController() {
  const { gl, invalidate } = useThree();
  const layer = useRef<HTMLCanvasElement | null>(null);
  const prev = useRef<HTMLCanvasElement | null>(null);
  const version = useRef(-1);
  const fadeT0 = useRef(-1e9);
  useFrame(() => {
    if (!videoState.active) return;
    // render continuo mientras dura el video, sin giro por inactividad
    touchInteraction();
    invalidate();
    const out = videoState.out;
    if (!videoState.recording || !out) return;
    const S = out.width;
    if (!layer.current || layer.current.width !== S) {
      layer.current = document.createElement('canvas');
      layer.current.width = layer.current.height = S;
      prev.current = document.createElement('canvas');
      prev.current.width = prev.current.height = S;
    }
    const now = performance.now();
    const lctx = layer.current.getContext('2d')!;
    const v = (runtime as unknown as { modelVersion: number }).modelVersion;
    if (version.current !== -1 && v !== version.current) {
      // la máquina cambió: el último cuadro anterior queda encima y se desvanece
      prev.current!.getContext('2d')!.drawImage(layer.current, 0, 0);
      fadeT0.current = now;
    }
    version.current = v;
    lctx.imageSmoothingQuality = 'high';
    drawCover(lctx, gl.domElement, S);
    const ctx = out.getContext('2d')!;
    ctx.drawImage(layer.current, 0, 0);
    const u = (now - fadeT0.current) / FADE_MS;
    if (u < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - ease(u);
      ctx.drawImage(prev.current!, 0, 0);
      ctx.restore();
    }
    if (videoState.caption) drawCaption(ctx, videoState.caption, S, now);
    // el logo va encima de todo (también de la portada y el cierre)
    const k = S / 1080;
    const lg = getLogo();
    if (lg?.complete && lg.naturalWidth) {
      const w = 230 * k;
      const h = (w * lg.naturalHeight) / lg.naturalWidth;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      roundRect(ctx, 34 * k, 34 * k, w + 36 * k, h + 28 * k, 14 * k);
      ctx.fill();
      ctx.drawImage(lg, 52 * k, 48 * k, w, h);
    }
  }, 5);
  return null;
}
