// Medios descargados (desde KV, después del primer frame): entorno fotográfico y texturas PBR KTX2.
// Entorno: HDRI "Driving School" de Poly Haven (CC0), proyectado al piso con GroundedSkybox;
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
 * Sol de "driving_school": centroide de los píxeles saturados del JPG tonemapeado, u = 0,600, v = 0,320
 * → elevación 32,4°, azimut 36° (marco equirectangular de three, sin rotar el domo).
 */
const SUN_PHOTO = new Vector3(0.6825, 0.5358, 0.4963).normalize();
/**
 * Giro del domo (y del entorno y del sol con él): la vista inicial (azimut −32°, mira hacia 148°) cae sobre
 * la parte limpia del playón (u ≈ 0,3, sin los neumáticos de la foto) y el sol queda de 3/4 adelante-derecha.
 * Un objeto girado ρ en Y lleva la dirección φ a φ − ρ.
 */
export const SKY_ROT = (140 * Math.PI) / 180;
export const SUN_DIR = SUN_PHOTO.clone().applyAxisAngle(new Vector3(0, 1, 0), SKY_ROT);
export const SUN_COLOR = '#fff1dc';
/** Tono del pavimento/horizonte de la foto (bruma y fondo mientras carga). */
export const HORIZON = '#b9b7ae';
/** Altura de la cámara que tomó la foto y radio del piso proyectado (calibrados con los neumáticos, ~0,6 m). */
export const GROUND = { height: 1.7, radius: 140 };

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
 * JPG 2k / 4k / 6k según el tier, proyectado al piso por GroundedSkybox (scene.ts).
 */
export function loadSky(gl: WebGLRenderer, tier: Tier): Promise<Sky> {
  if (!skyPromise) {
    skyPromise = (async () => {
      const jpgUrl = tier === 'low' ? '/env/ds_2k.jpg' : tier === 'medium' ? '/env/ds_4k.jpg' : '/env/ds_6k.jpg';
      const [hdr, jpg] = await Promise.all([
        tier === 'low' ? Promise.resolve(null) : loadHdr('/env/ds_1k.hdr'),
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
      const scenes = await Promise.all(names.map((n) => loader.loadAsync(`/models/${n}_${suffix}.glb`).then((g) => g.scene)));
      // Malla del cerco y similares vienen en BLEND: recorte alfa + alpha-to-coverage (sin ordenar transparencias,
      // sin que la malla se oscurezca al superponerse a la distancia).
      for (const sc of scenes) sc.traverse((o) => {
        const m = (o as Mesh).material as MeshStandardMaterial | undefined;
        if (m && m.transparent) { m.transparent = false; m.alphaTest = 0.45; m.alphaToCoverage = true; m.depthWrite = true; }
      });
      return Object.fromEntries(names.map((n, i) => [n, scenes[i]]));
    })();
    modelsPromise.catch(() => { modelsPromise = null; });
  }
  return modelsPromise;
}
export function resetModels(): void { modelsPromise = null; }
