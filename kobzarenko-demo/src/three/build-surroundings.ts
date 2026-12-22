// Entorno del predio (escena "Site"): la estación está en el playón de un corralón de materiales, dentro de un
// polígono industrial. Calles con cordón, vereda y cantero, salidas del carril, columnas de alumbrado, señales,
// boxes de áridos, galpones de chapa, oficina y arbolado. Todo es ambientación (supuesto, ver NOTAS.md).
// La distribución sale de surroundings-plan.ts (pura, con tests); acá solo se arma la geometría.
//
// Rendimiento: todo va fusionado por material (≈20 mallas en high, ≈12 en low), sin animaciones. Los objetos de
// este módulo no entran al mapa de sombras del sol (su frustum cubre solo el predio): llevan sombras proyectadas
// planas, calculadas con la dirección del sol del cielo.
import {
  BufferGeometry, CanvasTexture, IcosahedronGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, LessDepth, LinearFilter, LinearMipmapLinearFilter,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type Material, type Object3D, type Texture,
} from 'three';
import type { FiboConfig } from '../config/types';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SUN_DIR, type Models } from './env-assets';
import { heapGeometry, Kit, mat4 } from './kit';
import type { MaterialLib } from './materials';
import { addAntiTile, addDirt, addMacroVariation, patchMaterial } from './patch';
import type { Plan } from './plan';
import type { TierSettings } from './quality';
import { ENV, rng, surroundingsLayout, type Layout, type Rect, type Shed } from './surroundings-plan';

type V3 = [number, number, number];
type UV4 = [number, number, number, number];
type RGB = [number, number, number];

/** Acumulador de cuadriláteros (posición, normal, uv y color por vértice) para una sola malla. */
class Quads {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private col: number[] = []; private idx: number[] = [];
  /** a, b, c, d en sentido antihorario visto desde afuera; uv = [u0, v0, u1, v1] (a abajo-izquierda). */
  quad(a: V3, b: V3, c: V3, d: V3, uv: UV4, color: RGB = [1, 1, 1], normal?: V3): void {
    const n = normal ?? cross(sub(b, a), sub(d, a));
    const i = this.pos.length / 3;
    this.pos.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) { this.nor.push(...n); this.col.push(...color); }
    this.uv.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Triángulo con normal, uv y color por vértice. */
  tri(p: [V3, V3, V3], n: [V3, V3, V3], uv: [number, number][], c: [RGB, RGB, RGB]): void {
    const i = this.pos.length / 3;
    for (let k = 0; k < 3; k++) { this.pos.push(...p[k]); this.nor.push(...n[k]); this.uv.push(uv[k][0], uv[k][1]); this.col.push(...c[k]); }
    this.idx.push(i, i + 1, i + 2);
  }
  /** Rectángulo horizontal a la altura y, con uv en metros divididos por `tile`. */
  flat(r: Rect, y: number, tile = 1, color?: RGB): void {
    this.quad([r.x0, y, r.z1], [r.x1, y, r.z1], [r.x1, y, r.z0], [r.x0, y, r.z0], [r.x0 / tile, -r.z1 / tile, r.x1 / tile, -r.z0 / tile], color, [0, 1, 0]);
  }
  /** Losa: tapa y cuatro costados (cordón). */
  slab(r: Rect, h: number, tile = 1, color?: RGB): void {
    this.flat(r, h, tile, color);
    const s = (a: V3, b: V3) => this.quad(a, b, [b[0], h, b[2]], [a[0], h, a[2]], [0, 0, Math.hypot(b[0] - a[0], b[2] - a[2]) / tile, h / tile], color);
    s([r.x0, 0, r.z1], [r.x1, 0, r.z1]); s([r.x1, 0, r.z1], [r.x1, 0, r.z0]); s([r.x1, 0, r.z0], [r.x0, 0, r.z0]); s([r.x0, 0, r.z0], [r.x0, 0, r.z1]);
  }
  /** Prisma apoyado en y0: cuatro caras con `side` y tapa con `top` (uv de celda de atlas). */
  box(r: Rect, y0: number, y1: number, side: UV4, top: UV4, color?: RGB): void {
    const s = (a: V3, b: V3) => this.quad(a, b, [b[0], y1, b[2]], [a[0], y1, a[2]], side, color);
    s([r.x0, y0, r.z1], [r.x1, y0, r.z1]); s([r.x1, y0, r.z1], [r.x1, y0, r.z0]); s([r.x1, y0, r.z0], [r.x0, y0, r.z0]); s([r.x0, y0, r.z0], [r.x0, y0, r.z1]);
    this.quad([r.x0, y1, r.z1], [r.x1, y1, r.z1], [r.x1, y1, r.z0], [r.x0, y1, r.z0], top, color, [0, 1, 0]);
  }
  get empty(): boolean { return !this.idx.length; }
  geometry(withColor: boolean): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    if (withColor) g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
function cross(a: V3, b: V3): V3 {
  const n: V3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const l = Math.hypot(n[0], n[1], n[2]) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

// ---------- Texturas propias (canvas) ----------

const CELLS = 4;
/** uv de una celda del atlas de detalles (con margen para que los mipmaps no mezclen celdas). */
function cell(i: number, inset = 0.012): UV4 {
  const cx = i % CELLS, cy = Math.floor(i / CELLS), s = 1 / CELLS;
  return [cx * s + inset, 1 - (cy + 1) * s + inset, (cx + 1) * s - inset, 1 - cy * s - inset];
}
const D = { roller: 0, rollerLight: 1, door: 2, band: 3, plinth: 4, plaster: 5, rooflight: 6, trim: 7, giveWay: 8, speed: 9, panel: 10, window: 11, membrane: 12, hedge: 13, pallet: 14, bags: 15 };

/** Atlas de detalles de edificios y señales viales genéricas (sin marcas ni textos de terceros). */
function detailAtlas(size: number): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  const s = size / CELLS;
  const r = rng(91);
  const at = (i: number, draw: (s: number) => void) => { x.save(); x.translate((i % CELLS) * s, Math.floor(i / CELLS) * s); x.beginPath(); x.rect(0, 0, s, s); x.clip(); draw(s); x.restore(); };
  const grime = (alpha: number, n = 60) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(40,36,30,${alpha * r()})`; const w = 1 + r() * 3; x.fillRect(r() * s, r() * s, w, s * (0.1 + r() * 0.5)); } };
  const slats = (base: string, dark: string) => (q: number) => {
    x.fillStyle = base; x.fillRect(0, 0, q, q);
    const n = 22;
    for (let i = 0; i < n; i++) { const y = (i * q) / n; const g = x.createLinearGradient(0, y, 0, y + q / n); g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(0.7, 'rgba(0,0,0,0.0)'); g.addColorStop(1, dark); x.fillStyle = g; x.fillRect(0, y, q, q / n); }
    x.fillStyle = 'rgba(30,30,30,0.55)'; x.fillRect(0, 0, q * 0.03, q); x.fillRect(q * 0.97, 0, q * 0.03, q); x.fillRect(0, 0, q, q * 0.035);
    grime(0.1);
    x.fillStyle = 'rgba(25,22,18,0.25)'; x.fillRect(0, q * 0.93, q, q * 0.07);
  };
  at(D.roller, slats('#6f7c86', 'rgba(0,0,0,0.3)'));
  at(D.rollerLight, slats('#c9cdcc', 'rgba(0,0,0,0.22)'));
  at(D.door, (q) => { x.fillStyle = '#4f5a60'; x.fillRect(0, 0, q, q); x.fillStyle = '#3c454a'; x.fillRect(q * 0.06, q * 0.04, q * 0.88, q * 0.96); x.fillStyle = '#59656c'; x.fillRect(q * 0.1, q * 0.07, q * 0.8, q * 0.9); x.fillStyle = '#1c2226'; x.fillRect(q * 0.2, q * 0.12, q * 0.6, q * 0.28); x.fillStyle = '#c8c8c0'; x.fillRect(q * 0.76, q * 0.52, q * 0.08, q * 0.03); grime(0.08, 20); });
  at(D.band, (q) => {
    x.fillStyle = '#2a3238'; x.fillRect(0, 0, q, q);
    const g = x.createLinearGradient(0, 0, q, q); g.addColorStop(0, '#43525c'); g.addColorStop(0.5, '#1f282e'); g.addColorStop(1, '#394750'); x.fillStyle = g; x.fillRect(0, q * 0.08, q, q * 0.84);
    x.fillStyle = 'rgba(190,205,215,0.16)'; x.beginPath(); x.moveTo(q * 0.1, q * 0.92); x.lineTo(q * 0.45, q * 0.08); x.lineTo(q * 0.6, q * 0.08); x.lineTo(q * 0.25, q * 0.92); x.fill();
    x.fillStyle = '#d7d9d6'; x.fillRect(0, 0, q, q * 0.08); x.fillRect(0, q * 0.92, q, q * 0.08); x.fillRect(0, 0, q * 0.04, q); x.fillRect(q * 0.96, 0, q * 0.04, q); x.fillRect(q * 0.485, 0, q * 0.03, q);
  });
  at(D.plinth, (q) => { x.fillStyle = '#9d9a92'; x.fillRect(0, 0, q, q); for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '60,58,52' : '225,222,214'},${0.05 + r() * 0.1})`; x.fillRect(r() * q, r() * q, 1 + r() * 2, 1 + r() * 2); } const g = x.createLinearGradient(0, 0, 0, q); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(50,42,30,0.35)'); x.fillStyle = g; x.fillRect(0, 0, q, q); grime(0.12); });
  at(D.plaster, (q) => { x.fillStyle = '#d9d6cd'; x.fillRect(0, 0, q, q); for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(110,104,92,${0.03 + r() * 0.05})`; x.fillRect(r() * q, r() * q, 2 + r() * 5, 2 + r() * 5); } grime(0.07, 40); const g = x.createLinearGradient(0, 0, 0, q); g.addColorStop(0, 'rgba(60,55,45,0.18)'); g.addColorStop(0.12, 'rgba(0,0,0,0)'); g.addColorStop(0.85, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(70,60,45,0.3)'); x.fillStyle = g; x.fillRect(0, 0, q, q); });
  at(D.rooflight, (q) => { x.fillStyle = '#cfd6d2'; x.fillRect(0, 0, q, q); for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(120,135,130,${0.18 + r() * 0.1})`; x.fillRect((i * q) / 14, 0, q / 40, q); } grime(0.1, 40); });
  at(D.trim, (q) => { x.fillStyle = '#3a3f43'; x.fillRect(0, 0, q, q); grime(0.1, 30); });
  at(D.giveWay, (q) => {
    x.fillStyle = '#8f9496'; x.fillRect(0, 0, q, q);
    const tri = (k: number, col: string) => { x.fillStyle = col; x.beginPath(); x.moveTo(q * (0.5 - 0.46 * k), q * (0.5 - 0.4 * k)); x.lineTo(q * (0.5 + 0.46 * k), q * (0.5 - 0.4 * k)); x.lineTo(q * 0.5, q * (0.5 + 0.42 * k)); x.closePath(); x.fill(); };
    tri(1, '#f4f4f0'); tri(0.92, '#c8231c'); tri(0.58, '#f4f4f0');
  });
  at(D.speed, (q) => {
    x.fillStyle = '#8f9496'; x.fillRect(0, 0, q, q);
    const disc = (k: number, col: string) => { x.fillStyle = col; x.beginPath(); x.arc(q / 2, q / 2, q * 0.46 * k, 0, Math.PI * 2); x.fill(); };
    disc(1, '#f4f4f0'); disc(0.94, '#c8231c'); disc(0.72, '#f4f4f0');
    x.fillStyle = '#1b1b1b'; x.font = `700 ${q * 0.42}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('20', q / 2, q * 0.53);
  });
  at(D.panel, (q) => { x.fillStyle = '#b9bdbd'; x.fillRect(0, 0, q, q); grime(0.06, 30); });
  at(D.window, (q) => {
    x.fillStyle = '#d9d6cd'; x.fillRect(0, 0, q, q);
    x.fillStyle = '#5e666b'; x.fillRect(q * 0.12, q * 0.2, q * 0.76, q * 0.58);
    const g = x.createLinearGradient(0, q * 0.2, q, q * 0.8); g.addColorStop(0, '#4c5d68'); g.addColorStop(0.55, '#1e272d'); g.addColorStop(1, '#3d4c55'); x.fillStyle = g; x.fillRect(q * 0.15, q * 0.23, q * 0.7, q * 0.52);
    x.fillStyle = '#5e666b'; x.fillRect(q * 0.49, q * 0.2, q * 0.025, q * 0.58);
    x.fillStyle = 'rgba(70,62,50,0.25)'; x.fillRect(q * 0.12, q * 0.78, q * 0.76, q * 0.06); x.fillStyle = '#b5b2a9'; x.fillRect(q * 0.1, q * 0.78, q * 0.8, q * 0.025);
  });
  at(D.membrane, (q) => { x.fillStyle = '#5b5d5c'; x.fillRect(0, 0, q, q); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '30,30,30' : '150,150,146'},${0.08 + r() * 0.12})`; x.fillRect(r() * q, r() * q, 1 + r() * 2, 1 + r() * 2); } });
  at(D.hedge, (q) => {
    x.fillStyle = '#2f4424'; x.fillRect(0, 0, q, q);
    for (let i = 0; i < 900; i++) { const g = 60 + r() * 70; x.fillStyle = `rgba(${g * 0.55},${g},${g * 0.35},${0.35 + r() * 0.4})`; x.beginPath(); x.ellipse(r() * q, r() * q, 1 + r() * 2.5, 0.6 + r() * 1.6, r() * 3, 0, Math.PI * 2); x.fill(); }
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(12,20,8,${0.3 + r() * 0.4})`; x.fillRect(r() * q, r() * q, 1 + r() * 2, 1 + r() * 2); }
  });
  at(D.pallet, (q) => {
    x.fillStyle = '#3a2c1c'; x.fillRect(0, 0, q, q);
    for (let i = 0; i < 7; i++) { x.fillStyle = `rgb(${150 + r() * 30},${118 + r() * 24},${78 + r() * 18})`; x.fillRect(0, (i * q) / 7 + 1, q, q / 7 - 3); }
    for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(70,50,30,${0.1 + r() * 0.2})`; x.fillRect(r() * q, r() * q, 4 + r() * 14, 1); }
  });
  at(D.bags, (q) => {
    // capas de bolsas o bloques bajo film estirable (se tiñe por vértice)
    x.fillStyle = '#d9d7d0'; x.fillRect(0, 0, q, q);
    const rows = 6;
    for (let j = 0; j < rows; j++) for (let i = 0; i < 3; i++) { const w = q / 3, h = q / rows, ox = j % 2 ? w / 2 : 0; x.fillStyle = `rgba(${90 + r() * 40},${88 + r() * 40},${80 + r() * 40},0.22)`; x.fillRect(i * w + ox - w / 2 + 1, j * h + 1, w - 2, h - 2); x.strokeStyle = 'rgba(40,38,34,0.5)'; x.lineWidth = 1; x.strokeRect(i * w + ox - w / 2 + 0.5, j * h + 0.5, w, h); x.strokeRect(i * w + ox + w / 2 + 0.5, j * h + 0.5, w, h); }
    for (let i = 0; i < 16; i++) { x.strokeStyle = `rgba(255,255,255,${0.12 + r() * 0.2})`; x.lineWidth = 1 + r() * 2; x.beginPath(); x.moveTo(r() * q, 0); x.lineTo(r() * q, q); x.stroke(); }
  });
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4;
  return t;
}

/** Desgaste de la pintura vial: ruido con huecos (alphaTest), en metros. */
function wearTexture(size: number): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  const r = rng(13);
  x.fillStyle = '#fff'; x.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 6; i++) { const g = Math.floor(r() * 150); x.fillStyle = `rgba(${g},${g},${g},${0.25 + r() * 0.5})`; const w = 1 + r() * 4; x.fillRect(r() * size, r() * size, w, w * (0.5 + r())); }
  for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(0,0,0,${0.5 + r() * 0.4})`; x.beginPath(); x.ellipse(r() * size, r() * size, 3 + r() * 12, 2 + r() * 6, r() * 3, 0, Math.PI * 2); x.fill(); }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter;
  return t;
}

// ---------- Materiales ----------

/**
 * Desvanecido cerca de la cámara (tramado): los objetos altos que quedan dentro del alcance de la órbita (árboles
 * de alineación, boxes de áridos) nunca tapan la vista ni dejan a la cámara "adentro".
 */
function addNearFade(mat: Material, r0: number, r1: number): void {
  patchMaterial(mat, `near-${r0}-${r1}`, (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
    {
      float rkNd = length(vViewPosition);
      float rkNn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (rkNd < ${r0.toFixed(2)} + ${(r1 - r0).toFixed(2)} * rkNn) discard;
    }`);
  });
}

interface Mats {
  asphalt: MeshStandardMaterial; paving: MeshStandardMaterial; grass: MeshStandardMaterial; clad: MeshStandardMaterial; detail: MeshStandardMaterial;
  trees: MeshStandardMaterial; mark: MeshStandardMaterial; shadow: MeshBasicMaterial; block: MeshStandardMaterial; sand: MeshStandardMaterial; gravel: MeshStandardMaterial;
  car: MeshStandardMaterial;
  /** Copia los mapas que la biblioteca cambia al llegar las texturas KTX2. */
  sync(): void;
  kit: Object3D | null;
  geoms: Map<string, BufferGeometry>;
}
const cache = new WeakMap<MaterialLib, Mats>();

function materials(lib: MaterialLib, tier: TierSettings): Mats {
  let m = cache.get(lib);
  if (m) return m;
  const mirrors: { src: MeshStandardMaterial; dst: MeshStandardMaterial; seen: number }[] = [];
  const mirror = (key: 'asphalt' | 'block' | 'sand' | 'gravel'): MeshStandardMaterial => {
    const src = lib.m[key] as MeshStandardMaterial;
    const dst = src.clone();
    mirrors.push({ src, dst, seen: -1 });
    return dst;
  };
  const std = (color: string, roughness: number, metalness: number, extra: Partial<MeshStandardMaterial> = {}) => Object.assign(new MeshStandardMaterial({ color: new Color(color), roughness, metalness }), extra);
  const asphalt = mirror('asphalt');
  asphalt.vertexColors = true;
  addMacroVariation(asphalt, { scale: 34, amount: 0.75, tint: [0.3, 0.29, 0.27] });
  const block = mirror('block'), sand = mirror('sand'), gravel = mirror('gravel');
  for (const f of [block, sand, gravel]) addNearFade(f, 2.2, 4.4);
  const paving = std('#c4c1b8', 0.92, 0, { map: (lib.m.concrete as MeshStandardMaterial).map });
  addMacroVariation(paving, { scale: 9, amount: 0.5, tint: [0.4, 0.38, 0.33] });
  const grass = std('#ffffff', 1, 0, { map: (lib.m.grass as MeshStandardMaterial).map, color: (lib.m.grass as MeshStandardMaterial).color.clone() });
  addMacroVariation(grass, { scale: 16, amount: 0.6, tint: [0.3, 0.3, 0.13] });
  addAntiTile(grass);
  const clad = std('#ffffff', 0.5, 0.35, { map: (lib.m.shed as MeshStandardMaterial).map, vertexColors: true });
  addDirt(clad, { top: 2.2, bottom: 0, amount: 0.3 });
  const detail = std('#ffffff', 0.62, 0.1, { map: detailAtlas(tier.tier === 'low' ? 256 : 512), vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const trees = std('#ffffff', 0.95, 0, { side: DoubleSide, alphaTest: 0.36, visible: false, vertexColors: true });
  // las vistas del atlas traen sombras internas muy cerradas: se levantan (gamma) antes de teñir por árbol
  patchMaterial(trees, 'tree-lift', (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(0.72));`).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
  // misma luz por las dos caras: la normal del vértice sin invertir (en las tarjetas apunta al cielo y en las copas
  // sale del centro de la copa), así ningún plano queda negro por estar de espaldas
  normal = normalize(vNormal);`);
  });
  const wear = wearTexture(256);
  wear.repeat.set(1 / 3, 1 / 3);
  const mark = std('#d6d5cc', 0.8, 0, { alphaMap: wear, alphaTest: 0.42, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  // sombras planas: escriben profundidad y comparan con "menor", así dos sombras superpuestas no oscurecen dos veces
  const shadow = new MeshBasicMaterial({ color: 0x0b0d12, transparent: true, opacity: 0.4, depthFunc: LessDepth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const car = std('#ffffff', 0.42, 0.35, { vertexColors: true });
  addNearFade(car, 2.4, 4.6);
  m = {
    asphalt, paving, grass, clad, detail, trees, mark, shadow, block, sand, gravel, car, kit: null, geoms: new Map(),
    sync() {
      for (const mr of mirrors) {
        if (mr.seen === mr.src.version) continue;
        mr.seen = mr.src.version;
        mr.dst.map = mr.src.map; mr.dst.normalMap = mr.src.normalMap; mr.dst.roughnessMap = mr.src.roughnessMap;
        mr.dst.roughness = mr.src.roughness; mr.dst.color.copy(mr.src.color);
        // sin texturas KTX2 (low, o antes de que lleguen) el asfalto procedural es mucho más oscuro que el playón
        // del predio: se lleva a su tono para que el borde del predio no marque un escalón
        if (mr.dst === asphalt && !mr.src.roughnessMap) mr.dst.color.set('#b9b6ae');
        mr.dst.needsUpdate = true;
      }
    },
  };
  cache.set(lib, m);
  return m;
}

/** Texturas del GLB del entorno (chapa, pasto, vereda, tarjetas de árboles): se toman de sus materiales. */
function adoptKit(M: Mats, kit: Object3D): void {
  if (M.kit === kit) return;
  M.kit = kit;
  const src: Record<string, MeshStandardMaterial> = {};
  kit.traverse((o) => { const mm = (o as Mesh).material as MeshStandardMaterial | undefined; if (mm?.name) src[mm.name] = mm; });
  const tile = (t: Texture | null, meters: number): Texture | null => { if (t) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1 / meters, 1 / meters); t.anisotropy = 8; t.needsUpdate = true; } return t; };
  if (src.cladding?.map) {
    // la chapa del GLB tiene ≈11 nervios por repetición: 2,2 m de ancho; las uv de los galpones están en metros
    M.clad.map = tile(src.cladding.map, 2.2);
    M.clad.normalMap = tile(src.cladding.normalMap, 2.2);
    M.clad.needsUpdate = true;
  }
  if (src.grass?.map) { M.grass.map = tile(src.grass.map, 3.2); M.grass.color.set('#b9c79a'); M.grass.needsUpdate = true; }
  if (src.paving?.map) { M.paving.map = tile(src.paving.map, 2.4); M.paving.color.set('#d8d5cc'); M.paving.needsUpdate = true; }
  if (src.trees?.map) {
    M.trees.map = src.trees.map;
    M.trees.color.setRGB(1.18, 1.5, 1.05); // y se corren del oliva al verde // las vistas se renderizaron sin tone mapping: quedan oscuras
    M.trees.visible = true;
    M.trees.needsUpdate = true;
  }
}

// ---------- Geometría ----------

const TINTS: RGB[] = [[0.82, 0.83, 0.82], [0.9, 0.88, 0.8], [0.62, 0.66, 0.7], [0.7, 0.72, 0.66], [0.52, 0.55, 0.57], [0.86, 0.86, 0.84]];
const ROOFS: RGB[] = [[0.3, 0.32, 0.34], [0.42, 0.44, 0.45], [0.26, 0.28, 0.3], [0.5, 0.5, 0.48]];
const PITCH = Math.tan((7 * Math.PI) / 180);

/**
 * Galpón de chapa trapezoidal a dos aguas (cumbrera paralela al frente): paredes y techo en `clad` (uv en metros,
 * nervios verticales y a favor de la pendiente), zócalo, portones enrollables, puerta, ventanas, canaleta, bajadas
 * y lucernarios en `det` (atlas).
 */
function shed(clad: Quads, det: Quads, s: Shed, full: boolean): void {
  const r = rng(s.seed);
  const alongX = s.front === 'n' || s.front === 's';
  // marco local: u a lo largo del frente, v hacia el fondo; (0, 0) es la esquina izquierda del frente visto desde afuera
  const L = alongX ? s.x1 - s.x0 : s.z1 - s.z0, Dp = alongX ? s.z1 - s.z0 : s.x1 - s.x0;
  const P = (u: number, y: number, v: number): V3 => {
    switch (s.front) {
      case 's': return [s.x0 + u, y, s.z0 + v]; // frente en z0 mirando a −Z… visto desde afuera la izquierda es x1
      case 'n': return [s.x1 - u, y, s.z1 - v];
      case 'w': return [s.x0 + v, y, s.z1 - u];
      default: return [s.x1 - v, y, s.z0 + u];
    }
  };
  const h = s.h, ridge = h + (Dp / 2) * PITCH;
  const wall = TINTS[s.tint % TINTS.length], roof = ROOFS[s.seed % ROOFS.length];
  const T = 1; // uv en metros (la repetición la da la textura)
  // El frente visto desde afuera recorre u en sentido tal que la normal sale hacia −v.
  const wq = (u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, len: number) => clad.quad(P(u0, y0, v0), P(u1, y0, v1), P(u1, y1, v1), P(u0, y1, v0), [0, y0 / T, len / T, y1 / T], wall);
  const flip = true; // las cuatro orientaciones de P conservan la mano: siempre hay que invertir el recorrido
  const W = (u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, len: number) => (flip ? wq(u1, v1, u0, v0, y0, y1, len) : wq(u0, v0, u1, v1, y0, y1, len));
  W(0, 0, L, 0, 0, h, L); // frente
  W(L, Dp, 0, Dp, 0, h, L); // fondo
  for (const [ua, va, ub, vb] of [[L, 0, L, Dp], [0, Dp, 0, 0]] as const) {
    W(ua, va, ub, vb, 0, h, Dp);
    // hastial: triángulo hasta la cumbrera
    const a = P(ua, h, va), b = P(ub, h, vb), c = P(ua, ridge, Dp / 2);
    if (flip) clad.quad(b, a, c, c, [0, h, Dp, ridge], wall); else clad.quad(a, b, c, c, [0, h, Dp, ridge], wall);
  }
  // techo: dos aguas con alero de 0,3 m
  const ov = 0.3, sl = Math.hypot(Dp / 2 + ov, (Dp / 2 + ov) * PITCH);
  const eave = h - ov * PITCH;
  const rq = (a: V3, b: V3, c: V3, d: V3, uv: UV4, col: RGB, q: Quads = clad) => (flip ? q.quad(b, a, d, c, uv, col) : q.quad(a, b, c, d, uv, col));
  rq(P(-ov, eave, -ov), P(L + ov, eave, -ov), P(L + ov, ridge, Dp / 2), P(-ov, ridge, Dp / 2), [0, 0, L + 2 * ov, sl], roof);
  rq(P(L + ov, eave, Dp + ov), P(-ov, eave, Dp + ov), P(-ov, ridge, Dp / 2), P(L + ov, ridge, Dp / 2), [0, 0, L + 2 * ov, sl], roof);
  // detalles sobre el frente (desplazados 3 cm hacia afuera)
  const o = -0.04;
  const front = (u0: number, u1: number, y0: number, y1: number, c: number, col: RGB = [1, 1, 1], out = o) => rq(P(u0, y0, out), P(u1, y0, out), P(u1, y1, out), P(u0, y1, out), cell(c), col, det);
  // lucernarios (se ven desde arriba)
  const nl = Math.max(1, Math.floor(L / 9));
  for (let i = 0; i < nl; i++) {
    const u = ((i + 0.5) * L) / nl;
    for (const side of [0, 1]) {
      const v0 = side ? Dp * 0.92 : Dp * 0.08, v1 = side ? Dp * 0.58 : Dp * 0.42;
      const y0 = h + Math.min(v0, Dp - v0) * PITCH + 0.05, y1 = h + Math.min(v1, Dp - v1) * PITCH + 0.05;
      if (side) rq(P(u + 0.6, y0, v0), P(u - 0.6, y0, v0), P(u - 0.6, y1, v1), P(u + 0.6, y1, v1), cell(D.rooflight), [1, 1, 1], det);
      else rq(P(u - 0.6, y0, v0), P(u + 0.6, y0, v0), P(u + 0.6, y1, v1), P(u - 0.6, y1, v1), cell(D.rooflight), [1, 1, 1], det);
    }
  }
  // portones enrollables y puerta de servicio
  const nd = Math.max(1, Math.floor(L / 15));
  const doorCol: RGB = [0.75 + r() * 0.25, 0.75 + r() * 0.25, 0.8 + r() * 0.2];
  const light = r() < 0.4;
  const office = full && L > 34 ? 9 + r() * 4 : 0; // tramo de oficinas en un extremo
  const span = (L - office) / nd;
  for (let i = 0; i < nd; i++) {
    const u = office + (i + 0.5) * span + (r() - 0.5) * 2;
    const dw = 4.2, dh = Math.min(4.6, h - 1.2);
    front(u - dw / 2, u + dw / 2, 0, dh, light ? D.rollerLight : D.roller, doorCol);
    if (full) {
      front(u - dw / 2 - 0.12, u + dw / 2 + 0.12, dh, dh + 0.22, D.trim);
      front(u + dw / 2 + 0.9, u + dw / 2 + 1.9, 0, 2.1, D.door);
    }
  }
  if (!full) return;
  // zócalo de hormigón (frente y laterales), canaleta y bajadas
  const segs = Math.ceil(L / 6);
  for (let i = 0; i < segs; i++) {
    const u0 = (i * L) / segs, u1 = ((i + 1) * L) / segs;
    // no tapa los portones: el zócalo queda detrás (out menor) y los portones se dibujan más afuera
    rq(P(u0, 0, -0.02), P(u1, 0, -0.02), P(u1, 0.5, -0.02), P(u0, 0.5, -0.02), cell(D.plinth), [1, 1, 1], det);
  }
  front(-ov, L + ov, eave - 0.2, eave - 0.02, D.trim, [1, 1, 1], -ov - 0.02);
  for (let u = 0.4; u < L; u += Math.max(8, L / Math.round(L / 11))) front(u, u + 0.11, 0.1, eave - 0.2, D.trim, [1, 1, 1], -0.09);
  if (office) {
    // oficinas en el extremo izquierdo: dos franjas de ventanas y puerta
    for (const y of h > 6.2 ? [1.1, 4.0] : [1.2]) for (let u = 1.2; u + 2.4 < office - 0.6; u += 2.6) front(u, u + 2.4, y, y + 1.5, D.band);
    front(office - 1.6, office - 0.5, 0, 2.15, D.door);
  }
}

/** Edificio de oficinas del corralón: dos plantas, techo plano con parapeto, ventanas repetidas. */
function officeBlock(det: Quads, s: Shed): void {
  const h = s.h;
  const wallAt = (a: V3, b: V3) => {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(len / 2.8));
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const p = (t: number, y: number): V3 => [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t];
      det.quad(p(t0, 0), p(t1, 0), p(t1, 0.5), p(t0, 0.5), cell(D.plinth));
      det.quad(p(t0, 0.5), p(t1, 0.5), p(t1, 3.4), p(t0, 3.4), cell(D.window));
      det.quad(p(t0, 3.4), p(t1, 3.4), p(t1, 6.3), p(t0, 6.3), cell(D.window));
      det.quad(p(t0, 6.3), p(t1, 6.3), p(t1, h), p(t0, h), cell(D.trim));
    }
  };
  wallAt([s.x0, 0, s.z1], [s.x1, 0, s.z1]); wallAt([s.x1, 0, s.z1], [s.x1, 0, s.z0]); wallAt([s.x1, 0, s.z0], [s.x0, 0, s.z0]); wallAt([s.x0, 0, s.z0], [s.x0, 0, s.z1]);
  det.quad([s.x0, h - 0.25, s.z1], [s.x1, h - 0.25, s.z1], [s.x1, h - 0.25, s.z0], [s.x0, h - 0.25, s.z0], cell(D.membrane), [1, 1, 1], [0, 1, 0]);
}

/** Sombra plana de un prisma de planta rectangular: la planta corrida por el sol y los cuatro faldones que la unen. */
function boxShadow(sh: Quads, r: Rect, h: number, y: number): void {
  const dx = (-SUN_DIR.x / SUN_DIR.y) * h, dz = (-SUN_DIR.z / SUN_DIR.y) * h;
  const c: [number, number][] = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]];
  const up: V3 = [0, 1, 0], uv: UV4 = [0, 0, 1, 1];
  sh.quad([c[0][0] + dx, y, c[0][1] + dz], [c[1][0] + dx, y, c[1][1] + dz], [c[2][0] + dx, y, c[2][1] + dz], [c[3][0] + dx, y, c[3][1] + dz], uv, undefined, up);
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4];
    // el orden de los vértices depende del lado: se emiten las dos orientaciones (el material es de una cara)
    const q: V3[] = [[a[0], y, a[1]], [b[0], y, b[1]], [b[0] + dx, y, b[1] + dz], [a[0] + dx, y, a[1] + dz]];
    const area = (q[1][0] - q[0][0]) * (q[3][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[3][0] - q[0][0]);
    if (Math.abs(area) < 1e-4) continue;
    if (area < 0) sh.quad(q[0], q[1], q[2], q[3], uv, undefined, up); else sh.quad(q[1], q[0], q[3], q[2], uv, undefined, up);
  }
}

/** Sombra de una copa: polígono de 10 lados corrido por el sol. */
function blobShadow(sh: Quads, x: number, z: number, h: number, rad: number, y: number): void {
  const k = 0.62 * h;
  const cx = x + (-SUN_DIR.x / SUN_DIR.y) * k, cz = z + (-SUN_DIR.z / SUN_DIR.y) * k;
  const n = 10, up: V3 = [0, 1, 0];
  const p = (i: number): V3 => { const a = (i / n) * Math.PI * 2, rr = rad * (0.82 + 0.18 * Math.sin(i * 2.3 + x)); return [cx + Math.cos(a) * rr, y, cz - Math.sin(a) * rr * 0.9]; };
  for (let i = 0; i < n; i += 2) sh.quad([cx, y, cz], p(i), p(i + 1), p(i + 2), [0, 0, 1, 1], undefined, up);
}

function meshOf(q: Quads, mat: Material, name: string, color = false, receive = false, tier?: TierSettings): Mesh | null {
  if (q.empty) return null;
  const m = new Mesh(q.geometry(color), mat);
  m.name = name;
  m.castShadow = false;
  m.receiveShadow = receive && !!tier?.shadows;
  m.matrixAutoUpdate = false;
  return m;
}

/** Galpones, oficina, arbolado lejano y sus sombras: no dependen del plan; la geometría se arma una vez por biblioteca. */
function fixedGeometry(M: Mats, L: Layout, low: boolean, withTrees: boolean): { clad: BufferGeometry; det: BufferGeometry; shadow: BufferGeometry } {
  const key = `fixed:${low}:${withTrees}`;
  const hit = M.geoms.get(`${key}:clad`);
  if (hit) return { clad: hit, det: M.geoms.get(`${key}:det`)!, shadow: M.geoms.get(`${key}:shadow`)! };
  const clad = new Quads(), det = new Quads(), sh = new Quads();
  for (const s of L.sheds) {
    shed(clad, det, s, !low && s.row === 0);
    boxShadow(sh, s, s.h + ((s.front === 'n' || s.front === 's' ? s.z1 - s.z0 : s.x1 - s.x0) / 4) * PITCH, 0.03);
  }
  officeBlock(det, L.office);
  boxShadow(sh, L.office, L.office.h, 0.03);
  if (withTrees) for (const t of L.trees) if (!t.near) blobShadow(sh, t.x, t.z, t.h, t.h * 0.34, 0.03);
  const out = { clad: clad.geometry(true), det: det.geometry(true), shadow: sh.geometry(false) };
  M.geoms.set(`${key}:clad`, out.clad); M.geoms.set(`${key}:det`, out.det); M.geoms.set(`${key}:shadow`, out.shadow);
  return out;
}

const ICO = new IcosahedronGeometry(1, 1);
const hash = (a: number, b: number, c = 0): number => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

/**
 * Árbol con volumen (los de alineación, los más cercanos a la cámara): tronco y ramas como prismas y la copa como
 * "matas" (icosferas deformadas) con la vista cenital del follaje del atlas sobre la superficie, en recorte alfa,
 * y un núcleo opaco oscuro detrás de los huecos. Las normales salen del centro de la copa: se sombrea como un
 * volumen (un lado al sol, otro en sombra) sin saltos entre matas. Todo en la misma malla que las tarjetas lejanas.
 */
function treeVolume(q: Quads, x: number, z: number, h: number, low: boolean): void {
  const seed = hash(x, z) * 1000;
  const rnd = (k: number) => hash(seed, k, 3.3);
  const tone = 0.86 + 0.2 * rnd(1), warm = rnd(2);
  const leaf: RGB = [tone * (0.92 + 0.16 * warm), tone, tone * (0.72 + 0.12 * (1 - warm))];
  const R = h * (0.34 + 0.07 * rnd(3)), cy = h * 0.6, cH = h * 0.34;
  const centre: V3 = [x, cy, z];
  // uv: zona densa de la vista cenital (fila 0, columna 2) para las hojas; un texel del tronco de la vista lateral
  const LU = 2 / 3 + 1 / 6, LV = 0.25, LS = 0.11;
  const bark: [number, number] = [1 / 6, 0.5 - 0.03];
  const brown: RGB = [0.5, 0.36, 0.27];
  const up: V3 = [0.1, 0.99, -0.1];
  const prism = (a: V3, b: V3, r0: number, r1: number) => {
    const n = 5, ax = sub(b, a), ref: V3 = Math.abs(ax[1]) > 0.9 * Math.hypot(...ax) ? [1, 0, 0] : [0, 1, 0];
    const u = cross(ax, ref), v = cross(ax, u);
    const ring = (c: V3, r: number, k: number): V3 => { const t = (k / n) * Math.PI * 2; return [c[0] + (u[0] * Math.cos(t) + v[0] * Math.sin(t)) * r, c[1] + (u[1] * Math.cos(t) + v[1] * Math.sin(t)) * r, c[2] + (u[2] * Math.cos(t) + v[2] * Math.sin(t)) * r]; };
    for (let k = 0; k < n; k++) {
      const p0 = ring(a, r0, k), p1 = ring(a, r0, k + 1), p2 = ring(b, r1, k + 1), p3 = ring(b, r1, k);
      q.tri([p0, p1, p2], [up, up, up], [bark, bark, bark], [brown, brown, brown]);
      q.tri([p0, p2, p3], [up, up, up], [bark, bark, bark], [brown, brown, brown]);
    }
  };
  prism([x, 0, z], [x + (rnd(4) - 0.5) * 0.3, cy - cH * 0.5, z + (rnd(5) - 0.5) * 0.3], h * 0.042, h * 0.026);
  const P = ICO.attributes.position;
  const blob = (c: V3, rx: number, ry: number, core: boolean, k: number) => {
    const rot = rnd(k + 40) * 6.283, cr = Math.cos(rot), sr = Math.sin(rot);
    const vert = (i: number): { p: V3; n: V3; uv: [number, number]; c: RGB } => {
      const lx = P.getX(i), ly = P.getY(i), lz = P.getZ(i);
      const d = core ? 1 : 0.7 + 0.6 * hash(lx * 3.1 + k, ly * 2.7, lz * 3.9);
      const p: V3 = [c[0] + lx * rx * d, c[1] + ly * ry * d, c[2] + lz * rx * d];
      // normal: mitad desde el centro de la copa, mitad desde el centro de la mata
      const a = sub(p, centre), la = Math.hypot(...a) || 1;
      const n: V3 = [a[0] / la * 0.6 + lx * 0.4, a[1] / la * 0.6 + ly * 0.4 + 0.15, a[2] / la * 0.6 + lz * 0.4];
      const ln = Math.hypot(...n) || 1;
      // más oscuro abajo y adentro (oclusión propia de la copa)
      const hgt = Math.min(1, Math.max(0, (p[1] - (cy - cH)) / (2 * cH)));
      const sh = core ? 0.34 : 0.62 + 0.38 * hgt;
      const uu = lx * cr - lz * sr, vv = lx * sr + lz * cr;
      return { p, n: [n[0] / ln, n[1] / ln, n[2] / ln], uv: core ? [LU, LV] : [LU + (uu * 0.8 + ly * 0.25) * LS, LV + (vv * 0.8 + ly * 0.2) * LS * 1.5], c: [leaf[0] * sh, leaf[1] * sh, leaf[2] * sh] };
    };
    for (let i = 0; i < P.count; i += 3) {
      const a = vert(i), b = vert(i + 1), d = vert(i + 2);
      q.tri([a.p, b.p, d.p], [a.n, b.n, d.n], [a.uv, b.uv, d.uv], [a.c, b.c, d.c]);
    }
  };
  // ramilletes: tres planos por mata con el follaje completo de la vista cenital (borde de hojas, con huecos), más
  // grandes que la mata; con la normal radial se sombrean igual que el volumen y solo rompen la silueta
  const FU0 = 2 / 3 + 0.02, FU1 = 1 - 0.02, FV0 = 0.48, FV1 = 0.02;
  const spray = (c: V3, r: number, k: number) => {
    for (let j = 0; j < 3; j++) {
      const a = rnd(k * 7 + j + 70) * 6.283, tilt = (rnd(k * 5 + j + 80) - 0.5) * 1.6;
      const ux: V3 = [Math.cos(a), 0, Math.sin(a)], vx: V3 = [-Math.sin(a) * Math.sin(tilt), Math.cos(tilt), Math.cos(a) * Math.sin(tilt)];
      const pt = (su: number, sv: number): V3 => [c[0] + (ux[0] * su + vx[0] * sv) * r, c[1] + (ux[1] * su + vx[1] * sv) * r, c[2] + (ux[2] * su + vx[2] * sv) * r];
      const nrm = (p: V3): V3 => { const d = sub(p, centre), l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l + 0.2, d[2] / l]; };
      const col = (p: V3): RGB => { const hg = Math.min(1, Math.max(0, (p[1] - (cy - cH)) / (2 * cH))), sh = 0.6 + 0.4 * hg; return [leaf[0] * sh, leaf[1] * sh, leaf[2] * sh]; };
      const A = pt(-1, -1), B = pt(1, -1), C = pt(1, 1), Dd = pt(-1, 1);
      q.tri([A, B, C], [nrm(A), nrm(B), nrm(C)], [[FU0, FV0], [FU1, FV0], [FU1, FV1]], [col(A), col(B), col(C)]);
      q.tri([A, C, Dd], [nrm(A), nrm(C), nrm(Dd)], [[FU0, FV0], [FU1, FV1], [FU0, FV1]], [col(A), col(C), col(Dd)]);
    }
  };
  // núcleo opaco y matas alrededor
  blob(centre, R * 0.62, cH * 0.7, true, 0);
  const n = low ? 5 : 9;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.283 + rnd(k + 10) * 0.9, rr = k === 0 ? 0 : R * (0.42 + 0.22 * rnd(k + 20));
    const c: V3 = [x + Math.cos(a) * rr, cy + (k === 0 ? cH * 0.55 : (rnd(k + 30) - 0.45) * cH * 0.9), z + Math.sin(a) * rr];
    const br = R * (0.42 + 0.2 * rnd(k + 50));
    blob(c, br, br * (0.72 + 0.2 * rnd(k + 60)), false, k + 1);
    spray(c, br * 1.5, k + 1);
    if (!low && k > 0 && k % 3 === 0) prism([x, cy - cH * 0.6, z], [c[0], c[1] - br * 0.3, c[2]], h * 0.016, h * 0.008);
  }
}

/** Tamaño real de las vistas del atlas: semiancho de la celda y altura del árbol original (m). */
const SPECIES = [{ half: 13.1, height: 19.47, row: 0 }, { half: 3.01, height: 3.41, row: 1 }];

/** Árbol de tarjetas: dos vistas laterales cruzadas y la vista cenital a media copa. Normales hacia arriba. */
function treeCards(q: Quads, x: number, z: number, h: number, species: number, rot: number, full = false): void {
  // tono propio por árbol (más seco o más oscuro), determinista por posición
  const f = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, g2 = Math.abs(Math.sin(x * 4.1 + z * 9.7) * 1543.3) % 1;
  const tint: RGB = [0.66 + 0.12 * f, 0.72 + 0.12 * g2, 0.6 + 0.12 * (1 - f)];
  const S = SPECIES[species], k = h / S.height, hw = S.half * k;
  const up: V3 = [0.12, 0.98, -0.16];
  // las texturas del GLB no se voltean (flipY = false): v = 0 es el borde superior de la imagen
  const v0 = (S.row + 1) / 2 - 0.004, v1 = S.row / 2 + 0.004;
  // de alineación: cuatro planos a 45° (las dos vistas alternadas, dos espejadas) y dos copas cenitales a distinta
  // altura, para que la copa tenga cuerpo desde cualquier azimut; el resto, dos planos en cruz
  const angles = full ? [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4] : [0, Math.PI / 2];
  for (const [i, da] of angles.entries()) {
    const a = rot + da, cx = Math.cos(a) * hw, cz = Math.sin(a) * hw, c0 = i % 2;
    const u0 = c0 / 3 + 0.004, u1 = (c0 + 1) / 3 - 0.004, mirror = i >= 2;
    const shade: RGB = [tint[0] * (1 - 0.06 * i), tint[1] * (1 - 0.05 * i), tint[2] * (1 - 0.06 * i)];
    q.quad([x - cx, 0, z - cz], [x + cx, 0, z + cz], [x + cx, 2 * hw, z + cz], [x - cx, 2 * hw, z - cz], [mirror ? u1 : u0, v0, mirror ? u0 : u1, v1], shade, up);
  }
  if (full) {
    const y2 = h * 0.78, k2 = 0.62, c2 = Math.cos(rot + 1) * hw * k2, s2 = Math.sin(rot + 1) * hw * k2;
    q.quad([x - c2 + s2, y2, z - s2 - c2], [x + c2 + s2, y2, z + s2 - c2], [x + c2 - s2, y2, z + s2 + c2], [x - c2 - s2, y2, z - s2 + c2], [2 / 3 + 0.004, v0, 1 - 0.004, v1], [tint[0] * 1.08, tint[1] * 1.08, tint[2] * 1.05], up);
  }
  const y = h * 0.6, c = Math.cos(rot) * hw, s = Math.sin(rot) * hw;
  q.quad([x - c + s, y, z - s - c], [x + c + s, y, z + s - c], [x + c - s, y, z + s + c], [x - c - s, y, z - s + c], [2 / 3 + 0.004, v0, 1 - 0.004, v1], tint, up);
}

/**
 * Entorno del predio. `models` trae el GLB `surround` con las texturas (chapa, pasto, vereda, árboles); mientras no
 * llega se ve con los materiales procedurales de la biblioteca y sin árboles.
 */
export function buildSurroundings(_cfg: FiboConfig, plan: Plan, lib: MaterialLib, tier: TierSettings, models?: Models | null): Group {
  const low = tier.tier === 'low';
  const M = materials(lib, tier);
  if (models?.surround) adoptKit(M, models.surround);
  // bordes del follaje suavizados con MSAA (alpha-to-coverage) donde el contexto tiene antialias
  if (M.trees.alphaToCoverage !== tier.antialias) { M.trees.alphaToCoverage = tier.antialias; M.trees.needsUpdate = true; }
  M.sync();
  const L = surroundingsLayout(plan);
  const Y = L.yard;
  const kit = new Kit(lib, tier);
  const withTrees = M.trees.visible;

  // --- suelo: asfalto del polígono (marco alrededor del predio: adentro manda el playón del predio) ---
  const ground = new Quads();
  const H = ENV.half;
  const frame = (o: Rect, hole: Rect, y: number, c: RGB) => {
    for (const r of [{ x0: o.x0, x1: o.x1, z0: hole.z1, z1: o.z1 }, { x0: o.x0, x1: o.x1, z0: o.z0, z1: hole.z0 }, { x0: o.x0, x1: hole.x0, z0: hole.z0, z1: hole.z1 }, { x0: hole.x1, x1: o.x1, z0: hole.z0, z1: hole.z1 }]) ground.flat(r, y, 1, c);
  };
  const yardHole = { x0: Y.xMin, x1: Y.xMax, z0: Y.zMin, z1: Y.zMax };
  // la manzana del corralón: playón más claro (como el del predio); el resto del polígono, asfalto gastado medio
  const block = { x0: ENV.west, x1: L.roads.e.x0, z0: L.roads.s.z1, z1: L.roads.n.z0 };
  frame({ x0: -H, x1: H, z0: -H, z1: H }, block, 0, [0.6, 0.6, 0.6]);
  frame(block, yardHole, 0, [0.9, 0.89, 0.87]);
  // paños de distinta edad (bacheos y playas de hormigón frente a los galpones)
  const pr = rng(404);
  for (const sd of L.sheds) {
    const d = 14 + pr() * 10, t = 0.68 + pr() * 0.22;
    const apron = sd.front === 's' ? { x0: sd.x0, x1: sd.x1, z0: sd.z0 - d, z1: sd.z0 } : sd.front === 'n' ? { x0: sd.x0, x1: sd.x1, z0: sd.z1, z1: sd.z1 + d } : sd.front === 'w' ? { x0: sd.x0 - d, x1: sd.x0, z0: sd.z0, z1: sd.z1 } : { x0: sd.x1, x1: sd.x1 + d, z0: sd.z0, z1: sd.z1 };
    ground.flat(apron, 0.004, 1, [t, t, t * 0.98]);
  }
  for (let i = 0; i < 26; i++) {
    const w = 4 + pr() * 14, d = 3 + pr() * 9, x = block.x0 + 3 + pr() * (block.x1 - block.x0 - w - 6), z = block.z0 + 5 + pr() * (block.z1 - block.z0 - d - 10);
    const r = { x0: x, x1: x + w, z0: z, z1: z + d };
    if (r.x0 < Y.xMax + 0.5 && r.x1 > Y.xMin - 0.5 && r.z0 < Y.zMax + 0.5 && r.z1 > Y.zMin - 0.5) continue;
    const t = 0.74 + pr() * 0.22;
    ground.flat(r, 0.003, 1, [t, t, t]);
  }
  // calzadas: asfalto más oscuro
  for (const r of [L.roads.n, L.roads.s, L.roads.e]) ground.flat(r, 0.006, 1, [0.47, 0.47, 0.49]);
  // --- veredas (losas con cordón) y canteros con cordón ---
  const paving = new Quads(), grass = new Quads();
  for (const s of L.sidewalks) paving.slab(s, ENV.curb);
  const cw = ENV.curbW;
  for (const g of L.lawns) {
    grass.flat({ x0: g.x0 + cw, x1: g.x1 - cw, z0: g.z0 + cw, z1: g.z1 - cw }, ENV.curb - 0.02);
    for (const c of [{ x0: g.x0, x1: g.x1, z0: g.z0, z1: g.z0 + cw }, { x0: g.x0, x1: g.x1, z0: g.z1 - cw, z1: g.z1 }, { x0: g.x0, x1: g.x0 + cw, z0: g.z0 + cw, z1: g.z1 - cw }, { x0: g.x1 - cw, x1: g.x1, z0: g.z0 + cw, z1: g.z1 - cw }]) paving.slab(c, ENV.curb);
  }
  // césped sin cordón al fondo y a los lados de los galpones (corta el asfalto visto desde arriba)
  for (const s of L.sheds) {
    const m = 5;
    const back = s.front === 'n' ? { x0: s.x0 - m, x1: s.x1 + m, z0: s.z0 - m, z1: s.z0 } : s.front === 's' ? { x0: s.x0 - m, x1: s.x1 + m, z0: s.z1, z1: s.z1 + m } : s.front === 'e' ? { x0: s.x0 - m, x1: s.x0, z0: s.z0 - m, z1: s.z1 + m } : { x0: s.x1, x1: s.x1 + m, z0: s.z0 - m, z1: s.z1 + m };
    grass.flat(back, 0.02);
  }
  // --- pintura vial ---
  const marks = new Quads();
  const up: V3 = [0, 1, 0];
  for (const [x0, z0, x1, z1, w] of L.marks) {
    const r = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? { x0, x1, z0: z0 - w / 2, z1: z0 + w / 2 } : { x0: x0 - w / 2, x1: x0 + w / 2, z0, z1 };
    marks.flat(r, 0.012);
  }
  void up;
  // --- galpones, oficina, árboles lejanos (fijos) ---
  const fx = fixedGeometry(M, L, low, withTrees);
  // --- sombras de lo que depende del plan ---
  const sh = new Quads();
  for (const w of L.bays.walls) boxShadow(sh, w, ENV.bay.rows * 0.8, 0.03);
  for (const p of L.poles) boxShadow(sh, { x0: p.x - 0.07, x1: p.x + 0.07, z0: p.z - 0.07, z1: p.z + 0.07 }, p.h, 0.03);
  // --- árboles ---
  const trees = new Quads();
  if (withTrees) {
    for (const t of L.trees) {
      if (t.near) treeVolume(trees, t.x, t.z, t.h, low); else treeCards(trees, t.x, t.z, t.h, t.species, t.rot);
      if (t.near) blobShadow(sh, t.x, t.z, t.h, t.h * 0.34, 0.03);
    }
  }
  // --- columnas de alumbrado y señales ---
  const det = new Quads();
  for (const p of L.poles) {
    if (p.kind === 'lamp') {
      kit.cyl('galv', 0.055, 0.09, p.h, p.x, p.h / 2, p.z, 'y', 8, false, { cast: false });
      const ax = p.arm === 2 ? -1 : 0, az = p.arm === 2 ? 0 : p.arm;
      kit.tube('galv', [p.x, p.h - 0.05, p.z], [p.x + ax * 1.5, p.h + 0.25, p.z + az * 1.5], 0.04, 6, { cast: false });
      const hx = p.x + ax * 1.75, hz = p.z + az * 1.75, hy = p.h + 0.27;
      kit.box(low ? 'galv' : 'darkMetal', ax ? 0.7 : 0.3, 0.09, ax ? 0.3 : 0.7, hx, hy, hz, 0.02, [0, 0, 0], { cast: false });
    } else {
      kit.cyl('galv', 0.03, 0.03, p.h, p.x, p.h / 2, p.z, 'y', 6, false, { cast: false });
      const dir = plan.lane.dir, s = 0.36, y = p.h - 0.3, zf = p.z - dir * 0.04;
      // la cara mira al conductor que viene avanzando en el sentido del carril
      const a: V3 = [p.x + dir * s, y - s, zf], b: V3 = [p.x - dir * s, y - s, zf], c: V3 = [p.x - dir * s, y + s, zf], d: V3 = [p.x + dir * s, y + s, zf];
      det.quad(a, b, c, d, cell(p.sign === 0 ? D.giveWay : D.speed));
      det.quad([b[0], b[1], zf + dir * 0.01], [a[0], a[1], zf + dir * 0.01], [d[0], d[1], zf + dir * 0.01], [c[0], c[1], zf + dir * 0.01], cell(D.panel));
    }
  }
  // --- mercadería sobre pallets, bolsones y setos (todo por debajo de 1,3 m) ---
  const GOODS: Record<string, RGB> = { bags: [0.93, 0.92, 0.88], blocks: [0.62, 0.62, 0.6], bricks: [0.78, 0.42, 0.3], bigbag: [0.95, 0.94, 0.9] };
  for (const [i, st] of L.stock.entries()) {
    if (low && i % 2 && st.kind !== 'bigbag') continue;
    if (st.kind === 'bigbag') { det.box({ x0: st.x0 + 0.04, x1: st.x1 - 0.04, z0: st.z0 + 0.04, z1: st.z1 - 0.04 }, 0, st.h, cell(D.panel), cell(D.panel), GOODS.bigbag); }
    else {
      det.box(st, 0, 0.14, cell(D.pallet), cell(D.pallet));
      det.box({ x0: st.x0 + 0.03, x1: st.x1 - 0.03, z0: st.z0 + 0.06, z1: st.z1 - 0.06 }, 0.14, st.h, cell(D.bags), cell(D.bags), GOODS[st.kind]);
    }
    boxShadow(sh, st, st.h, 0.03);
  }
  // setos recortados a mano: tramos de ≈1 m con alto, ancho y tono distintos, y algún hueco
  const hr = rng(8842);
  for (const hd of L.hedges) {
    const alongX = hd.x1 - hd.x0 > hd.z1 - hd.z0;
    const len = alongX ? hd.x1 - hd.x0 : hd.z1 - hd.z0, wid = alongX ? hd.z1 - hd.z0 : hd.x1 - hd.x0;
    for (let a = 0; a < len - 0.5;) {
      const l = Math.min(len - a, 0.8 + hr() * 0.9);
      if (hr() < 0.07) { a += l; continue; }
      const in0 = hr() * 0.14 * wid, in1 = hr() * 0.14 * wid, j = 0.8 + hr() * 0.3, d = 0.8 + hr() * 0.35;
      const r = alongX ? { x0: hd.x0 + a - 0.04, x1: hd.x0 + a + l + 0.04, z0: hd.z0 + in0, z1: hd.z1 - in1 } : { x0: hd.x0 + in0, x1: hd.x1 - in1, z0: hd.z0 + a - 0.04, z1: hd.z0 + a + l + 0.04 };
      det.box(r, 0, hd.h * j, cell(D.hedge), cell(D.hedge), [0.62 * d, 0.66 * d, 0.52 * d]);
      a += l;
    }
    boxShadow(sh, hd, hd.h * 0.9, 0.03);
  }
  // --- boxes de áridos: bloques de hormigón encastrables y pilas ---
  const blocks: Matrix4[] = [];
  const BL = 1.6, BH = 0.8;
  for (const w of L.bays.walls) {
    const alongZ = w.z1 - w.z0 > w.x1 - w.x0;
    const len = alongZ ? w.z1 - w.z0 : w.x1 - w.x0;
    const n = Math.max(1, Math.round(len / BL)), bl = len / n;
    for (let row = 0; row < ENV.bay.rows; row++) for (let i = 0; i < n; i++) {
      const t = (i + 0.5) * bl;
      blocks.push(alongZ ? mat4((w.x0 + w.x1) / 2, BH * (row + 0.5), w.z0 + t, 0, 0, 0, 1, 1, bl / BL) : mat4(w.x0 + t, BH * (row + 0.5), (w.z0 + w.z1) / 2, 0, Math.PI / 2, 0, 1, 1, bl / BL));
    }
  }
  const group = kit.build('surroundings');
  const add = (m: Mesh | null) => { if (m) group.add(m); };
  if (blocks.length) {
    const im = new InstancedMesh(kit.rboxGeom(0.8, BH - 0.012, BL - 0.02, 0.03), M.block, blocks.length);
    blocks.forEach((b, i) => im.setMatrixAt(i, b));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.name = 'surroundings:blocks';
    im.matrixAutoUpdate = false;
    group.add(im);
  }
  // pilas: una malla por material (en low todas de arena: una malla menos)
  const piles: Record<'sand' | 'gravel', BufferGeometry[]> = { sand: [], gravel: [] };
  for (const [i, c] of L.bays.cells.entries()) {
    if (c.fill === 'empty') continue;
    const wx = c.x1 - c.x0 + 1.2, lz = c.z1 - c.z0;
    piles[low ? 'sand' : c.fill].push(heapGeometry(wx, lz, 1.15 + (i % 2) * 0.2, low ? 8 : 14).translate((c.x0 + c.x1) / 2 + 0.5, 0.01, (c.z0 + c.z1) / 2));
  }
  for (const k of ['sand', 'gravel'] as const) {
    if (!piles[k].length) continue;
    const m = new Mesh(piles[k].length > 1 ? mergeGeometries(piles[k]) : piles[k][0], k === 'sand' ? M.sand : M.gravel);
    if (piles[k].length > 1) for (const g of piles[k]) g.dispose();
    m.name = `surroundings:pile-${k}`;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
  // --- autos estacionados (del GLB del entorno; sin GLB no hay autos: nunca un sustituto en código) ---
  if (models?.surround) {
    const PAINT = ['#d9dadb', '#2b2e33', '#8a9096', '#f1efe9', '#5d6f84', '#7a2a25'];
    const col = new Color();
    for (const [mi, name] of ['car_a', 'car_b'].entries()) {
      if (low && mi === 1) continue; // en low un solo modelo (una malla menos)
      const src = models.surround.getObjectByName(name) as Mesh | undefined;
      const list = L.cars.filter((c) => (low ? true : c.model === mi));
      if (!src?.geometry || !list.length) continue;
      const im = new InstancedMesh(src.geometry, M.car, list.length);
      list.forEach((c, i) => { im.setMatrixAt(i, mat4(c.x, 0.006, c.z, 0, c.rot, 0)); im.setColorAt(i, col.set(PAINT[c.color % PAINT.length])); });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.name = `surroundings:${name}`; im.matrixAutoUpdate = false; im.userData.sharedGeometry = true;
      group.add(im);
    }
    for (const c of L.cars) blobShadow(sh, c.x - (-SUN_DIR.x / SUN_DIR.y) * 0.9, c.z - (-SUN_DIR.z / SUN_DIR.y) * 0.9, 1.45, 2.3, 0.03);
  }
  add(meshOf(ground, M.asphalt, 'surroundings:asphalt', true, true, tier));
  add(meshOf(paving, M.paving, 'surroundings:paving', false, true, tier));
  add(meshOf(grass, M.grass, 'surroundings:grass', false, true, tier));
  add(meshOf(marks, M.mark, 'surroundings:marks', false, true, tier));
  add(meshOf(det, M.detail, 'surroundings:props', true));
  // recorte alfa: fuera de la oclusión ambiental (el pase de AO no recorta y dejaría un rectángulo gris por tarjeta)
  const treeMesh = meshOf(trees, M.trees, 'surroundings:trees', true);
  if (treeMesh) { treeMesh.userData.noAO = true; group.add(treeMesh); }
  const fixedMesh = (g: BufferGeometry, mat: Material, name: string, order = 0) => {
    const m = new Mesh(g, mat);
    m.name = name; m.matrixAutoUpdate = false; m.userData.sharedGeometry = true; m.renderOrder = order;
    group.add(m);
    return m;
  };
  fixedMesh(fx.clad, M.clad, 'surroundings:sheds');
  fixedMesh(fx.det, M.detail, 'surroundings:details');
  // sombras: las fijas van en su malla (geometría en caché); en low se unen con las del plan (una malla menos)
  let near: Mesh | null;
  if (low) {
    near = new Mesh(mergeGeometries([fx.shadow, sh.geometry(false)]), M.shadow);
    near.name = 'surroundings:shadows'; near.matrixAutoUpdate = false;
  } else {
    fixedMesh(fx.shadow, M.shadow, 'surroundings:shadows-far', 2).userData.noAO = true;
    near = meshOf(sh, M.shadow, 'surroundings:shadows');
  }
  if (near) { near.renderOrder = 2; near.userData.noAO = true; group.add(near); }
  // la primera malla que se dibuja mantiene al día los materiales espejo (texturas KTX2 que llegan después)
  const first = group.children.find((o) => o.name === 'surroundings:asphalt');
  if (first) { first.renderOrder = -6; first.onBeforeRender = () => M.sync(); }
  return group;
}
