// Cálculos de la escena que también usan los tests (sin three).
import type { FiboConfig, Selection } from '../config/types';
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
