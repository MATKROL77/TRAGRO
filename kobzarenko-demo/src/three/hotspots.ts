// Puntos de interés sobre el equipo (sin three): dónde va cada uno, desde dónde se ve y qué vista lo muestra
// bien. Las posiciones salen del plan; los textos los pone la interfaz (ui.hotspots.<id>).
import type { P3, Plan } from './plan';

export const HOTSPOT_IDS = ['front_wall', 'floor', 'rear_unit', 'drawbar', 'running_gear'] as const;
export type HotspotId = (typeof HOTSPOT_IDS)[number];

export interface Anchor {
  /** Punto sobre la máquina (m). */
  at: P3;
  /** Hacia dónde mira la cara donde está: desde atrás de esa cara el punto no se ve. */
  normal: P3;
}

export interface Hotspot extends Anchor {
  id: HotspotId;
  /** El punto está en los dos costados: se usa el del lado de la cámara (z y normal se espejan). */
  mirror: boolean;
  /** El mismo punto visto por la boca de la caja (o desde adentro): tiene prioridad cuando se ve. */
  inner?: Anchor;
  /** Segundo lugar para el mismo punto, sobre el costado: se usa cuando el principal queda tapado o de espaldas. */
  alt?: Anchor;
  /** Vista que lo muestra bien: nombre de una cámara, o azimut y elevación para encuadrar `box`. */
  view: { preset: string } | { az: number; el: number; box: [number, number, number, number, number, number] };
}

/** Los cinco puntos del armado. El equipo mira a +X; el costado izquierdo es −Z. */
export function hotspotLayout(p: Plan): Hotspot[] {
  const b = p.body, r = p.rear, half = p.dims.width / 2;
  const axles = p.axles.map((a) => a.x), bogie = (Math.min(...axles) + Math.max(...axles)) / 2;
  // unidad trasera: en la cola, a media altura; con cinta, sobre la cinta misma (la cola queda en el aire, bajo la punta)
  const belt = (r.unit === 'beet_clamp' || r.unit === 'beet_reloader') && r.path.length > 1;
  const k = 0.55, rearAt: Anchor = belt
    ? { at: { x: r.path[0].x + (r.path[1].x - r.path[0].x) * k, y: r.path[0].y + (r.path[1].y - r.path[0].y) * k + 0.22, z: 0 }, normal: { x: -0.3, y: 1, z: 0 } }
    : { at: { x: r.rearX - 0.05, y: (b.floorY + Math.max(b.topY, r.topY)) / 2, z: 0 }, normal: { x: -1, y: 0.25, z: 0 } };
  return [
    // pared corrediza: su borde superior, en el frente de la caja; desde adentro, el medio de la pared
    { id: 'front_wall', at: { x: b.wallX - 0.1, y: b.topY + 0.05, z: 0 }, normal: { x: 0.35, y: 1, z: 0 }, mirror: false,
      inner: { at: { x: b.wallX - 0.25, y: b.floorY + (b.topY - b.floorY) * 0.55, z: 0 }, normal: { x: -1, y: 0, z: 0 } },
      view: { az: -38, el: 34, box: [b.x1 - 3.6, b.x1 + 0.2, b.floorY, b.topY, -b.halfOut, b.halfOut] } },
    // piso móvil: sobre el larguero inferior, en el tercio delantero (lejos del tren rodante); por la boca de la caja, el piso mismo
    { id: 'floor', at: { x: b.x1 - (b.x1 - b.x0) * 0.3, y: b.floorY + 0.05, z: -b.halfOut }, normal: { x: 0, y: 0.2, z: -1 }, mirror: true,
      inner: { at: { x: b.wallX - (b.wallX - b.x0) * 0.2, y: b.floorY + 0.03, z: 0 }, normal: { x: 0, y: 1, z: 0 } },
      view: { preset: 'inside' } },
    { id: 'rear_unit', ...rearAt, mirror: false,
      // visto desde adelante: el canto trasero del lateral, donde se monta la unidad (del lado de la cámara)
      alt: { at: { x: Math.max(r.rearX, b.x0 - 0.05), y: b.topY - 0.3, z: -b.halfOut }, normal: { x: -0.3, y: 0.15, z: -1 } },
      view: { preset: 'rear' } },
    // lanza: cerca del ojal
    { id: 'drawbar', at: { x: p.drawbar.eyeX - 0.75, y: p.drawbar.eyeY + 0.3, z: 0 }, normal: { x: 0, y: 1, z: 0 }, mirror: false, view: { preset: 'hitch' } },
    // tren rodante: el centro del bogie, sobre las ruedas
    { id: 'running_gear', at: { x: bogie, y: p.tyre.r * 1.05, z: -half }, normal: { x: 0, y: 0.1, z: -1 }, mirror: true, view: { preset: 'axles' } },
  ];
}

type Box = [number, number, number, number, number, number];

/** ¿El segmento a → b atraviesa la caja [x0, x1, y0, y1, z0, z1]? */
function crosses(a: P3, b: P3, [x0, x1, y0, y1, z0, z1]: Box): boolean {
  let t0 = 0, t1 = 1;
  for (const [o, d, lo, hi] of [[a.x, b.x - a.x, x0, x1], [a.y, b.y - a.y, y0, y1], [a.z, b.z - a.z, z0, z1]]) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return false; continue; }
    const u = (lo - o) / d, v = (hi - o) / d;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
    if (t0 > t1) return false;
  }
  return true;
}

/**
 * Dónde queda un punto para una cámara en `cam` y si se ve: elige el costado de la cámara, usa el punto de
 * adentro cuando la mirada entra por la boca de la caja, y lo da por tapado si queda de espaldas o detrás de la
 * caja o del tractor.
 */
export function hotspotAt(p: Plan, h: Hotspot, cam: P3, withTractor = true): { at: P3; hidden: boolean } {
  const b = p.body, m = 0.08;
  if (h.inner) {
    const q = h.inner.at;
    let open: boolean;
    if (cam.y <= b.topY) open = cam.x > b.x0 && cam.x < b.wallX && Math.abs(cam.z) < b.halfIn && cam.y > b.floorY;
    else {
      // por dónde cruza la mirada el plano de la boca de la caja
      const k = (b.topY - q.y) / (cam.y - q.y), x = q.x + (cam.x - q.x) * k, z = q.z + (cam.z - q.z) * k;
      open = p.cover === 'none' && x > b.x0 && x < b.wallX && Math.abs(z) < b.halfIn;
    }
    const facing = (cam.x - q.x) * h.inner.normal.x + (cam.y - q.y) * h.inner.normal.y + (cam.z - q.z) * h.inner.normal.z;
    if (open && facing > 0) return { at: q, hidden: false };
  }
  const boxes: Box[] = [[b.x0 + m, b.x1 - m, b.floorY + m, b.topY - m, -b.halfOut + m, b.halfOut - m]];
  // chasis y tren rodante bajo la caja: tapan lo que queda del otro lado (la lanza vista desde atrás)
  const under = p.dims.width / 2 - 0.2;
  boxes.push([Math.min(p.chassis.x0, ...p.axles.map((a) => a.x)), b.x1 - m, 0.3, b.floorY - 0.05, -under, under]);
  if (withTractor) boxes.push([p.tractor.x + 0.3, p.tractor.frontX - 0.3, 0.5, p.tractor.height * 0.6, -p.tractor.halfW + 0.2, p.tractor.halfW - 0.2]);
  const seen = (a: Anchor, mirror: boolean): { at: P3; hidden: boolean } => {
    const side = mirror && cam.z > 0 ? -1 : 1;
    const at = { x: a.at.x, y: a.at.y, z: a.at.z * side }, n = { x: a.normal.x, y: a.normal.y, z: a.normal.z * side };
    const dx = cam.x - at.x, dy = cam.y - at.y, dz = cam.z - at.z, dist = Math.hypot(dx, dy, dz) || 1;
    const facing = (dx * n.x + dy * n.y + dz * n.z) / (dist * Math.hypot(n.x, n.y, n.z));
    return { at, hidden: facing < 0.12 || boxes.some((q) => crosses(cam, at, q)) };
  };
  const main = seen(h, h.mirror);
  if (main.hidden && h.alt) {
    const alt = seen(h.alt, true);
    if (!alt.hidden) return alt;
  }
  return main;
}
