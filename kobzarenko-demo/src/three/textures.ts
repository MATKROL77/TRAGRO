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

/**
 * Banda de rodadura (mapa de color y de relieve). La cubierta es un torneado cuyas UV van: u alrededor,
 * v a lo largo del perfil; la banda ocupa el tercio central (ver tyreGeometry). 'block': tacos de flotación;
 * 'ag': espiga de tractor.
 */
export function treadTexture(size: number, kind: 'block' | 'ag'): Texture {
  const [c, ctx] = canvas(size, size * 2);
  const h = size * 2;
  ctx.fillStyle = 'rgb(205,205,205)';
  ctx.fillRect(0, 0, size, h);
  // flancos: aros finos
  ctx.fillStyle = 'rgba(150,150,150,0.8)';
  for (const v of [0.1, 0.16, 0.84, 0.9]) ctx.fillRect(0, v * h, size, Math.max(1, h * 0.006));
  const y0 = h / 3, y1 = (2 * h) / 3, th = y1 - y0;
  ctx.fillStyle = 'rgb(70,70,70)';
  if (kind === 'block') {
    // surcos: uno central, dos laterales y transversales alternados
    ctx.fillRect(0, y0 + th * 0.48, size, th * 0.04);
    for (const v of [0.24, 0.74]) ctx.fillRect(0, y0 + th * v, size, th * 0.03);
    for (let row = 0; row < 4; row++) {
      const off = (row % 2) * 0.5;
      for (let k = 0; k < 2; k++) ctx.fillRect(((k + off) / 2) * size - size * 0.04, y0 + (row / 4) * th, size * 0.08, th / 4);
    }
    ctx.fillRect(0, y0 - th * 0.02, size, th * 0.04);
    ctx.fillRect(0, y1 - th * 0.02, size, th * 0.04);
  } else {
    ctx.fillRect(0, y0, size, th);
    ctx.fillStyle = 'rgb(215,215,215)';
    const lug = (left: boolean, u: number) => {
      ctx.beginPath();
      const a = left ? y0 : y1, b = y0 + th * (left ? 0.56 : 0.44);
      ctx.moveTo(u * size, a); ctx.lineTo((u + 0.22) * size, a); ctx.lineTo((u + 0.62) * size, b); ctx.lineTo((u + 0.4) * size, b);
      ctx.closePath(); ctx.fill();
    };
    for (const d of [-1, 0, 1]) { lug(true, d); lug(false, d + 0.5); }
  }
  const tex = finish(c, true);
  tex.anisotropy = 8;
  return tex;
}

/** Placa reflectante trasera: franjas diagonales rojas y blancas (genérica, sin marca). */
export function plateTexture(size: number): Texture {
  const [c, ctx] = canvas(size, size / 4);
  const h = size / 4;
  ctx.fillStyle = '#f4f4f0';
  ctx.fillRect(0, 0, size, h);
  ctx.fillStyle = '#c21a12';
  for (let i = -2; i < 10; i++) {
    ctx.beginPath();
    const x = (i / 4) * size;
    ctx.moveTo(x, h); ctx.lineTo(x + size / 8, h); ctx.lineTo(x + size / 8 + h, 0); ctx.lineTo(x + h, 0);
    ctx.closePath(); ctx.fill();
  }
  return finish(c, true, false);
}

/** Franja blanca con escala de nivel (marcas cada décimo de la altura). */
export function scaleTexture(size: number): Texture {
  const [c, ctx] = canvas(size / 4, size);
  const w = size / 4;
  ctx.fillStyle = '#ecece7';
  ctx.fillRect(0, 0, w, size);
  ctx.fillStyle = '#2a2d2f';
  for (let i = 1; i < 10; i++) ctx.fillRect(i % 5 === 0 ? 0 : w * 0.45, (i / 10) * size - 1, w, Math.max(2, size * 0.008));
  return finish(c, true, false);
}

/** Abanico de material esparcido (alphaMap): u a lo ancho, v a lo largo; denso cerca y ralo lejos y en los bordes. */
export function fanTexture(size: number): Texture {
  const [c, ctx] = canvas(size);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  const r = rng(41);
  for (let i = 0; i < size * 60; i++) {
    const u = r(), v = r();
    const edge = Math.min(1, Math.min(u, 1 - u) * 4), far = 1 - v * 0.75, near = Math.min(1, v * 8);
    if (r() > edge * far * near) continue;
    const g = 150 + r() * 105;
    ctx.fillStyle = `rgb(${g},${g},${g})`;
    const s = 1 + r() * 2.2;
    ctx.fillRect(u * size, (1 - v) * size, s, s);
  }
  return finish(c, false, false);
}

/**
 * Cubierta: flanco con aros, estrías y la medida moldeada (una vez por vuelta de textura; la geometría da dos vueltas), y una franja lisa
 * abajo para la banda y los tacos (que son geometría). v 0.27–1: flanco, del talón al hombro; v < 0.2: goma lisa.
 * Gris claro para multiplicar el color del material; sirve también de relieve. Sin marca de fabricante.
 */
export function tyreTexture(size: number, label: string): Texture {
  const w = size, h = size / 4;
  const [c, ctx] = canvas(w, h);
  const r = rng(label.length * 31 + 5);
  ctx.fillStyle = 'rgb(196,196,196)';
  ctx.fillRect(0, 0, w, h);
  const side = h * 0.73;
  // motas de goma
  for (let i = 0; i < 1400 * (size / 1024) ** 2; i++) {
    const v = 180 + r() * 40;
    ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
    ctx.fillRect(r() * w, r() * h, 2, 2);
  }
  // aros del flanco y estrías junto al hombro y al talón
  ctx.fillStyle = 'rgba(120,120,120,0.9)';
  for (const v of [0.07, 0.3, 0.72, 0.93]) ctx.fillRect(0, side * v, w, Math.max(1.5, h * 0.012));
  ctx.fillStyle = 'rgba(245,245,245,0.75)';
  for (const v of [0.085, 0.315, 0.735]) ctx.fillRect(0, side * v, w, Math.max(1, h * 0.008));
  ctx.fillStyle = 'rgba(110,110,110,0.8)';
  for (let x = 0; x < w; x += w / 96) { ctx.fillRect(x, side * 0.005, w / 300, side * 0.055); ctx.fillRect(x, side * 0.945, w / 300, side * 0.05); }
  if (label) {
    ctx.fillStyle = 'rgb(252,252,252)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${side * 0.3}px Montserrat, "Arial Black", Arial, sans-serif`;
    ctx.fillText(label, 0.3 * w, side * 0.52);
    ctx.font = `700 ${side * 0.13}px Montserrat, Arial, sans-serif`;
    ctx.fillStyle = 'rgb(236,236,236)';
    ctx.fillText('TUBELESS  ·  RADIAL', 0.8 * w, side * 0.52);
  }
  const tex = finish(c, true);
  tex.anisotropy = 8;
  return tex;
}

/** Piso de la caja: chapa con rayas a lo largo (la pared empuja la carga) y manchas. u a lo largo (metros). */
export function bedTexture(size: number): Texture {
  const [c, ctx] = canvas(size);
  const r = rng(77);
  ctx.fillStyle = 'rgb(206,206,206)';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 18; i++) {
    const x = r() * size, y = r() * size, rad = size * (0.1 + r() * 0.2), v = 170 + r() * 70;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(${v},${v},${v},0.45)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    ctx.fillStyle = g;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) ctx.fillRect(x - rad + dx, y - rad + dy, rad * 2, rad * 2);
  }
  for (let i = 0; i < 520 * (size / 512); i++) {
    const v = r() > 0.5 ? 245 : 140, y = r() * size, x = r() * size, len = size * (0.08 + r() * 0.5);
    ctx.fillStyle = `rgba(${v},${v},${v},${0.12 + r() * 0.3})`;
    ctx.fillRect(x, y, len, 1);
    if (x + len > size) ctx.fillRect(0, y, x + len - size, 1);
  }
  const tex = finish(c, true);
  tex.anisotropy = 8;
  return tex;
}

/** Chapa del piso de la caja: grano fino, manchas suaves de desgaste y rayones cortos casi a lo largo (mosaico). */
export function floorPlateTexture(size: number): Texture {
  const [c, ctx] = canvas(size);
  const r = rng(113);
  ctx.fillStyle = 'rgb(204,205,206)';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 14; i++) {
    const x = r() * size, y = r() * size, rad = size * (0.12 + r() * 0.16), v = 180 + r() * 50;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(${v},${v},${v},0.28)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    ctx.fillStyle = g;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) ctx.fillRect(x - rad + dx, y - rad + dy, rad * 2, rad * 2);
  }
  const k = size / 512;
  for (let i = 0; i < 5200 * k * k; i++) {
    const v = r() > 0.5 ? 236 : 150;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.1 + r() * 0.22})`;
    ctx.fillRect(r() * size, r() * size, 1 + r() * 1.2, 1 + r() * 1.2);
  }
  ctx.lineWidth = Math.max(1, k);
  for (let i = 0; i < 300 * k; i++) {
    const v = r() > 0.45 ? 244 : 128, x = r() * size, y = r() * size, len = size * (0.015 + r() * 0.07), a = (r() - 0.5) * 0.7;
    ctx.strokeStyle = `rgba(${v},${v},${v},${0.14 + r() * 0.3})`;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      ctx.beginPath(); ctx.moveTo(x + dx, y + dy); ctx.lineTo(x + dx + Math.cos(a) * len, y + dy + Math.sin(a) * len); ctx.stroke();
    }
  }
  const tex = finish(c, true);
  tex.anisotropy = 16;
  return tex;
}

/**
 * Metal desplegado (alphaMap): rombos de 60 × 30 mm sobre una baldosa de 0,24 m. Hebras blancas, huecos negros;
 * lejos el promedio de los mipmaps queda por encima del corte y la chapa se lee llena.
 */
export function expandedMetalAlpha(size: number): Texture {
  const [c, ctx] = canvas(size);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  const a = size / 4, b = size / 8;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = size / 30;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  // dos familias de hebras con pendiente ±b/a; se pasan de la baldosa para que el dibujo cierre al repetir
  for (let k = -9; k <= 13; k++) {
    ctx.moveTo(k * a - a, -b);
    ctx.lineTo(k * a + size * (a / b) + a, size + b);
    ctx.moveTo(k * a - a, size + b);
    ctx.lineTo(k * a + size * (a / b) + a, -b);
  }
  ctx.stroke();
  // nudos: donde se cruzan las hebras el metal es más ancho
  ctx.fillStyle = '#fff';
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 16; j++) {
    if ((i + j) % 2) continue;
    ctx.beginPath();
    ctx.ellipse(i * a * 0.5, j * b * 0.5, a * 0.13, b * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = finish(c, false);
  tex.anisotropy = 8;
  return tex;
}

/**
 * Goma de banda transportadora (color y relieve): trama de la lona impresa, rayas de desgaste a lo largo y
 * empalmes vulcanizados en diagonal. U a lo largo de la banda.
 */
export function beltRubberTexture(size: number): Texture {
  const h = size / 2, [c, ctx] = canvas(size, h), r = rng(23);
  ctx.fillStyle = 'rgb(226,226,226)';
  ctx.fillRect(0, 0, size, h);
  // trama de la lona
  for (let x = 0; x < size; x += 4) { ctx.fillStyle = `rgba(${x % 8 ? 150 : 238},${x % 8 ? 150 : 238},${x % 8 ? 150 : 238},0.3)`; ctx.fillRect(x, 0, 2, h); }
  for (let y = 0; y < h; y += 4) { ctx.fillStyle = 'rgba(140,140,140,0.22)'; ctx.fillRect(0, y, size, 1); }
  // rayas de desgaste a lo largo: claras donde apoyan los rodillos, oscuras en los bordes
  for (let i = 0; i < 26; i++) {
    const y = r() * h, v = r() < 0.6 ? 255 : 110;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.1 + r() * 0.22})`;
    ctx.fillRect(0, y, size, 1 + r() * 5);
  }
  for (const y of [0, h * 0.94]) { ctx.fillStyle = 'rgba(95,95,95,0.5)'; ctx.fillRect(0, y, size, h * 0.06); }
  // empalmes en diagonal
  ctx.strokeStyle = 'rgba(90,90,90,0.85)';
  ctx.lineWidth = Math.max(2, size / 90);
  for (const x of [size * 0.25, size * 0.75]) { ctx.beginPath(); ctx.moveTo(x - h * 0.2, 0); ctx.lineTo(x + h * 0.2, h); ctx.stroke(); }
  // motas
  for (let i = 0; i < 300 * (size / 256); i++) { const v = 120 + r() * 135; ctx.fillStyle = `rgba(${v},${v},${v},0.4)`; ctx.fillRect(r() * size, r() * h, 2, 2); }
  const tex = finish(c, true);
  tex.anisotropy = 8;
  return tex;
}
