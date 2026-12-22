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
  // variación chica (la macro, sin repetición, la agrega el shader en espacio de mundo)
  for (let i = 0; i < 40; i++) { const v = 170 + r() * 50; blob(r() * size, r() * size, px * (0.2 + r() * 0.6), `rgba(${v},${v},${v - 6},0.16)`); }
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
  const ppm = 64;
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
  if (marks.textLabel) {
  ctx.save();
  ctx.translate(W / 2, Y(marks.text));
  if (marks.dir === 1) ctx.rotate(Math.PI);
  ctx.font = `700 ${Math.round(0.62 * ppm)}px 'Noto Sans', Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.scale(1, 2.2); // letras estiradas, como la pintura vial
  ctx.fillText(marks.textLabel, 0, 0);
  ctx.restore();
  }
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

/**
 * Atlas de follaje (alpha): 4 celdas de 1 × 2 → u 0–0,25 frondoso, 0,25–0,5 álamo, 0,5–0,75 pino, 0,75–1 arbusto.
 * Cada celda: tronco + copa hecha de cientos de hojas/manchas con variación de tono.
 */
export function foliageAtlas(cell: number): Texture {
  const W = cell * 4, H = cell * 2;
  const [c, ctx] = canvas(W, H);
  const r = rng(77);
  const leafBlob = (cx: number, cy: number, rx: number, ry: number, n: number, palette: number[][], size: number) => {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r());
      const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
      // más oscuro abajo y adentro, más claro arriba (luz del cielo)
      const shade = 0.75 + 0.35 * (1 - (y - (cy - ry)) / (2 * ry)) - 0.15 * (1 - d);
      const p = palette[Math.floor(r() * palette.length)];
      ctx.fillStyle = `rgb(${Math.min(255, p[0] * shade) | 0},${Math.min(255, p[1] * shade) | 0},${Math.min(255, p[2] * shade) | 0})`;
      ctx.beginPath();
      ctx.ellipse(x, y, size * (0.6 + r() * 0.8), size * (0.4 + r() * 0.6), r() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  const trunk = (cx: number, top: number, bottom: number, w: number) => {
    ctx.fillStyle = '#5b4a3a';
    ctx.beginPath(); ctx.moveTo(cx - w, bottom); ctx.lineTo(cx - w * 0.4, top); ctx.lineTo(cx + w * 0.4, top); ctx.lineTo(cx + w, bottom); ctx.closePath(); ctx.fill();
  };
  const greens = [[78, 104, 58], [92, 120, 66], [64, 88, 50], [104, 128, 72]];
  // frondoso
  trunk(cell * 0.5, H * 0.45, H, cell * 0.05);
  for (const [dx, dy, rr] of [[0, 0.36, 0.42], [-0.18, 0.44, 0.26], [0.2, 0.42, 0.26], [0, 0.24, 0.3]]) leafBlob(cell * (0.5 + dx), H * dy, cell * rr, H * rr * 0.42, 1400, greens, cell * 0.03);
  // álamo
  trunk(cell * 1.5, H * 0.6, H, cell * 0.035);
  leafBlob(cell * 1.5, H * 0.42, cell * 0.2, H * 0.4, 1600, [[86, 112, 60], [100, 126, 68], [72, 98, 54]], cell * 0.025);
  // pino
  trunk(cell * 2.5, H * 0.7, H, cell * 0.04);
  for (let k = 0; k < 7; k++) {
    const y = H * (0.12 + k * 0.1), wd = cell * (0.08 + k * 0.055);
    leafBlob(cell * 2.5, y, wd, H * 0.05, 300, [[46, 70, 48], [56, 82, 54], [40, 62, 44]], cell * 0.02);
  }
  // arbusto (mitad inferior de la celda)
  leafBlob(cell * 3.5, H * 0.78, cell * 0.44, H * 0.18, 1500, [[88, 112, 60], [110, 128, 70], [74, 96, 52]], cell * 0.03);
  const tex = finish(c, true, false);
  return tex;
}

/** Mata de pasto (alpha): hojas finas desde la base. */
export function tuftTexture(size: number): Texture {
  const [c, ctx] = canvas(size);
  const r = rng(91);
  ctx.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x0 = size * (0.3 + r() * 0.4), h = size * (0.45 + r() * 0.5), lean = (r() - 0.5) * size * 0.5;
    const g = 100 + r() * 60;
    ctx.strokeStyle = `rgb(${g * 0.75 | 0},${g | 0},${g * 0.5 | 0})`;
    ctx.lineWidth = 1 + r() * 2;
    ctx.beginPath(); ctx.moveTo(x0, size); ctx.quadraticCurveTo(x0 + lean * 0.3, size - h * 0.6, x0 + lean, size - h); ctx.stroke();
  }
  return finish(c, true, false);
}

/** Chapa acanalada (gris claro con sombras de los canales). UV en metros: 1 unidad = 1 m. */
export function claddingTexture(size: number): Texture {
  const [c, ctx] = canvas(size);
  const ribs = 8; // ~12 cm por canal
  for (let i = 0; i < ribs; i++) {
    const g = ctx.createLinearGradient((i * size) / ribs, 0, ((i + 1) * size) / ribs, 0);
    g.addColorStop(0, '#9aa1a4'); g.addColorStop(0.3, '#d6dbdc'); g.addColorStop(0.55, '#c3c9cb'); g.addColorStop(1, '#8e9598');
    ctx.fillStyle = g;
    ctx.fillRect((i * size) / ribs, 0, size / ribs + 1, size);
  }
  // óxido/suciedad muy leve
  const r = rng(5);
  for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(90,80,70,${0.03 + r() * 0.05})`; ctx.fillRect(r() * size, r() * size, 2, size * (0.1 + r() * 0.3)); }
  return finish(c, true);
}

/** Franja de transición (alpha horizontal): opaca en el centro y suave en los bordes. */
export function stripAlpha(size: number): Texture {
  const [c, ctx] = canvas(size, 4);
  const g = ctx.createLinearGradient(0, 0, size, 0);
  g.addColorStop(0, '#000'); g.addColorStop(0.3, '#fff'); g.addColorStop(0.7, '#fff'); g.addColorStop(1, '#000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, 4);
  return finish(c, false, false);
}

/**
 * Suciedad del carril dentro del predio (RGBA): huellas de neumáticos en el recorrido del vehículo y
 * derrame de hormigón bajo la descarga. Mismo mapeo que laneDecalTexture (v = 1 en zMin).
 */
export function grimeTexture(widthM: number, lengthM: number, spillZ: number, seed = 19): Texture {
  const ppm = 24;
  const W = Math.round(widthM * ppm), H = Math.round(lengthM * ppm);
  const [c, ctx] = canvas(W, H);
  const r = rng(seed);
  for (const wx of [0.29, 0.71]) {
    for (let i = 0; i < 26; i++) {
      const x = W * wx + (r() - 0.5) * ppm * 0.25;
      const g = ctx.createLinearGradient(x - ppm * 0.3, 0, x + ppm * 0.3, 0);
      const a = 0.05 + r() * 0.06;
      g.addColorStop(0, 'rgba(20,20,20,0)'); g.addColorStop(0.5, `rgba(20,20,20,${a})`); g.addColorStop(1, 'rgba(20,20,20,0)');
      ctx.fillStyle = g;
      const y0 = r() * H;
      ctx.fillRect(x - ppm * 0.3, y0, ppm * 0.6, H * (0.2 + r() * 0.5));
    }
  }
  // derrame de hormigón (claro) y manchas de agua (oscuras) bajo la descarga
  const sy = spillZ * ppm;
  for (let i = 0; i < 40; i++) {
    const x = W / 2 + (r() - 0.5) * W * 0.7, y = sy + (r() - 0.5) * ppm * 2.4, rad = ppm * (0.08 + r() * 0.35);
    const light = r() < 0.6;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const col = light ? `rgba(176,172,164,${0.35 + r() * 0.35})` : `rgba(25,25,25,${0.15 + r() * 0.15})`;
    g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  return finish(c, true, false);
}

/** Rótulo tipográfico provisorio (palabra sobre placa de esquinas redondeadas, fondo transparente). Sin isotipo. */
export function wordmarkTexture(size: number, opts: { word: string; ink: string; plate: string; aspect: number }, onUpdate: () => void): Texture {
  const w = size, h = Math.round(size / opts.aspect);
  const [c, ctx] = canvas(w, h);
  const tex = finish(c, true, false);
  const px = Math.round(h * 0.62);
  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = opts.plate;
    roundRect(ctx, 0, 0, w, h, h * 0.14);
    ctx.fill();
    ctx.fillStyle = opts.ink;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = `700 ${px}px 'Noto Sans', system-ui, sans-serif`;
    ctx.fillText(opts.word, w / 2, h * 0.52, w * 0.84);
    tex.needsUpdate = true;
    onUpdate();
  };
  draw();
  void (document as Document & { fonts?: FontFaceSet }).fonts?.load(`700 ${px}px 'Noto Sans'`).then(draw).catch(() => undefined);
  return tex;
}

/** Chapa antideslizante (lágrimas en diagonal) para tapas y peldaños: detalle en gris para multiplicar el color. */
export function chequerTexture(size: number): Texture {
  const [c, ctx] = canvas(size);
  ctx.fillStyle = 'rgb(205,205,205)';
  ctx.fillRect(0, 0, size, size);
  const n = 8, cell = size / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.translate((i + 0.5) * cell, (j + 0.5) * cell);
    ctx.rotate(((i + j) % 2 ? 1 : -1) * Math.PI / 4);
    ctx.fillStyle = 'rgb(250,250,250)';
    ctx.fillRect(-cell * 0.36, -cell * 0.09, cell * 0.72, cell * 0.12);
    ctx.fillStyle = 'rgb(150,150,150)';
    ctx.fillRect(-cell * 0.36, cell * 0.03, cell * 0.72, cell * 0.06);
    ctx.restore();
  }
  return finish(c, true);
}

/** Cartel redondo de altura máxima (aro rojo, fondo blanco, cifra negra), fondo transparente. */
export function heightSignTexture(size: number, label: string): Texture {
  const [c, ctx] = canvas(size);
  const r = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#c8201c';
  ctx.beginPath(); ctx.arc(r, r, r * 0.98, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(r, r, r * 0.78, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(size * 0.27)}px 'Noto Sans', system-ui, sans-serif`;
  ctx.fillText(label, r, r * 1.04, size * 0.7);
  // triángulos arriba y abajo (límite de altura)
  ctx.beginPath(); ctx.moveTo(r, size * 0.3); ctx.lineTo(r - size * 0.06, size * 0.21); ctx.lineTo(r + size * 0.06, size * 0.21); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(r, size * 0.7); ctx.lineTo(r - size * 0.06, size * 0.79); ctx.lineTo(r + size * 0.06, size * 0.79); ctx.closePath(); ctx.fill();
  return finish(c, true, false);
}

/** Dígitos 1–8 en una tira (blanco sobre recuadro oscuro, fondo transparente) para numerar las tolvas. */
export function digitsTexture(cell: number, onUpdate: () => void): Texture {
  const [c, ctx] = canvas(cell * 8, cell);
  const tex = finish(c, true, false);
  const px = Math.round(cell * 0.7);
  const draw = () => {
    ctx.clearRect(0, 0, cell * 8, cell);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = '#1b2530';
      roundRect(ctx, i * cell + cell * 0.08, cell * 0.08, cell * 0.84, cell * 0.84, cell * 0.12);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${px}px 'Noto Sans', system-ui, sans-serif`;
      ctx.fillText(String(i + 1), i * cell + cell / 2, cell * 0.54);
    }
    tex.needsUpdate = true;
    onUpdate();
  };
  draw();
  void (document as Document & { fonts?: FontFaceSet }).fonts?.load(`700 ${px}px 'Noto Sans'`).then(draw).catch(() => undefined);
  return tex;
}

/**
 * Superficie única del carril: asfalto con grano, huellas/derrame (grime), líneas de borde y pintura (decal)
 * horneadas en un solo canvas (sin planos apilados: nada de pelea de profundidad). Cubre ancho × largo del carril;
 * v = 1 en zMin, como el decal.
 */
export function laneSurfaceTexture(decal: Texture, grime: Texture, widthM: number, lengthM: number, markingW: number, seed = 23): Texture {
  const ppm = 48;
  const W = Math.round(widthM * ppm), H = Math.round(lengthM * ppm);
  const [c, ctx] = canvas(W, H);
  const r = rng(seed);
  ctx.fillStyle = '#76787a';
  ctx.fillRect(0, 0, W, H);
  // grano y manchas grandes
  for (let i = 0; i < W * H * 0.06; i++) {
    const v = r();
    ctx.fillStyle = v < 0.5 ? `rgba(40,40,42,${0.12 + r() * 0.2})` : `rgba(190,188,182,${0.08 + r() * 0.15})`;
    ctx.fillRect(r() * W, r() * H, 1 + r() * 1.5, 1 + r() * 1.5);
  }
  for (let i = 0; i < lengthM / 3; i++) {
    const x = r() * W, y = r() * H, rad = (0.6 + r() * 1.6) * ppm;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(30,30,30,${0.06 + r() * 0.08})`); g.addColorStop(1, 'rgba(30,30,30,0)');
    ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  ctx.drawImage(grime.image as CanvasImageSource, 0, 0, W, H);
  // líneas de borde a 0,25 m del borde
  ctx.fillStyle = 'rgba(236,236,230,0.9)';
  for (const sx of [0.25, widthM - 0.25]) ctx.fillRect((sx - markingW / 2) * ppm, 0.2 * ppm, markingW * ppm, H - 0.4 * ppm);
  ctx.globalAlpha = 0.92;
  ctx.drawImage(decal.image as CanvasImageSource, 0, 0, W, H);
  ctx.globalAlpha = 1;
  // desgaste de la pintura: puntos del tono del asfalto sobre todo el carril
  for (let i = 0; i < W * H * 0.015; i++) {
    ctx.fillStyle = `rgba(110,111,112,${0.25 + r() * 0.4})`;
    ctx.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2);
  }
  return finish(c, true, false);
}
