/** Máquina activa al arrancar (sin importar los catálogos): ?maquina= / ?machine=, o la última usada. */
export const SLUG_TO_FAMILY: Record<string, string> = { draper: 'draper' };
export const FAMILY_KEY = 'piersanti:family';

export function familyFromUrl(href = typeof window !== 'undefined' ? window.location.href : ''): string {
  try {
    const q = new URL(href).searchParams;
    const s = (q.get('maquina') ?? q.get('machine') ?? '').toLowerCase();
    if (SLUG_TO_FAMILY[s]) return SLUG_TO_FAMILY[s];
    if (q.get('cfg')) return 'draper'; // el código de configuración trae su máquina; se corrige al decodificarlo
    const last = localStorage.getItem(FAMILY_KEY);
    if (last && Object.values(SLUG_TO_FAMILY).includes(last)) return last;
  } catch {
    /* sin localStorage */
  }
  return 'draper';
}
