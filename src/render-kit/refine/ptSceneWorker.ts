/// <reference lib="webworker" />
/**
 * Worker del path tracer: arma toda la escena fuera del hilo principal.
 *
 * Recibe las geometrías (una vez cada una), las mallas (geometría + matriz + material) y al
 * pedido de "armar" hace lo mismo que three-gpu-pathtracer haría en el hilo principal:
 *   1. fusiona todo en una sola geometría estática (con tangentes y atributos por defecto);
 *   2. genera la BVH (SAH, una hoja por triángulo, indirecta);
 *   3. empaqueta BVH, posiciones, índices, atributos e índices de material en las texturas que lee
 *      el shader (mismo código de la biblioteca).
 * Devuelve los datos de esas texturas (transferidos, sin copia) y el orden de los materiales. En el
 * hilo principal solo queda asignarlas y subirlas a la GPU.
 */
import { BufferAttribute, BufferGeometry, DataTexture, DataUtils, FloatType, Group, HalfFloatType, LinearFilter, Matrix4, Mesh, MeshStandardMaterial, RGBAFormat, type Texture } from 'three';
import { MeshBVHUniformStruct, UIntVertexAttributeTexture } from 'three-mesh-bvh';
import { PathTracingSceneGenerator } from 'three-gpu-pathtracer/src/core/PathTracingSceneGenerator.js';
import { AttributesTextureArray } from 'three-gpu-pathtracer/src/uniforms/AttributesTextureArray.js';
import { EquirectHdrInfoUniform } from 'three-gpu-pathtracer/src/uniforms/EquirectHdrInfoUniform.js';

export interface PTAttr {
  array: Float32Array | Uint16Array | Uint32Array | Uint8Array | Int16Array | Int8Array;
  itemSize: number;
  normalized: boolean;
}
export type PTWorkerIn =
  | { type: 'reset' }
  | { type: 'geo'; id: number; attrs: Record<string, PTAttr>; index: PTAttr | null; groups: { start: number; count: number; materialIndex: number }[] }
  | { type: 'mesh'; list: { geo: number; matrix: number[]; mat: number | number[] }[] }
  | { type: 'build'; token: number; materials: number }
  /** Entorno equirectangular (RGBA float): mapa en media precisión y tablas de muestreo por importancia. */
  | { type: 'env'; token: number; data: Float32Array | Uint16Array; width: number; height: number };

export interface PTTexData {
  data: ArrayBufferView;
  width: number;
  height: number;
  depth?: number;
  format: number;
  type: number;
  internalFormat: string | null;
}
export interface PTEnvOut {
  type: 'env';
  token: number;
  map: Uint16Array;
  width: number;
  height: number;
  marginal: { data: Uint16Array; width: number; height: number };
  conditional: { data: Uint16Array; width: number; height: number };
  totalSum: number;
}
export interface PTWorkerOut {
  type: 'done' | 'error';
  token: number;
  error?: string;
  /** Orden de los materiales en la escena armada (índices de la lista enviada). */
  order?: number[];
  tex?: { bvhPosition: PTTexData; bvhIndex: PTTexData; bvhBounds: PTTexData; bvhContents: PTTexData; attributes: PTTexData; materialIndex: PTTexData };
  triangles?: number;
  ms?: number;
}

const geos = new Map<number, BufferGeometry>();
let meshes: { geo: number; matrix: number[]; mat: number | number[] }[] = [];

function attr(a: PTAttr): BufferAttribute {
  return new BufferAttribute(a.array, a.itemSize, a.normalized);
}

function pack(t: Texture): PTTexData {
  const img = t.image as { data: ArrayBufferView; width: number; height: number; depth?: number };
  return { data: img.data, width: img.width, height: img.height, depth: img.depth, format: t.format as number, type: t.type as number, internalFormat: (t as unknown as { internalFormat: string | null }).internalFormat ?? null };
}

self.onmessage = (e: MessageEvent<PTWorkerIn>) => {
  const m = e.data;
  if (m.type === 'reset') {
    geos.clear();
    meshes = [];
  } else if (m.type === 'geo') {
    const g = new BufferGeometry();
    for (const [name, a] of Object.entries(m.attrs)) g.setAttribute(name, attr(a));
    if (m.index) g.setIndex(attr(m.index));
    for (const gr of m.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
    geos.set(m.id, g);
  } else if (m.type === 'mesh') {
    meshes.push(...m.list);
  } else if (m.type === 'env') {
    // Mismo cálculo que hace la biblioteca en el hilo principal (EquirectHdrInfoUniform.updateFrom).
    // Llega en media precisión (se usa tal cual) o en float (se convierte acá, fuera del hilo principal).
    let half: Uint16Array<ArrayBuffer>;
    if (m.data instanceof Uint16Array) half = m.data as Uint16Array<ArrayBuffer>;
    else {
      half = new Uint16Array(m.data.length);
      for (let i = 0; i < m.data.length; i++) half[i] = DataUtils.toHalfFloat(m.data[i]);
    }
    const tex = new DataTexture(half, m.width, m.height, RGBAFormat, HalfFloatType);
    tex.minFilter = LinearFilter;
    tex.magFilter = LinearFilter;
    const info = new EquirectHdrInfoUniform();
    info.updateFrom(tex);
    const img = (t: Texture) => t.image as { data: Uint16Array; width: number; height: number };
    const out: PTEnvOut = { type: 'env', token: m.token, map: img(info.map).data, width: m.width, height: m.height, marginal: img(info.marginalWeights), conditional: img(info.conditionalWeights), totalSum: info.totalSum };
    (self as unknown as Worker).postMessage(out, [out.map.buffer as ArrayBuffer, out.marginal.data.buffer as ArrayBuffer, out.conditional.data.buffer as ArrayBuffer]);
    void FloatType;
  } else if (m.type === 'build') {
    const t0 = performance.now();
    try {
      // Materiales de reemplazo: solo importan su identidad y su orden.
      const mats = Array.from({ length: m.materials }, (_, i) => {
        const mat = new MeshStandardMaterial();
        mat.userData.idx = i;
        return mat;
      });
      const root = new Group();
      for (const it of meshes) {
        const g = geos.get(it.geo);
        if (!g) continue;
        const mesh = new Mesh(g, Array.isArray(it.mat) ? it.mat.map((i) => mats[i]) : mats[it.mat]);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(new Matrix4().fromArray(it.matrix));
        root.add(mesh);
      }
      root.updateMatrixWorld(true);
      const gen = new PathTracingSceneGenerator(root);
      const result = gen.generate();
      const g = result.geometry as BufferGeometry;
      const bvh = new MeshBVHUniformStruct() as MeshBVHUniformStruct & { position: Texture; index: Texture; bvhBounds: Texture; bvhContents: Texture };
      bvh.updateFrom(result.bvh);
      const attrs = new AttributesTextureArray();
      attrs.updateFrom(g.attributes.normal, g.attributes.tangent, g.attributes.uv, g.attributes.color);
      const mi = new UIntVertexAttributeTexture();
      mi.updateFrom(g.attributes.materialIndex as BufferAttribute);
      const tex = { bvhPosition: pack(bvh.position), bvhIndex: pack(bvh.index), bvhBounds: pack(bvh.bvhBounds), bvhContents: pack(bvh.bvhContents), attributes: pack(attrs), materialIndex: pack(mi) };
      const order = (result.materials as MeshStandardMaterial[]).map((x) => x.userData.idx as number);
      const transfer = Object.values(tex).map((t) => (t.data as ArrayBufferView).buffer as ArrayBuffer);
      const out: PTWorkerOut = { type: 'done', token: m.token, order, tex, triangles: (g.index ? g.index.count : g.attributes.position.count) / 3, ms: performance.now() - t0 };
      (self as unknown as Worker).postMessage(out, [...new Set(transfer)]);
    } catch (err) {
      const out: PTWorkerOut = { type: 'error', token: m.token, error: String(err) };
      (self as unknown as Worker).postMessage(out);
    }
    // La próxima escena se manda entera de nuevo.
    geos.clear();
    meshes = [];
  }
};
