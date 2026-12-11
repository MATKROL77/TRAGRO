// Configuración en la URL (?model=FP1200&inliner_config=15x3…): solo los valores distintos del default.
import type { FiboConfig, Selection } from '../config/types';

export function encodeSelection(cfg: FiboConfig, sel: Selection): string {
  const p = new URLSearchParams();
  for (const o of cfg.options) {
    if (o.type === 'included') continue;
    const v = sel[o.id];
    if (v === undefined || String(v) === String(cfg.defaults[o.id])) continue;
    p.set(o.id, o.type === 'boolean' ? (v ? '1' : '0') : String(v));
  }
  const q = p.toString();
  return q ? `?${q}` : '';
}

export function decodeSelection(cfg: FiboConfig, search: string): Partial<Selection> {
  const p = new URLSearchParams(search);
  const out: Partial<Selection> = {};
  for (const o of cfg.options) {
    const raw = p.get(o.id);
    if (raw === null || raw.length > 40) continue;
    if (o.type === 'boolean') out[o.id] = raw === '1' || raw === 'true';
    else if (o.type === 'quantity' || o.type === 'range') { const n = Number(raw); if (Number.isFinite(n)) out[o.id] = n; }
    else if (o.type === 'select') {
      const v = (o.values ?? []).find((x) => String(x) === raw);
      if (v !== undefined) out[o.id] = v;
    } else if (o.type === 'color') { if ((o.presets ?? []).includes(raw)) out[o.id] = raw; }
  }
  return out;
}
