// Medios descargados (desde KV, después del primer frame): cielo HDRI + fondo y texturas PBR KTX2.
// Cielo: "Sunflowers (Pure Sky)" de Poly Haven (CC0); texturas: ambientCG (CC0). Ver CREDITS.md.
// Basado en src/three/outdoor.ts y src/three/ktx.ts del configurador de semis (mismo repo).
import { DataTexture, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, LinearSRGBColorSpace, PMREMGenerator, RGBAFormat, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3, type Texture, type WebGLRenderer } from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import type { HdrOut } from './hdr-worker';
import type { Tier } from './quality';
import tiers from './media-tiers.json';

/** sky_info.json del HDRI: dirección del sol (marco de three), color de la luz y tono del horizonte. */
export const SUN_DIR = new Vector3(0.5903, 0.6821, 0.4316).normalize();
export const SUN_COLOR = '#ffe5b1';
export const HORIZON = '#b3bec0';

export function mediaFor(tier: Tier): string[] { return tiers[tier]; }

function loadHdr(url: string): Promise<DataTexture> {
  const abs = new URL(url, location.href).href;
  const fallback = () => new RGBELoader().setDataType(HalfFloatType).loadAsync(url);
  return new Promise((resolve, reject) => {
    let worker: Worker;
    try { worker = new Worker(new URL('./hdr-worker.ts', import.meta.url), { type: 'module' }); } catch { fallback().then(resolve, reject); return; }
    worker.onmessage = (e: MessageEvent<HdrOut>) => {
      worker.terminate();
      const m = e.data;
      if (m.error || !m.data || !m.width || !m.height) { fallback().then(resolve, reject); return; }
      const t = new DataTexture(m.data, m.width, m.height, RGBAFormat, HalfFloatType);
      t.colorSpace = LinearSRGBColorSpace;
      t.minFilter = LinearFilter;
      t.magFilter = LinearFilter;
      t.generateMipmaps = false;
      t.flipY = true;
      t.needsUpdate = true;
      resolve(t);
    };
    worker.onerror = () => { worker.terminate(); fallback().then(resolve, reject); };
    worker.postMessage({ url: abs });
  });
}

export interface Sky { env: Texture; background: Texture }

let skyPromise: Promise<Sky> | null = null;
/** Entorno prefiltrado (PMREM) del HDR 1k y fondo: JPG 4k (medium/high) o el mismo HDR (low). */
export function loadSky(gl: WebGLRenderer, tier: Tier): Promise<Sky> {
  if (!skyPromise) {
    skyPromise = (async () => {
      const wantJpg = tier !== 'low';
      const [hdr, jpg] = await Promise.all([
        loadHdr('/env/sky_1k.hdr'),
        wantJpg ? new TextureLoader().loadAsync('/env/sky_4k.jpg') : Promise.resolve(null),
      ]);
      hdr.mapping = EquirectangularReflectionMapping;
      const pmrem = new PMREMGenerator(gl);
      const env = pmrem.fromEquirectangular(hdr).texture;
      pmrem.dispose();
      let background: Texture = hdr;
      if (jpg) {
        hdr.dispose();
        jpg.colorSpace = SRGBColorSpace;
        jpg.mapping = EquirectangularReflectionMapping;
        // Sin mipmaps: evita la costura en u = 0/1 (el cielo siempre se ve ampliado).
        jpg.generateMipmaps = false;
        jpg.minFilter = LinearFilter;
        jpg.magFilter = LinearFilter;
        jpg.needsUpdate = true;
        background = jpg;
      }
      gl.initTexture(background);
      return { env, background };
    })();
    skyPromise.catch(() => { skyPromise = null; });
  }
  return skyPromise;
}

let loader: KTX2Loader | null = null;
const cache = new Map<string, Promise<Texture>>();
/** Textura KTX2 (Basis) con caché; se sube a la GPU fuera del render. El espacio de color viene en el archivo. */
export function loadKtx(gl: WebGLRenderer, name: string): Promise<Texture> {
  let p = cache.get(name);
  if (!p) {
    if (!loader) {
      loader = new KTX2Loader().setTranscoderPath('/basis/');
      loader.setWorkerLimit(2);
      loader.detectSupport(gl);
    }
    p = loader.loadAsync(`/tex/${name}.ktx2`).then((tex) => {
      tex.wrapS = tex.wrapT = RepeatWrapping;
      tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
      gl.initTexture(tex);
      return tex as Texture;
    });
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p;
}

/** Tras recrear el renderer (o perder el contexto) el entorno PMREM se vuelve a generar. */
export function resetSky(): void {
  void skyPromise?.then((s) => { s.env.dispose(); }).catch(() => undefined);
  skyPromise = null;
}
