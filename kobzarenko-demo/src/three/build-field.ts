// Entorno: campo hasta el horizonte (Field) o piso neutro (Studio), sombras de contacto, árboles del horizonte
// (tarjetas con el atlas CC0) y cotas.
import { BoxGeometry, BufferGeometry, CircleGeometry, Float32BufferAttribute, Group, Mesh, PlaneGeometry } from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { KzConfig } from '../config/types';
import { len, t } from '../core/text';
import { Kit, mat4, segmentMatrix, type Vec } from './kit';
import type { MaterialLib } from './materials';
import type { Plan } from './plan';
import type { TierSettings } from './quality';

/** Cota del piso: las ruedas se hunden apenas en el pasto. */
export const GROUND_Y = 0.012;

function metersUV(g: BufferGeometry): BufferGeometry {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
  return g;
}

export function buildGround(cfg: KzConfig, lib: MaterialLib, tier: TierSettings, studio: boolean): Group {
  const F = cfg.visual_details.field;
  const g = new Group();
  g.name = 'ground';
  const geom = studio ? new CircleGeometry(F.studio_radius, 64).rotateX(-Math.PI / 2) : metersUV(new CircleGeometry(F.radius, 96).rotateX(-Math.PI / 2));
  const m = new Mesh(geom, studio ? lib.m.ground : lib.m.field);
  m.position.y = GROUND_Y;
  m.receiveShadow = tier.shadows;
  m.renderOrder = -8;
  m.userData.noAO = true;
  m.name = studio ? 'ground:studio' : 'ground:field';
  if (!studio) lib.fieldFade.value.set(0, 0, F.radius * 0.5, F.radius * 0.98);
  g.add(m);
  return g;
}

/** Sombras de contacto: una mancha suave bajo cada rueda y bajo el cuerpo de cada máquina. */
export function buildContact(cfg: KzConfig, p: Plan, lib: MaterialLib, tier: TierSettings, withTractor: boolean): Group {
  const TR = cfg.visual_details.tractor;
  const kit = new Kit(lib, tier);
  const y = GROUND_Y + 0.006;
  const spot = (x: number, z: number, lx: number, lz: number) => kit.add(new PlaneGeometry(lx, lz).rotateX(-Math.PI / 2), 'shadow', mat4(x, y, z), { cast: false, receive: false });
  const b = p.body;
  // con sombras reales la mancha general es más chica (solo oclusión); sin ellas hace de sombra
  const k = tier.shadows ? 1 : 1.35;
  spot(0, 0, (b.x1 - b.x0 + 1.2) * k, 2 * b.halfOut * 1.5 * k);
  for (const a of p.axles) for (const s of [-1, 1]) spot(a.x, s * p.wheelZ, p.tyre.r * 2.1, p.tyre.w * 2.2);
  if (withTractor) {
    const tx = p.tractor.x;
    spot(tx + TR.wheelbase / 2, 0, (TR.wheelbase + 2.4) * k, 3.4 * k);
    for (const s of [-1, 1]) {
      spot(tx, s * TR.rear_track_z, TR.rear_tyre_d * 1.05, TR.rear_tyre_w * 2.2);
      spot(tx + TR.wheelbase, s * TR.front_track_z, TR.front_tyre_d * 1.05, TR.front_tyre_w * 2.2);
    }
  } else {
    spot(p.drawbar.standX, -0.4, 0.9, 0.9);
  }
  const g = kit.build('contact');
  g.traverse((o) => { o.renderOrder = -4; o.userData.noAO = true; });
  return g;
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let q = s; q = Math.imul(q ^ (q >>> 15), q | 1); q ^= q + Math.imul(q ^ (q >>> 7), q | 61); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
}

export interface TreeSpot { x: number; z: number; h: number; species: 0 | 1; rot: number }

/** Árboles del horizonte: cortinas rompeviento y grupos sueltos, siempre lejos de la máquina. Determinista. */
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

/** Tamaño real de las vistas del atlas: semiancho de la celda y altura del árbol original (m). */
const SPECIES = [{ half: 13.1, height: 19.47, row: 0 }, { half: 3.01, height: 3.41, row: 1 }];

export function buildHorizon(cfg: KzConfig, lib: MaterialLib): Group {
  const g = new Group();
  g.name = 'horizon';
  const pos: number[] = [], uv: number[] = [], col: number[] = [], nor: number[] = [], idx: number[] = [];
  const quad = (a: Vec, b: Vec, c: Vec, d: Vec, u0: number, v0: number, u1: number, v1: number, tint: Vec) => {
    const i = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (let k = 0; k < 4; k++) { col.push(...tint); nor.push(0.12, 0.98, -0.16); }
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  for (const tr of horizonLayout(cfg)) {
    const S = SPECIES[tr.species], k = tr.h / S.height, hw = S.half * k;
    const f = Math.abs(Math.sin(tr.x * 12.9898 + tr.z * 78.233) * 43758.5453) % 1;
    const tint: Vec = [0.66 + 0.14 * f, 0.72 + 0.1 * (1 - f), 0.6 + 0.1 * f];
    // el atlas se carga con flipY: la fila 0 queda arriba (v alto)
    const vb = 1 - (S.row + 1) / 2 + 0.004, vt = 1 - S.row / 2 - 0.004;
    for (const [i, da] of [0, Math.PI / 2].entries()) {
      const a = tr.rot + da, cx = Math.cos(a) * hw, cz = Math.sin(a) * hw;
      quad([tr.x - cx, 0, tr.z - cz], [tr.x + cx, 0, tr.z + cz], [tr.x + cx, 2 * hw, tr.z + cz], [tr.x - cx, 2 * hw, tr.z - cz], i / 3 + 0.004, vb, (i + 1) / 3 - 0.004, vt, tint);
    }
  }
  const geom = new BufferGeometry();
  geom.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geom.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geom.setAttribute('color', new Float32BufferAttribute(col, 3));
  geom.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  geom.setIndex(idx);
  const m = new Mesh(geom, lib.m.tree);
  m.name = 'horizon:trees';
  m.userData.noAO = true;
  g.add(m);
  return g;
}

/** Cotas: barras finas sobre todo + etiquetas HTML (CSS2D). Largo, ancho y alto del remolque, y largo de caja. */
export function buildDimensions(cfg: KzConfig, p: Plan, lib: MaterialLib): Group {
  const g = new Group();
  g.name = 'dims';
  const VD = cfg.visual_details.dimensions;
  const suffix = ` ${t(cfg, 'view.dimension_estimated_suffix')}`;
  const thick = 0.035;
  const bar = (a: Vec, b: Vec) => {
    const m = new Mesh(new BoxGeometry(thick, 1, thick), lib.m.dimLine);
    m.applyMatrix4(segmentMatrix(a, b));
    m.renderOrder = 10;
    g.add(m);
  };
  const dim = (a: Vec, b: Vec, tickDir: Vec, key: string, value: number, estimated: boolean) => {
    bar(a, b);
    const tk = VD.tick / 2;
    for (const q of [a, b]) bar([q[0] - tickDir[0] * tk, q[1] - tickDir[1] * tk, q[2] - tickDir[2] * tk], [q[0] + tickDir[0] * tk, q[1] + tickDir[1] * tk, q[2] + tickDir[2] * tk]);
    const el = document.createElement('div');
    el.className = 'dim-label';
    el.textContent = t(cfg, `view.dimension_labels.${key}`, { value: len(cfg, value) }) + (estimated ? suffix : '');
    const label = new CSS2DObject(el);
    label.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + VD.label_lift, (a[2] + b[2]) / 2);
    g.add(label);
  };
  const off = VD.offset, d = p.dims, b = p.body;
  const rearX = p.drawbar.eyeX - d.length, zL = -(d.width / 2 + off), y0 = 0.06;
  const est = p.ext || p.lift !== 0;
  // largo total (del ojal al portón de serie), del lado izquierdo
  dim([rearX, y0, zL], [p.drawbar.eyeX, y0, zL], [0, 0, 1], 'length', d.length, false);
  // ancho, detrás
  const xW = Math.min(rearX, p.rearMost) - off;
  dim([xW, y0, -d.width / 2], [xW, y0, d.width / 2], [1, 0, 0], 'width', d.width, p.lift !== 0 || d.width !== p.model.width_m);
  // alto, en la esquina trasera izquierda
  dim([xW, 0, zL], [xW, d.height, zL], [1, 0, 0], 'height', d.height, est);
  // largo de la caja, sobre el borde superior izquierdo
  const yB = b.topY + off * 0.45;
  dim([b.x0, yB, -b.halfOut], [b.x1, yB, -b.halfOut], [0, 1, 0], 'body_length', d.bodyLength, false);
  return g;
}
