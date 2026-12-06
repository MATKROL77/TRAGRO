// Texturas procedurales chicas (CanvasTexture). Nada se descarga.
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(size: number, h = size): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = h;
  // willReadFrequently: canvas en CPU, así la subida a WebGL no fuerza lecturas síncronas de la GPU.
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  return [c, ctx];
}

function finish(c: HTMLCanvasElement, srgb: boolean, repeat = true): CanvasTexture {
  const tex = new CanvasTexture(c);
  tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  if (repeat) tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = 4;
  return tex;
}

/** Ruido sutil de valor + motas (hormigón, asfalto, áridos). Textura de "detalle" en gris medio para multiplicar el color del material. */
export function noiseTexture(size: number, seed: number, opts: { contrast: number; speckles: number; speckleSize: number; blotches?: number }): Texture {
  const [c, ctx] = canvas(size);
  const r = rng(seed);
  ctx.fillStyle = 'rgb(200,200,200)';
  ctx.fillRect(0, 0, size, size);
  // manchas grandes y suaves
  const blotches = opts.blotches ?? 26;
  for (let i = 0; i < blotches; i++) {
    const x = r() * size, y = r() * size, rad = size * (0.08 + r() * 0.22);
    const v = 200 + (r() - 0.5) * 80 * opts.contrast;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(${v},${v},${v},0.5)`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    ctx.fillStyle = g;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      ctx.save(); ctx.translate(dx, dy); ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); ctx.restore();
    }
  }
  // motas
  const n = Math.round(opts.speckles * (size / 256) ** 2);
  for (let i = 0; i < n; i++) {
    const v = 200 + (r() - 0.5) * 160 * opts.contrast;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.35 + r() * 0.5})`;
    const s = Math.max(1, opts.speckleSize * (size / 256) * (0.5 + r()));
    ctx.fillRect(r() * size, r() * size, s, s);
  }
  return finish(c, true);
}

/** Rejilla para la malla lateral (alphaMap: blanco = sólido). */
export function gridAlpha(size: number, cells: number, bar: number): Texture {
  const [c, ctx] = canvas(size);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#fff';
  const step = size / cells;
  const w = Math.max(1, step * bar);
  for (let i = 0; i < cells; i++) {
    ctx.fillRect(i * step, 0, w, size);
    ctx.fillRect(0, i * step, size, w);
  }
  const tex = finish(c, false);
  tex.anisotropy = 8;
  return tex;
}

/** Banda de goma con tacos transversales sutiles. */
export function beltTexture(size: number): Texture {
  const [c, ctx] = canvas(size, size / 4);
  const h = size / 4;
  ctx.fillStyle = 'rgb(210,210,210)';
  ctx.fillRect(0, 0, size, h);
  const r = rng(7);
  for (let i = 0; i < 260 * (size / 256); i++) {
    const v = 190 + r() * 40;
    ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
    ctx.fillRect(r() * size, r() * h, 2, 1);
  }
  ctx.fillStyle = 'rgba(120,120,120,0.9)';
  const bars = 4;
  for (let i = 0; i < bars; i++) ctx.fillRect((i + 0.5) * (size / bars) - size * 0.012, h * 0.08, size * 0.024, h * 0.84);
  return finish(c, true);
}

/** Gradiente radial para sombras de contacto (alphaMap). */
export function radialShadow(size: number): Texture {
  const [c, ctx] = canvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.75)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finish(c, false, false);
}

/** Pantalla del kiosco: interfaz simplificada con colores de marca. */
export function screenTexture(size: number, colors: { bg: string; primary: string; accent: string; glow: string }): Texture {
  const w = Math.round(size * 0.56), h = size;
  const [c, ctx] = canvas(w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, colors.glow);
  g.addColorStop(1, colors.bg);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = colors.primary;
  ctx.fillRect(0, 0, w, h * 0.12);
  ctx.fillStyle = colors.accent;
  const bw = w * 0.8, bh = h * 0.1, x0 = w * 0.1;
  for (let i = 0; i < 4; i++) {
    ctx.globalAlpha = i === 0 ? 1 : 0.55;
    roundRect(ctx, x0, h * (0.22 + i * 0.15), bw, bh, bh * 0.25);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return finish(c, true, false);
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
 * Placa con el logo: isotipo oficial (SVG local) + nombre en Noto Sans, sobre fondo blanco redondeado.
 * Se dibuja primero sin el isotipo y se completa cuando la imagen y la fuente cargan (onUpdate).
 */
export function logoTexture(size: number, svgText: string, opts: { plate: string; green: string; word: string; aspect: number }, onUpdate: () => void): Texture {
  const w = size, h = Math.round(size / opts.aspect);
  const [c, ctx] = canvas(w, h);
  const tex = finish(c, true, false);
  const draw = (img?: HTMLImageElement) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = opts.plate;
    roundRect(ctx, 0, 0, w, h, h * 0.12);
    ctx.fill();
    const pad = h * 0.14;
    const icon = h - pad * 2;
    if (img) ctx.drawImage(img, pad, pad, icon, icon);
    ctx.fillStyle = opts.green;
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(h * 0.5)}px 'Noto Sans', system-ui, sans-serif`;
    ctx.fillText(opts.word, pad * 1.6 + icon, h * 0.53, w - icon - pad * 3);
    tex.needsUpdate = true;
    onUpdate();
  };
  draw();
  const img = new Image();
  img.decoding = 'async';
  const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
  const font = (document as Document & { fonts?: FontFaceSet }).fonts?.load(`700 ${Math.round(h * 0.5)}px 'Noto Sans'`).catch(() => undefined) ?? Promise.resolve();
  img.onload = () => { void font.then(() => { draw(img); URL.revokeObjectURL(url); }); };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
  return tex;
}

/** Fundido radial (alphaMap): opaco hasta `inner` y se desvanece hacia el borde. Para fundir el piso con el fondo. */
export function radialFade(size: number, inner: number): Texture {
  const [c, ctx] = canvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, '#fff');
  g.addColorStop(inner, '#fff');
  g.addColorStop(1, '#000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finish(c, false, false);
}
