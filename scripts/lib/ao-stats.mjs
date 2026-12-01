/**
 * Oclusión media de cada LOD (canal R de la máscara horneada), ponderada por el área de los triángulos.
 * Los LOD bajos tienen menos geometría y su oclusión horneada sale más suave (más clara): el configurador usa
 * `aoMean` para igualar la intensidad del AO al LOD0 (mismos colores al cambiar de nivel de detalle).
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

let io = null;
async function reader() {
  if (io) return io;
  await MeshoptDecoder.ready;
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  return io;
}

/** AO medio (0–1, 1 = sin oclusión) de un GLB crudo con su máscara PNG. */
export async function aoMean(glbPath, maskPng) {
  const doc = await (await reader()).read(glbPath);
  const { data, info } = await sharp(maskPng).raw().toBuffer({ resolveWithObject: true });
  let acc = 0;
  let area = 0;
  const p = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const t = [[0, 0], [0, 0], [0, 0]];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      const uv = prim.getAttribute('TEXCOORD_1');
      const idx = prim.getIndices();
      if (!pos || !uv) continue;
      const n = idx ? idx.getCount() : pos.getCount();
      for (let i = 0; i + 2 < n; i += 3) {
        for (let k = 0; k < 3; k++) {
          const v = idx ? idx.getScalar(i + k) : i + k;
          pos.getElement(v, p[k]);
          uv.getElement(v, t[k]);
        }
        const ax = p[1][0] - p[0][0], ay = p[1][1] - p[0][1], az = p[1][2] - p[0][2];
        const bx = p[2][0] - p[0][0], by = p[2][1] - p[0][1], bz = p[2][2] - p[0][2];
        const a = 0.5 * Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
        if (!(a > 0)) continue;
        const u = (t[0][0] + t[1][0] + t[2][0]) / 3;
        const w = (t[0][1] + t[1][1] + t[2][1]) / 3;
        const x = Math.min(info.width - 1, Math.max(0, Math.floor(u * info.width)));
        const y = Math.min(info.height - 1, Math.max(0, Math.floor(w * info.height)));
        acc += (data[(y * info.width + x) * info.channels] / 255) * a;
        area += a;
      }
    }
  }
  return area > 0 ? acc / area : 1;
}

/** Agrega `aoMean` a cada LOD de los grupos del manifest (desde los GLB y máscaras crudos del generador). */
export async function addAoStats(RAW, OUT, only = null) {
  const mp = join(OUT, 'manifest.json');
  const man = JSON.parse(readFileSync(mp, 'utf8'));
  for (const [g, info] of Object.entries(man.groups)) {
    if (only && !only.includes(g)) continue;
    for (const l of info.lods) {
      const glb = join(RAW, `${g}.lod${l.lod}.glb`);
      const png = join(RAW, `${g}.lod${l.lod}.mask.png`);
      if (!existsSync(glb) || !existsSync(png)) continue;
      l.aoMean = +(await aoMean(glb, png)).toFixed(4);
    }
    console.log(`  AO medio ${g}: ${info.lods.map((l) => `LOD${l.lod} ${l.aoMean ?? '–'}`).join(' · ')}`);
  }
  writeFileSync(mp, JSON.stringify(man, null, 1));
}
