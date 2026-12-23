// Configuraciones guardadas para comparar (A y B) en el navegador de esta computadora.
// Se guarda la selección como el enlace de compartir (solo lo distinto del default), nombre, fecha y una
// miniatura chica; precio y datos técnicos se recalculan al mostrar. Si el almacenamiento falla o está
// bloqueado, funciona en memoria durante la sesión (persistent = false).
import type { KzConfig, Selection } from '../config/types';
import { decodeSelection, encodeSelection } from '../ui/url-state';
import { normalize } from './rules';

export const COMPARE_KEY = 'kobzarenko-tzp:compare:v1';
export const SLOTS = ['A', 'B'] as const;
export type Slot = (typeof SLOTS)[number];

export interface SavedConfig {
  slot: Slot;
  name: string;
  /** Parámetros del enlace de compartir ("?model=…" o ""). */
  query: string;
  savedAt: number;
  /** JPEG en data URL (≤ 25 KB) o null. */
  thumb: string | null;
}

type Raw = Partial<Record<Slot, SavedConfig>>;
interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

const MAX_THUMB = 25 * 1024 * 1.37; // data URL en base64

export interface CompareStore {
  readonly persistent: boolean;
  list(): Raw;
  count(): number;
  firstFree(): Slot | null;
  save(slot: Slot, sel: Selection, thumb: string | null, name?: string): SavedConfig;
  rename(slot: Slot, name: string): void;
  remove(slot: Slot): void;
  /** Vuelve a poner una configuración quitada ("Undo"). */
  restore(entry: SavedConfig): void;
  /** Relee el almacenamiento (otra pestaña guardó o quitó algo). */
  reload(): void;
  /** Selección normalizada de una configuración guardada (con el config vigente). */
  selection(slot: Slot): Selection | null;
}

/** Valida y migra lo leído: slots conocidos, campos con tipo correcto, opciones que ya no existen descartadas. */
export function sanitize(cfg: KzConfig, data: unknown): Raw {
  const out: Raw = {};
  if (!data || typeof data !== 'object') return out;
  for (const slot of SLOTS) {
    const e = (data as Record<string, unknown>)[slot] as Partial<SavedConfig> | undefined;
    if (!e || typeof e !== 'object' || typeof e.query !== 'string') continue;
    // re-codificar con el config vigente: lo que ya no exista o no valga se descarta, no rompe
    const sel = normalize(cfg, decodeSelection(cfg, e.query)).selection;
    out[slot] = {
      slot,
      name: typeof e.name === 'string' && e.name.trim() ? e.name.trim().slice(0, 40) : defaultName(slot),
      query: encodeSelection(cfg, sel),
      savedAt: typeof e.savedAt === 'number' && Number.isFinite(e.savedAt) ? e.savedAt : Date.now(),
      thumb: typeof e.thumb === 'string' && e.thumb.startsWith('data:image/') && e.thumb.length <= MAX_THUMB ? e.thumb : null,
    };
  }
  return out;
}

export function defaultName(slot: Slot): string { return `Configuration ${slot}`; }

export function createCompareStore(cfg: KzConfig, storage: StorageLike | null): CompareStore {
  let persistent = !!storage;
  let mem: Raw = {};
  try {
    const raw = storage?.getItem(COMPARE_KEY);
    mem = raw ? sanitize(cfg, JSON.parse(raw)) : {};
  } catch {
    persistent = false;
    mem = {};
  }
  const write = () => {
    if (!persistent || !storage) return;
    try { storage.setItem(COMPARE_KEY, JSON.stringify(mem)); } catch { persistent = false; }
  };
  return {
    get persistent() { return persistent; },
    list: () => ({ ...mem }),
    count: () => SLOTS.filter((s) => mem[s]).length,
    firstFree: () => SLOTS.find((s) => !mem[s]) ?? null,
    save(slot, sel, thumb, name) {
      const entry: SavedConfig = {
        slot,
        name: (name ?? mem[slot]?.name ?? defaultName(slot)).trim().slice(0, 40) || defaultName(slot),
        query: encodeSelection(cfg, sel),
        savedAt: Date.now(),
        thumb: thumb && thumb.length <= MAX_THUMB ? thumb : null,
      };
      mem = { ...mem, [slot]: entry };
      write();
      return entry;
    },
    rename(slot, name) {
      const e = mem[slot];
      if (!e) return;
      mem = { ...mem, [slot]: { ...e, name: name.trim().slice(0, 40) || defaultName(slot) } };
      write();
    },
    remove(slot) {
      const next = { ...mem };
      delete next[slot];
      mem = next;
      write();
    },
    restore(entry) {
      mem = { ...mem, [entry.slot]: entry };
      write();
    },
    reload() {
      if (!persistent || !storage) return;
      try {
        const raw = storage.getItem(COMPARE_KEY);
        mem = raw ? sanitize(cfg, JSON.parse(raw)) : {};
      } catch { /* se conserva lo que había en memoria */ }
    },
    selection(slot) {
      const e = mem[slot];
      return e ? normalize(cfg, decodeSelection(cfg, e.query)).selection : null;
    },
  };
}

/** localStorage si se puede (acceso protegido: en modo privado o bloqueado puede lanzar). */
export function browserStorage(): StorageLike | null {
  try {
    const s = (globalThis as unknown as { localStorage?: StorageLike }).localStorage;
    if (!s) return null;
    const k = `${COMPARE_KEY}:probe`;
    s.setItem(k, '1');
    s.removeItem(k);
    return s;
  } catch {
    return null;
  }
}
