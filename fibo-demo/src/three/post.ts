// Oclusión ambiental (GTAO) para el tier high. Chunk diferido: solo se carga en ese tier.
// Se dibuja on demand, igual que el resto de la escena.
import { HalfFloatType, WebGLRenderTarget, type Camera, type Material, type Scene, type WebGLRenderer } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';

export interface Post {
  render(): void;
  /** Materiales propios del efecto (normales, GTAO, filtro, mezcla): se compilan antes de usarlo, fuera del frame. */
  warm: Material[];
  /** Destino intermedio donde el efecto dibuja la escena (los materiales tienen otra variante de programa ahí). */
  target: WebGLRenderTarget;
  setSize(w: number, h: number): void;
  dispose(): void;
}

export function createPost(renderer: WebGLRenderer, scene: Scene, camera: Camera, w: number, h: number): Post {
  const pr = renderer.getPixelRatio();
  const target = new WebGLRenderTarget(w * pr, h * pr, { type: HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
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
    target: composer.renderTarget1,
    warm: [ao.normalMaterial, ao.gtaoMaterial, ao.pdMaterial, ao.blendMaterial, ao.copyMaterial],
    setSize: (ww, hh) => { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(ww, hh); },
    dispose: () => { ao.dispose(); composer.dispose(); target.dispose(); },
  };
}
