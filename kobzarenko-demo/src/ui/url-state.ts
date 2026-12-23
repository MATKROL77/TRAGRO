// Configuración en la URL (?model=TZP-46&rear_unit=reloading_auger…): solo los valores distintos del default.
import type { KzConfig, Selection } from '../config/types';

export function encodeSelection(cfg: KzConfig, sel: Selection): string {
  const p = new URLSearchParams();
  for (const o of cfg.options) {
    const v = sel[o.id];
    if (v === undefined || String(v) === String(cfg.defaults[o.id])) continue;
    p.set(o.id, o.type === 'boolean' ? (v ? '1' : '0') : String(v));
  }
  const q = p.toString();
  return q ? `?${q}` : '';
}

/** ¿El link pedía algo que la configuración final no tiene (valor desconocido, opción que el modelo no admite)? */
export function linkAdjusted(cfg: KzConfig, search: string, sel: Selection): boolean {
  const p = new URLSearchParams(search);
  for (const o of cfg.options) {
    const raw = p.get(o.id);
    if (raw === null) continue;
    const asked = o.type === 'boolean' ? String(raw === '1' || raw === 'true') : raw;
    if (asked !== String(sel[o.id])) return true;
  }
  return false;
}

export function decodeSelection(cfg: KzConfig, search: string): Partial<Selection> {
  const p = new URLSearchParams(search);
  const out: Partial<Selection> = {};
  for (const o of cfg.options) {
    const raw = p.get(o.id);
    if (raw === null || raw.length > 40) continue;
    if (o.type === 'boolean') out[o.id] = raw === '1' || raw === 'true';
    else {
      const v = (o.values ?? []).find((x) => x.id === raw);
      if (v !== undefined) out[o.id] = v.id;
    }
  }
  return out;
}
