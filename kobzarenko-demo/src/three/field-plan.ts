// Plano del campo (sin three): dónde va cada cosa del entorno. Determinista, para la escena y las pruebas.
// El equipo está en el origen mirando a +X, en un lote de rastrojo. A lo largo de X, del lado +Z, corre un camino
// de tierra; del otro lado del camino hay un alambrado y una pastura con un galpón y silos a distancia media.
// Todo lo que tiene altura queda fuera del radio `keep_out` (ni el equipo, ni el cordón, ni el vehículo receptor,
// ni la cámara llegan hasta ahí) o detrás del alambrado, que la cámara no cruza.
import type { KzConfig } from '../config/types';

export interface TreeSpot { x: number; z: number; h: number; species: 0 | 1; rot: number }
export interface BaleSpot { x: number; z: number; rot: number }
export interface Building { x: number; z: number; len: number; depth: number; eave: number; ridge: number; rot: number }
export interface Silo { x: number; z: number; r: number; h: number }
export interface Ridge { a0: number; a1: number; r: number; h: number; seed: number }
export interface FieldLayout {
  trackZ: number; trackHalf: number; fenceZ: number;
  /** La cámara no pasa de este plano (queda del lado del lote, antes del alambrado). */
  cameraMaxZ: number;
  fence: { x0: number; x1: number; posts: number[]; gate: { x0: number; x1: number } };
  bales: BaleSpot[];
  trees: TreeSpot[];
  shed: Building;
  silos: Silo[];
  ridges: Ridge[];
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let q = s; q = Math.imul(q ^ (q >>> 15), q | 1); q ^= q + Math.imul(q ^ (q >>> 7), q | 61); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
}

/** Árboles del horizonte: cortinas rompeviento y grupos sueltos, lejos de la máquina. */
export function horizonLayout(cfg: KzConfig): TreeSpot[] {
  const F = cfg.visual_details.field, r = rng(20261), out: TreeSpot[] = [];
  const lines = 9;
  for (let l = 0; l < lines && out.length < F.tree_count; l++) {
    const ang = (l / lines) * Math.PI * 2 + r() * 0.5, dist = F.tree_min + r() * (F.tree_max - F.tree_min);
    const cx = Math.cos(ang) * dist, cz = Math.sin(ang) * dist;
    // la cortina corre casi tangente al círculo
    const dir = ang + Math.PI / 2 + (r() - 0.5) * 0.7, length = 120 + r() * 260, step = 8 + r() * 5;
    for (let s = -length / 2; s < length / 2 && out.length < F.tree_count; s += step * (0.7 + r() * 0.6)) {
      const x = cx + Math.cos(dir) * s + (r() - 0.5) * 4, z = cz + Math.sin(dir) * s + (r() - 0.5) * 4;
      if (Math.hypot(x, z) < F.tree_min) continue;
      const small = r() < 0.18;
      out.push({ x, z, h: small ? 3.5 + r() * 2.5 : 10 + r() * 8, species: small ? 1 : 0, rot: r() * Math.PI });
    }
  }
  return out;
}

/**
 * Hasta dónde llega la cámara hacia el alambrado según su altura: a la altura de los ojos no lo cruza; desde arriba
 * puede pasarlo unos metros, siempre que quede casi debajo de ella (más de 45° hacia abajo: fuera de cuadro).
 */
export const FENCE_FREE_Y = 2.4, FENCE_SLOPE = 0.85;
export function cameraMaxZAt(L: { cameraMaxZ: number }, y: number): number {
  return L.cameraMaxZ + Math.max(0, y - FENCE_FREE_Y) * FENCE_SLOPE;
}

/** Si la cámara se pasa de ese límite, qué fracción de la distancia al punto de mira le queda (se acerca por el mismo rayo). */
export function fencePull(L: { cameraMaxZ: number }, c: { y: number; z: number }, t: { y: number; z: number }): number {
  if (c.z <= t.z || c.z <= cameraMaxZAt(L, c.y)) return 1;
  const dz = c.z - t.z, dy = c.y - t.y;
  // cruce del rayo con el límite inclinado; si ahí la cámara ya está baja, vale el límite recto
  const s = (L.cameraMaxZ + (t.y - FENCE_FREE_Y) * FENCE_SLOPE - t.z) / (dz - dy * FENCE_SLOPE);
  const k = Number.isFinite(s) && t.y + dy * s >= FENCE_FREE_Y ? s : (L.cameraMaxZ - t.z) / dz;
  return Math.min(1, Math.max(0.05, k));
}

export function fieldLayout(cfg: KzConfig): FieldLayout {
  const F = cfg.visual_details.field, r = rng(7719);
  const trackZ = F.track_z, fenceZ = F.fence_z;
  // lindes del lote propio (ver el material del piso): x de −190 a 230, z de trackZ − 300 a trackZ
  const X0 = -190, X1 = 230, Z0 = trackZ - 300;

  // alambrado: postes cada `post_pitch`, con una tranquera
  const gate = { x0: F.gate_x, x1: F.gate_x + F.gate_w };
  const posts: number[] = [];
  for (let x = X0; x <= X1 + 0.01; x += F.post_pitch) if (x < gate.x0 - 0.5 || x > gate.x1 + 0.5) posts.push(x);

  // rollos: quedaron en hileras, entre las huellas
  const bales: BaleSpot[] = [];
  for (const z of [-135, -105, -75, -45, -15, 9]) {
    for (let x = X0 + 18 + r() * 30; x < X1 - 12; x += 34 + r() * 34) {
      const zz = z + (r() - 0.5) * 3;
      if (Math.hypot(x, zz) < F.keep_out + 3 || bales.length >= F.bale_count) continue;
      bales.push({ x, z: zz, rot: (r() - 0.5) * 0.5 });
    }
  }

  const trees: TreeSpot[] = [];
  const tree = (x: number, z: number, h: number, species: 0 | 1 = 0) => { if (Math.hypot(x, z) >= F.keep_out) trees.push({ x, z, h, species, rot: r() * Math.PI }); };
  const row = (x0: number, z0: number, x1: number, z1: number, step: number, hMin: number, hMax: number, gaps = 0, bushes = 0) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (let s = 0; s < len; s += step * (0.75 + r() * 0.5)) {
      if (r() < gaps) { s += step * (1 + r() * 3); continue; }
      const k = s / len, bush = r() < bushes;
      tree(x0 + (x1 - x0) * k + (r() - 0.5) * 2.5, z0 + (z1 - z0) * k + (r() - 0.5) * 2.5, bush ? 3 + r() * 2.5 : hMin + r() * (hMax - hMin), bush ? 1 : 0);
    }
  };
  // arboleda junto al alambrado, del lado de la pastura (dos tramos, a media distancia)
  row(56, fenceZ + 6, 150, fenceZ + 9, 11, 10, 16, 0.08, 0.15);
  row(-168, fenceZ + 5, -92, fenceZ + 8, 10, 9, 15, 0.1, 0.2);
  // cortina del fondo de la pastura y cortina del fondo del lote
  row(X0 - 40, trackZ + 300, X1 + 160, trackZ + 300, 12, 11, 18, 0.06, 0.1);
  row(-620, Z0, 640, Z0, 13, 11, 18, 0.1, 0.1);
  // lindes laterales del lote
  row(X1, Z0 + 10, X1, trackZ - 12, 14, 10, 16, 0.2, 0.25);
  row(X0, Z0 + 10, X0, trackZ - 20, 13, 4, 7, 0.3, 0.6);
  // árboles sueltos en la pastura
  for (const [x, z] of [[-20, 78], [34, 122], [118, 96], [-150, 160], [196, 70]]) tree(x, z, 12 + r() * 5);

  // galpón y silos (rumbo de la vista inicial), con su monte
  const shed: Building = { x: F.shed_x, z: F.shed_z, len: 34, depth: 16, eave: 5.6, ridge: 8.4, rot: 0.12 };
  const silos: Silo[] = [0, 1, 2].map((i) => ({ x: shed.x + shed.len / 2 + 7 + i * 7.6, z: shed.z + 3, r: 3.3, h: 10.5 }));
  for (const [dx, dz, h] of [[-24, 4, 14], [-21, 12, 12], [-10, 17, 15], [4, 19, 13], [16, 18, 16], [46, 14, 14], [52, 6, 12]]) tree(shed.x + dx, shed.z + dz, h);
  trees.push(...horizonLayout(cfg));

  // lomadas lejanas: arcos a distintas distancias (ángulos en radianes)
  const ridges: Ridge[] = [
    { a0: 0.2, a1: 1.5, r: 1150, h: 34, seed: 1 }, { a0: 1.2, a1: 2.7, r: 1500, h: 52, seed: 2 }, { a0: 2.5, a1: 3.9, r: 1250, h: 30, seed: 3 },
    { a0: 3.7, a1: 5.0, r: 1650, h: 58, seed: 4 }, { a0: 4.8, a1: 6.5, r: 1350, h: 40, seed: 5 },
  ];
  return { trackZ, trackHalf: F.track_half, fenceZ, cameraMaxZ: fenceZ - 1.2, fence: { x0: X0, x1: X1, posts, gate }, bales, trees, shed, silos, ridges };
}
