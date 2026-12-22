// Cálculos de la escena que también usan los tests (sin three).
import type { FiboConfig, Selection } from '../config/types';
import { cementInlet, screwAxis, segDist } from './pipes';
import { collisionBoxes, type Plan } from './plan';

/**
 * Cinta pivotante: cuánto se aparta el vehículo a lo largo del carril (m, con signo) para que la cinta, el caballete
 * y la manga barran sin cruzarlo. Va hacia el lado contrario del punto 2 y es el mínimo (en pasos de 0,5 m) + 1 m.
 */
export function pivotVehicleClearance(cfg: FiboConfig, sel: Selection, plan: Plan): number {
  const c = plan.conveyor;
  if (!c.pivot || Math.abs(c.pivotAngle) < 0.02) return 0;
  const ref = cfg.parts.site.reference_vehicle;
  const sweep = collisionBoxes(cfg, sel, plan).filter((b) => /^barrido-\d/.test(b.name));
  const dir = -Math.sign(c.pivotAngle);
  const v = plan.vehicle;
  const hits = (dz: number) => sweep.some((b) => v.x - ref.w / 2 < b.xMax && v.x + ref.w / 2 > b.xMin && v.z + dz - ref.l / 2 < b.zMax && v.z + dz + ref.l / 2 > b.zMin && b.yMin < ref.h);
  for (let d = 0; d <= 30; d += 0.5) if (!hits(dir * d)) return dir * (d === 0 ? 0 : d + 1);
  return dir * 30;
}

/**
 * Filtro de polvo sobre la tapa del mezclador (V-003): de los lugares de la tapa, el más cercano al original
 * (0,2·d; 0,24·d) que queda libre del tornillo de cemento (con motorreductor y bridas), su bajada, el
 * accionamiento, el venteo y la tapa de inspección.
 */
export function dustFilterSpot(cfg: FiboConfig, plan: Plan): { x: number; z: number; clearance: number } {
  const d = plan.model.geometry_3d.mixer_drum_diameter, r = d / 2;
  const fr = cfg.parts.small_equipment.dust_filter.diameter / 2 + 0.03;
  const M = cfg.parts.mixer, top = M.drum_top_y.value;
  const sc = screwAxis(cfg, plan), [cix, ciz] = cementInlet(cfg, plan);
  const dx = -d * cfg.visual_details.mixer.drive_offset_ratio, dr = M.drive_size.w * 0.7;
  const ha = Math.PI + (plan.stairs[0].zTop > 0 ? -0.85 : 0.85), hx = Math.cos(ha) * r * 0.6, hz = Math.sin(ha) * r * 0.6;
  const fh = cfg.parts.small_equipment.dust_filter.h + 0.15;
  const clear = (x: number, z: number): number => Math.min(
    segDist([x, top, z], [x, top + fh, z], sc.seg.a, sc.seg.b) - sc.seg.r - fr,
    Math.hypot(x - cix, z - ciz) - fr - sc.radius * 1.6,
    Math.hypot(x - dx, z) - fr - dr,
    Math.hypot(x - r * 0.45, z + r * 0.5) - fr - 0.1,
    Math.hypot(x - hx, z - hz) - fr - 0.38,
    r - 0.04 - fr - Math.hypot(x, z),
  );
  const a0 = Math.atan2(0.24, 0.2);
  let best = { x: d * 0.2, z: d * 0.24, clearance: clear(d * 0.2, d * 0.24) };
  if (best.clearance >= 0.04) return best;
  for (const k of [0.62, 0.55, 0.7]) for (let i = 1; i <= 36; i++) for (const s of [1, -1]) {
    const a = a0 + s * i * (Math.PI / 36), x = Math.cos(a) * r * k, z = Math.sin(a) * r * k;
    const c = clear(x, z);
    if (c >= 0.04) return { x, z, clearance: c };
    if (c > best.clearance) best = { x, z, clearance: c };
  }
  return best;
}
