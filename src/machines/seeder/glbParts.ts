/**
 * Puente entre la biblioteca GLB de la marca (src/three/glb/library.ts) y el modelo de la sembradora.
 * Cada función devuelve null si la pieza no está cargada: el modelo usa entonces su geometría procedural.
 */
import * as THREE from 'three';
import { getManifest, getParts, lodFor, partMesh, type GlbPart, type TankDeform } from '../../three/glb/library';
import type { Part, PartGroup, RowUnitOptions } from './rowUnit';

/* ------------------------------------------------------------------ cuerpo de siembra */

const GROUP_OF: Record<string, PartGroup> = {};

/** Módulos del cuerpo de siembra que corresponden a una combinación de opciones. */
function rowModules(opts: RowUnitOptions): { name: string; group: PartGroup }[] {
  const mods = getManifest()?.groups.row_unit?.modules ?? [];
  const o = opts as unknown as Record<string, unknown>;
  const out: { name: string; group: PartGroup }[] = [];
  const hoppers: { name: string; L: number; group: PartGroup }[] = [];
  for (const m of mods) {
    GROUP_OF[m.name] = m.group as PartGroup;
    const entries = Object.entries(m.options);
    if (m.options.hopper === 'individual' && o.hopper === 'individual') {
      hoppers.push({ name: m.name, L: Number(m.options.hopperL), group: m.group as PartGroup });
      continue;
    }
    if (entries.every(([k, v]) => o[k] === v)) out.push({ name: m.name, group: m.group as PartGroup });
  }
  if (hoppers.length) {
    hoppers.sort((a, b) => Math.abs(a.L - opts.hopperL) - Math.abs(b.L - opts.hopperL));
    out.push(hoppers[0]);
  }
  return out;
}

/** Piezas del cuerpo de siembra desde el GLB (mismo formato que buildRowUnit), o null. */
export function glbRowParts(opts: RowUnitOptions, want: 0 | 1 | 2): Part[] | null {
  const lod = lodFor('row_unit', want);
  if (lod === null) return null;
  const parts: Part[] = [];
  for (const m of rowModules(opts)) {
    const ps = getParts('row_unit', lod, `${m.name}__LOD${lod}`);
    if (!ps) return null;
    for (const p of ps) {
      parts.push({
        group: m.group,
        geometry: p.geometry,
        mat: 'paintMain',
        material: p.material,
        matrix: p.matrix,
        spin: p.spin,
        explode: p.explode ?? new THREE.Vector3(),
        shared: true,
      });
    }
  }
  return parts.length ? parts : null;
}

export function glbRowLod(want: 0 | 1 | 2) {
  return lodFor('row_unit', want);
}

/* ------------------------------------------------------------------ nodos sueltos (bastidor, ruedas, tractor) */

/** Grupo con las piezas de un nodo del grupo `group` (nombre sin sufijo de LOD), o null. */
export function glbNode(group: string, name: string, want: 0 | 1 | 2 = 0, castShadow = true): THREE.Group | null {
  const lod = lodFor(group, want);
  if (lod === null) return null;
  const parts = getParts(group, lod, `${name}__LOD${lod}`);
  if (!parts || !parts.length) return null;
  const g = new THREE.Group();
  g.name = name;
  for (const p of parts) g.add(partMesh(p, castShadow && !SMALL.has(p.material.name)));
  g.userData.glb = true;
  return g;
}

/** Piezas chicas que no proyectan sombra (a la escala de la máquina no se distinguen). */
export const SMALL = new Set(['chrome', 'galvanized', 'hose', 'cable', 'plastic', 'glass', 'decal', 'light_lens', 'light_amber', 'light_red']);

/** Primera pieza (geometría + material) de un nodo: p. ej. el tramo de tubo o el vástago del cilindro. */
export function glbPart(group: string, name: string, want: 0 | 1 | 2 = 0): GlbPart | null {
  const lod = lodFor(group, want);
  if (lod === null) return null;
  return getParts(group, lod, `${name}__LOD${lod}`)?.[0] ?? null;
}

/* ------------------------------------------------------------------ tanques (deformación por zonas) */

const tankCache = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material; pos?: THREE.Vector3 }[]>();

/**
 * Tolva o tanque al tamaño pedido. El GLB está modelado a un tamaño de referencia: el ancho y el alto se
 * ajustan estirando sólo las zonas planas (los radios, pestañas y bordes conservan su medida) y las piezas
 * rígidas (bisagras, bulones, tapas, dosificador) sólo se reubican.
 */
export function glbTank(kind: 'seed' | 'fert', width: number, height: number, hopperH: number): THREE.Group | null {
  const name = kind === 'seed' ? 'hopper_central' : 'fert_tank';
  const lod = lodFor('tanks', 0);
  if (lod === null) return null;
  const d = getManifest()?.groups.tanks?.deform as TankDeform | undefined;
  if (!d) return null;
  const key = `${name}|${lod}|${width.toFixed(3)}|${height.toFixed(3)}`;
  let items = tankCache.get(key);
  if (!items) {
    const parts = getParts('tanks', lod, `${name}__LOD${lod}`);
    if (!parts || !parts.length) return null;
    const W0 = d.refWidthM;
    const H0 = d.refHeightM;
    const inner0 = W0 / 2 - d.marginXM;
    const inner1 = Math.max(0.05, width / 2 - d.marginXM);
    const [y0, y1] = d.bandYM;
    const mapX = (x: number) => (Math.abs(x) <= inner0 ? (x * inner1) / inner0 : Math.sign(x) * (Math.abs(x) - inner0 + inner1));
    const mapY = (y: number) => (y <= y0 ? y : y >= y1 ? y + (height - H0) : y0 + ((y - y0) * (y1 - y0 + height - H0)) / (y1 - y0));
    // tolva inferior: la boca de descarga conserva su medida (la deformación en X se atenúa hacia abajo)
    const funnel = (y: number) => Math.min(1, Math.max(0, (y + hopperH) / hopperH));
    items = [];
    for (const p of parts) {
      const mode = (p.extras.deform as string) ?? 'full';
      if (mode === 'none') {
        // pieza rígida: su origen (centro) se reubica
        const g = p.geometry;
        if (!g.boundingBox) g.computeBoundingBox();
        const c = g.boundingBox!.getCenter(new THREE.Vector3());
        const pos = new THREE.Vector3(c.y < 0 ? c.x + (mapX(c.x) - c.x) * funnel(c.y) : mapX(c.x), mapY(c.y), c.z);
        items.push({ geometry: g, material: p.material, pos: pos.sub(c) });
        continue;
      }
      const g = p.geometry.clone();
      const a = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i);
        const y = a.getY(i);
        const nx = y < 0 ? x + (mapX(x) - x) * funnel(y) : mapX(x);
        a.setXY(i, nx, mapY(y));
      }
      a.needsUpdate = true;
      g.computeBoundingSphere();
      items.push({ geometry: g, material: p.material });
    }
    tankCache.set(key, items);
    // LRU: cada ancho/alto crea geometría deformada; se guardan las últimas 6 medidas
    for (const [k, v] of tankCache) {
      if (tankCache.size <= 6) break;
      tankCache.delete(k);
      for (const it of v) if (!it.pos) it.geometry.dispose();
    }
  } else {
    tankCache.delete(key);
    tankCache.set(key, items); // más reciente
  }
  const grp = new THREE.Group();
  grp.name = name;
  for (const it of items) {
    const m = new THREE.Mesh(it.geometry, it.material);
    if (it.pos) m.position.copy(it.pos);
    m.castShadow = !SMALL.has(it.material.name);
    m.receiveShadow = true;
    grp.add(m);
  }
  grp.userData.glb = true;
  return grp;
}

/* ------------------------------------------------------------------ ruedas */

/** Rueda de transporte/apoyo o del carro (origen en el eje, gira sobre X). `side`: lado de afuera. */
export function glbWheel(kind: 'transport' | 'carriage', flotation: boolean, side: number): THREE.Group | null {
  return glbNode('frame', `wheel_${kind}${flotation ? '_flotation' : ''}_${side < 0 ? 'L' : 'R'}`);
}
