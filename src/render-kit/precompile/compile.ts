/**
 * Precompilación de shaders y subida anticipada de texturas.
 *
 * three.js compila el programa de un material la primera vez que lo dibuja: eso es
 * un tirón de decenas a cientos de milisegundos. Acá se compilan por adelantado,
 * con `compileAsync` (KHR_parallel_shader_compile: no bloquea el hilo principal),
 * usando las luces y el entorno de la escena real, en sus variantes normal e
 * instanciada. Las texturas se suben a la GPU con `initTexture` antes de usarse.
 */
import * as THREE from 'three';

const tri = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0.001, 0, 0, 0, 0.001, 0]), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
  return g;
})();

type AsyncRenderer = THREE.WebGLRenderer & { compileAsync?: (s: THREE.Object3D, c: THREE.Camera, t?: THREE.Scene | null) => Promise<THREE.Object3D> };

let compileTarget: THREE.WebGLRenderTarget | null = null;

/**
 * Compila con un render target activo: el visor dibuja dentro del buffer del postprocesado
 * (espacio de color lineal), y esa es una variante de shader distinta de la de pantalla.
 */
function compileInTarget(gl: THREE.WebGLRenderer, object: THREE.Object3D, camera: THREE.Camera, targetScene: THREE.Scene | null, toScreen: boolean): Promise<unknown> {
  const r = gl as AsyncRenderer;
  if (!compileTarget) compileTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const prev = gl.getRenderTarget();
  gl.setRenderTarget(toScreen ? null : compileTarget);
  try {
    // Sin la extensión, compileAsync compila igual en el acto (y three avisa en la consola que falta):
    // se usa compile directamente.
    if (r.compileAsync && gl.extensions.has('KHR_parallel_shader_compile')) return r.compileAsync(object, camera, targetScene);
    gl.compile(object, camera, targetScene ?? undefined);
    return Promise.resolve();
  } finally {
    gl.setRenderTarget(prev);
  }
}

export interface CompileOptions {
  /** También la variante instanciada (InstancedMesh). */
  instanced?: boolean;
  /** Variante para dibujar directo en pantalla (sin postprocesado). */
  toScreen?: boolean;
}

/** Compila `materials` para `targetScene` (sus luces, entorno y sombras). */
export async function compileMaterials(gl: THREE.WebGLRenderer, camera: THREE.Camera, targetScene: THREE.Scene, materials: THREE.Material[], { instanced = true, toScreen = false }: CompileOptions = {}): Promise<number> {
  const holder = new THREE.Scene();
  const extra: THREE.InstancedMesh[] = [];
  for (const m of new Set(materials)) {
    const mesh = new THREE.Mesh(tri, m);
    mesh.castShadow = mesh.receiveShadow = true;
    holder.add(mesh);
    if (instanced) {
      const im = new THREE.InstancedMesh(tri, m, 1);
      im.castShadow = im.receiveShadow = true;
      holder.add(im);
      extra.push(im);
    }
  }
  const before = gl.info.programs?.length ?? 0;
  await compileInTarget(gl, holder, camera, targetScene, toScreen);
  extra.forEach((im) => im.dispose());
  return (gl.info.programs?.length ?? 0) - before;
}

/** Compila todos los materiales de un objeto (escena aún no visible) con las luces de `targetScene`. */
export async function compileObject(gl: THREE.WebGLRenderer, camera: THREE.Camera, targetScene: THREE.Scene, object: THREE.Object3D, { toScreen = false }: CompileOptions = {}): Promise<void> {
  const wasVisible = object.visible;
  object.visible = true;
  let p: Promise<unknown>;
  try {
    p = compileInTarget(gl, object, camera, targetScene, toScreen);
  } finally {
    object.visible = wasVisible;
  }
  await p;
}

/**
 * Dibuja `object` una vez fuera de pantalla (render target de 1×1): además de los shaders
 * principales compila los de sus mapas de sombra, que `compileAsync` no cubre.
 */
export function renderOffscreen(gl: THREE.WebGLRenderer, object: THREE.Object3D, camera: THREE.Camera): void {
  if (!compileTarget) compileTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const wasVisible = object.visible;
  const prev = gl.getRenderTarget();
  const autoUpdate = gl.shadowMap.autoUpdate;
  object.visible = true;
  gl.shadowMap.autoUpdate = true;
  gl.shadowMap.needsUpdate = true;
  try {
    gl.setRenderTarget(compileTarget);
    gl.render(object, camera);
  } finally {
    gl.setRenderTarget(prev);
    gl.shadowMap.autoUpdate = autoUpdate;
    object.visible = wasVisible;
  }
}

/** Sube a la GPU todas las texturas de los materiales de `object` (y las sueltas que se pasen). */
export function uploadTextures(gl: THREE.WebGLRenderer, object: THREE.Object3D | null, more: (THREE.Texture | null | undefined)[] = []): number {
  const set = new Set<THREE.Texture>();
  object?.traverse((o) => {
    const mats = (o as THREE.Mesh).material;
    for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      for (const v of Object.values(m as unknown as Record<string, unknown>)) if (v && (v as THREE.Texture).isTexture) set.add(v as THREE.Texture);
      const u = (m as THREE.ShaderMaterial).uniforms;
      if (u) for (const x of Object.values(u)) if (x?.value && (x.value as THREE.Texture).isTexture) set.add(x.value as THREE.Texture);
    }
  });
  for (const t of more) if (t) set.add(t);
  for (const t of set) gl.initTexture(t);
  return set.size;
}

/**
 * Cuadro de calentamiento: dibuja la escena completa una vez, fuera de pantalla, en el
 * estado que se indica (qué objetos se ven y cuáles no) y la deja como estaba. Compila
 * todo lo que ese estado necesita, incluidas las variantes de sombra.
 */
export function warmScene(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, state: [THREE.Object3D | undefined | null, boolean][]): void {
  if (!compileTarget) compileTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const items = state.filter((s): s is [THREE.Object3D, boolean] => !!s[0]);
  const saved = items.map(([o]) => o.visible);
  const prev = gl.getRenderTarget();
  const autoUpdate = gl.shadowMap.autoUpdate;
  items.forEach(([o, v]) => (o.visible = v));
  gl.shadowMap.autoUpdate = true;
  try {
    gl.setRenderTarget(compileTarget);
    gl.render(scene, camera);
  } finally {
    gl.setRenderTarget(prev);
    gl.shadowMap.autoUpdate = autoUpdate;
    items.forEach(([o], i) => (o.visible = saved[i]));
  }
}

let warmTarget: THREE.WebGLRenderTarget | null = null;
const WARM_LAYER = 31;

/**
 * Primer uso de piezas que empiezan ocultas (grano, chorro y polvo de la descarga): three sube sus
 * buffers y lee los uniformes del programa recién en el cuadro en que aparecen, y ese cuadro se
 * alargaba. Acá se dibujan una vez, solas (capa propia), en un render target de 1×1 del mismo tipo
 * que el del postprocesado, con las luces y el entorno reales: quedan listas sin que se vea nada.
 * Devuelve cuántas piezas preparó.
 */
export function warmHidden(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, root: THREE.Object3D): number {
  const objs: THREE.Object3D[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!o.visible && (m.isMesh || (o as THREE.Points).isPoints) && !m.geometry?.userData?.stub) objs.push(o);
  });
  if (objs.length) warmObjects(gl, scene, camera, objs);
  return objs.length;
}

/**
 * Dibuja solo `objs` (visibles y en una capa propia), con las luces y el entorno de `scene`, en un
 * render target de 1×1 del mismo tipo que el del postprocesado. Lo deja todo como estaba.
 */
export function warmObjects(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, objs: THREE.Object3D[]): void {
  if (!warmTarget) warmTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const saved = objs.map((o) => [o, o.visible, o.layers.mask] as const);
  const lights: [THREE.Object3D, number][] = [];
  scene.traverse((o) => {
    if ((o as THREE.Light).isLight) {
      lights.push([o, o.layers.mask]);
      o.layers.enable(WARM_LAYER);
    }
  });
  for (const o of objs) {
    o.visible = true;
    o.layers.set(WARM_LAYER);
  }
  const cam = camera.clone();
  cam.layers.set(WARM_LAYER);
  const prev = gl.getRenderTarget();
  const autoShadows = gl.shadowMap.autoUpdate;
  gl.shadowMap.autoUpdate = false;
  try {
    gl.setRenderTarget(warmTarget);
    gl.render(scene, cam);
  } finally {
    gl.setRenderTarget(prev);
    gl.shadowMap.autoUpdate = autoShadows;
    for (const [o, v, mask] of saved) {
      o.visible = v;
      o.layers.mask = mask;
    }
    for (const [o, mask] of lights) o.layers.mask = mask;
  }
}

/**
 * Primer uso de cada material (lectura de uniformes del programa y subida de sus texturas), de a
 * tramos cortos en momentos ociosos. compileAsync deja los programas compilados, pero three recién
 * lee sus uniformes y sube las texturas la primera vez que dibuja con ellos: eso caía en el cuadro
 * del primer cambio a cada tipo. `budgetMs` es el tiempo máximo de cada tramo.
 */
export async function warmMaterials(gl: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene, materials: THREE.Material[], yieldFn: () => Promise<void>, budgetMs = 6): Promise<number> {
  const holder = new THREE.Group();
  holder.name = 'calentamiento';
  const meshes: THREE.Mesh[] = [];
  for (const m of new Set(materials)) {
    const mesh = new THREE.Mesh(tri, m);
    const im = new THREE.InstancedMesh(tri, m, 1);
    for (const x of [mesh, im]) {
      x.castShadow = x.receiveShadow = true;
      x.frustumCulled = false;
      x.visible = false;
      holder.add(x);
      meshes.push(x);
    }
  }
  scene.add(holder);
  try {
    let i = 0;
    while (i < meshes.length) {
      const t0 = performance.now();
      // Uno por vez hasta agotar el presupuesto del tramo.
      while (i < meshes.length && performance.now() - t0 < budgetMs) warmObjects(gl, scene, camera, [meshes[i++]]);
      if (i < meshes.length) await yieldFn();
    }
  } finally {
    scene.remove(holder);
    for (const x of meshes) if ((x as THREE.InstancedMesh).isInstancedMesh) (x as THREE.InstancedMesh).dispose();
  }
  return meshes.length / 2;
}
