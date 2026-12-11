/**
 * Post-proceso común del generador paramétrico y del importador CAD:
 *  - GLB crudos de Blender → dedup + prune (conserva empties y extras) + weld + meshopt (cuantizado)
 *  - máscaras (R AO · G desgaste · B tierra · A polvo, en TEXCOORD_1) y atlas de calcos → KTX2 (ETC1S) + WebP
 *  - manifest.json de la marca (contrato con el configurador: ver docs/model-spec.md)
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { encodeToKTX2 } from 'ktx2-encoder';
import sharp from 'sharp';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

export const MATERIALS = ['paint_main', 'paint_accent', 'paint_dark', 'metal_bare', 'metal_disc', 'metal_plate', 'cast_iron', 'galvanized', 'chrome', 'rubber', 'hose', 'cable', 'plastic', 'plastic_hopper', 'paint_rim', 'glass', 'decal', 'light_amber', 'light_red', 'light_lens', 'tractor_body', 'poly_white'];

export function tris(doc) {
  let total = 0;
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    for (const p of mesh.listPrimitives()) {
      const idx = p.getIndices();
      total += (idx ? idx.getCount() : p.getAttribute('POSITION').getCount()) / 3;
    }
  }
  return total;
}

/** GLB crudo → GLB final (meshopt). Devuelve { bytes, tris, materials, unknownMaterials }. */
export async function compressGlb(src, dst) {
  const doc = await io.read(src);
  const t = tris(doc);
  const mats = doc.getRoot().listMaterials().map((m) => m.getName());
  await doc.transform(dedup(), prune({ keepLeaves: true, keepExtras: true, keepAttributes: true }), weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(dst, doc);
  return { bytes: statSync(dst).size, tris: t, materials: mats, unknownMaterials: mats.filter((m) => !MATERIALS.includes(m)) };
}

const raw = (size) => async (buf) => {
  const { data, info } = await sharp(buf).resize(size, size, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8Array(data) };
};

/**
 * PNG → <dst>.ktx2 (ETC1S, mipmaps; sin invertir Y: misma orientación que las texturas de glTF) + <dst>.webp.
 * `srgb`: color (calcos); las máscaras son datos (lineal).
 */
export async function encodeTexture(png, dst, { srgb = false, size } = {}) {
  const src = readFileSync(png);
  const meta = await sharp(src).metadata();
  const s = size ?? meta.width ?? 1024;
  const ktx = await encodeToKTX2(src, { isUASTC: false, qualityLevel: 230, compressionLevel: 2, isYFlip: false, generateMipmap: true, isSetKTX2SRGBTransferFunc: srgb, imageDecoder: raw(s) });
  writeFileSync(`${dst}.ktx2`, ktx);
  await sharp(src).resize(s, s).webp({ quality: 88, alphaQuality: 95 }).toFile(`${dst}.webp`);
  return { ktx2: ktx.length, webp: statSync(`${dst}.webp`).size };
}

export function ensureDir(d) {
  if (!existsSync(d)) mkdirSync(d, { recursive: true });
}

export const join_ = join;
