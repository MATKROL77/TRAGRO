// Puntos de interés sobre el 3D: textos de cada ficha con los datos publicados del armado actual.
// Los ids son los del contrato con la escena (ella calcula dónde cae cada punto en pantalla).
import type { KzConfig, Selection } from '../config/types';
import { valueLabel } from './price';
import { availability, modelOf, optionById } from './rules';
import { has, t } from './text';

export const HOTSPOT_IDS = ['front_wall', 'floor', 'rear_unit', 'drawbar', 'running_gear'] as const;
export type HotspotId = (typeof HOTSPOT_IDS)[number];

/** Un punto en pantalla: px CSS relativos al visor; `hidden` si queda detrás de la máquina, fuera del visor o bajo la interfaz. */
export interface HotspotPoint { id: string; x: number; y: number; hidden: boolean }
export interface HotspotText { id: HotspotId; title: string; body: string; fact: string }

/** Ficha de cada punto. `fact` es la línea con datos del armado; queda vacía si falta algún dato publicado. */
export function hotspotTexts(cfg: KzConfig, sel: Selection): HotspotText[] {
  const m = modelOf(cfg, sel);
  const sheet = cfg.shared.sheet_mm;
  const label = (id: string) => { const o = optionById(cfg, id); return o ? valueLabel(cfg, o, sel[id]) : ''; };
  const susp = optionById(cfg, 'suspension');
  const suspension = susp && availability(cfg, susp, sel).available ? label('suspension') : (m.suspension_std ?? '');
  const vars: Record<HotspotId, Record<string, string | number>> = {
    front_wall: { sliding_wall: sheet.sliding_wall },
    floor: { floor: sheet.floor, sides: sheet.sides },
    rear_unit: { rear_unit: label('rear_unit') },
    drawbar: { tractor: t(cfg, 'summary.hp_format', { min: m.tractor_hp[0], max: m.tractor_hp[1] }) },
    running_gear: { axles: m.axles, tyres: label('tyres'), suspension },
  };
  return HOTSPOT_IDS.filter((id) => has(cfg, `hotspots.${id}.title`)).map((id) => {
    const v = vars[id];
    const complete = Object.values(v).every((x) => x !== '' && x !== undefined && x !== null);
    const factKey = `hotspots.${id}.fact`;
    // la línea de datos solo sale si todos sus datos están publicados para este armado
    const fact = complete && has(cfg, factKey) ? t(cfg, factKey, v) : '';
    return { id, title: t(cfg, `hotspots.${id}.title`, v), body: t(cfg, `hotspots.${id}.body`, v), fact };
  });
}

