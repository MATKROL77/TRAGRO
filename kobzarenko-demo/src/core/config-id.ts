// Número de configuración: corto y estable, derivado de la selección (mismo armado → mismo número).
// Función pura, compartida por la interfaz, el PDF y el Worker. No identifica a nadie: solo al armado.
import type { KzConfig, Selection } from '../config/types';
import { normalize } from './rules';

/** 30 símbolos sin los que se confunden al leerlos o dictarlos (0/O, 1/I/L, U/V se resuelve dejando solo V). */
export const ID_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export const CONFIG_NUMBER_RE = /^KZ-[2-9A-HJKMNP-TV-Z]{7}$/;

/** FNV-1a de 32 bits con semilla. */
function fnv(text: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Forma canónica: modelo y, en el orden del JSON, solo lo distinto del estándar (igual que el link). */
export function canonicalSelection(cfg: KzConfig, input: Partial<Selection>): string {
  const sel = normalize(cfg, input).selection;
  const parts = [`model=${String(sel.model)}`];
  for (const o of cfg.options) {
    if (o.id === 'model') continue;
    const v = sel[o.id];
    if (String(v) !== String(cfg.defaults[o.id])) parts.push(`${o.id}=${String(v)}`);
  }
  return parts.join('&');
}

/** "KZ-" + 7 símbolos (≈ 34 bits) calculados sobre la forma canónica de la selección. */
export function configNumber(cfg: KzConfig, input: Partial<Selection>): string {
  const key = canonicalSelection(cfg, input);
  // dos hashes independientes → 53 bits útiles, reducidos a base 30
  let n = (fnv(key, 0x811c9dc5) * 0x200000) + (fnv(key, 0x9747b28c) >>> 11);
  let out = '';
  for (let i = 0; i < 7; i++) {
    out = ID_ALPHABET[n % 30] + out;
    n = Math.floor(n / 30);
  }
  return `KZ-${out}`;
}
