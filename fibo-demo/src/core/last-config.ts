// Última configuración en este navegador (pedido del usuario): la selección como el enlace de compartir (solo lo
// distinto del default) y el paso actual. Nada de datos personales ni del formulario; no va al servidor. Todo el
// acceso protegido: sin almacenamiento la app sigue igual.
import type { FiboConfig, Selection } from '../config/types';
import { decodeSelection, encodeSelection } from '../ui/url-state';
import { normalize } from './rules';

export const LAST_KEY = 'fibo-collect:last-config';
export const LAST_SCHEMA = 1;
interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

/** ¿La URL trae configuración? (enlace compartido o ?model=…): entonces manda la URL. */
export function urlHasConfig(cfg: FiboConfig, search: string): boolean {
  const p = new URLSearchParams(search);
  return cfg.options.some((o) => p.has(o.id));
}

export function saveLast(cfg: FiboConfig, storage: StorageLike | null, sel: Selection, step: number): void {
  if (!storage) return;
  try { storage.setItem(LAST_KEY, JSON.stringify({ v: LAST_SCHEMA, query: encodeSelection(cfg, sel), step: Math.max(0, Math.floor(step)) })); } catch { /* lleno o bloqueado */ }
}

export function clearLast(storage: StorageLike | null): void {
  try { storage?.removeItem(LAST_KEY); } catch { /* bloqueado */ }
}

/** Lo guardado, validado y recortado igual que un enlace compartido; lo inválido o de otro esquema se borra. */
export function loadLast(cfg: FiboConfig, storage: StorageLike | null, stepCount: number): { selection: Selection; step: number; query: string } | null {
  if (!storage) return null;
  let raw: string | null = null;
  try { raw = storage.getItem(LAST_KEY); } catch { return null; }
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as { v?: unknown; query?: unknown; step?: unknown };
    if (!d || d.v !== LAST_SCHEMA || typeof d.query !== 'string' || d.query.length > 2000 || (d.query && !d.query.startsWith('?'))) throw new Error('inválido');
    const selection = normalize(cfg, decodeSelection(cfg, d.query)).selection;
    const step = typeof d.step === 'number' && Number.isInteger(d.step) && d.step >= 0 && d.step < stepCount ? d.step : 0;
    return { selection, step, query: encodeSelection(cfg, selection) };
  } catch {
    clearLast(storage);
    return null;
  }
}
