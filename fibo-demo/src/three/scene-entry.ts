// Entrada del chunk 3D (import dinámico desde main.ts).
import type { FiboConfig, Selection } from '../config/types';
import { FiboScene, yieldTask, type SceneEvents, type ViewState } from './scene';

export type { ViewState } from './scene';
export type { FiboScene } from './scene';

/** Comprueba WebGL y devuelve el nombre del GPU ('' si no se puede leer) o null si no hay WebGL. */
function probeWebGL(): string | null {
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return gpu;
  } catch {
    return null;
  }
}

export async function mountScene(stage: HTMLElement, cfg: FiboConfig, sel: Selection, view: ViewState, events: SceneEvents): Promise<FiboScene | null> {
  const gpu = probeWebGL();
  if (gpu === null) return null;
  await yieldTask();
  const scene = new FiboScene(stage, cfg, events, view.quality, gpu);
  (window as unknown as { __fiboScene?: FiboScene }).__fiboScene = scene; // e2e: vehículo desde el primer frame
  await yieldTask();
  await scene.init(sel, view);
  return scene;
}
