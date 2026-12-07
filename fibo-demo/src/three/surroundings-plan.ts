// Distribución del entorno (polígono industrial alrededor del predio). Puro (sin three) y testeable.
// Todo es ambientación de escena (supuesto, ver NOTAS.md): ninguna medida de acá es dato de fibo.
//
// Idea: la estación está instalada en el playón de un corralón de materiales, dentro de una manzana de un polígono
// industrial. Las calles públicas y los galpones son FIJOS en el mundo (no saltan al cambiar opciones) y se
// ubicaron con la envolvente máxima del predio (8 modelos × opciones, ver tests/surroundings.test.ts); lo que
// toca al predio (salidas del carril, canteros, boxes de áridos) se acomoda a `yardRect(plan)`.
import type { Box2, Plan } from './plan';

/** Rectángulo del patio (copia de build-yard.yardRect: ese módulo importa three y texturas; este queda puro). */
const YARD = { margin: 3.2, beyondLane: 6 };
export function yardOf(plan: Plan): Box2 {
  const p = plan.pad, ln = plan.lane;
  return {
    xMin: p.xMin - YARD.margin,
    xMax: ln.x + ln.width / 2 + YARD.beyondLane,
    zMin: Math.min(p.zMin, ln.zCenter - ln.length / 2) - YARD.margin - 2,
    zMax: Math.max(p.zMax, ln.zCenter + ln.length / 2) + YARD.margin + 2,
  };
}

export const ENV = {
  /** La cámara orbita hasta 48 m de un target que puede salir 4 m del predio: nada macizo y alto en esa franja. */
  reach: 52,
  /** Altura bajo la cual un objeto no puede contener la cámara (altura mínima de cámara 1,4 m). */
  lowMax: 1.3,
  roadW: 7, curb: 0.14, curbW: 0.16, sidewalk: 1.8, verge: 2.6,
  /** Ejes de las calles públicas (fijos): norte y sur corren en X, la del este en Z. */
  north: 50, south: -31, east: 36.5,
  /** Frente del galpón del corralón (lado −X). */
  west: -70,
  /** Semilado del pavimento del polígono; más allá sigue el campo. */
  half: 330,
  /** Frentes de las hileras de galpones por lado. */
  rows: { n: [100, 162, 224], s: [-82, -144, -206], e: [88, 150, 212], w: [-132, -194] },
  /** Franja de entrada/salida libre a cada lado del eje del carril (además del semiancho del carril). */
  drivewayClear: 2.4,
  bay: { w: 5, d: 4.8, n: 3, rows: 2, gap: 11 },
  /** Envolvente máxima del predio (8 modelos × opciones): lo alto y fijo queda fuera de su alcance de cámara. */
  envelope: { xMin: -14.7, xMax: 22, zMin: -16.5, zMax: 35.4 },
};

export interface Rect { x0: number; x1: number; z0: number; z1: number }
export type SolidKind = 'shed' | 'office' | 'tree' | 'pole' | 'bay' | 'low' | 'box' | 'car';
/** Volumen del entorno (para tests de superposición y para las sombras). */
export interface Solid extends Rect { name: string; kind: SolidKind; h: number }

export interface Shed extends Rect {
  h: number;
  /** Lado de los portones: mira hacia la manzana del predio. */
  front: 'n' | 's' | 'e' | 'w';
  /** Índice de color de la chapa. */
  tint: number;
  /** Hilera (0 = la más cercana). */
  row: number;
  seed: number;
}
/** `near`: árbol de alineación (el más cercano a la cámara, aunque fuera de su alcance): lleva más tarjetas. */
export interface Tree { x: number; z: number; h: number; species: 0 | 1; rot: number; near: boolean }
export interface Pole { x: number; z: number; h: number; arm: number; kind: 'lamp' | 'sign'; sign?: number }
export interface Bay extends Rect { fill: 'sand' | 'gravel' | 'empty' }
/** Mercadería del corralón sobre pallets (baja: no puede contener la cámara). */
export interface Stock extends Rect { h: number; kind: 'bags' | 'blocks' | 'bricks' | 'bigbag' }
export interface Hedge extends Rect { h: number }
/** Auto estacionado (más alto que 1,3 m: se desvanece de cerca, como los boxes). */
export interface Car { x: number; z: number; rot: number; model: 0 | 1; color: number }

export interface Layout {
  yard: Box2;
  /** Zona que la cámara puede alcanzar. */
  reach: Rect;
  roads: { n: Rect; s: Rect; e: Rect };
  /** Salidas del carril hasta las calles norte y sur (asfalto continuo, sin cordón ni cantero). */
  driveways: Rect[];
  lawns: Rect[];
  sidewalks: Rect[];
  sheds: Shed[];
  office: Shed;
  trees: Tree[];
  poles: Pole[];
  bays: { back: Rect; side: 1 | -1; cells: Bay[]; walls: Rect[] };
  stock: Stock[];
  hedges: Hedge[];
  cars: Car[];
  /** Líneas pintadas: [x0, z0, x1, z1, ancho]. */
  marks: [number, number, number, number, number][];
  solids: Solid[];
}

export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const overlaps = (a: Rect, b: Rect, m = 0): boolean => a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.z0 < b.z1 + m && a.z1 > b.z0 - m;
const rect = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) });

/** Calles con sus veredas y canteros: nada macizo se apoya ahí. */
function corridors(): Rect[] {
  const k = ENV.roadW / 2 + ENV.sidewalk + ENV.verge + 3;
  return [rect(-ENV.half, ENV.half, ENV.north - k, ENV.north + k), rect(-ENV.half, ENV.half, ENV.south - k, ENV.south + k), rect(ENV.east - k, ENV.east + k, -ENV.half, ENV.half)];
}

let fixedCache: { sheds: Shed[]; office: Shed; farTrees: Tree[] } | null = null;
/** Galpones, oficina y arbolado lejano: no dependen del plan. */
function fixed(): { sheds: Shed[]; office: Shed; farTrees: Tree[] } {
  if (fixedCache) return fixedCache;
  const r = rng(20261);
  const cor = corridors();
  const sheds: Shed[] = [];
  const lim = 262;
  const push = (s: Shed) => { if (!cor.some((c) => overlaps(s, c)) && !sheds.some((o) => overlaps(s, o, 5))) sheds.push(s); };
  // hileras norte y sur (a lo largo de X) y este y oeste (a lo largo de Z, entre las hileras norte y sur)
  for (const side of ['n', 's', 'e', 'w'] as const) {
    const fronts = ENV.rows[side];
    fronts.forEach((f, row) => {
      const alongX = side === 'n' || side === 's';
      const a0 = alongX ? -lim : ENV.rows.s[0] + 8, a1 = alongX ? lim : ENV.rows.n[0] - 8;
      let a = a0 + r() * 12;
      while (a < a1 - 22) {
        const w = Math.min(a1 - a, 26 + r() * 34);
        const d = 26 + r() * 16;
        const h = 6.5 + r() * 3.5 + (row > 0 ? r() * 2.5 : 0);
        const sgn = side === 'n' || side === 'e' ? 1 : -1;
        const s: Shed = alongX
          ? { ...rect(a, a + w, f, f + sgn * d), h, front: side === 'n' ? 's' : 'n', tint: Math.floor(r() * 6), row, seed: Math.floor(r() * 1e6) }
          : { ...rect(f, f + sgn * d, a, a + w), h, front: side === 'e' ? 'w' : 'e', tint: Math.floor(r() * 6), row, seed: Math.floor(r() * 1e6) };
        if (w >= 20) push(s);
        a += w + 7 + r() * 12 + (r() < 0.18 ? 18 : 0);
      }
    });
  }
  // galpón del corralón (lado −X de la manzana), con su oficina en el extremo norte
  const yardShed: Shed = { ...rect(ENV.west - 38, ENV.west, ENV.south + 12, 22), h: 8.6, front: 'e', tint: 0, row: 0, seed: 7 };
  sheds.push(yardShed);
  const office: Shed = { ...rect(ENV.west - 20, ENV.west, 25, 38), h: 6.8, front: 'e', tint: 0, row: 0, seed: 3 };
  // arbolado lejano: cortinas en el borde del polígono y grupos entre galpones
  const farTrees: Tree[] = [];
  const free = (x: number, z: number, m: number) => !sheds.some((s) => x > s.x0 - m && x < s.x1 + m && z > s.z0 - m && z < s.z1 + m) && !(x > office.x0 - m && x < office.x1 + m && z > office.z0 - m && z < office.z1 + m) && !cor.some((c) => x > c.x0 + 4 && x < c.x1 - 4 && z > c.z0 + 4 && z < c.z1 - 4);
  const tree = (x: number, z: number, h: number): void => { if (free(x, z, 3.5)) farTrees.push({ x, z, h, species: r() < 0.8 ? 0 : 1, rot: r() * Math.PI, near: false }); };
  for (let i = 0; i < 4; i++) {
    const belt = 268 + (i % 2) * 22;
    for (let a = -ENV.half; a < ENV.half; a += 9 + r() * 9) {
      const j = () => (r() - 0.5) * 16, h = () => 11 + r() * 8;
      if (i < 2) { tree(a, belt + j(), h()); tree(a + 5, -belt + j(), h()); } else { tree(belt + j(), a, h()); tree(-belt + j(), a + 5, h()); }
    }
  }
  // grupos entre hileras y en los huecos (tapan lo que queda de horizonte entre galpones)
  for (let i = 0; i < 150; i++) {
    const x = (r() - 0.5) * 2 * 250, z = (r() - 0.5) * 2 * 250;
    if (x > ENV.west - 45 && x < ENV.rows.e[0] + 4 && z > ENV.rows.s[0] - 4 && z < ENV.rows.n[0] + 4) continue;
    const n = 1 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) tree(x + (r() - 0.5) * 12, z + (r() - 0.5) * 12, 8 + r() * 7);
  }
  fixedCache = { sheds, office, farTrees };
  return fixedCache;
}

export function surroundingsLayout(plan: Plan): Layout {
  const Y = yardOf(plan);
  const ln = plan.lane;
  const { sheds, office, farTrees } = fixed();
  const R = ENV.roadW / 2;
  const roads = {
    n: rect(-ENV.half, ENV.half, ENV.north - R, ENV.north + R),
    s: rect(-ENV.half, ENV.half, ENV.south - R, ENV.south + R),
    e: rect(ENV.east - R, ENV.east + R, -ENV.half, ENV.half),
  };
  const reach = rect(Y.xMin - ENV.reach, Y.xMax + ENV.reach, Y.zMin - ENV.reach, Y.zMax + ENV.reach);
  // salidas del carril: del portón a la calle, a cada lado
  const dw = ln.width / 2 + ENV.drivewayClear;
  const driveways = [rect(ln.x - dw, ln.x + dw, Y.zMax, roads.n.z0), rect(ln.x - dw, ln.x + dw, roads.s.z1, Y.zMin)];

  // veredas y canteros. Lado de la manzana: vereda pegada al cordón y cantero; se cortan en las salidas.
  const sidewalks: Rect[] = [], lawns: Rect[] = [];
  const sw = ENV.sidewalk, vg = ENV.verge;
  const xW = ENV.west + 4, xE = roads.e.x0; // la manzana va del galpón del corralón a la calle del este
  const cutX = (x0: number, x1: number, z0: number, z1: number, out: Rect[]) => {
    const a = ln.x - dw - 0.6, b = ln.x + dw + 0.6;
    if (a > x0) out.push(rect(x0, Math.min(a, x1), z0, z1));
    if (b < x1) out.push(rect(Math.max(b, x0), x1, z0, z1));
  };
  // interior de la manzana: norte, sur y este
  cutX(-ENV.half, xE - sw - vg, roads.n.z0 - sw, roads.n.z0, sidewalks);
  cutX(xW, xE - sw - vg, roads.n.z0 - sw - vg, roads.n.z0 - sw, lawns);
  cutX(-ENV.half, xE - sw - vg, roads.s.z1, roads.s.z1 + sw, sidewalks);
  cutX(xW, xE - sw - vg, roads.s.z1 + sw, roads.s.z1 + sw + vg, lawns);
  sidewalks.push(rect(xE - sw, xE, roads.s.z1, roads.n.z0));
  lawns.push(rect(xE - sw - vg, xE - sw, roads.s.z1 + sw, roads.n.z0 - sw));
  // lado de afuera de las calles: vereda, cantero con arbolado y césped hasta las playas de los galpones
  const oN = roads.n.z1, oS = roads.s.z0, oE = roads.e.x1;
  for (const [x0, x1] of [[-ENV.half, roads.e.x0], [oE, ENV.half]] as const) {
    sidewalks.push(rect(x0, x1, oN, oN + sw), rect(x0, x1, oS - sw, oS));
    lawns.push(rect(x0 === oE ? oE + sw : x0, x1, oN + sw, oN + sw + vg + 3), rect(x0 === oE ? oE + sw : x0, x1, oS - sw - vg - 3, oS - sw));
  }
  // calle del este, lado de afuera y tramos al norte y al sur de los cruces (las calles norte y sur siguen de largo)
  const iN = roads.n.z0, iS = roads.s.z1;
  for (const [z0, z1] of [[-ENV.half, oS], [iS, iN], [oN, ENV.half]] as const) {
    sidewalks.push(rect(oE, oE + sw, z0, z1));
    lawns.push(rect(oE + sw, oE + sw + vg + 3, z0 === -ENV.half ? z0 : z0 + sw, z1 === ENV.half ? z1 : z1 - sw));
  }
  for (const [z0, z1] of [[-ENV.half, oS], [oN, ENV.half]] as const) sidewalks.push(rect(roads.e.x0 - sw, roads.e.x0, z0, z1));
  // al este del cruce, del lado de adentro de las calles norte y sur
  sidewalks.push(rect(oE + sw, ENV.half, iN - sw, iN), rect(oE + sw, ENV.half, iS, iS + sw));
  lawns.push(rect(oE + sw + vg + 3, ENV.half, iN - sw - vg - 3, iN - sw), rect(oE + sw + vg + 3, ENV.half, iS + sw, iS + sw + vg + 3));

  // arbolado de alineación: en el borde de las playas de los galpones, fuera del alcance de la cámara para
  // cualquier configuración (dentro del alcance no hay copas: nada tapa la planta ni envuelve la cámara)
  const trees: Tree[] = farTrees.slice();
  const r = rng(77);
  const E = ENV.envelope, tN = E.zMax + ENV.reach + 5, tS = E.zMin - ENV.reach - 5, tE = E.xMax + ENV.reach + 5;
  const row = (x: number, z: number) => trees.push({ x, z, h: 8 + r() * 3.5, species: 0, rot: r() * Math.PI, near: true });
  for (let x = -214; x <= 250; x += 15) {
    if (Math.abs(x - ENV.east) < 12) continue;
    row(x + (r() - 0.5) * 3, tN);
    row(x + 6 + (r() - 0.5) * 3, tS);
  }
  for (let z = tS + 12; z <= tN - 12; z += 15) {
    if (Math.abs(z - ENV.north) < 12 || Math.abs(z - ENV.south) < 12) continue;
    row(tE, z + (r() - 0.5) * 3);
  }
  // setos bajos en los canteros de afuera (volumen cerca de la cámara sin superar 1,2 m)
  const hedges: Hedge[] = [];
  for (let x = -ENV.half + 6; x < ENV.half - 20; x += 23) {
    if (x + 16 > roads.e.x0 - 6 && x < oE + 10) continue;
    hedges.push({ ...rect(x, x + 16, oN + sw + vg + 1.2, oN + sw + vg + 2.3), h: 1.05 + r() * 0.15 }, { ...rect(x + 4, x + 20, oS - sw - vg - 2.3, oS - sw - vg - 1.2), h: 1.05 + r() * 0.15 });
  }
  for (let z = iS + sw + 3; z < iN - sw - 16; z += 21) hedges.push({ ...rect(oE + sw + vg + 1.2, oE + sw + vg + 2.3, z + 4, z + 18), h: 1.1 });

  // columnas de alumbrado (en la vereda de afuera) y señales en las salidas
  const poles: Pole[] = [];
  for (let x = -230; x <= 250; x += 34) {
    if (Math.abs(x - ENV.east) < 10) continue;
    poles.push({ x, z: oN + 0.6, h: 8.5, arm: -1, kind: 'lamp' }, { x: x + 17, z: oS - 0.6, h: 8.5, arm: 1, kind: 'lamp' });
  }
  for (let z = -230; z <= 250; z += 34) {
    if (Math.abs(z - ENV.north) < 9 || Math.abs(z - ENV.south) < 9) continue;
    poles.push({ x: oE + 0.6, z, h: 8.5, arm: 2, kind: 'lamp' });
  }
  // ceda el paso al salir (el vehículo sale por el extremo hacia el que apunta `dir`) y velocidad máxima al entrar
  const outN = ln.dir === 1;
  poles.push({ x: ln.x + dw + 1.2, z: outN ? roads.n.z0 - sw - 0.9 : roads.s.z1 + sw + 0.9, h: 2.3, arm: 0, kind: 'sign', sign: 0 });
  poles.push({ x: ln.x - dw - 1.2, z: outN ? roads.s.z1 + sw + 0.9 : roads.n.z0 - sw - 0.9, h: 2.3, arm: 0, kind: 'sign', sign: 1 });

  // boxes de acopio de áridos del corralón, detrás de la planta (lado −X), abiertos hacia el predio
  const B = ENV.bay;
  const bz0 = Math.round((Y.zMin + Y.zMax) / 2 - (B.n * B.w) / 2);
  const bx1 = Y.xMin - B.gap, bx0 = bx1 - B.d;
  const cells: Bay[] = [];
  const walls: Rect[] = [rect(bx0 - 0.8, bx0, bz0 - 0.8, bz0 + B.n * B.w + 0.8)];
  for (let i = 0; i <= B.n; i++) walls.push(rect(bx0, bx1, bz0 + i * B.w - (i === 0 ? 0.8 : 0.4), bz0 + i * B.w + (i === B.n ? 0.8 : 0.4)));
  for (let i = 0; i < B.n; i++) cells.push({ ...rect(bx0, bx1, bz0 + i * B.w + 0.4, bz0 + (i + 1) * B.w - 0.4), fill: (['sand', 'gravel', 'gravel'] as const)[i % 3] });
  const bays = { back: walls[0], side: -1 as const, cells, walls };

  // mercadería del corralón: filas de pallets entre los boxes y el galpón, y bolsones junto a los boxes
  const stock: Stock[] = [];
  const kinds = ['bags', 'blocks', 'bricks', 'bags', 'blocks'] as const;
  const sr = rng(5150);
  const sx1 = Math.min(bx0 - 7, -34);
  for (let k = 0; k < 4; k++) {
    const x = sx1 - k * 6.2;
    if (x - 1.2 < ENV.west + 9) break;
    for (let z = roads.s.z1 + sw + vg + 4; z < roads.n.z0 - sw - vg - 5; z += 1.32) {
      if (sr() < 0.22) { z += sr() < 0.5 ? 0 : 2.6; continue; }
      const kind = kinds[(k + Math.floor(z / 9)) % kinds.length];
      const tall = sr() < 0.3 ? 1.22 : sr() < 0.5 ? 0.68 : 1.05;
      stock.push({ ...rect(x - 1.2, x - 0.2, z, z + 1.2), h: tall, kind }, ...(sr() < 0.8 ? [{ ...rect(x + 0.2, x + 1.2, z, z + 1.2), h: sr() < 0.35 ? 0.68 : 1.05, kind }] : []));
    }
  }
  for (let i = 0; i < 9; i++) stock.push({ ...rect(bx0 - 0.8 + i * 1.15, bx0 + 0.2 + i * 1.15, bz0 - 3.4, bz0 - 2.4), h: 1.0, kind: 'bigbag' });
  for (let i = 0; i < 5; i++) stock.push({ ...rect(bx0 - 0.8 + i * 1.15, bx0 + 0.2 + i * 1.15, bz0 - 4.6, bz0 - 3.6), h: 1.0, kind: 'bigbag' });

  // pintura: ejes y bordes de calle, línea de detención en las salidas
  const marks: Layout['marks'] = [];
  for (let x = -ENV.half + 2; x < ENV.half; x += 9) {
    if (Math.abs(x + 1.5 - ENV.east) < R + 2) continue;
    marks.push([x, ENV.north, x + 3, ENV.north, 0.12], [x, ENV.south, x + 3, ENV.south, 0.12]);
  }
  for (let z = -ENV.half + 2; z < ENV.half; z += 9) {
    if (Math.abs(z + 1.5 - ENV.north) < R + 2 || Math.abs(z + 1.5 - ENV.south) < R + 2) continue;
    marks.push([ENV.east, z, ENV.east, z + 3, 0.12]);
  }
  for (const d of driveways) {
    const zr = d.z1 === roads.n.z0 ? roads.n.z0 - 0.5 : roads.s.z1 + 0.5;
    marks.push([ln.x - ln.width / 2, zr, ln.x + ln.width / 2, zr, 0.4]);
    // bordes de la salida, del portón a la calle
    for (const sx of [-1, 1]) marks.push([ln.x + sx * (ln.width / 2 + 0.1), d.z0 + 0.3, ln.x + sx * (ln.width / 2 + 0.1), d.z1 - 0.9, 0.1]);
  }

  // estacionamiento en batería contra el cantero del este y frente a los galpones de la primera hilera
  const pz0 = Math.max(Y.zMin, roads.s.z1 + sw + vg + 2), pz1 = Math.min(Y.zMax + 6, roads.n.z0 - sw - vg - 2), px = xE - sw - vg;
  for (let z = pz0; z <= pz1; z += 2.5) marks.push([px - 5, z, px - 0.1, z, 0.1]);
  // autos en esos lugares (de punta contra el cantero) y frente al galpón del corralón
  const cars: Car[] = [];
  const cr = rng(31337);
  const slots = Math.floor((pz1 - pz0) / 2.5);
  for (let i = 0; i < slots && cars.length < 4; i++) {
    if (cr() < 0.45) continue;
    cars.push({ x: px - 2.7 + (cr() - 0.5) * 0.3, z: pz0 + 2.5 * (i + 0.5), rot: Math.PI / 2 + (cr() - 0.5) * 0.06 + (cr() < 0.25 ? Math.PI : 0), model: cr() < 0.55 ? 0 : 1, color: Math.floor(cr() * 6) });
  }
  for (let i = 0; i < 3; i++) cars.push({ x: ENV.west + 9 + (cr() - 0.5) * 0.4, z: 2 + i * 2.6 + (i === 2 ? 2.6 : 0), rot: -Math.PI / 2 + (cr() - 0.5) * 0.06, model: i === 1 ? 1 : 0, color: Math.floor(cr() * 6) });
  for (const s of sheds) {
    if (s.row !== 0) continue;
    if (s.front === 's') for (let x = s.x0 + 1; x <= s.x1 - 1; x += 2.5) marks.push([x, s.z0 - 20, x, s.z0 - 15, 0.1]);
    if (s.front === 'n') for (let x = s.x0 + 1; x <= s.x1 - 1; x += 2.5) marks.push([x, s.z1 + 15, x, s.z1 + 20, 0.1]);
    if (s.front === 'w') for (let z = s.z0 + 1; z <= s.z1 - 1; z += 2.5) marks.push([s.x0 - 20, z, s.x0 - 15, z, 0.1]);
  }

  const solids: Solid[] = [];
  for (const [i, t] of stock.entries()) solids.push({ ...t, name: `pallet-${i}`, kind: 'low' });
  for (const [i, c] of cars.entries()) solids.push({ ...rect(c.x - 2.3, c.x + 2.3, c.z - 1.05, c.z + 1.05), name: `auto-${i}`, kind: 'car', h: 1.6 });
  for (const [i, t] of hedges.entries()) solids.push({ ...t, name: `seto-${i}`, kind: 'low' });
  for (const [i, s] of sheds.entries()) solids.push({ ...s, name: `galpon-${i}`, kind: 'shed' });
  solids.push({ ...office, name: 'oficina', kind: 'office' });
  for (const [i, t] of trees.entries()) { const c = t.h * 0.3; solids.push({ ...rect(t.x - c, t.x + c, t.z - c, t.z + c), name: `arbol-${i}`, kind: 'tree', h: t.h }); }
  for (const [i, p] of poles.entries()) solids.push({ ...rect(p.x - 0.15, p.x + 0.15, p.z - 0.15, p.z + 0.15), name: `${p.kind === 'lamp' ? 'columna' : 'senal'}-${i}`, kind: 'pole', h: p.h });
  for (const [i, w] of walls.entries()) solids.push({ ...w, name: `box-muro-${i}`, kind: 'bay', h: B.rows * 0.8 });
  for (const [i, s] of sidewalks.entries()) solids.push({ ...s, name: `vereda-${i}`, kind: 'low', h: ENV.curb });
  for (const [i, s] of lawns.entries()) solids.push({ ...s, name: `cantero-${i}`, kind: 'low', h: ENV.curb });
  return { yard: Y, reach, roads, driveways, lawns, sidewalks, sheds, office, trees, poles, bays, stock, hedges, cars, marks, solids };
}
