// Sitio: suelo, losa, carril con demarcación, sombras de contacto y cotas (el vehículo es el GLB real: build-truck.ts).
import { BoxGeometry, CircleGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { FiboConfig, Selection } from '../config/types';
import { len, t } from '../core/text';
import { plantDimensions } from '../core/summary';
import { segmentMatrix, type Vec } from './kit';
import type { MaterialLib } from './materials';
import type { Plan } from './plan';
import type { TierSettings } from './quality';

/** UV planares en metros (vista superior) para texturas de suelo. */

/**
 * Piso de Studio: un disco grande sin juntas del mismo tono que el fondo (como una foto de producto en estudio, ver
 * la demo de Piersanti); la niebla del fondo lo funde con el horizonte y las sombras suaves de la planta y el vehículo
 * se leen sobre el tono claro. Cubre planta y vehículo con margen (V-009).
 */
export function buildPad(_cfg: FiboConfig, plan: Plan, _lib: MaterialLib, tier: TierSettings): Group {
  const g = new Group();
  g.name = 'pad';
  const cx = (plan.pad.xMin + plan.pad.xMax) / 2, cz = (plan.pad.zMin + plan.pad.zMax) / 2;
  const floor = new Mesh(new CircleGeometry(90, 64).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: STUDIO_FLOOR, roughness: 0.92, metalness: 0 }));
  floor.position.set(cx, -0.002, cz);
  floor.receiveShadow = tier.shadows;
  floor.renderOrder = -8;
  g.add(floor);
  return g;
}

/** Tono del piso de Studio (apenas más oscuro que el fondo #eceeed: con la luz de estudio queda casi igual). */
const STUDIO_FLOOR = '#dfe2e1';

/** Sombras de contacto falsas (todas en low; solo la planta en tiers con sombras reales). */
export function buildContactShadows(_plan: Plan, _lib: MaterialLib, _tier: TierSettings): Group {
  // Sin sombras de contacto falsas en ningún tier: con sombras reales sobraban y en low se leían como una mancha
  // suelta sobre la losa (pedido del usuario). Se conserva la firma para el slot 'contact'.
  const g = new Group();
  g.name = 'contact';
  return g;
}

/** Cotas: barras finas sobre todo + etiquetas HTML (CSS2D). */
export function buildDimensions(cfg: FiboConfig, sel: Selection, plan: Plan, lib: MaterialLib): Group {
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
  const dim = (a: Vec, b: Vec, tickDir: Vec, key: string, value: number, status: string) => {
    bar(a, b);
    const tk = VD.tick / 2;
    for (const p of [a, b]) bar([p[0] - tickDir[0] * tk, p[1] - tickDir[1] * tk, p[2] - tickDir[2] * tk], [p[0] + tickDir[0] * tk, p[1] + tickDir[1] * tk, p[2] + tickDir[2] * tk]);
    const el = document.createElement('div');
    el.className = 'dim-label';
    el.textContent = t(cfg, `view.dimension_labels.${key}`, { value: len(cfg, value) }) + (status === 'publicado' ? '' : suffix);
    const label = new CSS2DObject(el);
    label.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + VD.label_lift, (a[2] + b[2]) / 2);
    g.add(label);
  };
  const off = VD.offset;
  const d = plantDimensions(cfg, sel);
  const cz = plan.ffs ? (plan.ffs.plant_z_min + plan.ffs.plant_z_max) / 2 : 0;
  const xL = -Math.max(plan.plantHalfWidth, d.w / 2) - off;
  const y0 = 0.05;
  // largo (a lo largo de Z), del lado −X
  dim([xL, y0, cz - d.l / 2], [xL, y0, cz + d.l / 2], [1, 0, 0], 'plant_length', d.l, d.status);
  // ancho (X), en el extremo −Z
  const zW = (plan.ffs ? plan.ffs.plant_z_min : -d.l / 2) - off;
  dim([-d.w / 2, y0, zW], [d.w / 2, y0, zW], [0, 0, 1], 'plant_width', d.w, d.status);
  // alto, en la esquina −X −Z
  dim([xL, 0, zW], [xL, d.h, zW], [1, 0, 0], 'plant_height', d.h, d.status);
  // silo
  const sv = plan.silo.variant;
  const sx = plan.silo.x + sv.diameter / 2 + off * 0.7;
  const siloStatus = (plan.silo.key === '30' ? cfg.parts.cement_silo.diameter_30 : cfg.parts.cement_silo.diameter_57).status;
  dim([sx, 0, plan.silo.z], [sx, sv.roof_y, plan.silo.z], [0, 0, 1], 'silo_height', sv.roof_y, siloStatus);
  // cinta (inclinada), desplazada hacia −Z
  const c = plan.conveyor;
  const zc = c.inlet.z - c.frameWidth / 2 - off;
  const end: Vec = [c.endX, c.outletY + 0.05, zc];
  dim([c.inlet.x, c.inlet.y + 0.05, zc], end, [0, 0, 1], 'conveyor_length', c.length, cfg.options.find((o) => o.id === 'conveyor_length')?.status ?? 'publicado');
  // altura de salida
  const ox = c.endX + 0.9;
  dim([ox, 0, c.inlet.z], [ox, c.outletY, c.inlet.z], [0, 0, 1], 'outlet_height', c.outletY, cfg.options.find((o) => o.id === 'discharge_height')?.status ?? 'publicado');
  if (plan.inliner) {
    const iz0 = plan.inliner.startZ, iz1 = iz0 + plan.inliner.weighing_belt_length;
    const ix = plan.inliner.width / 2 + off;
    dim([ix, y0, iz0], [ix, y0, iz1], [1, 0, 0], 'inliner_length', plan.inliner.weighing_belt_length, 'publicado');
  }
  return g;
}
