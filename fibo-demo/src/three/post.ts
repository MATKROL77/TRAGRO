// Calidad alta: imagen refinada en reposo (acumulación de muestras con un desplazamiento de subpíxel) + oclusión
// ambiental (GTAO). Chunk diferido: solo se carga en ese tier. Se dibuja on demand, igual que el resto de la escena.
import { HalfFloatType, ShaderMaterial, WebGLRenderTarget, type Camera, type Material, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';

export interface Post {
  render(): void;
  /** La imagen todavía no juntó todas sus muestras (hay que seguir dibujando con la cámara quieta). */
  refining(): boolean;
  /** Algo se movió o cambió: la acumulación empieza de nuevo. */
  reset(): void;
  /** Materiales propios del efecto (normales, GTAO, filtro, mezcla): se compilan antes de usarlo, fuera del frame. */
  warm: Material[];
  /** Destino intermedio donde el efecto dibuja la escena (los materiales tienen otra variante de programa ahí). */
  target: WebGLRenderTarget;
  setSize(w: number, h: number): void;
  dispose(): void;
}

/** Secuencia de Halton (2, 3) centrada: 16 desplazamientos de subpíxel bien repartidos. */
const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const JITTER = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5] as const);

/**
 * Dibuja la escena con un desplazamiento de subpíxel distinto en cada cuadro y promedia: bordes, alambres del cerco y
 * sombras quedan limpios cuando la cámara está quieta. A diferencia de TAARenderPass de three, suma el desplazamiento
 * al encuadre que ya tiene la cámara (el punto principal corrido por la tarjeta de precio) en lugar de pisarlo.
 */
class RefinePass extends Pass {
  index = 0;
  private acc: [WebGLRenderTarget, WebGLRenderTarget];
  private sample: WebGLRenderTarget;
  private blend = new ShaderMaterial({
    uniforms: { tAcc: { value: null }, tNew: { value: null }, w: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tAcc; uniform sampler2D tNew; uniform float w; varying vec2 vUv; void main() { gl_FragColor = mix(texture2D(tAcc, vUv), texture2D(tNew, vUv), w); }',
    depthTest: false, depthWrite: false,
  });
  private quad = new FullScreenQuad(this.blend);
  constructor(private scene: Scene, private camera: PerspectiveCamera, w: number, h: number) {
    super();
    const rt = () => new WebGLRenderTarget(w, h, { type: HalfFloatType });
    this.acc = [rt(), rt()];
    this.sample = new WebGLRenderTarget(w, h, { type: HalfFloatType, samples: 4 });
  }
  get done(): boolean { return this.index >= JITTER.length; }
  get materials(): Material[] { return [this.blend]; }
  setSize(w: number, h: number): void { for (const r of [...this.acc, this.sample]) r.setSize(w, h); this.index = 0; }
  render(renderer: WebGLRenderer, writeBuffer: WebGLRenderTarget): void {
    const cam = this.camera, v = cam.view;
    const saved = v && v.enabled ? { ...v } : null;
    const k = Math.min(this.index, JITTER.length - 1);
    // el primer cuadro sin desplazamiento (igual que la imagen en movimiento); después, la secuencia
    if (this.index > 0) {
      const pr = renderer.getPixelRatio(), [jx, jy] = JITTER[k];
      const fw = saved ? saved.fullWidth : this.sample.width / pr, fh = saved ? saved.fullHeight : this.sample.height / pr;
      const ox = (saved ? saved.offsetX : 0) + jx / pr, oy = (saved ? saved.offsetY : 0) + jy / pr;
      cam.setViewOffset(fw, fh, ox, oy, saved ? saved.width : fw, saved ? saved.height : fh);
    }
    renderer.setRenderTarget(this.sample);
    renderer.clear();
    renderer.render(this.scene, cam);
    if (saved) cam.setViewOffset(saved.fullWidth, saved.fullHeight, saved.offsetX, saved.offsetY, saved.width, saved.height);
    else if (this.index > 0) cam.clearViewOffset();
    // promedio acumulado: acc = mezcla(acc, nueva, 1 / (n + 1))
    const [src, dst] = this.acc;
    this.blend.uniforms.tAcc.value = src.texture;
    this.blend.uniforms.tNew.value = this.sample.texture;
    this.blend.uniforms.w.value = 1 / (Math.min(this.index, JITTER.length - 1) + 1);
    renderer.setRenderTarget(dst);
    this.quad.render(renderer);
    this.acc = [dst, src];
    // el resultado sigue la cadena (oclusión ambiental y salida)
    this.blend.uniforms.tAcc.value = dst.texture;
    this.blend.uniforms.tNew.value = dst.texture;
    this.blend.uniforms.w.value = 0;
    renderer.setRenderTarget(writeBuffer);
    this.quad.render(renderer);
    if (this.index < JITTER.length) this.index++;
  }
  dispose(): void { for (const r of [...this.acc, this.sample]) r.dispose(); this.blend.dispose(); this.quad.dispose(); }
}

export function createPost(renderer: WebGLRenderer, scene: Scene, camera: Camera, w: number, h: number): Post {
  const pr = renderer.getPixelRatio();
  const target = new WebGLRenderTarget(w * pr, h * pr, { type: HalfFloatType });
  const composer = new EffectComposer(renderer, target);
  const refine = new RefinePass(scene, camera as PerspectiveCamera, w * pr, h * pr);
  refine.needsSwap = true;
  composer.addPass(refine);
  const ao = new GTAOPass(scene, camera, w, h);
  ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 16 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  ao.blendIntensity = 0.85;
  // El pase de normales usa un material de reemplazo que ignora el alfa: la vegetación (planos con
  // recorte alfa) dejaría cuadrados oscuros. Se oculta solo durante ese pase (userData.noAO).
  const pass = ao as unknown as { renderOverride: (...a: unknown[]) => void };
  const original = pass.renderOverride.bind(ao);
  pass.renderOverride = (...args: unknown[]) => {
    const hidden: { visible: boolean }[] = [];
    scene.traverse((o) => { if (o.userData.noAO && o.visible) { o.visible = false; hidden.push(o); } });
    original(...args);
    for (const o of hidden) o.visible = true;
  };
  composer.addPass(ao);
  composer.addPass(new OutputPass());
  return {
    render: () => composer.render(),
    refining: () => !refine.done,
    reset: () => { refine.index = 0; },
    target: refine['sample'] as WebGLRenderTarget,
    warm: [ao.normalMaterial, ao.gtaoMaterial, ao.pdMaterial, ao.blendMaterial, ao.copyMaterial, ...refine.materials],
    setSize: (ww, hh) => { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(ww, hh); },
    dispose: () => { ao.dispose(); refine.dispose(); composer.dispose(); target.dispose(); },
  };
}
