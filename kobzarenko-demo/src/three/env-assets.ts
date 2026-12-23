// Medios descargados después del primer frame: entorno fotográfico.
// HDRI "Kloofendal 48d Partly Cloudy" de Poly Haven (CC0) como cielo en el infinito (el campo es 3D).
// Las texturas del campo, de los árboles y de los galpones las carga env-materials.ts. Ver CREDITS.md.
import { CanvasTexture, DataTexture, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, LinearSRGBColorSpace, PMREMGenerator, RGBAFormat, SRGBColorSpace, TextureLoader, Vector3, type Texture, type WebGLRenderer } from 'three';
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

/**
 * Entorno del nivel low: la foto reducida, con la mitad de abajo (tierra rojiza) llevada a un tono casi neutro,
 * igual que hace el worker con el HDR. Si el canvas no está disponible se usa la foto tal cual.
 */
function lowEnv(jpg: Texture): Texture {
  try {
    const w = 1024, h = 512, c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return jpg;
    g.drawImage(jpg.image as CanvasImageSource, 0, 0, w, h);
    const y0 = Math.floor(h * 0.5), img = g.getImageData(0, y0, w, h - y0), d = img.data, band = h * 0.04;
    for (let i = 0; i < d.length; i += 4) {
      const k = 0.8 * Math.min(1, Math.floor(i / 4 / w) / band);
      const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      d[i] += (l * 1.03 - d[i]) * k; d[i + 1] += (l - d[i + 1]) * k; d[i + 2] += (l * 0.93 - d[i + 2]) * k;
    }
    g.putImageData(img, 0, y0);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.generateMipmaps = false;
    t.minFilter = LinearFilter;
    t.magFilter = LinearFilter;
    return t;
  } catch { return jpg; }
}

export interface Sky { env: Texture; background: Texture; fromHdr: boolean }

let skyPromise: Promise<Sky> | null = null;
/**
 * Entorno prefiltrado (PMREM) del HDR 1k (medium/high) o del JPG (low, para el presupuesto) y fondo:
 * JPG 3k / 4k / 6k según el tier, como fondo en el infinito (backdrop.ts).
 */
export function loadSky(gl: WebGLRenderer, tier: Tier): Promise<Sky> {
  if (!skyPromise) {
    skyPromise = (async () => {
      const jpgUrl = tier === 'low' ? '/env/kd_3k.jpg' : tier === 'medium' ? '/env/kd_4k.jpg' : '/env/kd_6k.jpg';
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
      const src = hdr ?? lowEnv(jpg);
      src.mapping = EquirectangularReflectionMapping;
      const pmrem = new PMREMGenerator(gl);
      const env = pmrem.fromEquirectangular(src).texture;
      pmrem.dispose();
      if (src !== jpg) src.dispose();
      gl.initTexture(jpg);
      return { env, background: jpg, fromHdr: !!hdr };
    })();
    skyPromise.catch(() => { skyPromise = null; });
  }
  return skyPromise;
}

/** Tras recrear el renderer (o perder el contexto) el entorno PMREM se vuelve a generar. */
export function resetSky(): void {
  void skyPromise?.then((s) => { s.env.dispose(); }).catch(() => undefined);
  skyPromise = null;
}

