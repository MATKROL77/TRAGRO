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

/** Copia de un atributo para mandar al worker (se transfiere, no se vuelve a copiar). */
function copyAttr(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): PTAttr {
  if ((a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
    return { array: out, itemSize: a.itemSize, normalized: a.normalized };
  }
  const arr = (a as THREE.BufferAttribute).array as Float32Array;
  return { array: arr.slice(0, a.count * a.itemSize), itemSize: a.itemSize, normalized: a.normalized };
}

/** Cede el hilo principal hasta el próximo momento ocioso (o el próximo turno, sin idle). */
function yieldIdle(): Promise<void> {
  const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  return new Promise((r) => (w.requestIdleCallback ? w.requestIdleCallback(() => r(), { timeout: 120 }) : window.setTimeout(r, 0)));
}

/** Presupuesto por tramo del hilo principal mientras se prepara (ms). */
const SLICE_MS = 6;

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

export class PathTraceRefiner {
  readonly pt: WebGLPathTracer;
  private worker = new Worker(new URL('./ptSceneWorker.ts', import.meta.url), { type: 'module' });
  private token = 0;
  /** Tiempo del último armado en el worker (ms) y triángulos trazados. */
  lastBuild = { ms: 0, triangles: 0, maxStepMs: 0, steps: [] as string[] };
  /** Filtro de ruido (bilateral) sobre la acumulación: fuerte con pocas muestras, suave con muchas. */
  private denoised = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private denoiser = new FullScreenQuad(new DenoiseMaterial({ sigma: 3, kSigma: 1.5, threshold: 0.1 }) as unknown as THREE.Material);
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
    // 1. Geometrías, en tramos de pocos milisegundos.
    let t = performance.now();
    for (let i = 0; i < geoList.length; i++) {
      if (cancelled?.() || token !== this.token) return false;
      const g = geoList[i];
      const attrs: Record<string, PTAttr> = {};
      const transfer: Transferable[] = [];
      for (const name of PT_ATTRS) {
        const a = g.getAttribute(name);
        if (!a) continue;
        const c = copyAttr(a);
        attrs[name] = c;
        transfer.push(c.array.buffer as ArrayBuffer);
      }
      let index: PTAttr | null = null;
      if (g.index) {
        index = { array: (g.index.array as Uint32Array).slice(), itemSize: 1, normalized: false };
        transfer.push(index.array.buffer as ArrayBuffer);
      }
      post({ type: 'geo', id: i, attrs, index, groups: g.groups.map((gr) => ({ start: gr.start, count: gr.count, materialIndex: gr.materialIndex ?? 0 })) }, transfer);
      onProgress?.(0.05 + 0.35 * ((i + 1) / geoList.length));
      if (performance.now() - t > SLICE_MS) {
        step(`geometrías hasta ${i}`);
        await yieldIdle();
        t = performance.now();
        stepT = t;
      }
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
      if (arr.isDataArrayTexture && d.depth) {
        // Textura por capas (atributos): se sube de a una capa por tramo.
        for (let layer = 0; layer < d.depth; layer++) {
          arr.addLayerUpdate(layer);
          arr.needsUpdate = true;
          this.gl.initTexture(arr);
          step(`subida ${i}.${layer}`);
          await yieldIdle();
          stepT = performance.now();
        }
      } else {
        this.gl.initTexture(tex);
        step(`subida ${i}`);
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
    await this.prewarmMaterialTextures(pt._materials, step);
    stepT = performance.now();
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
      const mat = (pt as unknown as { _pathTracer: { material: { bounces: number; transmissiveBounces: number; stratifiedTexture: { init: (a: number, b: number) => void; next: () => void } } } })._pathTracer.material;
      mat.stratifiedTexture.init(20, mat.bounces + mat.transmissiveBounces + 5);
      step('tabla de muestreo');
      await yieldIdle();
      stepT = performance.now();
      mat.stratifiedTexture.next();
      step('barajado de la tabla');
      await yieldIdle();
      stepT = performance.now();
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
   * Copia las texturas de los materiales a la textura por capas del path tracer de a una por tramo:
   * se llama a setTextures con la lista completa pero con las capas que faltan en null (las nulas no
   * se dibujan y las ya copiadas tienen el mismo hash): cada llamada dibuja una sola capa.
   */
  private async prewarmMaterialTextures(materials: THREE.Material[], step: (n: string) => void): Promise<void> {
    const tex = (this.pt as unknown as { _pathTracer: { material: { textures: { setTextures?: (r: THREE.WebGLRenderer, t: (THREE.Texture | null)[], w: number, h: number) => void } } } })._pathTracer.material.textures;
    if (!tex?.setTextures) return;
    const textures = getTextures(materials);
    const { x, y } = this.pt.textureSize;
    for (let k = 1; k <= textures.length; k++) {
      await yieldIdle();
      tex.setTextures(this.gl, textures.map((t, i) => (i < k ? t : null)), x, y);
      step(`textura de material ${k - 1}`);
    }
  }

  private async prepareEnvironment(env: THREE.Texture | null): Promise<void> {
    if (!env || env === this.envSource) return;
    let data: Float32Array;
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
      data = new Float32Array(img.data.length);
      const half = env.type === THREE.HalfFloatType;
      for (let i = 0; i < img.data.length; i++) data[i] = half ? THREE.DataUtils.fromHalfFloat(img.data[i]) : img.data[i];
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
    (this.pt as unknown as { dispose?: () => void }).dispose?.();
  }
}
