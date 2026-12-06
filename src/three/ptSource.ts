/**
 * Lo que traza el path tracer en el estudio: el semi (y el tractor si está a la vista), las luces
 * y el entorno del estudio, y el rotulado como calco (en la pintura se proyecta por shader, que el
 * path tracer no ejecuta). El piso y el fondo quedan del cuadro rasterizado (el path tracer tiene
 * fondo transparente): piso limpio, con su sombra y la de contacto, y el equipo trazado encima.
 */
import * as THREE from 'three';
import type { PTSource } from '@/render-kit/refine/pathTraceRefiner';
import { useStore } from '@/state/store';
import { currentModel } from './TrailerObject';
import { currentTractor } from './Tractor';
import { materialLibrary } from './materialsLib';

/** Calcos con el logo y el texto del cliente sobre los laterales (mismo lugar que la proyección). */
function liveryDecals(): THREE.Object3D[] {
  const model = currentModel.value;
  const lib = materialLibrary();
  const u = lib.livery;
  if (!model || u.uLivOn.value < 0.5 || !u.uLivMap.value) return [];
  const canvas = (u.uLivMap.value as THREE.Texture).image as HTMLCanvasElement;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.35, metalness: 0, alphaTest: 0.02 });
  const [cx, cy, w, h] = model.livery.side;
  const sprung = model.root.getObjectByName('sprung') ?? model.root;
  const z = model.layout.W / 2 + 0.012;
  const out: THREE.Object3D[] = [];
  for (const side of [1, -1]) {
    const g = new THREE.PlaneGeometry(w, h);
    if (side < 0) g.rotateY(Math.PI);
    g.translate(cx, cy, side * z);
    const m = new THREE.Mesh(g, mat);
    sprung.updateWorldMatrix(true, false);
    m.matrixAutoUpdate = false;
    m.matrix.copy(sprung.matrixWorld);
    m.matrixWorld.copy(sprung.matrixWorld);
    const holder = new THREE.Group();
    holder.add(m);
    out.push(holder);
  }
  return out;
}

export function studioPTSource(scene: THREE.Scene): PTSource | null {
  const model = currentModel.value;
  if (!model) return null;
  const roots: THREE.Object3D[] = [model.root];
  const tr = currentTractor.value;
  if (tr && tr.root.visible && useStore.getState().ui.tractor) roots.push(tr.root);
  const lights: THREE.Light[] = [];
  scene.getObjectByName('studio')?.traverse((o) => {
    if ((o as THREE.DirectionalLight).isDirectionalLight) lights.push(o as THREE.Light);
  });
  return { roots, lights, environment: scene.environment, environmentIntensity: scene.environmentIntensity, environmentRotation: scene.environmentRotation.clone(), extra: [...liveryDecals()] };
}

/** Firma de la escena (si cambia, se vuelve a armar la BVH) y de los materiales (alcanza con actualizarlos). */
export function studioPTSignature(): string {
  const s = useStore.getState();
  return JSON.stringify([currentModel.value?.key, s.modelVersion, s.anim, s.ui.tractor, s.config.tipo, s.config.logo, s.config.texto]);
}

export function studioPTMaterialSignature(): string {
  const s = useStore.getState();
  // La impresión de los barreros llega después de armar el modelo (se compone aparte): su textura
  // también cuenta, para que el path tracer no se quede con la transparente del principio.
  const flap = (materialLibrary().mats.flapPrint as THREE.MeshStandardMaterial).map?.uuid ?? '';
  return JSON.stringify([s.config.colores, s.config.sel.lona, s.config.sel.llantas, s.config.sel.carga, s.ui.luces, s.config.sel.faldones === true ? flap : '']);
}
