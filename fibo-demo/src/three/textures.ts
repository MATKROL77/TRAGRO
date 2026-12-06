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

/**
 * Hormigón del patio: paños de 4 m con juntas aserradas, manchas de agua y aceite, huellas de goma.
 * La textura cubre 8 × 8 m (2 × 2 paños) y se repite en UV de metros / 8.
 */
export function yardTexture(size: number, seed = 3): Texture {
  const [c, ctx] = canvas(size);
  const r = rng(seed);
  ctx.fillStyle = 'rgb(196,194,188)';
  ctx.fillRect(0, 0, size, size);
  const px = size / 8; // px por metro
  // variación por paño (cada paño se hormigonó por separado)
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const v = 190 + (r() - 0.5) * 18;
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 7},0.55)`;
    ctx.fillRect(i * 4 * px, j * 4 * px, 4 * px, 4 * px);
  }
  const blob = (x: number, y: number, rad: number, rgba: string) => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad);
      g.addColorStop(0, rgba);
      g.addColorStop(1, rgba.replace(/[\d.]+\)$/, '0)'));
      ctx.fillStyle = g;
      ctx.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2);
    }
  };
  // nube de variación + manchas de agua (oscuras, bordes suaves) + aceite
  for (let i = 0; i < 60; i++) { const v = 150 + r() * 80; blob(r() * size, r() * size, px * (0.4 + r() * 1.6), `rgba(${v},${v},${v - 6},0.22)`); }
  for (let i = 0; i < 9; i++) blob(r() * size, r() * size, px * (0.5 + r() * 1.2), 'rgba(120,118,112,0.35)');
  for (let i = 0; i < 5; i++) blob(r() * size, r() * size, px * (0.15 + r() * 0.35), 'rgba(60,56,50,0.35)');
  // huellas de goma (arcos suaves)
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const x = r() * size, y = r() * size, len = px * (2 + r() * 4), a = r() * Math.PI;
    ctx.strokeStyle = `rgba(70,68,64,${0.05 + r() * 0.07})`;
    ctx.lineWidth = px * 0.22;
    for (const off of [0, px * 1.6]) {
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a + 1.57) * off, y + Math.sin(a + 1.57) * off);
      ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + Math.cos(a + 1.57) * off + px * (r() - 0.5), y + Math.sin(a) * len * 0.5 + Math.sin(a + 1.57) * off, x + Math.cos(a) * len + Math.cos(a + 1.57) * off, y + Math.sin(a) * len + Math.sin(a + 1.57) * off);
      ctx.stroke();
    }
  }
  // poros y áridos finos
  const n = Math.round(5200 * (size / 512) ** 2);
  for (let i = 0; i < n; i++) {
    const v = 120 + r() * 120;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.4})`;
    const s = Math.max(1, (size / 512) * (0.6 + r() * 1.2));
    ctx.fillRect(r() * size, r() * size, s, s);
  }
  // juntas aserradas cada 4 m (oscuras con borde claro)
  for (let k = 0; k <= 2; k++) {
    const p = k * 4 * px;
    ctx.fillStyle = 'rgba(70,68,64,0.85)';
    ctx.fillRect(p - 1, 0, 2, size); ctx.fillRect(0, p - 1, size, 2);
    ctx.fillStyle = 'rgba(235,233,228,0.5)';
    ctx.fillRect(p + 1, 0, 1, size); ctx.fillRect(0, p + 1, size, 1);
  }
  return finish(c, true);
}

/**
 * Pintura del carril dentro del predio (alpha): flechas, "fibo Collect", zona de detención rayada y línea de pare.
 * El canvas cubre width × length m; v = 0 en zMin. Desgaste con ruido en el alfa.
 */
export function laneDecalTexture(widthM: number, lengthM: number, marks: { stopZ: [number, number]; arrows: number[]; text: number; dir: 1 | -1; textLabel: string }, seed = 7): Texture {
  const ppm = 48;
  const W = Math.round(widthM * ppm), H = Math.round(lengthM * ppm);
  const [c, ctx] = canvas(W, H);
  const r = rng(seed);
  // El plano rota −90° en X: el borde superior del canvas (v = 1) queda en zMin.
  const Y = (z: number) => z * ppm;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  // zona de detención: recuadro rayado y línea de pare
  const [z0, z1] = marks.stopZ;
  ctx.lineWidth = 0.12 * ppm;
  ctx.strokeRect(0.35 * ppm, Y(z0), W - 0.7 * ppm, (z1 - z0) * ppm);
  ctx.save();
  ctx.beginPath(); ctx.rect(0.35 * ppm, Y(z0), W - 0.7 * ppm, (z1 - z0) * ppm); ctx.clip();
  ctx.lineWidth = 0.1 * ppm;
  for (let t = -W; t < (z1 - z0) * ppm + W; t += 0.6 * ppm) { ctx.beginPath(); ctx.moveTo(0, Y(z0) + t); ctx.lineTo(W, Y(z0) + t - W); ctx.stroke(); }
  ctx.restore();
  // flechas en el sentido de marcha
  for (const z of marks.arrows) {
    ctx.save();
    ctx.translate(W / 2, Y(z));
    // la flecha se dibuja hacia +y del canvas (= +z); se gira si el sentido de marcha es −z
    if (marks.dir === -1) ctx.rotate(Math.PI);
    const s = ppm;
    ctx.beginPath();
    ctx.moveTo(0, 1.6 * s); ctx.lineTo(-0.55 * s, 0.6 * s); ctx.lineTo(-0.2 * s, 0.6 * s); ctx.lineTo(-0.2 * s, -1.6 * s);
    ctx.lineTo(0.2 * s, -1.6 * s); ctx.lineTo(0.2 * s, 0.6 * s); ctx.lineTo(0.55 * s, 0.6 * s); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // "fibo Collect" pintado, legible para quien entra
  ctx.save();
  ctx.translate(W / 2, Y(marks.text));
  if (marks.dir === 1) ctx.rotate(Math.PI);
  ctx.font = `700 ${Math.round(0.62 * ppm)}px 'Noto Sans', Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.scale(1, 2.2); // letras estiradas, como la pintura vial
  ctx.fillText(marks.textLabel, 0, 0);
  ctx.restore();
  // desgaste: borra pintura en manchas y en las huellas de las ruedas
  ctx.globalCompositeOperation = 'destination-out';
  const n = Math.round(W * H / 90);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.5})`;
    const s = 1 + r() * 3;
    ctx.fillRect(r() * W, r() * H, s, s);
  }
  for (const wx of [0.3, 0.7]) {
    const g = ctx.createLinearGradient(W * wx - 0.45 * ppm, 0, W * wx + 0.45 * ppm, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(W * wx - 0.45 * ppm, 0, 0.9 * ppm, H);
  }
  const tex = finish(c, true, false);
  return tex;
}

/** Atlas de carteles (2 × 1): u 0–0,5 altura máxima (pictograma), u 0,5–1 advertencia. */
export function signTexture(size: number): Texture {
  const [c, ctx] = canvas(size * 2, size);
  const s = size;
  // altura máxima: círculo blanco con aro rojo y flechas verticales enfrentadas
  ctx.fillStyle = '#f2f2f0'; ctx.fillRect(0, 0, s * 2, s);
  ctx.beginPath(); ctx.arc(s / 2, s / 2, s * 0.46, 0, Math.PI * 2); ctx.fillStyle = '#c8102e'; ctx.fill();
  ctx.beginPath(); ctx.arc(s / 2, s / 2, s * 0.36, 0, Math.PI * 2); ctx.fillStyle = '#fafafa'; ctx.fill();
  ctx.fillStyle = '#111';
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s / 2, s / 2 + d * s * 0.06); ctx.lineTo(s / 2 - s * 0.12, s / 2 + d * s * 0.22); ctx.lineTo(s / 2 + s * 0.12, s / 2 + d * s * 0.22); ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(s / 2 - s * 0.16, s / 2 - s * 0.012, s * 0.32, s * 0.024);
  // advertencia: triángulo amarillo con borde negro y "!"
  const ox = s;
  ctx.fillStyle = '#f2f2f0'; ctx.fillRect(ox, 0, s, s);
  ctx.beginPath(); ctx.moveTo(ox + s / 2, s * 0.08); ctx.lineTo(ox + s * 0.95, s * 0.9); ctx.lineTo(ox + s * 0.05, s * 0.9); ctx.closePath();
  ctx.fillStyle = '#111'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(ox + s / 2, s * 0.18); ctx.lineTo(ox + s * 0.86, s * 0.84); ctx.lineTo(ox + s * 0.14, s * 0.84); ctx.closePath();
  ctx.fillStyle = '#f5c400'; ctx.fill();
  ctx.fillStyle = '#111';
  ctx.fillRect(ox + s / 2 - s * 0.035, s * 0.36, s * 0.07, s * 0.28);
  ctx.beginPath(); ctx.arc(ox + s / 2, s * 0.74, s * 0.045, 0, Math.PI * 2); ctx.fill();
  return finish(c, true, false);
}

/** Bandas amarillo/negro (bolardos y defensas). */
export function hazardTexture(size: number): Texture {
  const [c, ctx] = canvas(size);
  ctx.fillStyle = '#f2c200'; ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(0, size * 0.62, size, size * 0.14);
  ctx.fillRect(0, size * 0.86, size, size * 0.14);
  return finish(c, true);
}
