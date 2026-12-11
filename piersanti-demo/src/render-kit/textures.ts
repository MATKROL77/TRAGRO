/**
 * Texturas PBR en KTX2 (Basis Universal) con respaldo WebP (render-kit).
 *
 * `loadTexture(path)` devuelve enseguida un THREE.Texture (los materiales lo pueden usar ya) y lo
 * completa cuando llega el KTX2: comprimido en GPU (sin decodificar en el hilo principal, 4–8× menos
 * memoria de video). Si el navegador no puede transcodificar, carga el .webp del mismo nombre.
 * Las texturas se cachean por ruta (una sola descarga/subida).
 *
 * Requisitos: transcoder de Basis en `public/basis/` (copiado de three/examples/jsm/libs/basis) y
 * llamar a `initTextures(renderer)` una vez creado el renderer.
 */
import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { BASIS, prefetch } from '../boot/preload';

/**
 * Archivos precargados al arrancar (boot/preload) entregados a los FileLoader de three por su caché, así el
 * KTX2Loader y el RGBELoader no los vuelven a pedir. `text`: el cargador los espera como texto (el .js).
 */
export async function primeThreeCache(url: string, text = false): Promise<void> {
  if (THREE.Cache.get(url) !== undefined) return;
  const buf = await prefetch(url);
  THREE.Cache.enabled = true;
  THREE.Cache.add(url, text ? new TextDecoder().decode(buf) : buf);
}

let ktx2: KTX2Loader | null = null;
let ktx2Failed = false;
const pending: (() => void)[] = [];
const cache = new Map<string, THREE.Texture>();

/** ?ktx2=0: fuerza WebP (diagnóstico / comparación). */
const NO_KTX2 = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('ktx2') === '0';

export function initTextures(renderer: THREE.WebGLRenderer, transcoderPath = `${import.meta.env.BASE_URL}basis/`) {
  if (ktx2 || ktx2Failed) return;
  if (NO_KTX2) {
    ktx2Failed = true;
    pending.splice(0).forEach((fn) => fn());
    return;
  }
  // el transcoder (js + wasm) ya viene en camino desde el arranque: se espera (tope 4 s) y se entrega por caché
  const ready = Promise.all([primeThreeCache(BASIS[0], true), primeThreeCache(BASIS[1])]).catch(() => undefined);
  const timeout = new Promise((r) => setTimeout(r, 4000));
  void Promise.race([ready, timeout]).then(() => {
    if (ktx2 || ktx2Failed) return;
    try {
      ktx2 = new KTX2Loader().setTranscoderPath(transcoderPath).detectSupport(renderer);
      // arrancar los workers ya (no recién con la primera textura)
      void ktx2.init();
    } catch {
      ktx2Failed = true;
    }
    pending.splice(0).forEach((fn) => fn());
  });
}

/** Cargador KTX2 compartido (para GLTFLoader.setKTX2Loader); null hasta `initTextures`. */
export function getKTX2Loader(): KTX2Loader | null {
  return ktx2Failed ? null : ktx2;
}

export interface TexOpts {
  srgb?: boolean;
  repeat?: boolean;
  anisotropy?: number;
  /** texturas de modelos glTF (máscaras y atlas de calcos): sin invertir Y, igual que el KTX2 generado */
  gltf?: boolean;
}

/** path sin extensión o con .webp/.ktx2 (relativo a BASE_URL). */
export function loadTexture(path: string, opts: TexOpts = {}, onLoad?: () => void, onError?: () => void): THREE.Texture {
  const base = path.replace(/\.(webp|ktx2|png|jpg)$/, '');
  const key = `${base}|${!!opts.srgb}|${!!opts.gltf}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const tex = new THREE.Texture();
  if (opts.srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat !== false) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = opts.anisotropy ?? 8;
  if (opts.gltf) tex.flipY = false;
  cache.set(key, tex);
  const url = (ext: string) => `${import.meta.env.BASE_URL}${base}.${ext}`;
  const fallback = () => {
    new THREE.ImageLoader().load(
      url('webp'),
      (img) => {
        tex.image = img;
        tex.needsUpdate = true;
        onLoad?.();
      },
      undefined,
      () => onError?.(),
    );
  };
  const start = () => {
    if (!ktx2 || ktx2Failed) return fallback();
    ktx2.load(
      url('ktx2'),
      (c) => {
        // se "convierte" la textura ya entregada en comprimida (mismo objeto: los materiales no cambian)
        const t = tex as THREE.Texture & { isCompressedTexture: boolean };
        const mips = c.mipmaps ?? [];
        t.isCompressedTexture = true;
        t.image = c.image;
        t.mipmaps = mips;
        t.format = c.format;
        t.type = c.type;
        t.generateMipmaps = false;
        t.minFilter = mips.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
        t.magFilter = THREE.LinearFilter;
        t.flipY = false;
        if (opts.srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.needsUpdate = true;
        c.dispose();
        onLoad?.();
      },
      undefined,
      () => fallback(),
    );
  };
  if (ktx2 || ktx2Failed) start();
  else pending.push(start);
  return tex;
}
