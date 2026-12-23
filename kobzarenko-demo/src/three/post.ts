// Oclusión ambiental (GTAO) para el tier high. Chunk diferido: solo se carga en ese tier.
// Se dibuja on demand, igual que el resto de la escena.
import { DepthTexture, HalfFloatType, WebGLRenderTarget, type Camera, type Scene, type ShaderMaterial, type WebGLRenderer } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';

export interface Post {
  render(): void;
  setSize(w: number, h: number): void;
  dispose(): void;
}

export function createPost(renderer: WebGLRenderer, scene: Scene, camera: Camera, w: number, h: number): Post {
  const pr = renderer.getPixelRatio();
  // La profundidad del pase principal queda en una textura: la oclusión la lee de ahí y reconstruye las normales,
  // sin volver a dibujar la escena (antes: un pase extra de normales, unas 50 draw calls más por frame).
  const depth = new DepthTexture(w * pr, h * pr);
  const target = new WebGLRenderTarget(w * pr, h * pr, { type: HalfFloatType, samples: 4, depthTexture: depth });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, w, h);
  ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 16 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  ao.blendIntensity = 0.85;
  const pass = ao as unknown as {
    _renderGBuffer: boolean;
    normalRenderTarget: WebGLRenderTarget;
    gtaoMaterial: ShaderMaterial; pdMaterial: ShaderMaterial;
    render: (r: WebGLRenderer, write: WebGLRenderTarget, read: WebGLRenderTarget, ...rest: unknown[]) => void;
  };
  pass._renderGBuffer = false;
  for (const m of [pass.gtaoMaterial, pass.pdMaterial]) {
    m.defines.NORMAL_VECTOR_TYPE = 0;
    m.defines.DEPTH_SWIZZLING = 'x';
    m.uniforms.tNormal.value = null;
    m.needsUpdate = true;
  }
  // el pase principal alterna entre los dos buffers del compositor: se lee la profundidad del que tocó
  const original = pass.render.bind(ao);
  pass.render = (r, write, read, ...rest) => {
    pass.gtaoMaterial.uniforms.tDepth.value = read.depthTexture;
    pass.pdMaterial.uniforms.tDepth.value = read.depthTexture;
    original(r, write, read, ...rest);
  };
  // el buffer de normales propio del pase ya no se usa
  pass.normalRenderTarget.setSize(1, 1);
  composer.addPass(ao);
  composer.addPass(new OutputPass());
  return {
    render: () => composer.render(),
    setSize: (ww, hh) => { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(ww, hh); pass.normalRenderTarget.setSize(1, 1); },
    dispose: () => { ao.dispose(); composer.dispose(); target.dispose(); depth.dispose(); },
  };
}
