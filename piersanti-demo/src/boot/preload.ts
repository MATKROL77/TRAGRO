/**
 * Precarga del camino crítico del 3D, en paralelo con el JS (se importa primero en main.tsx).
 *
 * index.html ya pidió con <link rel="preload" as="fetch" crossorigin> el manifest de la marca, el LOD2 de la
 * máquina activa (según ?maquina= o la última usada), el HDR del Estudio y el transcoder de Basis. Acá se
 * piden con fetch() en el mismo modo (cors, credenciales same-origin): el navegador entrega la respuesta
 * precargada sin volver a descargarla, y quedan los ArrayBuffer en memoria para los cargadores de three.
 *
 * Marcas de performance: `js-ready` (este módulo), el resto las ponen el visor y la biblioteca GLB.
 */
import { familyFromUrl } from './family';

const bufs = new Map<string, Promise<ArrayBuffer>>();
const base = import.meta.env.BASE_URL;

/** Descarga una sola vez y devuelve el contenido (rechaza si falla). */
export function prefetch(url: string): Promise<ArrayBuffer> {
  let p = bufs.get(url);
  if (!p) {
    p = fetch(url, { credentials: 'same-origin', mode: 'cors' }).then((r) => {
      if (!r.ok) throw new Error(`${url}: ${r.status}`);
      return r.arrayBuffer();
    });
    // un fallo no debe quedar como rechazo sin capturar; quien lo use decide qué hacer
    p.catch(() => undefined);
    bufs.set(url, p);
  }
  return p;
}

export function isPrefetched(url: string) {
  return bufs.has(url);
}

export function mark(name: string) {
  try {
    if (!performance.getEntriesByName(name, 'mark').length) performance.mark(name);
  } catch {
    /* navegador viejo */
  }
}

const params = new URLSearchParams(window.location.search);
export const BOOT_BRAND = params.get('brand') ?? (import.meta.env.VITE_BRAND as string | undefined) ?? 'umbral';
export const BOOT_GLB = params.get('glb') !== '0';
export const modelsBase = `${base}models/${BOOT_BRAND}/`;
export const HDR_STUDIO = `${base}hdri/studio.hdr`;
export const BASIS = [`${base}basis/basis_transcoder.js`, `${base}basis/basis_transcoder.wasm`];

/** Grupos GLB de una máquina según el manifest (o todos menos el tractor si el manifest no lo dice). */
export function groupsFor(manifest: { groups: Record<string, unknown>; machines?: Record<string, string[]> }, family: string): string[] {
  const m = manifest.machines?.[family];
  if (m) return m.filter((g) => g in manifest.groups);
  if (family !== 'seeder') return [];
  return Object.keys(manifest.groups).filter((g) => g !== 'tractor');
}

let manifestP: Promise<unknown> | null = null;
/** Manifest de la marca (parseado), pedido una sola vez. */
export function manifestJson<T>(): Promise<T> {
  manifestP ??= prefetch(`${modelsBase}manifest.json`).then((b) => {
    mark('manifest');
    return JSON.parse(new TextDecoder().decode(b));
  });
  return manifestP as Promise<T>;
}

/** Arranque: todo lo que el primer cuadro con la máquina necesita, en paralelo. */
export function bootPrefetch() {
  mark('js-ready');
  if (BOOT_GLB) {
    const fam = familyFromUrl();
    manifestJson<{ groups: Record<string, { lods: { lod: number; file: string }[] }>; machines?: Record<string, string[]> }>()
      .then((m) => {
        for (const g of groupsFor(m, fam)) {
          const l = m.groups[g]?.lods.find((x) => x.lod === 2);
          if (l) prefetch(modelsBase + l.file);
        }
      })
      .catch(() => undefined);
  }
  prefetch(HDR_STUDIO);
  for (const u of BASIS) prefetch(u);
}

// efecto al importar: es el primer módulo que evalúa main.tsx
if (typeof window !== 'undefined') bootPrefetch();
