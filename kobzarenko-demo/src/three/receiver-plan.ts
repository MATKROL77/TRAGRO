// Vehículo receptor de "See it in action" (sin three): con el sinfín de recarga y con la cinta recargadora la carga
// cae en la caja de un camión genérico estacionado donde cae el chorro. Medidas del camión: supuestos
// (cfg.visual_details.receiver, ver SUPUESTOS.md §3). El camión va paralelo al remolque: al costado bajo la boca
// del sinfín, o detrás bajo la punta de la cinta (de culata, con la cabina hacia atrás).
import type { KzConfig } from '../config/types';
import type { Box3, P3, RearUnit } from './plan';

export interface ReceiverPlan {
  /** Centro de la caja del camión, en el piso, ya estacionado. */
  x: number; z: number;
  /** 1: cabina hacia +X (como el tractor); −1: cabina hacia −X. */
  facing: 1 | -1;
  /** X del centro de la caja cuando empieza a entrar (llega desde atrás). */
  fromX: number;
  /** Interior de la caja: semilargo, semiancho, piso y borde. */
  inner: { hx: number; hz: number; floorY: number; topY: number };
  /** Altura de la carga dentro de la caja al terminar (en el centro). */
  fillY: number;
  /** Envolventes (estacionado): caja y cabina. */
  boxes: Box3[];
  /** Envolvente del recorrido completo (para sombras y cámara). */
  reach: { xMin: number; xMax: number; zMin: number; zMax: number; top: number };
}

export function receiverPlan(cfg: KzConfig, unit: RearUnit, outlet: P3, trailerHalfW: number): ReceiverPlan | null {
  if (unit !== 'reloading_auger' && unit !== 'beet_reloader') return null;
  const R = cfg.visual_details.receiver;
  const hx = R.body_len / 2, hw = R.width / 2;
  const side = unit === 'reloading_auger';
  let x: number, z: number, facing: 1 | -1;
  if (side) {
    // al costado: la boca queda sobre la caja, y entre camión y remolque queda un paso
    const sd = outlet.z < 0 ? -1 : 1;
    z = sd * Math.max(Math.abs(outlet.z) + 0.25, trailerHalfW + R.side_gap + hw);
    x = outlet.x;
    facing = 1;
  } else {
    // detrás, de culata: la punta de la cinta queda sobre el tercio delantero de la caja
    z = outlet.z;
    x = outlet.x - R.reloader_back;
    facing = -1;
  }
  const cabNear = hx + R.cab_gap, cabFar = cabNear + R.cab_len;
  const cab = facing > 0 ? [x + cabNear, x + cabFar] : [x - cabFar, x - cabNear];
  const boxes: Box3[] = [
    { name: 'receiver:body', xMin: x - hx, xMax: x + hx, yMin: R.chassis_y - 0.3, yMax: R.body_top_y, zMin: z - hw, zMax: z + hw },
    { name: 'receiver:cab', xMin: cab[0], xMax: cab[1], yMin: 0.3, yMax: R.cab_h, zMin: z - hw, zMax: z + hw },
  ];
  const fromX = x - R.drive_in;
  return {
    x, z, facing, fromX,
    inner: { hx: hx - R.wall, hz: hw - R.wall - 0.04, floorY: R.body_floor_y, topY: R.body_top_y },
    fillY: R.body_floor_y + (R.body_top_y - R.body_floor_y) * R.fill,
    boxes,
    reach: { xMin: Math.min(fromX - hx, cab[0] - R.drive_in), xMax: Math.max(x + hx, cab[1]), zMin: z - hw, zMax: z + hw, top: R.body_top_y },
  };
}
