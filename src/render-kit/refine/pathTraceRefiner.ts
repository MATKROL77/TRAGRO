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
import { GenerateMeshBVHWorker } from 'three-mesh-bvh/src/workers/GenerateMeshBVHWorker.js';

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

function proxyScene(src: PTSource): THREE.Scene {
  const scene = new THREE.Scene();
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], matrix: THREE.Matrix4) => {
    const p = new THREE.Mesh(geometry, material);
    p.matrixAutoUpdate = false;
    p.matrix.copy(matrix);
    scene.add(p);
  };
  for (const root of [...src.roots, ...src.extra]) {
    root.updateWorldMatrix(true, true);
    root.traverseVisible((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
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
          add(im.geometry, im.material, _m.premultiply(im.matrixWorld));
        }
        return;
      }
      add(mesh.geometry, mesh.material, mesh.matrixWorld);
    });
  }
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
  return scene;
}

export class PathTraceRefiner {
  readonly pt: WebGLPathTracer;
  private worker = new GenerateMeshBVHWorker();
  /** Filtro de ruido (bilateral) sobre la acumulación: fuerte con pocas muestras, suave con muchas. */
  private denoised = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private denoiser = new FullScreenQuad(new DenoiseMaterial({ sigma: 3, kSigma: 1.5, threshold: 0.1 }) as unknown as THREE.Material);
  private gl: THREE.WebGLRenderer;
  /** Firma de la escena armada (si no cambia, no se vuelve a armar). */
  signature = '';
  constructor(gl: THREE.WebGLRenderer) {
    const pt = new WebGLPathTracer(gl);
    pt.setBVHWorker(this.worker as never);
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

  /** Arma la escena (BVH en un worker). */
  async build(src: PTSource, camera: THREE.Camera, signature: string): Promise<void> {
    const scene = proxyScene(src);
    await this.pt.setSceneAsync(scene, camera);
    this.signature = signature;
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
    this.worker.dispose();
    this.denoised.dispose();
    this.denoiser.dispose();
    (this.pt as unknown as { dispose?: () => void }).dispose?.();
  }
}
