// Entorno: campo hasta el horizonte (Field) o piso neutro (Studio), lo que da escala alrededor (camino, alambrado
// con tranquera, rollos, galpón con silos, árboles a varias distancias, lomadas) y las cotas.
// Dónde va cada cosa lo decide field-plan.ts; los materiales, env-materials.ts. Nada de esto proyecta sombra real:
// lleva manchas de sombra en el piso, alineadas con el sol del cielo.
import { BoxGeometry, BufferGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, Mesh, PlaneGeometry, type Matrix4 } from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { KzConfig, Selection } from '../config/types';
import { trailerDimensions } from '../core/dimensions';
import { len, t } from '../core/text';
import { SUN_DIR } from './env-assets';
import { Batch, between, tint, trs, type V3 } from './env-kit';
import type { EnvKey, EnvLib } from './env-materials';
import { fieldLayout } from './field-plan';
import { segmentMatrix, type Vec } from './kit';
import type { Plan } from './plan';
import type { TierSettings } from './quality';

export { horizonLayout, type TreeSpot } from './field-plan';

/** Cota del piso: las ruedas se hunden apenas en el pasto. */
export const GROUND_Y = 0.012;

export function buildGround(cfg: KzConfig, env: EnvLib, tier: TierSettings, studio: boolean): Group {
  const F = cfg.visual_details.field;
  const g = new Group();
  g.name = 'ground';
  const geom = new CircleGeometry(studio ? F.studio_radius : F.radius, studio ? 64 : 96).rotateX(-Math.PI / 2);
  const m = new Mesh(geom, studio ? env.m.studioFloor : env.m.field);
  m.position.y = GROUND_Y;
  m.receiveShadow = tier.shadows;
  m.renderOrder = -8;
  m.userData.noAO = true;
  m.name = studio ? 'ground:studio' : 'ground:field';
  g.add(m);
  return g;
}

const WOOD = '#6e6253', WIRE = '#8b8d88', TUBE = '#7f888c', ROOF = '#9aa1a3', DOOR = '#2c2f2e', CONE = '#c3c9cb';
/** Tamaño real de las vistas del atlas de árboles: semiancho de la celda y altura del árbol original (m). */
const SPECIES = [{ half: 13.1, height: 19.47, row: 0 }, { half: 3.01, height: 3.41, row: 1 }];

/** Todo lo que rodea al equipo en Field. Un puñado de mallas: una por material, y las repetidas instanciadas. */
export function buildSurroundings(cfg: KzConfig, env: EnvLib): Group {
  const L = fieldLayout(cfg);
  const kit = new Batch<EnvKey>(env.m);
  const y0 = GROUND_Y;
  // la sombra cae al lado contrario del sol: corrimiento en el piso por metro de altura
  const sx = -SUN_DIR.x / SUN_DIR.y, sz = -SUN_DIR.z / SUN_DIR.y, sa = Math.atan2(sx, sz), sl = Math.hypot(sx, sz);
  const blobs: Matrix4[] = [];
  /** Mancha de sombra de algo de alto h y semiancho w centrado en (x, z). */
  const blob = (x: number, z: number, h: number, w: number, d = w) => {
    const reach = h * sl;
    blobs.push(trs(x + sx * h * 0.5, y0 + 0.02, z + sz * h * 0.5, 0, sa, 0, 2 * w * 1.5, 1, (2 * d + reach) * 1.35));
  };

  // ---------- Alambrado con tranquera ----------
  const fz = L.fenceZ, f = L.fence;
  // postes: van unidos al resto de lo pintado (una malla menos)
  for (const x of f.posts) kit.add(tint(new BoxGeometry(0.11, 1.3, 0.11).translate(0, 0.65, 0), WOOD), 'prop', trs(x, y0, fz, 0, (x * 7.3) % 0.3, 0));
  for (const [a, b] of [[f.x0, f.gate.x0 - 0.6], [f.gate.x1 + 0.6, f.x1]]) {
    for (const h of [0.3, 0.52, 0.74, 0.96, 1.18]) kit.add(tint(new BoxGeometry(b - a, 0.026, 0.026), WIRE), 'prop', trs((a + b) / 2, y0 + h, fz));
  }
  // tranquera de caño de dos hojas, con postes más gruesos
  for (const x of [f.gate.x0 - 0.6, f.gate.x1 + 0.6]) kit.add(tint(new BoxGeometry(0.2, 1.75, 0.2), WOOD), 'prop', trs(x, y0 + 0.87, fz));
  const gm = (f.gate.x0 + f.gate.x1) / 2;
  for (const [a, b] of [[f.gate.x0 - 0.42, gm - 0.05], [gm + 0.05, f.gate.x1 + 0.42]]) {
    for (const h of [0.25, 0.52, 0.79, 1.06, 1.33]) kit.add(tint(new BoxGeometry(b - a, 0.05, 0.05), TUBE), 'prop', trs((a + b) / 2, y0 + h, fz));
    for (const x of [a, b]) kit.add(tint(new BoxGeometry(0.05, 1.13, 0.05), TUBE), 'prop', trs(x, y0 + 0.79, fz));
    kit.add(tint(new BoxGeometry(0.045, 1, 0.045), TUBE), 'prop', between([a, y0 + 0.25, fz], [b, y0 + 1.33, fz]));
  }

  // ---------- Rollos ----------
  const R = 0.78, W = 1.22;
  const bale = new CylinderGeometry(R, R, W, 20, 1).rotateX(Math.PI / 2);
  // la paja da dos vueltas espejadas alrededor del rollo
  const buv = bale.attributes.uv;
  for (let i = 0; i < buv.count; i++) buv.setXY(i, buv.getX(i) * 2, buv.getY(i) * 0.5);
  kit.inst(bale, 'bale', L.bales.map((b) => trs(b.x, y0 + R * 0.97, b.z, 0, b.rot, 0)), 'bales');
  for (const b of L.bales) blob(b.x, b.z, R * 1.5, R * 0.95, W * 0.6);

  // ---------- Galpón y silos ----------
  const S = L.shed, c = Math.cos(S.rot), s = Math.sin(S.rot);
  const at = (lx: number, y: number, lz: number, ry = 0, sxx = 1, syy = 1, szz = 1) => trs(S.x + lx * c + lz * s, y0 + y, S.z - lx * s + lz * c, 0, S.rot + ry, 0, sxx, syy, szz);
  const wall = new BoxGeometry(S.len, S.eave, S.depth);
  const wuv = wall.attributes.uv;
  // chapa acanalada: la textura se repite cada 3 m
  for (let face = 0; face < 6; face++) for (let k = 0; k < 4; k++) {
    const i = face * 4 + k, w = face < 2 ? S.depth : S.len, h = face === 2 || face === 3 ? S.depth : S.eave;
    wuv.setXY(i, wuv.getX(i) * w / 3, wuv.getY(i) * h / 3);
  }
  kit.add(wall, 'metal', at(0, S.eave / 2, 0));
  // techo a dos aguas con alero y hastiales
  const rise = S.ridge - S.eave, slope = Math.hypot(S.depth / 2 + 0.5, rise), pitch = Math.atan2(rise, S.depth / 2 + 0.5);
  for (const sd of [-1, 1]) kit.add(tint(new BoxGeometry(S.len + 1, 0.12, slope), ROOF), 'prop', trs(0, 0, 0).multiply(at(0, S.eave + rise / 2, sd * (S.depth / 4 + 0.25))).multiply(trs(0, 0, 0, sd * pitch, 0, 0)));
  for (const sd of [-1, 1]) {
    const gable = new BufferGeometry();
    const hx = sd * S.len / 2, hd = S.depth / 2;
    gable.setAttribute('position', new Float32BufferAttribute(sd > 0 ? [hx, 0, hd, hx, 0, -hd, hx, rise, 0] : [hx, 0, -hd, hx, 0, hd, hx, rise, 0], 3));
    gable.setAttribute('normal', new Float32BufferAttribute([sd, 0, 0, sd, 0, 0, sd, 0, 0], 3));
    kit.add(tint(gable, '#b4babc'), 'prop', at(0, S.eave, 0));
  }
  // portones (del lado del lote)
  for (const lx of [-S.len * 0.3, 0, S.len * 0.3]) kit.add(tint(new BoxGeometry(S.len * 0.2, S.eave * 0.78, 0.1), DOOR), 'prop', at(lx, S.eave * 0.39, -S.depth / 2 - 0.02));
  blob(S.x, S.z, S.ridge, S.len * 0.42, S.depth * 0.5);
  for (const q of L.silos) {
    const body = new CylinderGeometry(q.r, q.r, q.h, 28, 1, true);
    const suv = body.attributes.uv;
    for (let i = 0; i < suv.count; i++) suv.setXY(i, suv.getX(i) * 7, suv.getY(i) * q.h / 3);
    kit.add(body, 'metal', trs(q.x, y0 + q.h / 2, q.z));
    kit.add(tint(new ConeGeometry(q.r * 1.04, q.r * 0.62, 28, 1), CONE), 'prop', trs(q.x, y0 + q.h + q.r * 0.31, q.z));
    blob(q.x, q.z, q.h, q.r * 0.8);
  }

  // ---------- Árboles: tarjetas cruzadas con el atlas ----------
  const pos: number[] = [], uv: number[] = [], col: number[] = [], nor: number[] = [], idx: number[] = [];
  const quad = (a: V3, b: V3, cc: V3, d: V3, u0: number, v0: number, u1: number, v1: number, tn: V3) => {
    const i = pos.length / 3;
    pos.push(...a, ...b, ...cc, ...d);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (let k = 0; k < 4; k++) { col.push(...tn); nor.push(0.12, 0.98, -0.16); }
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  for (const tr of L.trees) {
    const Sp = SPECIES[tr.species], k = tr.h / Sp.height, hw = Sp.half * k;
    const fr = Math.abs(Math.sin(tr.x * 12.9898 + tr.z * 78.233) * 43758.5453) % 1;
    const tn: V3 = [0.66 + 0.14 * fr, 0.72 + 0.1 * (1 - fr), 0.6 + 0.1 * fr];
    // el atlas se carga con flipY: la fila 0 queda arriba (v alto)
    const vb = 1 - (Sp.row + 1) / 2 + 0.004, vt = 1 - Sp.row / 2 - 0.004;
    for (const [i, da] of [0, Math.PI / 2].entries()) {
      const a = tr.rot + da, cx = Math.cos(a) * hw, cz = Math.sin(a) * hw;
      quad([tr.x - cx, 0, tr.z - cz], [tr.x + cx, 0, tr.z + cz], [tr.x + cx, 2 * hw, tr.z + cz], [tr.x - cx, 2 * hw, tr.z - cz], i / 3 + 0.004, vb, (i + 1) / 3 - 0.004, vt, tn);
    }
    if (Math.hypot(tr.x, tr.z) < 420) blob(tr.x, tr.z, tr.h * 0.8, tr.h * (tr.species ? 0.5 : 0.3));
  }
  const trees = new BufferGeometry();
  trees.setAttribute('position', new Float32BufferAttribute(pos, 3));
  trees.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  trees.setAttribute('color', new Float32BufferAttribute(col, 3));
  trees.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  trees.setIndex(idx);

  // ---------- Lomadas lejanas ----------
  const rp: number[] = [], rc: number[] = [], ri: number[] = [];
  for (const q of L.ridges) {
    const n = 56, base = rp.length / 3;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = q.a0 + (q.a1 - q.a0) * u;
      const prof = Math.sin(u * Math.PI) ** 0.6 * (0.5 + 0.3 * Math.sin(u * 5.1 + q.seed * 2.3) + 0.2 * Math.sin(u * 13.7 + q.seed));
      const x = Math.cos(a) * q.r, z = Math.sin(a) * q.r, h = Math.max(0, q.h * prof);
      rp.push(x, -3, z, x, h, z);
      rc.push(0.2, 0.25, 0.2, 0.17, 0.22, 0.19);
    }
    for (let i = 0; i < n; i++) { const a = base + i * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const ridges = new BufferGeometry();
  ridges.setAttribute('position', new Float32BufferAttribute(rp, 3));
  ridges.setAttribute('color', new Float32BufferAttribute(rc, 3));
  ridges.setIndex(ri);

  kit.inst(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 'blob', blobs, 'blobs');
  const g = kit.build('horizon', { noAO: true });
  for (const [geom, key, name] of [[trees, 'tree', 'horizon:trees'], [ridges, 'ridge', 'horizon:ridges']] as const) {
    const m = new Mesh(geom, env.m[key]);
    m.name = name;
    m.userData.noAO = true;
    m.matrixAutoUpdate = false;
    g.add(m);
  }
  g.traverse((o) => { if (o.name === 'blobs') o.renderOrder = -7; });
  return g;
}

/**
 * Cotas: barras de grosor parejo en pantalla + etiquetas HTML (CSS2D). Largo, ancho y alto del remolque (medidas
 * publicadas, sin el equipo trasero opcional) y largo de caja. Si el equipo trasero sobresale hacia atrás o hacia
 * arriba, se agregan el largo y el alto del conjunto tal como está dibujado, marcados como aproximados.
 * Los valores de largo, ancho y alto y la marca de estimado salen de la misma función que usa el Summary
 * (core/summary.ts): la cota nunca dice otra cosa que la ficha. Las barras siguen al remolque dibujado.
 */
export function buildDimensions(cfg: KzConfig, p: Plan, env: EnvLib, sel: Selection): Group {
  const g = new Group();
  g.name = 'dims';
  const VD = cfg.visual_details.dimensions;
  const suffix = ` ${t(cfg, 'view.dimension_estimated_suffix')}`;
  // las cotas de la cola van en su propio grupo: con un camión detrás se corren (ver Scene.layoutDims)
  const rear = new Group();
  rear.name = 'dims:rear';
  g.add(rear);
  const sets = new Map<Group, Matrix4[]>([[g, []], [rear, []]]);
  const dim = (a: Vec, b: Vec, tickDir: Vec, key: string, value: number, estimated: boolean, at = 0.5, into: Group = g) => {
    const bars = sets.get(into)!, bar = (u: Vec, v: Vec) => bars.push(segmentMatrix(u, v));
    bar(a, b);
    const tk = VD.tick / 2;
    for (const q of [a, b]) bar([q[0] - tickDir[0] * tk, q[1] - tickDir[1] * tk, q[2] - tickDir[2] * tk], [q[0] + tickDir[0] * tk, q[1] + tickDir[1] * tk, q[2] + tickDir[2] * tk]);
    const el = document.createElement('div');
    el.className = 'dim-label';
    el.textContent = t(cfg, `view.dimension_labels.${key}`, { value: len(cfg, value) }) + (estimated ? suffix : '');
    const label = new CSS2DObject(el);
    label.position.set(a[0] + (b[0] - a[0]) * at, a[1] + (b[1] - a[1]) * at + VD.label_lift, a[2] + (b[2] - a[2]) * at);
    into.add(label);
  };
  const off = VD.offset, d = p.dims, b = p.body, r = p.rear;
  const rearX = p.drawbar.eyeX - d.length, zL = -(d.width / 2 + off), y0 = 0.06;
  const pub = trailerDimensions(cfg, sel);
  // largo total (del ojal al portón de serie), del lado izquierdo
  dim([rearX, y0, zL], [p.drawbar.eyeX, y0, zL], [0, 0, 1], 'length', pub.l, false);
  // ancho, detrás
  const xW = Math.min(rearX, p.rearMost) - off;
  dim([xW, y0, -d.width / 2], [xW, y0, d.width / 2], [1, 0, 0], 'width', pub.w, pub.wEstimated, 0.5, rear);
  // alto, en la esquina trasera izquierda
  dim([xW, 0, zL], [xW, d.height, zL], [1, 0, 0], 'height', pub.h, pub.hEstimated, 0.5, rear);
  // largo de la caja, sobre el borde superior izquierdo
  const yB = b.topY + off * 0.45;
  dim([b.x0, yB, -b.halfOut], [b.x1, yB, -b.halfOut], [0, 1, 0], 'body_length', d.bodyLength, false);
  // con equipo trasero: largo y alto del conjunto, medidos sobre el dibujo (aproximados), una línea más afuera
  const z2 = zL - VD.second_offset, x2 = xW - VD.second_offset;
  if (rearX - r.rearX > 0.15) dim([r.rearX, y0, z2], [p.drawbar.eyeX, y0, z2], [0, 0, 1], 'length', p.drawbar.eyeX - r.rearX, true, 0.24);
  const tall = r.topY - d.height > 0.005;
  if (tall) dim([x2, 0, zL], [x2, r.topY, zL], [1, 0, 0], 'height', r.topY, true, 0.86, rear);
  for (const [into, bars] of sets) {
    if (!bars.length) continue;
    const lines = new InstancedMesh(new BoxGeometry(1, 1, 1), env.m.dim, bars.length);
    bars.forEach((m, i) => lines.setMatrixAt(i, m));
    lines.instanceMatrix.needsUpdate = true;
    lines.name = 'dims:lines';
    lines.renderOrder = 10;
    lines.frustumCulled = false;
    lines.userData.noAO = true;
    into.add(lines);
  }
  // Durante la secuencia hay un camión donde cae la carga. Al costado (sinfín): las cotas pasan al otro costado.
  // Detrás (cinta recargadora): las de la cola se arriman al remolque, por delante del camión.
  const rc = p.receiver;
  if (rc) {
    const side = p.unit === 'reloading_auger';
    const near = Math.max(...rc.boxes.map((q) => q.xMax));
    g.userData.receiver = {
      mirror: side && rc.z < 0,
      side: side ? Math.sign(rc.z) : 0,
      shift: side ? 0 : Math.max(0, Math.min(rearX - 0.3, near + 0.3 + (tall ? VD.second_offset : 0)) - xW),
    };
  }
  return g;
}
