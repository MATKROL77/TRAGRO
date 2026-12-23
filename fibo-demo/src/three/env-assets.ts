// Medios descargados (desde KV, después del primer frame): entorno fotográfico y texturas PBR KTX2.
// Entorno: HDRI "Kloofendal 48d Partly Cloudy" de Poly Haven (CC0) como cielo en el infinito (el piso es 3D);
// texturas: ambientCG (CC0). Ver CREDITS.md.
// Basado en src/three/outdoor.ts y src/three/ktx.ts del configurador de semis (mismo repo).
import { DataTexture, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, LinearSRGBColorSpace, PMREMGenerator, RGBAFormat, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3, type Mesh, type MeshStandardMaterial, type Object3D, type Texture, type WebGLRenderer } from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import type { HdrOut } from './hdr-worker';
import type { Tier } from './quality';
import tiers from './media-tiers.json';

/**
 * Sol de "kloofendal_48d_partly_cloudy": píxel más brillante del HDR 1k, u = 0,600, v = 0,232
 * → elevación 48,2°, azimut 36° (marco equirectangular de three, sin rotar el cielo).
 */
const SUN_PHOTO = new Vector3(0.5392, 0.7455, 0.3918).normalize();
/**
 * Giro del cielo (fondo, entorno y sol): la vista inicial mira a la parte con nubes y ciudad lejana y el sol
 * queda de 3/4 adelante-derecha. Un objeto girado ρ en Y lleva la dirección φ a φ − ρ.
 */
export const SKY_ROT = (140 * Math.PI) / 180;
export const SUN_DIR = SUN_PHOTO.clone().applyAxisAngle(new Vector3(0, 1, 0), SKY_ROT);
/** Studio no tiene cielo: luz principal de estudio a 32° (mismo azimut), la de la calibración original de color. */
export const STUDIO_SUN_DIR = new Vector3(0.6825, 0.5358, 0.4963).normalize().applyAxisAngle(new Vector3(0, 1, 0), SKY_ROT);
export const SUN_COLOR = '#fff4e2';
/** Bruma del horizonte de la foto (promedio de la fila v = 0,49): bruma del campo 3D y fondo mientras carga. */
export const HORIZON = '#9ba0ae';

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

export interface Sky { env: Texture; background: Texture; fromHdr: boolean }

let skyPromise: Promise<Sky> | null = null;
/**
 * Entorno prefiltrado (PMREM) del HDR 1k (medium/high) o del JPG (low, para el presupuesto) y fondo:
 * JPG 2k / 4k / 6k según el tier, como fondo en el infinito (scene.ts).
 */
export function loadSky(gl: WebGLRenderer, tier: Tier): Promise<Sky> {
  if (!skyPromise) {
    skyPromise = (async () => {
      const jpgUrl = tier === 'low' ? '/env/kd_2k.jpg' : tier === 'medium' ? '/env/kd_4k.jpg' : '/env/kd_6k.jpg';
      const [hdr, jpg] = await Promise.all([
        tier === 'low' ? Promise.resolve(null) : loadHdr('/env/kd_1k.hdr'),
        new TextureLoader().loadAsync(jpgUrl),
      ]);
      jpg.colorSpace = SRGBColorSpace;
      jpg.mapping = EquirectangularReflectionMapping;
      // Sin mipmaps: evita la costura en u = 0/1.
      jpg.generateMipmaps = false;
      jpg.minFilter = LinearFilter;
      jpg.magFilter = LinearFilter;
      jpg.needsUpdate = true;
      const src = hdr ?? jpg;
      src.mapping = EquirectangularReflectionMapping;
      const pmrem = new PMREMGenerator(gl);
      const env = pmrem.fromEquirectangular(src).texture;
      pmrem.dispose();
      hdr?.dispose();
      gl.initTexture(jpg);
      return { env, background: jpg, fromHdr: !!hdr };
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


export type Models = Record<string, Object3D>;
let modelsPromise: Promise<Models> | null = null;
/** Utilería CC0 (Poly Haven, procesada por scripts/models.mjs): GLB con meshopt y texturas WebP. */
export function loadModels(tier: Tier): Promise<Models> {
  if (!modelsPromise) {
    modelsPromise = (async () => {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const suffix = tier === 'low' ? '512' : '1k';
      const names = mediaFor(tier).filter((f) => f.startsWith('/models/')).map((f) => f.slice(8).replace(`_${suffix}.glb`, ''));
      // Cada modelo por separado y con reintento: si uno falla (red lenta, primera carga en frío) los demás se usan
      // igual; antes un solo archivo caído dejaba la escena sin camión.
      const once = (n: string) => loader.loadAsync(`/models/${n}_${suffix}.glb`).then((g) => g.scene);
      const retry = async (n: string): Promise<Object3D> => {
        for (let i = 0; ; i++) {
          try { return await once(n); } catch (e) { if (i >= 2) throw e; await new Promise((r) => setTimeout(r, 800 * (i + 1))); }
        }
      };
      const settled = await Promise.allSettled(names.map(retry));
      const ok = names.map((n, i) => [n, settled[i]] as const).filter(([, r]) => r.status === 'fulfilled') as [string, PromiseFulfilledResult<Object3D>][];
      if (!ok.length) throw new Error('models unavailable');
      const scenes = ok.map(([, r]) => r.value);
      // Malla del cerco y similares vienen en BLEND: recorte alfa + alpha-to-coverage (sin ordenar transparencias,
      // sin que la malla se oscurezca al superponerse a la distancia).
      for (const sc of scenes) sc.traverse((o) => {
        const m = (o as Mesh).material as MeshStandardMaterial | undefined;
        if (m && m.transparent) { m.transparent = false; m.alphaTest = 0.45; m.alphaToCoverage = true; m.depthWrite = true; }
      });
      return Object.fromEntries(ok.map(([n], i) => [n, scenes[i]]));
    })();
    modelsPromise.catch(() => { modelsPromise = null; });
  }
  return modelsPromise;
}
export function resetModels(): void { modelsPromise = null; }
