// Rotulado y señalización del remolque en un solo atlas de canvas: marca (logo propio de Kobzarenko, el mismo SVG
// de la interfaz), nombre del modelo, regla de nivel, tableros de franjas, cinta reflectiva, ópticas y
// catadióptricos. Dos materiales lo usan: `decal` (con transparencia, calcos planos) y `sign` (opaco, con volumen).
// Todo es dibujo genérico de un remolque agrícola europeo: no representa homologaciones (SUPUESTOS.md §3).
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';
import logoSvg from '../assets/brand/kobzarenko-logo.min.svg?raw';

export interface Cell { u0: number; v0: number; u1: number; v1: number; /** ancho / alto del dibujo */ aspect: number }
export type CellName =
  | 'emblem' | 'wordmark' | 'model' | 'chevron' | 'scale' | 'speed' | 'triangle' | 'plate' | 'tapeYellow' | 'tapeRed' | 'tapeWhite'
  | 'lampRed' | 'lampAmber' | 'lampWhite' | 'reflRed' | 'reflAmber' | 'reflWhite' | 'hook' | 'cluster' | 'yellow' | 'black' | 'headlamp' | 'grille';

const S = 1024;
// x, y, ancho, alto en píxeles del atlas (origen arriba a la izquierda)
const RECT: Record<CellName, [number, number, number, number]> = {
  emblem: [8, 8, 240, 240],
  wordmark: [264, 8, 752, 112],
  model: [264, 132, 752, 116],
  chevron: [8, 264, 128, 256],
  scale: [152, 264, 64, 512],
  speed: [232, 264, 128, 128],
  triangle: [376, 264, 128, 128],
  plate: [520, 264, 256, 64],
  tapeYellow: [520, 344, 496, 32],
  tapeRed: [520, 392, 496, 32],
  tapeWhite: [520, 440, 496, 32],
  lampRed: [232, 408, 64, 64],
  lampAmber: [312, 408, 64, 64],
  lampWhite: [392, 408, 64, 64],
  reflRed: [232, 488, 64, 64],
  reflAmber: [312, 488, 64, 64],
  reflWhite: [392, 488, 64, 64],
  hook: [232, 568, 64, 64],
  yellow: [312, 568, 64, 64],
  black: [392, 568, 64, 64],
  cluster: [520, 488, 256, 96],
  headlamp: [792, 488, 128, 96],
  grille: [520, 600, 256, 176],
};

function cellOf(name: CellName, pad = 2): Cell {
  const [x, y, w, h] = RECT[name];
  return { u0: (x + pad) / S, u1: (x + w - pad) / S, v0: 1 - (y + h - pad) / S, v1: 1 - (y + pad) / S, aspect: w / h };
}

export class DecalAtlas {
  readonly texture: CanvasTexture;
  readonly cells = Object.fromEntries((Object.keys(RECT) as CellName[]).map((k) => [k, cellOf(k)])) as Record<CellName, Cell>;
  private readonly ctx: CanvasRenderingContext2D;
  private model = '';
  private disposed = false;

  constructor(private readonly brand: string, private readonly onUpdate: () => void) {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    this.ctx = c.getContext('2d', { willReadFrequently: true })!;
    this.texture = new CanvasTexture(c);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.minFilter = LinearMipmapLinearFilter;
    this.texture.magFilter = LinearFilter;
    this.texture.anisotropy = 8;
    this.drawStatic();
    this.drawBrandFallback();
    this.loadLogo();
    // el nombre del modelo usa la tipografía de la interfaz cuando está cargada
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    void fonts?.load('800 80px Montserrat').then(() => { if (!this.disposed && this.model) { const m = this.model; this.model = ''; this.setModel(m); } }).catch(() => undefined);
  }

  /** Espejo horizontal de una celda (franjas hacia el otro lado). */
  mirrored(name: CellName): Cell { const c = this.cells[name]; return { ...c, u0: c.u1, u1: c.u0 }; }

  /** Nombre del modelo en el rotulado: se redibuja solo si cambió. */
  setModel(name: string): void {
    if (name === this.model) return;
    this.model = name;
    const [x, y, w, h] = RECT.model, ctx = this.ctx;
    ctx.clearRect(x, y, w, h);
    this.text(name, x, y, w, h, '#f4f4f0');
    this.texture.needsUpdate = true;
    this.onUpdate();
  }

  private text(s: string, x: number, y: number, w: number, h: number, color: string): void {
    const ctx = this.ctx;
    ctx.save();
    let px = h * 0.78;
    ctx.font = `800 ${px}px Montserrat, "Arial Black", Arial, sans-serif`;
    const tw = ctx.measureText(s).width;
    if (tw > w - 8) { px *= (w - 8) / tw; ctx.font = `800 ${px}px Montserrat, "Arial Black", Arial, sans-serif`; }
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x + w / 2, y + h / 2 + px * 0.04);
    ctx.restore();
  }

  /** Mientras llega el SVG: la marca en texto. */
  private drawBrandFallback(): void {
    const [x, y, w, h] = RECT.wordmark;
    this.text(this.brand.toUpperCase(), x, y, w, h, '#f4f4f0');
  }

  /** Logo de la marca (emblema y palabra), en blanco como va pintado sobre la caja. */
  private loadLogo(): void {
    const img = new Image();
    const svg = logoSvg.replaceAll('#22201e', '#f4f4f0').replace('<svg ', '<svg width="1640" height="312" ');
    img.onload = () => {
      if (this.disposed) return;
      const t = document.createElement('canvas');
      t.width = 1640; t.height = 312;
      const tc = t.getContext('2d', { willReadFrequently: true })!;
      tc.drawImage(img, 0, 0, 1640, 312);
      // separa emblema y palabra por la primera franja vacía de columnas
      const a = tc.getImageData(0, 0, 1640, 312).data;
      const used = (px: number) => { for (let py = 0; py < 312; py += 2) if (a[(py * 1640 + px) * 4 + 3] > 24) return true; return false; };
      let e0 = 0, e1 = 0, w0 = 0, w1 = 1639;
      while (e0 < 1640 && !used(e0)) e0++;
      e1 = e0;
      for (let gap = 0; e1 < 1640 && gap < 24; e1++) gap = used(e1) ? 0 : gap + 1;
      e1 -= 24;
      w0 = e1 + 24;
      while (w0 < 1640 && !used(w0)) w0++;
      while (w1 > w0 && !used(w1)) w1--;
      if (e1 <= e0 || w1 <= w0) return;
      const rows = (x0: number, x1: number): [number, number] => {
        let y0 = 311, y1 = 0;
        for (let py = 0; py < 312; py++) for (let px = x0; px <= x1; px += 2) if (a[(py * 1640 + px) * 4 + 3] > 24) { y0 = Math.min(y0, py); y1 = Math.max(y1, py); break; }
        return [y0, y1];
      };
      const fit = (name: CellName, x0: number, x1: number) => {
        const [x, y, w, h] = RECT[name], [y0, y1] = rows(x0, x1), sw = x1 - x0 + 1, sh = y1 - y0 + 1;
        const k = Math.min((w - 12) / sw, (h - 12) / sh), dw = sw * k, dh = sh * k;
        this.ctx.clearRect(x, y, w, h);
        this.ctx.drawImage(t, x0, y0, sw, sh, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      };
      fit('emblem', e0, e1);
      fit('wordmark', w0, w1);
      this.texture.needsUpdate = true;
      this.onUpdate();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  private drawStatic(): void {
    const ctx = this.ctx;
    const fill = (name: CellName, color: string) => { const [x, y, w, h] = RECT[name]; ctx.fillStyle = color; ctx.fillRect(x, y, w, h); return [x, y, w, h] as const; };
    const clip = (name: CellName, draw: (x: number, y: number, w: number, h: number) => void) => {
      const [x, y, w, h] = RECT[name];
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); draw(x, y, w, h); ctx.restore();
    };
    // tablero de franjas diagonales rojas y blancas
    clip('chevron', (x, y, w, h) => {
      ctx.fillStyle = '#f2f1ea'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#c4181a';
      const band = w * 0.36;
      for (let k = -4; k < 8; k++) {
        const o = k * band * 2;
        ctx.beginPath(); ctx.moveTo(x + o, y + h); ctx.lineTo(x + o + band, y + h); ctx.lineTo(x + o + band + h, y); ctx.lineTo(x + o + h, y); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = '#d9d7cf'; ctx.lineWidth = 4; ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    });
    // regla de nivel de carga: marcas cada décimo y zona verde/amarilla/roja abajo
    clip('scale', (x, y, w, h) => {
      ctx.fillStyle = '#efefea'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#34383a';
      for (let i = 1; i < 20; i++) { const major = i % 2 === 0; ctx.fillRect(x + (major ? w * 0.18 : w * 0.5), y + (i / 20) * h - 1, major ? w * 0.82 : w * 0.5, major ? 4 : 2); }
      ([['#c4181a', 0.04], ['#e8b616', 0.5], ['#2d8a3a', 0.93]] as const).forEach(([c, v]) => { ctx.fillStyle = c; ctx.fillRect(x + 4, y + v * h, w * 0.3, h * 0.03); });
    });
    // disco de velocidad
    clip('speed', (x, y, w, h) => {
      ctx.fillStyle = '#f4f4f0'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, w / 2 - 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, w / 2 - 8, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#1c1c1c'; ctx.font = `800 ${h * 0.5}px Montserrat, "Arial Black", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('40', x + w / 2, y + h / 2 + 4);
    });
    // triángulo catadióptrico de remolque
    clip('triangle', (x, y, w, h) => {
      const tri = (m: number) => { ctx.beginPath(); ctx.moveTo(x + w / 2, y + m); ctx.lineTo(x + w - m * 0.9, y + h - m * 0.75); ctx.lineTo(x + m * 0.9, y + h - m * 0.75); ctx.closePath(); };
      ctx.fillStyle = '#b3120f'; tri(4); ctx.fill();
      ctx.fillStyle = '#e02a1c'; tri(14); ctx.fill();
      ctx.fillStyle = '#7d0d0b'; tri(40); ctx.fill();
    });
    // portapatente vacío
    clip('plate', (x, y, w, h) => {
      ctx.fillStyle = '#17191a'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#e9e9e4'; ctx.fillRect(x + 8, y + 8, w - 16, h - 16);
    });
    // cintas reflectivas: color pleno con trama de celdas
    const tape = (name: CellName, base: string, dark: string) => clip(name, (x, y, w, h) => {
      ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = dark;
      for (let i = 0; i < w / 8; i++) for (let j = 0; j < h / 8; j++) if ((i + j) % 2 === 0) ctx.fillRect(x + i * 8, y + j * 8, 7, 7);
    });
    tape('tapeYellow', '#e9c61c', '#e2bd12');
    tape('tapeRed', '#c4181a', '#b81416');
    tape('tapeWhite', '#f0f0ea', '#e6e6de');
    // ópticas: color con estrías; catadióptricos: trama de prismas
    const lamp = (name: CellName, base: string, line: string) => clip(name, (x, y, w, h) => {
      ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = line;
      for (let i = 0; i < w; i += 6) ctx.fillRect(x + i, y, 2, h);
    });
    lamp('lampRed', '#a8140f', '#c2261c'); lamp('lampAmber', '#dc8c12', '#eda52a'); lamp('lampWhite', '#f1efe6', '#ffffff');
    const refl = (name: CellName, base: string, hi: string) => clip(name, (x, y, w, h) => {
      ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = hi;
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { ctx.beginPath(); ctx.arc(x + i * 8 + (j % 2) * 4, y + j * 8, 2.4, 0, Math.PI * 2); ctx.fill(); }
    });
    refl('reflRed', '#b5140f', '#e0372a'); refl('reflAmber', '#e08e10', '#f6b53c'); refl('reflWhite', '#e9e9e2', '#ffffff');
    // calco amarillo del punto de amarre
    clip('hook', (x, y, w, h) => {
      ctx.fillStyle = '#edc417'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + w * 0.5, y + h * 0.16); ctx.lineTo(x + w * 0.5, y + h * 0.5); ctx.arc(x + w * 0.38, y + h * 0.56, w * 0.14, 0, Math.PI * 0.95); ctx.stroke();
    });
    fill('yellow', '#e9c61c');
    fill('black', '#141516');
    // grupo óptico trasero: rojo, ámbar y blanco en una carcasa negra
    clip('cluster', (x, y, w, h) => {
      ctx.fillStyle = '#141516'; ctx.fillRect(x, y, w, h);
      const seg = (x0: number, x1: number, base: string, line: string) => {
        ctx.fillStyle = base; ctx.fillRect(x + x0 * w, y + 8, (x1 - x0) * w, h - 16);
        ctx.fillStyle = line; for (let i = x0 * w + 2; i < x1 * w - 2; i += 6) ctx.fillRect(x + i, y + 8, 2, h - 16);
      };
      seg(0.03, 0.42, '#a8140f', '#c2261c'); seg(0.44, 0.72, '#dc8c12', '#eda52a'); seg(0.74, 0.97, '#f1efe6', '#ffffff');
    });
    // faro delantero del tractor: carcasa oscura con dos ópticas
    clip('headlamp', (x, y, w, h) => {
      ctx.fillStyle = '#1b1d1f'; ctx.fillRect(x, y, w, h);
      for (const k of [0.28, 0.72]) {
        const g = ctx.createRadialGradient(x + w * k, y + h / 2, 2, x + w * k, y + h / 2, h * 0.36);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#dfe4e6'); g.addColorStop(1, '#8d9396');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + w * k, y + h / 2, h * 0.36, 0, Math.PI * 2); ctx.fill();
      }
    });
    // parrilla del tractor: malla oscura
    clip('grille', (x, y, w, h) => {
      ctx.fillStyle = '#17191b'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#2f3336';
      for (let j = 0; j < h; j += 11) ctx.fillRect(x, y + j, w, 4);
      ctx.fillStyle = '#101112';
      for (let i = 0; i < w; i += 32) ctx.fillRect(x + i, y, 3, h);
    });
  }

  dispose(): void { this.disposed = true; this.texture.dispose(); }
}
