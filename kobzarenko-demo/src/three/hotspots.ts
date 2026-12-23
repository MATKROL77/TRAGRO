// Puntos de interés sobre el equipo (sin three): dónde va cada uno y desde dónde se ve bien. Las posiciones salen
// del plan; los textos los pone la interfaz (ui.hotspots.<id>).
import type { P3 } from './plan';
import type { Plan } from './plan';

export const HOTSPOT_IDS = ['front_wall', 'floor', 'rear_unit', 'drawbar', 'running_gear'] as const;
export type HotspotId = (typeof HOTSPOT_IDS)[number];

export interface Hotspot {
  id: HotspotId;
  /** Punto sobre la máquina (m). */
  at: P3;
  /** Hacia dónde mira la cara donde está: desde atrás de esa cara el punto queda tapado. */
  normal: P3;
  /** El punto está en los dos costados: se usa el del lado de la cámara (z y normal se espejan). */
  mirror: boolean;
  /** Vista que lo muestra bien: nombre de una cámara, o azimut y elevación para encuadrar `box`. */
  view: { preset: string } | { az: number; el: number; box: [number, number, number, number, number, number] };
}

/** Los cinco puntos del armado. El equipo mira a +X; el costado izquierdo es −Z. */
export function hotspotLayout(p: Plan): Hotspot[] {
  const b = p.body, r = p.rear, half = p.dims.width / 2;
  const axles = p.axles.map((a) => a.x), bogie = (Math.min(...axles) + Math.max(...axles)) / 2;
  return [
    // pared corrediza: su borde superior, en el frente de la caja
    { id: 'front_wall', at: { x: b.wallX - 0.1, y: b.topY + 0.05, z: 0 }, normal: { x: 0.35, y: 1, z: 0 }, mirror: false,
      view: { az: -38, el: 34, box: [b.x1 - 3.6, b.x1 + 0.2, b.floorY, b.topY, -b.halfOut, b.halfOut] } },
    // piso móvil: sobre el riel inferior, a media caja
    { id: 'floor', at: { x: (b.x0 + b.x1) / 2 + 0.6, y: b.floorY + 0.05, z: -b.halfOut }, normal: { x: 0, y: 0.2, z: -1 }, mirror: true, view: { preset: 'inside' } },
    // unidad trasera: en la cola, a media altura
    { id: 'rear_unit', at: { x: r.rearX, y: (b.floorY + Math.max(b.topY, r.topY)) / 2, z: 0 }, normal: { x: -1, y: 0.25, z: 0 }, mirror: false, view: { preset: 'rear' } },
    // lanza: cerca del ojal
    { id: 'drawbar', at: { x: p.drawbar.eyeX - 0.75, y: p.drawbar.eyeY + 0.3, z: 0 }, normal: { x: 0, y: 1, z: 0 }, mirror: false, view: { preset: 'hitch' } },
    // tren rodante: el centro del bogie, sobre las ruedas
    { id: 'running_gear', at: { x: bogie, y: p.tyre.r * 1.05, z: -half }, normal: { x: 0, y: 0.1, z: -1 }, mirror: true, view: { preset: 'axles' } },
  ];
}
