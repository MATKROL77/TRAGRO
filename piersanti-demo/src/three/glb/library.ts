/**
 * Biblioteca de piezas GLB de la marca (salida de `npm run models:build -- --spec …` o del importador CAD).
 *
 * - Marca: `?brand=<id>` o la variable de entorno VITE_BRAND (por defecto "umbral"). `?glb=0` la desactiva.
 * - Carga progresiva: primero los LOD2 (livianos), después LOD0/LOD1. Si algo falla, el configurador sigue
 *   con la geometría procedural (nunca se rompe la página).
 * - Entrega piezas listas para instanciar: geometría en Float32 (se deshace la cuantización de meshopt), matriz
 *   relativa a su grupo, material del juego de la marca (con la máscara horneada en el UV1).
 */
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { create } from 'zustand';
import { glbMaterial } from './glbMaterials';
import { BOOT_BRAND, BOOT_GLB, groupsFor, manifestJson, mark, prefetch } from '../../boot/preload';

export type GlbStage = 'none' | 'lod2' | 'full';

interface LodInfo { lod: number; file: string; mask: string; bytes: number; triangles: number; aoMean?: number; transfer?: boolean }
export interface Manifest {
  version: number;
  brand: { id: string; name: string };
  textures: { decals: { file: string; cells: Record<string, number[]> } };
  groups: Record<string, { lods: LodInfo[]; modules?: { name: string; group: string; options: Record<string, unknown> }[]; deform?: TankDeform; [k: string]: unknown }>;
  models: Record<string, { name: string; anchors: Record<string, unknown> }>;
  /** grupos de cada máquina (familia del catálogo) */
  machines?: Record<string, string[]>;
}
export interface TankDeform { refWidthM: number; refHeightM: number; marginXM: number; bandYM: [number, number] }

export const BRAND = BOOT_BRAND;
export const GLB_ENABLED = BOOT_GLB;
const base = () => `${import.meta.env.BASE_URL}models/${BRAND}/`;

/**
 * Estado de la biblioteca: `stages[familia]` = qué tiene cargado esa máquina (none → lod2 → full);
 * `stage` = el de la máquina activa (compatibilidad); `manifest` = ya se sabe qué grupos tiene cada máquina.
 */
export const useGlb = create<{ stage: GlbStage; stages: Record<string, GlbStage>; family: string; manifest: boolean; failed: boolean; version: number }>(() => ({
  stage: 'none',
  stages: {},
  family: 'seeder',
  manifest: false,
  failed: false,
  version: 0,
}));
// gancho para pruebas automatizadas (etapa de carga de la biblioteca GLB)
if (typeof window !== 'undefined') {
  const sp = (window as unknown as { __sp?: Record<string, unknown> }).__sp;
  if (sp) sp.glb = useGlb;
}

let manifest: Manifest | null = null;
const scenes = new Map<string, THREE.Object3D>(); // `${group}.lod${k}` → escena
let loader: GLTFLoader | null = null;

function gltfLoader() {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  return loader;
}

export function getManifest() {
  return manifest;
}

/** ¿Está cargado el grupo en ese nivel? */
export function hasGroup(group: string, lod: number) {
  return scenes.has(`${group}.lod${lod}`);
}

/** ?lod=0|1|2: fuerza un nivel de detalle (diagnóstico y prueba de consistencia entre LODs). */
const FORCE_LOD = (() => {
  const v = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('lod') : null;
  return v === '0' || v === '1' || v === '2' ? Number(v) : null;
})();

/** Nivel de detalle a usar para un grupo según la etapa de carga (`want`: el ideal). */
export function lodFor(group: string, want: 0 | 1 | 2): number | null {
  const st = useGlb.getState();
  if (st.failed || st.stage === 'none') return null;
  if (FORCE_LOD !== null && st.stage === 'full') {
    if (hasGroup(group, FORCE_LOD)) return FORCE_LOD;
    // el grupo no tiene ese nivel (p. ej. LOD1 del bastidor): el más cercano
    for (const k of FORCE_LOD === 1 ? [0, 2] : FORCE_LOD === 0 ? [1, 2] : [1, 0]) if (hasGroup(group, k)) return k;
  }
  if (st.stage === 'full' && hasGroup(group, want)) return want;
  if (hasGroup(group, 0) && st.stage === 'full') return 0;
  return hasGroup(group, 2) ? 2 : null;
}

async function loadFile(group: string, info: LodInfo) {
  const key = `${group}.lod${info.lod}`;
  if (scenes.has(key)) return;
  // el buffer ya viene pedido desde el arranque (boot/preload): se parsea sin volver a descargar
  const buf = await prefetch(base() + info.file);
  const gltf: GLTF = await gltfLoader().parseAsync(buf, base());
  gltf.scene.updateMatrixWorld(true);
  // marcar los nodos de malla (su matriz incluye la de-cuantización de meshopt; las de los empties no)
  const json = gltf.parser.json as { nodes?: { mesh?: number }[] };
  gltf.scene.traverse((o) => {
    const a = gltf.parser.associations.get(o) as { nodes?: number } | undefined;
    if (a?.nodes !== undefined && json.nodes?.[a.nodes]?.mesh !== undefined) o.userData.__meshNode = true;
  });
  gltf.scene.userData.mask = info.mask;
  gltf.scene.userData.group = group;
  gltf.scene.userData.lod = info.lod;
  scenes.set(key, gltf.scene);
}

const idle = (fn: () => void, timeout = 1500) => ((window as unknown as { requestIdleCallback?: (f: () => void, o?: object) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 120)))(fn, { timeout });

function setStage(family: string, stage: GlbStage) {
  useGlb.setState((s) => {
    const stages = { ...s.stages, [family]: stage };
    return { stages, stage: stages[s.family] ?? 'none', version: s.version + 1 };
  });
}

/** Grupos de una máquina (vacío si la marca no la tiene en su biblioteca: se usa la geometría procedural). */
export function machineGroups(family: string): string[] {
  return manifest ? groupsFor(manifest, family) : [];
}

const lod2Pending = new Map<string, Promise<void>>();
/**
 * Carga el LOD2 de la máquina (enseguida: los buffers ya están en camino desde el arranque). El LOD0/LOD1
 * se piden con `loadFull()` una vez que el LOD2 está en pantalla.
 */
export function startGlbLoading(family = 'seeder') {
  if (!GLB_ENABLED) return;
  useGlb.setState((s) => ({ family, stage: s.stages[family] ?? 'none' }));
  if (lod2Pending.has(family)) return;
  const p = (async () => {
    try {
      manifest ??= await manifestJson<Manifest>();
      if (!useGlb.getState().manifest) useGlb.setState({ manifest: true });
      const groups = groupsFor(manifest, family);
      if (!groups.length) {
        // la marca no trae esta máquina: queda la geometría procedural (lista ya, sin etapas)
        setStage(family, 'full');
        return;
      }
      await Promise.all(groups.flatMap((g) => manifest!.groups[g].lods.filter((l) => l.lod === 2).map((l) => loadFile(g, l))));
      mark('glb-lod2-parsed');
      setStage(family, 'lod2');
    } catch (e) {
      console.warn('[glb] no se pudo cargar la biblioteca de la marca; se usa la geometría procedural', e);
      useGlb.setState({ failed: true });
    }
  })();
  lod2Pending.set(family, p);
}

const fullPending = new Set<string>();
/** LOD0/LOD1 de la máquina en tiempo ocioso (y después el tractor para Campo/Ruta). */
export function loadFull(family: string) {
  if (!GLB_ENABLED || !manifest || fullPending.has(family)) return;
  fullPending.add(family);
  idle(async () => {
    try {
      const groups = groupsFor(manifest!, family);
      await Promise.all(groups.flatMap((g) => manifest!.groups[g].lods.filter((l) => l.lod !== 2).map((l) => loadFile(g, l))));
      setStage(family, 'full');
      loadTractor();
    } catch (e) {
      console.warn('[glb] LOD0: se queda el LOD2', e);
    }
  });
}

let tractorStarted = false;
function loadTractor() {
  if (tractorStarted || !manifest?.groups.tractor) return;
  tractorStarted = true;
  idle(async () => {
    try {
      for (const lod of [2, 0]) {
        const l = manifest!.groups.tractor.lods.find((x) => x.lod === lod);
        if (l) await loadFile('tractor', l);
        useGlb.setState((s) => ({ version: s.version + 1 }));
      }
    } catch (e) {
      console.warn('[glb] tractor: se usa el procedural', e);
    }
  });
}

export { mark };

/* ------------------------------------------------------------------ piezas */

export interface GlbPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** matriz relativa a la raíz del nodo pedido */
  matrix: THREE.Matrix4;
  /** radio de rodadura si gira (eje X local de `matrix`) */
  spin?: number;
  explode?: THREE.Vector3;
  /** nombre del nodo hijo directo de la raíz (sufijo) */
  node: string;
  meshName: string;
  extras: Record<string, unknown>;
}

const floatCache = new WeakMap<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();

/** Geometría en Float32 con `m` aplicada (cacheada por geometría y matriz). */
function bakeGeometry(src: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  const key = m.elements.map((v) => v.toFixed(5)).join(',');
  let per = floatCache.get(src);
  if (!per) floatCache.set(src, (per = new Map()));
  const hit = per.get(key);
  if (hit) return hit;
  const g = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) {
    const a = attr as THREE.BufferAttribute;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (src.index) g.setIndex(new THREE.BufferAttribute(Uint32Array.from(src.index.array as ArrayLike<number>), 1));
  g.applyMatrix4(m);
  if (g.attributes.normal) (g.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
  g.computeBoundingSphere();
  g.computeBoundingBox();
  per.set(key, g);
  return g;
}

const tmpInv = new THREE.Matrix4();
const tmpM = new THREE.Matrix4();

/**
 * Piezas de un nodo raíz (`<nombre>__LOD<k>` o un nodo suelto) de un grupo.
 * Las piezas que giran (pivote con `extras.spin`) quedan con la geometría relativa a su pivote.
 */
export function getParts(group: string, lod: number, rootName: string): GlbPart[] | null {
  const scene = scenes.get(`${group}.lod${lod}`);
  if (!scene) return null;
  const root = scene.getObjectByName(rootName);
  if (!root) return null;
  const out: GlbPart[] = [];
  // raíz = malla suelta: su matriz es sólo la de-cuantización (las piezas con pivote vienen como empty + malla)
  if (root.userData.__meshNode) tmpInv.identity();
  else tmpInv.copy(root.matrixWorld).invert();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    // hijo directo de la raíz que contiene a la malla
    let top: THREE.Object3D = mesh;
    while (top.parent && top.parent !== root) top = top.parent;
    if (top === mesh && mesh === root) top = mesh;
    const ex = { ...root.userData, ...(top.userData ?? {}) } as Record<string, unknown>;
    let pivot: THREE.Object3D | null = null;
    for (let p: THREE.Object3D | null = mesh; p && p !== root.parent; p = p.parent) {
      if (typeof p.userData?.spin === 'number') {
        pivot = p;
        break;
      }
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const geo = mesh.geometry;
    const groups = Array.isArray(mesh.material) && geo.groups.length ? geo.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
    for (const gr of groups) {
      const srcMat = mats[gr.materialIndex ?? 0];
      let matrix: THREE.Matrix4;
      let bakeM: THREE.Matrix4;
      if (pivot) {
        matrix = tmpM.copy(tmpInv).multiply(pivot.matrixWorld).clone();
        bakeM = pivot.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
      } else {
        matrix = new THREE.Matrix4();
        bakeM = tmpInv.clone().multiply(mesh.matrixWorld);
      }
      const explode = (pivot?.userData.explode ?? ex.explode ?? mesh.userData.explode) as number[] | undefined;
      out.push({
        geometry: bakeGeometry(geo, bakeM),
        material: glbMaterial(srcMat?.name ?? 'paint_main', scene.userData.mask as string),
        matrix,
        spin: pivot ? (pivot.userData.spin as number) : undefined,
        explode: explode ? new THREE.Vector3().fromArray(explode) : undefined,
        node: top.name,
        meshName: mesh.name,
        extras: { ...ex, ...mesh.userData },
      });
    }
  });
  return out;
}

/** Objetos raíz de un grupo cuyo nombre empieza con `prefix` (p. ej. todos los módulos del cuerpo de siembra). */
export function listRoots(group: string, lod: number): string[] {
  const scene = scenes.get(`${group}.lod${lod}`);
  if (!scene) return [];
  const root = scene.children.length === 1 && !(scene.children[0] as THREE.Mesh).isMesh && scene.children[0].name === 'Scene' ? scene.children[0] : scene;
  return root.children.map((c) => c.name);
}

/** Malla lista para la escena (geometría compartida: NO liberarla). */
export function partMesh(p: GlbPart, castShadow = true): THREE.Mesh {
  const m = new THREE.Mesh(p.geometry, p.material);
  m.matrixAutoUpdate = true;
  p.matrix.decompose(m.position, m.quaternion, m.scale);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  m.userData.glb = true;
  return m;
}

/** Grupo con todas las piezas de un nodo raíz (p. ej. "drawbar__LOD0"). */
export function nodeGroup(group: string, lod: number, rootName: string): THREE.Group | null {
  const parts = getParts(group, lod, rootName);
  if (!parts || !parts.length) return null;
  const g = new THREE.Group();
  g.name = rootName;
  for (const p of parts) g.add(partMesh(p));
  return g;
}

/** Matriz de un nodo respecto de la escena del archivo (p. ej. posición del eje de una rueda del tractor). */
export function nodeMatrix(group: string, lod: number, name: string): THREE.Matrix4 | null {
  const o = scenes.get(`${group}.lod${lod}`)?.getObjectByName(name);
  return o ? o.matrixWorld.clone() : null;
}

/**
 * Intensidad del AO horneado de una máscara para que su oclusión media iguale a la del LOD0 del mismo grupo
 * (los LOD bajos hornean una oclusión más suave: sin esto la máquina "saltaba" de tono al cambiar de nivel).
 */
const NO_AO = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('ao') === '0';
export function aoIntensity(mask: string): number {
  if (NO_AO) return 0; // ?ao=0: diagnóstico (sin la oclusión horneada)
  for (const g of Object.values(manifest?.groups ?? {})) {
    const l = g.lods.find((x) => x.mask === mask);
    if (!l) continue;
    const l0 = g.lods.find((x) => x.lod === 0);
    // máscara heredada del LOD0 (transfer): ya tiene la oclusión del LOD0, no se recalibra
    if (!l0 || l === l0 || l.transfer || l.aoMean === undefined || l0.aoMean === undefined) return 1;
    return Math.min(1.8, Math.max(0.6, (1 - l0.aoMean) / Math.max(0.02, 1 - l.aoMean)));
  }
  return 1;
}

export const decalCells = () => manifest?.textures.decals.cells ?? {};
export const brandBase = base;
