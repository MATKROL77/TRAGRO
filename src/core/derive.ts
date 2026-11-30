/**
 * Medidas que se calculan solas en algunos tipos (no las elige el usuario):
 *   - Cisterna: largo del semi y alto del tanque, según capacidad, sección y aislación;
 *     y el reparto de litros, siempre válido para la cantidad de compartimentos.
 *   - Portacontenedor: largo del chasis según la configuración de contenedores.
 * Se aplica dentro de `resolve()`, así precio, tara, layout y validación usan el largo / alto de siempre.
 * En los tipos originales no hace nada.
 */
import { containerChassisLength } from './equipo';
import { normalizeReparto, tankGeometry } from './tank';
import type { Config } from './types';

export function deriveDims(cfg: Config): void {
  const s = cfg.sel;
  if (cfg.tipo === 'cisterna') {
    const g = tankGeometry(s);
    s.largo = g.trailer;
    s.alto = g.h;
    s.reparto = normalizeReparto(s.reparto, Number(s.compartimentos ?? 1));
  } else if (cfg.tipo === 'portacontenedor') {
    s.largo = containerChassisLength(s);
  }
}
