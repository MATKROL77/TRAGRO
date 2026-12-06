/**
 * Path tracing al quedarse quieto (calidad alta de escritorio), con three-gpu-pathtracer.
 * Este módulo se carga con import() dinámico recién la primera vez que se va a usar.
 *
 * three-gpu-pathtracer no entiende InstancedMesh ni geometría ubicada por shader: se arma una
 * escena "proxy" con mallas comunes (cada instancia como malla propia, con su matriz de mundo),
 * las luces y el entorno. Los materiales son los mismos objetos (comparten color, mapas,
 * barniz, transmisión...): cambiar un color se refleja con `updateMaterials()`.
 */
import * as THREE from 'three';
import { DenoiseMaterial, WebGLPathTracer } from 'three-gpu-pathtracer';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { CubeToEquirectGenerator } from 'three-gpu-pathtracer/src/utils/CubeToEquirectGenerator.js';
import { getTextures } from 'three-gpu-pathtracer/src/core/utils/sceneUpdateUtils.js';
import { StratifiedSampler } from 'three-gpu-pathtracer/src/uniforms/stratified/StratifiedSampler.js';
import { RenderTarget2DArray } from 'three-gpu-pathtracer/src/uniforms/RenderTarget2DArray.js';
import type { EquirectHdrInfoUniform } from 'three-gpu-pathtracer/src/uniforms/EquirectHdrInfoUniform.js';
import type { PTAttr, PTEnvOut, PTTexData, PTWorkerIn, PTWorkerOut } from './ptSceneWorker';

export interface PTSource {
  /** Raíces a trazar (el equipo, el tractor, el piso...). */
  roots: THREE.Object3D[];
  /** Luces de la escena (se copian con su posición de mundo). */
  lights: THREE.Light[];
  environment: THREE.Texture | null;
  environmentIntensity: number;
  environmentRotation: THREE.Euler;
  /** Objetos extra solo para el path tracer (piso de reemplazo, rotulado como calco...). */
  extra: THREE.Object3D[];
}

const _m = new THREE.Matrix4();
const _s = new THREE.Vector3();

interface Entry {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  material: THREE.Material | THREE.Material[];
}

/** Mallas a trazar (cada instancia como malla propia, con su matriz de mundo). */
function collect(src: PTSource): Entry[] {
  const out: Entry[] = [];
  for (const root of [...src.roots, ...src.extra]) {
    root.updateWorldMatrix(true, true);
    root.traverseVisible((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.geometry.userData?.stub) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (mats.some((m) => m.userData?.noPathTrace || (m.transparent && m.opacity < 0.04))) return;
      // Geometría que ubica un shader (objetos de la ruta): el path tracer no la vería en su lugar.
      if ((mesh.geometry as THREE.InstancedBufferGeometry).isInstancedBufferGeometry) return;
      const im = mesh as unknown as THREE.InstancedMesh;
      if (im.isInstancedMesh) {
        for (let i = 0; i < im.count; i++) {
          im.getMatrixAt(i, _m);
          _s.setFromMatrixScale(_m);
          if (_s.x * _s.y * _s.z < 1e-9) continue;
          out.push({ geometry: im.geometry, matrix: _m.clone().premultiply(im.matrixWorld), material: im.material });
        }
        return;
      }
      out.push({ geometry: mesh.geometry, matrix: mesh.matrixWorld.clone(), material: mesh.material });
    });
  }
  return out;
}

/** Escena del path tracer sin mallas (la geometría llega armada del worker): luces y entorno. */
function lightScene(src: PTSource): THREE.Scene {
  const scene = new THREE.Scene();
  for (const l of src.lights) {
    if (!l.visible) continue;
    l.updateWorldMatrix(true, false);
    const c = l.clone() as THREE.Light & { target?: THREE.Object3D };
    c.matrixAutoUpdate = false;
    c.matrix.copy(l.matrixWorld);
    const t = (l as THREE.DirectionalLight).target;
    if (t && c.target) {
      t.updateWorldMatrix(true, false);
      const ct = new THREE.Object3D();
      ct.matrixAutoUpdate = false;
      ct.matrix.copy(t.matrixWorld);
      scene.add(ct);
      c.target = ct;
    }
    scene.add(c);
  }
  scene.environment = src.environment;
  scene.environmentIntensity = src.environmentIntensity;
  scene.environmentRotation.copy(src.environmentRotation);
  scene.background = null;
  scene.updateMatrixWorld(true);
  return scene;
}

const PT_ATTRS = ['position', 'normal', 'tangent', 'color', 'uv', 'uv2'];

/** Elementos por pedazo al copiar atributos grandes (entre pedazo y pedazo se puede ceder el hilo). */
const COPY_CHUNK = 1 << 14;

/** Copia de un arreglo de a pedazos; `budget` cede el hilo cuando el tramo ya usó su presupuesto. */
async function copySliced<T extends PTAttr['array']>(src: T, n: number, budget: () => Promise<void>): Promise<T> {
  const out = new (src.constructor as new (n: number) => T)(n);
  for (let i = 0; i < n; i += COPY_CHUNK) {
    out.set(src.subarray(i, Math.min(n, i + COPY_CHUNK)) as unknown as ArrayLike<number>, i);
    await budget();
  }
  return out;
}

/** Copia de un atributo para mandar al worker (se transfiere, no se vuelve a copiar), de a pedazos. */
async function copyAttr(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, budget: () => Promise<void>): Promise<PTAttr> {
  const n = a.count * a.itemSize;
  if ((a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
    const out = new Float32Array(n);
    const step = Math.max(1, Math.floor(COPY_CHUNK / a.itemSize));
    for (let i0 = 0; i0 < a.count; i0 += step) {
      for (let i = i0; i < Math.min(a.count, i0 + step); i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
      await budget();
    }
    return { array: out, itemSize: a.itemSize, normalized: a.normalized };
  }
  const arr = (a as THREE.BufferAttribute).array as PTAttr['array'];
  return { array: await copySliced(arr, n, budget), itemSize: a.itemSize, normalized: a.normalized };
}

/** Cede el hilo principal hasta el próximo momento ocioso (o el próximo turno, sin idle). */
function yieldIdle(): Promise<void> {
  const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  return new Promise((r) => (w.requestIdleCallback ? w.requestIdleCallback(() => r(), { timeout: 120 }) : window.setTimeout(r, 0)));
}

/** Presupuesto por tramo del hilo principal mientras se prepara (ms). */
const SLICE_MS = 5;
/** Bytes por franja al subir la textura de atributos (por capas) a la GPU. */
const UPLOAD_BYTES = 1 << 20;

/** Textura por capas de los materiales (RenderTarget2DArray de la biblioteca), propia para poder copiarla de a franjas. */
interface LayerTarget extends THREE.WebGLArrayRenderTarget {
  hashes: (string | null)[];
  fsQuad: FullScreenQuad & { material: THREE.Material & { map: THREE.Texture | null } };
}

/** Franjas en que se copia cada textura de material a su capa (una franja por tramo). */
const COPY_BANDS = 2;

/** Tamaño de la franja siguiente según lo que tardó la última: mitad si pasó el margen, doble si sobró. */
function adapt(size: number, ms: number, min: number, max: number): number {
  if (ms > SLICE_MS * 0.6) return Math.max(min, Math.floor(size / 2));
  if (ms < SLICE_MS * 0.15) return Math.min(max, size * 2);
  return size;
}

/** Formato de WebGL y componentes por texel de las texturas de datos que arma el worker. */
function glFormat(glc: WebGL2RenderingContext, format: number, type: number): { format: number; type: number; comps: number } | null {
  const f: Record<number, [number, number]> = {
    [THREE.RGBAFormat]: [glc.RGBA, 4],
    [THREE.RGFormat]: [glc.RG, 2],
    [THREE.RedFormat]: [glc.RED, 1],
    [THREE.RGBAIntegerFormat]: [glc.RGBA_INTEGER, 4],
    [THREE.RGIntegerFormat]: [glc.RG_INTEGER, 2],
    [THREE.RedIntegerFormat]: [glc.RED_INTEGER, 1],
  };
  const t: Record<number, number> = { [THREE.FloatType]: glc.FLOAT, [THREE.UnsignedIntType]: glc.UNSIGNED_INT, [THREE.IntType]: glc.INT, [THREE.HalfFloatType]: glc.HALF_FLOAT };
  if (!f[format] || !t[type]) return null;
  return { format: f[format][0], type: t[type], comps: f[format][1] };
}

/** Tabla de muestreo estratificado de la biblioteca (StratifiedSamplesTexture). */
interface StratifiedTex extends THREE.DataTexture {
  strata: number;
  random: () => number;
  next: () => void;
  sampler: { samples: Float32Array; strataCount: number; next: () => Float32Array; reshuffle: () => void; reset: () => void } | null;
}

function setTex(t: THREE.Texture, d: PTTexData): void {
  const img = t.image as { width?: number; height?: number; depth?: number } | null;
  // Si cambia el tamaño, la textura de la GPU se libera y se vuelve a crear.
  if (!img || img.width !== d.width || img.height !== d.height || (d.depth !== undefined && img.depth !== d.depth)) t.dispose();
  t.image = d.depth !== undefined ? { data: d.data, width: d.width, height: d.height, depth: d.depth } : { data: d.data, width: d.width, height: d.height };
  t.format = d.format as THREE.PixelFormat;
  t.type = d.type as THREE.TextureDataType;
  if (d.internalFormat) (t as unknown as { internalFormat: string }).internalFormat = d.internalFormat;
  t.needsUpdate = true;
}

/**
 * Lo mismo que StratifiedSamplesTexture.init(count, depth) seguido de next(), de a tramos: cada
 * dimensión es un muestreador con su tabla de estratos, que se baraja la primera vez que se usa.
 */
async function prepareStratified(tex: StratifiedTex, count: number, depth: number, step: (n: string) => void, idle: () => Promise<void>): Promise<void> {
  if (tex.image.width === depth && tex.image.height === count && tex.sampler !== null) {
    tex.next();
    return;
  }
  const n = count * depth;
  const combined = new Float32Array(n * 4);
  const parts: StratifiedSampler[] = [];
  await idle();
  let t = performance.now();
  for (let k = 0; k < n; k++) {
    const s = new StratifiedSampler(tex.strata, 4, tex.random);
    s.samples = new Float32Array(combined.buffer, k * 16, 4);
    s.next();
    parts.push(s);
    // Presupuesto más corto: cada estrato deja basura (tablas nuevas) y la recolección cae en el tramo.
    if (performance.now() - t > SLICE_MS * 0.6 && k < n - 1) {
      step(`tabla de muestreo hasta ${k}`);
      await idle();
      t = performance.now();
    }
  }
  tex.sampler = {
    samples: combined,
    strataCount: tex.strata,
    next: () => {
      for (const s of parts) s.next();
      return combined;
    },
    reshuffle: () => parts.forEach((s) => s.reshuffle()),
    reset: () => parts.forEach((s) => s.reset()),
  };
  tex.image = { data: combined, width: depth, height: count } as unknown as typeof tex.image;
  tex.dispose();
  tex.needsUpdate = true;
  step('tabla de muestreo');
  await idle();
}

/**
 * Filtro de ruido de la biblioteca con lecturas saneadas: un texel NaN/Inf de la acumulación
 * contaminaba todo su vecindario (y, después, el Bloom toda la pantalla).
 */
function safeDenoiseMaterial(): THREE.Material {
  const m = new DenoiseMaterial({ sigma: 3, kSigma: 1.5, threshold: 0.1 }) as unknown as THREE.ShaderMaterial;
  const fn = 'float ptSafeF(float x, float lim){ return (isnan(x) || !(x == x)) ? 0.0 : clamp(x, 0.0, lim); }\nvec4 ptSafe(vec4 c){ return vec4(ptSafeF(c.r, 4096.0), ptSafeF(c.g, 4096.0), ptSafeF(c.b, 4096.0), ptSafeF(c.a, 1.0)); }\n';
  let fs = m.fragmentShader;
  const parts: [string, string][] = [
    ['vec4 smartDeNoise(', `${fn}vec4 smartDeNoise(`],
    ['texture2D( tex, uv )', 'ptSafe( texture2D( tex, uv ) )'],
    ['texture2D( tex, uv + d / size )', 'ptSafe( texture2D( tex, uv + d / size ) )'],
    ['return aBuff / zBuff;', 'return zBuff > 0.0 ? aBuff / zBuff : vec4( 0.0 );'],
  ];
  // Si la biblioteca cambia el shader, queda el original (la mezcla también sanea).
  if (parts.every(([a]) => fs.includes(a))) {
    for (const [a, b] of parts) fs = fs.replace(a, b);
    m.fragmentShader = fs;
  }
  return m;
}

export class PathTraceRefiner {
  readonly pt: WebGLPathTracer;
  private worker = new Worker(new URL('./ptSceneWorker.ts', import.meta.url), { type: 'module' });
  private token = 0;
  /** Tiempo del último armado en el worker (ms) y triángulos trazados. */
  lastBuild = { ms: 0, triangles: 0, maxStepMs: 0, steps: [] as string[] };
  /** Filtro de ruido (bilateral) sobre la acumulación: fuerte con pocas muestras, suave con muchas. */
  private denoised = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private denoiser = new FullScreenQuad(safeDenoiseMaterial());
  private gl: THREE.WebGLRenderer;
  /** Firma de la escena armada (si no cambia, no se vuelve a armar). */
  signature = '';
  constructor(gl: THREE.WebGLRenderer) {
    const pt = new WebGLPathTracer(gl);
    pt.renderToCanvas = false;
    pt.rasterizeScene = false;
    pt.renderDelay = 0;
    pt.minSamples = 0;
    pt.fadeDuration = 0;
    pt.dynamicLowRes = false;
    pt.synchronizeRenderSize = true;
    pt.renderScale = 1;
    // De a una cuarta parte de la imagen por cuadro: la interfaz sigue respondiendo.
    pt.tiles.set(2, 2);
    pt.bounces = 5;
    pt.transmissiveBounces = 6;
    pt.filterGlossyFactor = 0.5;
    pt.multipleImportanceSampling = true;
    pt.textureSize.set(1024, 1024);
    this.pt = pt;
    this.gl = gl;
  }

  /**
   * Arma la escena sin trabar el hilo principal: se mandan las geometrías al worker en tramos
   * cortos (momentos ociosos), el worker fusiona, genera la BVH y empaqueta las texturas, y acá
   * solo se asignan y se suben a la GPU de a una. `onProgress` va de 0 a 1.
   */
  async build(src: PTSource, camera: THREE.Camera, signature: string, onProgress?: (p: number) => void, cancelled?: () => boolean): Promise<boolean> {
    const token = ++this.token;
    // Duración de cada tramo en el hilo principal (depuración: ninguno debería pasar de unos ms).
    let stepT = performance.now();
    const steps: string[] = [];
    let maxStep = 0;
    const step = (name: string) => {
      const now = performance.now();
      const d = now - stepT;
      if (d > maxStep) maxStep = d;
      if (d > 8) steps.push(`${name} ${d.toFixed(0)} ms`);
      stepT = now;
    };
    /** Espera un momento ocioso; el tramo siguiente se mide desde que se retoma (la espera no es trabajo). */
    const idle = async () => {
      await yieldIdle();
      stepT = performance.now();
    };
    const post = (m: PTWorkerIn, transfer: Transferable[] = []) => this.worker.postMessage(m, transfer);
    post({ type: 'reset' });
    const entries = collect(src);
    const materials: THREE.Material[] = [];
    const matIndex = new Map<THREE.Material, number>();
    const mi = (m: THREE.Material) => {
      let i = matIndex.get(m);
      if (i === undefined) {
        i = materials.length;
        materials.push(m);
        matIndex.set(m, i);
      }
      return i;
    };
    const geoIds = new Map<THREE.BufferGeometry, number>();
    const geoList: THREE.BufferGeometry[] = [];
    for (const e of entries) if (!geoIds.has(e.geometry)) {
      geoIds.set(e.geometry, geoList.length);
      geoList.push(e.geometry);
    }
    // 1. Geometrías, en tramos de pocos milisegundos (los atributos grandes, de a pedazos).
    let t = performance.now();
    let label = '';
    const budget = async () => {
      // Con margen: el pedazo siguiente (y una recolección de basura) entran en el mismo tramo.
      if (performance.now() - t <= SLICE_MS * 0.6) return;
      step(label);
      await idle();
      t = performance.now();
    };
    for (let i = 0; i < geoList.length; i++) {
      if (cancelled?.() || token !== this.token) return false;
      const g = geoList[i];
      const attrs: Record<string, PTAttr> = {};
      const transfer: Transferable[] = [];
      for (const name of PT_ATTRS) {
        const a = g.getAttribute(name);
        if (!a) continue;
        label = `geometría ${i} (${name})`;
        const c = await copyAttr(a, budget);
        attrs[name] = c;
        transfer.push(c.array.buffer as ArrayBuffer);
      }
      let index: PTAttr | null = null;
      if (g.index) {
        label = `geometría ${i} (índice)`;
        const src = g.index.array as PTAttr['array'];
        index = { array: await copySliced(src, src.length, budget), itemSize: 1, normalized: false };
        transfer.push(index.array.buffer as ArrayBuffer);
      }
      if (cancelled?.() || token !== this.token) return false;
      post({ type: 'geo', id: i, attrs, index, groups: g.groups.map((gr) => ({ start: gr.start, count: gr.count, materialIndex: gr.materialIndex ?? 0 })) }, transfer);
      onProgress?.(0.05 + 0.35 * ((i + 1) / geoList.length));
      label = `geometrías hasta ${i}`;
      await budget();
    }
    step('geometrías');
    post({ type: 'mesh', list: entries.map((e) => ({ geo: geoIds.get(e.geometry) ?? 0, matrix: e.matrix.toArray(), mat: Array.isArray(e.material) ? e.material.map(mi) : mi(e.material) })) });
    step('mallas');
    // 2. Fusión, BVH y empaquetado en el worker.
    onProgress?.(0.45);
    const res = await new Promise<PTWorkerOut>((resolve) => {
      const on = (ev: MessageEvent<PTWorkerOut>) => {
        if (ev.data.token !== token) return;
        this.worker.removeEventListener('message', on);
        resolve(ev.data);
      };
      this.worker.addEventListener('message', on);
      post({ type: 'build', token, materials: materials.length });
    });
    stepT = performance.now();
    if (res.type !== 'done' || !res.tex || !res.order) throw new Error(res.error ?? 'worker del path tracer sin resultado');
    if (cancelled?.() || token !== this.token) return false;
    this.lastBuild = { ms: res.ms ?? 0, triangles: res.triangles ?? 0, maxStepMs: 0, steps: [] };
    onProgress?.(0.75);
    // 3. Texturas al material del path tracer y subida a la GPU de a una por tramo.
    const pt = this.pt as unknown as {
      _pathTracer: { material: { bvh: { position: THREE.Texture; index: THREE.Texture; bvhBounds: THREE.Texture; bvhContents: THREE.Texture }; attributesArray: THREE.Texture; materialIndexAttribute: THREE.Texture } };
      _materials: THREE.Material[];
      _previousScene: THREE.Scene;
      scene: THREE.Scene;
      camera: THREE.Camera;
      updateCamera: () => void;
      updateMaterials: () => void;
      updateEnvironment: () => void;
      updateLights: () => void;
    };
    const mat = pt._pathTracer.material;
    const pairs: [THREE.Texture, PTTexData][] = [
      [mat.bvh.position, res.tex.bvhPosition],
      [mat.bvh.index, res.tex.bvhIndex],
      [mat.bvh.bvhBounds, res.tex.bvhBounds],
      [mat.bvh.bvhContents, res.tex.bvhContents],
      [mat.attributesArray, res.tex.attributes],
      [mat.materialIndexAttribute, res.tex.materialIndex],
    ];
    for (const [i, [tex, d]] of pairs.entries()) {
      setTex(tex, d);
      step('textura');
      await yieldIdle();
      stepT = performance.now();
      if (cancelled?.() || token !== this.token) return false;
      const arr = tex as THREE.DataArrayTexture;
      // Se reserva sin datos y se sube de a franjas de ~1 MB por tramo.
      if (!(await this.uploadInBands(tex as THREE.DataTexture, d, String(i), step, idle))) {
        if (arr.isDataArrayTexture && d.depth) {
          for (let layer = 0; layer < d.depth; layer++) {
            arr.addLayerUpdate(layer);
            arr.needsUpdate = true;
            this.gl.initTexture(arr);
            step(`subida ${i}.${layer}`);
            await idle();
          }
        } else {
          this.gl.initTexture(tex);
          step(`subida ${i}`);
        }
      }
      onProgress?.(0.75 + 0.15 * ((i + 1) / pairs.length));
    }
    const scene = lightScene(src);
    pt._materials = res.order.map((i) => materials[i]);
    pt._previousScene = scene;
    pt.scene = scene;
    pt.camera = camera;
    pt.updateCamera();
    step('cámara');
    // Texturas de los materiales en la textura por capas del path tracer: de a una capa por tramo
    // (después updateMaterials las encuentra ya copiadas y solo empaqueta los datos de materiales).
    await this.prewarmMaterialTextures(pt._materials, step, idle);
    if (cancelled?.() || token !== this.token) return false;
    {
      // Lo mismo que updateMaterials(), en dos tramos.
      const m = (pt as unknown as { _pathTracer: { material: { textures: { setTextures: (r: THREE.WebGLRenderer, t: THREE.Texture[], w: number, h: number) => void }; materials: { updateFrom: (m: THREE.Material[], t: THREE.Texture[]) => void } } } })._pathTracer.material;
      const textures = getTextures(pt._materials);
      m.textures.setTextures(this.gl, textures, this.pt.textureSize.x, this.pt.textureSize.y);
      step('texturas de materiales');
      await yieldIdle();
      stepT = performance.now();
      m.materials.updateFrom(pt._materials, textures);
      this.pt.reset();
    }
    step('materiales');
    await yieldIdle();
    stepT = performance.now();
    {
      // Tabla de muestreo estratificado: la biblioteca la arma y la baraja entera (~1 M índices) en la
      // primera muestra. Se hace acá, en un momento ocioso, y no en el primer cuadro del path tracer.
      // Se arma de a pocos estratos por tramo (son 320 tablas de 4096 entradas, barajadas).
      const mat = (pt as unknown as { _pathTracer: { material: { bounces: number; transmissiveBounces: number; stratifiedTexture: StratifiedTex } } })._pathTracer.material;
      await prepareStratified(mat.stratifiedTexture, 20, mat.bounces + mat.transmissiveBounces + 5, step, idle);
    }
    // Entorno: equirectangular en la GPU con lectura asíncrona y tablas de muestreo en el worker
    // (la biblioteca lo hace todo en el hilo principal: medio segundo trabado).
    await this.prepareEnvironment(src.environment);
    stepT = performance.now();
    (pt as unknown as { _previousEnvironment: THREE.Texture | null })._previousEnvironment = src.environment;
    pt.updateEnvironment();
    step('entorno');
    pt.updateLights();
    step('luces');
    this.lastBuild.maxStepMs = maxStep;
    this.lastBuild.steps = steps;
    this.signature = signature;
    onProgress?.(0.92);
    return true;
  }

  private envSource: THREE.Texture | null = null;

  /**
   * Sube una textura de datos (2D o por capas) de a franjas de filas, con texSubImage directo: primero
   * la reserva sin datos (three solo hace texStorage) y después cada tramo sube ~1 MB. Devuelve false
   * si el formato no es uno de los conocidos, y entonces la sube three entera (o de a capas).
   */
  private async uploadInBands(tex: THREE.DataTexture | THREE.DataArrayTexture, d: PTTexData, name: string, step: (n: string) => void, idle: () => Promise<void>): Promise<boolean> {
    const glc = this.gl.getContext() as WebGL2RenderingContext;
    const fmt = glFormat(glc, d.format, d.type);
    const data = d.data as Float32Array | Uint32Array | Int32Array | Uint16Array;
    if (!fmt || !ArrayBuffer.isView(data)) return false;
    const src = tex.source as THREE.Source & { dataReady: boolean };
    src.dataReady = false;
    tex.needsUpdate = true;
    this.gl.initTexture(tex);
    src.dataReady = true;
    step(`reserva ${name}`);
    const handle = (this.gl.properties.get(tex) as { __webglTexture?: WebGLTexture }).__webglTexture;
    if (!handle) return false;
    const layered = (tex as THREE.DataArrayTexture).isDataArrayTexture === true;
    const target = layered ? glc.TEXTURE_2D_ARRAY : glc.TEXTURE_2D;
    const rowElems = d.width * fmt.comps;
    const maxRows = Math.max(1, Math.floor(UPLOAD_BYTES / (rowElems * data.BYTES_PER_ELEMENT)));
    // Franjas adaptativas: si una tarda más que el margen, la siguiente es de la mitad de filas.
    let rows = Math.max(1, maxRows >> 2);
    const depth = layered ? (d.depth ?? 1) : 1;
    for (let layer = 0; layer < depth; layer++) {
      for (let y = 0; y < d.height; ) {
        await idle();
        const h = Math.min(rows, d.height - y);
        const t0 = performance.now();
        this.gl.state.bindTexture(target, handle);
        glc.pixelStorei(glc.UNPACK_FLIP_Y_WEBGL, false);
        glc.pixelStorei(glc.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        glc.pixelStorei(glc.UNPACK_ALIGNMENT, 4);
        const offset = (layer * d.height + y) * rowElems;
        if (layered) glc.texSubImage3D(target, 0, 0, y, layer, d.width, h, 1, fmt.format, fmt.type, data, offset);
        else glc.texSubImage2D(target, 0, 0, y, d.width, h, fmt.format, fmt.type, data, offset);
        step(`subida ${name} ${layer}.${y}`);
        y += h;
        rows = adapt(rows, performance.now() - t0, 1, maxRows);
      }
    }
    return true;
  }

  /** Textura por capas propia para los materiales (reemplaza a la de la biblioteca en el material). */
  private layers: LayerTarget | null = null;

  /**
   * Copia las texturas de los materiales a la textura por capas del path tracer: en un tramo se
   * reserva, y después en cada tramo se sube una textura de origen o se dibuja una franja de una capa
   * (con tijera). Cada capa queda con la misma firma que pone la biblioteca, así updateMaterials /
   * setTextures ya no dibujan nada.
   */
  private async prewarmMaterialTextures(materials: THREE.Material[], step: (n: string) => void, idle: () => Promise<void>): Promise<void> {
    const mat = (this.pt as unknown as { _pathTracer: { material: { textures: THREE.Texture } } })._pathTracer.material;
    if (!this.layers) this.layers = new RenderTarget2DArray() as unknown as LayerTarget;
    const target = this.layers;
    if (mat.textures !== target.texture) mat.textures = target.texture;
    const textures = getTextures(materials);
    const { x: w, y: h } = this.pt.textureSize;
    const depth = textures.length || 1;
    const gl = this.gl;
    await idle();
    if (target.width !== w || target.height !== h || target.depth !== depth) {
      target.setSize(w, h, depth);
      target.hashes = new Array(depth).fill(null);
    }
    gl.initRenderTarget(target);
    step('reserva de la textura de materiales');
    // Programa de la copia: se compila antes, en su tramo (asíncrono con KHR_parallel_shader_compile),
    // y no dentro de la primera franja.
    const quad = (target.fsQuad as unknown as { _mesh?: THREE.Mesh })._mesh;
    if (quad && textures.length) {
      await idle();
      const prevTarget = gl.getRenderTarget();
      target.fsQuad.material.map = textures[0];
      gl.setRenderTarget(target, 0);
      const ready = (gl as THREE.WebGLRenderer & { compileAsync?: (o: THREE.Object3D, c: THREE.Camera) => Promise<unknown> }).compileAsync?.(quad, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
      gl.setRenderTarget(prevTarget);
      target.fsQuad.material.map = null;
      step('compilación de la copia');
      await ready;
      await idle();
    }
    let band = Math.ceil(h / COPY_BANDS);
    const clear = new THREE.Color();
    for (let i = 0; i < textures.length; i++) {
      const tex = textures[i];
      const hash = `${tex.uuid}:${tex.version}`;
      if (target.hashes[i] === hash && !(tex as unknown as { isWebGLRenderTarget?: boolean }).isWebGLRenderTarget) continue;
      await idle();
      gl.initTexture(tex);
      step(`subida de textura de material ${i}`);
      for (let y = 0, b = 0; y < h; b++) {
        await idle();
        const t0 = performance.now();
        const bh = Math.min(band, h - y);
        const prevTarget = gl.getRenderTarget();
        const prevTone = gl.toneMapping;
        const prevAlpha = gl.getClearAlpha();
        gl.getClearColor(clear);
        gl.setClearColor(0, 0);
        gl.toneMapping = THREE.NoToneMapping;
        tex.matrixAutoUpdate = false;
        tex.matrix.identity();
        target.fsQuad.material.map = tex;
        target.scissor.set(0, y, w, bh);
        target.scissorTest = true;
        gl.setRenderTarget(target, i);
        target.fsQuad.render(gl);
        target.scissorTest = false;
        target.scissor.set(0, 0, w, h);
        tex.updateMatrix();
        tex.matrixAutoUpdate = true;
        target.fsQuad.material.map = null;
        gl.setClearColor(clear, prevAlpha);
        gl.setRenderTarget(prevTarget);
        gl.toneMapping = prevTone;
        step(`textura de material ${i}, franja ${b}`);
        y += bh;
        band = adapt(band, performance.now() - t0, 16, Math.ceil(h / COPY_BANDS));
      }
      target.hashes[i] = hash;
    }
  }

  private async prepareEnvironment(env: THREE.Texture | null): Promise<void> {
    if (!env || env === this.envSource) return;
    let data: Float32Array | Uint16Array;
    let width: number;
    let height: number;
    if ((env as THREE.CubeTexture).isCubeTexture) {
      const image = (env as THREE.CubeTexture).images[0] as { height: number; colorSpace?: THREE.ColorSpace };
      width = 4 * image.height;
      height = 2 * image.height;
      const gen = new CubeToEquirectGenerator(this.gl);
      const quad = gen._quad;
      const m = quad.material as THREE.ShaderMaterial;
      const maxMip = Math.log2(image.height) - 2;
      m.defines.CUBEUV_MAX_MIP = `${maxMip}.0`;
      m.defines.CUBEUV_TEXEL_WIDTH = 1.0 / (3 * Math.max(Math.pow(2, maxMip), 7 * 16));
      m.defines.CUBEUV_TEXEL_HEIGHT = 1.0 / image.height;
      m.uniforms.envMap.value = env;
      m.uniforms.flipEnvMap.value = (env as THREE.Texture & { isRenderTargetTexture?: boolean }).isRenderTargetTexture ? 1 : -1;
      m.needsUpdate = true;
      const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.FloatType, colorSpace: image.colorSpace });
      const prev = this.gl.getRenderTarget();
      const auto = this.gl.autoClear;
      this.gl.autoClear = true;
      this.gl.setRenderTarget(target);
      quad.render(this.gl);
      this.gl.setRenderTarget(prev);
      this.gl.autoClear = auto;
      data = new Float32Array(width * height * 4);
      await this.gl.readRenderTargetPixelsAsync(target, 0, 0, width, height, data);
      target.dispose();
      quad.dispose();
    } else {
      const img = env.image as { data: ArrayLike<number>; width: number; height: number };
      width = img.width;
      height = img.height;
      // Copia directa (media precisión o float): la conversión la hace el worker.
      data = env.type === THREE.HalfFloatType ? new Uint16Array(img.data) : new Float32Array(img.data);
    }
    const token = ++this.token;
    const res = await new Promise<PTEnvOut>((resolve) => {
      const on = (ev: MessageEvent<PTEnvOut>) => {
        if (ev.data.type !== 'env' || ev.data.token !== token) return;
        this.worker.removeEventListener('message', on);
        resolve(ev.data);
      };
      this.worker.addEventListener('message', on);
      this.worker.postMessage({ type: 'env', token, data, width, height } satisfies PTWorkerIn, [data.buffer]);
    });
    const info = (this.pt as unknown as { _pathTracer: { material: { envMapInfo: EquirectHdrInfoUniform } } })._pathTracer.material.envMapInfo;
    info.dispose();
    const map = new THREE.DataTexture(res.map as unknown as BufferSource, res.width, res.height, THREE.RGBAFormat, THREE.HalfFloatType);
    map.minFilter = THREE.LinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    map.generateMipmaps = false;
    map.needsUpdate = true;
    info.map = map;
    info.marginalWeights.image = res.marginal as unknown as typeof info.marginalWeights.image;
    info.marginalWeights.needsUpdate = true;
    info.conditionalWeights.image = res.conditional as unknown as typeof info.conditionalWeights.image;
    info.conditionalWeights.needsUpdate = true;
    info.totalSum = res.totalSum;
    this.envSource = env;
  }

  /** Espera la compilación asíncrona del shader del path tracer (sin trabar el hilo principal). */
  async compiled(onProgress?: (p: number) => void): Promise<void> {
    const t0 = performance.now();
    while (this.compiling) {
      onProgress?.(Math.min(0.99, 0.92 + (performance.now() - t0) / 60000));
      await new Promise((r) => window.setTimeout(r, 50));
    }
    onProgress?.(1);
  }

  /** Solo cambiaron colores o mapas. */
  refreshMaterials(): void {
    this.pt.updateMaterials();
  }

  restart(camera: THREE.Camera): void {
    this.pt.setCamera(camera);
    this.pt.reset();
  }

  sample(): void {
    this.pt.renderSample();
    this.denoise();
  }

  /** Pasa la acumulación por el filtro de ruido (a la misma resolución). */
  denoise(): void {
    const src = this.pt.target;
    if (this.denoised.width !== src.width || this.denoised.height !== src.height) this.denoised.setSize(src.width, src.height);
    const u = (this.denoiser.material as THREE.ShaderMaterial).uniforms;
    const n = Math.max(1, this.pt.samples);
    u.map.value = src.texture;
    // Menos filtro a medida que hay más muestras (a las ~400 casi nada).
    u.sigma.value = Math.max(0.9, 4.2 / Math.sqrt(n / 6));
    u.threshold.value = Math.max(0.035, 0.18 / Math.sqrt(n / 6));
    const prev = this.gl.getRenderTarget();
    this.gl.setRenderTarget(this.denoised);
    this.denoiser.render(this.gl);
    this.gl.setRenderTarget(prev);
  }

  get samples(): number {
    return this.pt.samples;
  }

  get compiling(): boolean {
    return (this.pt as unknown as { isCompiling: boolean }).isCompiling;
  }

  get texture(): THREE.Texture {
    return this.denoised.texture;
  }

  dispose(): void {
    this.worker.terminate();
    this.denoised.dispose();
    this.denoiser.dispose();
    this.layers?.dispose();
    (this.pt as unknown as { dispose?: () => void }).dispose?.();
  }
}
