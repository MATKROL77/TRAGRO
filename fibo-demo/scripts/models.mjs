// Utilería con modelos CC0 de Poly Haven (ver CREDITS.md): descarga el glTF 1k, extrae las piezas que usa
// la escena, las apoya en y = 0 y centradas en XZ, poda, une vértices, comprime con meshopt y pasa las
// texturas a WebP (512 px para low, 1024 para medium/high). Salida: public/models/<pieza>_<512|1k>.glb.
// Las descargas quedan en .cache/models (fuera del repo). Uso: node scripts/models.mjs
import { mkdirSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, textureCompress, meshopt, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cache = join(root, '.cache/models');
const out = join(root, 'public/models');
mkdirSync(cache, { recursive: true });
mkdirSync(out, { recursive: true });

/** Piezas: id de Poly Haven → nodos que se conservan (por prefijo) → nombre de salida. */
export const PIECES = [
  // la malla trae el alfa en un mapa aparte (wire_alpha): se une al color base y el material pasa a MASK
  { id: 'modular_chainlink_fence', name: 'fence_panel', keep: ['modular_chainlink_fence_double'], alpha: { material: 'modular_chainlink_fence_wire', map: 'wire_alpha' } },
  { id: 'modular_chainlink_fence', name: 'fence_post', keep: ['modular_chainlink_fence_post'], exact: true },
  // pieza de fondo: texturas a 512 px también en medium/high (presupuesto de high)
  { id: 'concrete_road_barrier', name: 'road_barrier', keep: [''], maxSize: 512 },
  { id: 'old_tyre', name: 'tyre', keep: [''] },
  { id: 'utility_box_01', name: 'utility_box', keep: [''] },
  { id: 'security_camera_01', name: 'security_camera', keep: [''] },
  { id: 'Barrel_02', name: 'barrel', keep: [''] },
  { id: 'plastic_crate_02', name: 'crate', keep: [''] },
  { id: 'cement_bag', name: 'cement_bag', keep: [''] },
];

/**
 * Camión: "LCT 3000 '95 - Low poly model" de Daniel Zhabotinsky (CC BY 4.0, Sketchfab, vía Objaverse).
 * Se quitan la caja cerrada y sus puertas (la caja volcadora va en código), los emblemas y los textos de
 * patente; carrocería blanca; escala 0,0233 (cabina ≈ 2,05 m de alto y 1,98 de ancho, rueda ≈ 0,70 m);
 * frente hacia +Z.
 */
const TRUCK = {
  name: 'truck',
  url: 'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-119/663a0953c038434a918cb85725c88ffa.glb',
  file: 'lct3000/lct.glb',
  remove: ['Cargo_box_Frame', 'Cargo_box_bodycolor', 'Cargobox_inner', 'Cargodoor_', 'Badge_', 'Numberplate_front_Numberplates', 'Numberplate_rear_Numberplates'],
  scale: 0.0233,
};

async function download(id) {
  const dir = join(cache, id);
  const file = join(dir, `${id}_1k.gltf`);
  if (existsSync(file)) return file;
  mkdirSync(dir, { recursive: true });
  const files = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json();
  const g = files.gltf['1k'].gltf;
  const get = async (url, path) => {
    mkdirSync(dirname(path), { recursive: true });
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  };
  await get(g.url, file);
  for (const [rel, v] of Object.entries(g.include ?? {})) await get(v.url, join(dir, rel));
  return file;
}

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const report = [];
for (const p of PIECES) {
  const src = await download(p.id);
  for (const [suffix, size] of [['512', 512], ['1k', 1024]]) {
    const doc = await io.read(src);
    const r = doc.getRoot();
    // conservar solo los nodos con malla de la pieza
    for (const n of r.listNodes()) {
      const name = n.getName();
      const keep = p.keep.some((k) => (p.exact ? name === k : name.startsWith(k)));
      if (n.getMesh() && !keep) n.setMesh(null);
    }
    await doc.transform(prune());
    if (p.alpha) {
      const files = await (await fetch(`https://api.polyhaven.com/files/${p.id}`)).json();
      const entry = files[p.alpha.map]['1k'];
      const fmt = entry.png ? 'png' : 'jpg';
      const alphaFile = join(cache, p.id, `${p.alpha.map}_1k.${fmt}`);
      if (!existsSync(alphaFile)) writeFileSync(alphaFile, Buffer.from(await (await fetch(entry[fmt].url)).arrayBuffer()));
      for (const m of r.listMaterials()) {
        if (m.getName() !== p.alpha.material) continue;
        const tex = m.getBaseColorTexture();
        const rgb = sharp(Buffer.from(tex.getImage()));
        const meta = await rgb.metadata();
        const a = await sharp(alphaFile).resize(meta.width, meta.height).greyscale().toColourspace('b-w').raw().toBuffer();
        const rgba = await rgb.joinChannel(a, { raw: { width: meta.width, height: meta.height, channels: 1 } }).png().toBuffer(); // (removeAlpha se aplicaría después y quitaría el canal)
        tex.setImage(new Uint8Array(rgba)).setMimeType('image/png');
        m.setAlphaMode('MASK').setAlphaCutoff(0.5);
      }
    }
    // apoyar en y = 0 y centrar en XZ (traslada las raíces de la escena)
    const scene = r.listScenes()[0];
    const b = getBounds(scene);
    const off = [-(b.min[0] + b.max[0]) / 2, -b.min[1], -(b.min[2] + b.max[2]) / 2];
    for (const n of scene.listChildren()) {
      const t = n.getTranslation();
      n.setTranslation([t[0] + off[0], t[1] + off[1], t[2] + off[2]]);
    }
    await doc.transform(
      dedup(),
      weld(),
      textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [Math.min(size, p.maxSize ?? size), Math.min(size, p.maxSize ?? size)], quality: 80 }),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
      prune(),
    );
    doc.createExtension(EXTMeshoptCompression).setRequired(true);
    const glb = await io.writeBinary(doc);
    const file = join(out, `${p.name}_${suffix}.glb`);
    writeFileSync(file, glb);
    const nb = getBounds(scene);
    report.push({ file: `${p.name}_${suffix}.glb`, kb: Math.round(glb.byteLength / 1024), size: nb.max.map((v, i) => +(v - nb.min[i]).toFixed(2)) });
  }
}
{
  const src = join(cache, TRUCK.file);
  if (!existsSync(src)) { mkdirSync(dirname(src), { recursive: true }); writeFileSync(src, Buffer.from(await (await fetch(TRUCK.url)).arrayBuffer())); }
  for (const [suffix, size] of [['512', 512], ['1k', 1024]]) {
    const doc = await io.read(src);
    const r = doc.getRoot();
    for (const n of r.listNodes()) if (n.getMesh() && TRUCK.remove.some((k) => n.getName().startsWith(k))) n.setMesh(null);
    for (const m of r.listMaterials()) {
      if (m.getName() === 'bodycolor') m.setBaseColorFactor([0.9, 0.9, 0.88, 1]).setRoughnessFactor(0.35).setMetallicFactor(0.1);
      if (m.getName() === 'UCB_GLASS_CLEAN') m.setBaseColorFactor([0.12, 0.15, 0.16, 0.55]).setRoughnessFactor(0.05);
    }
    await doc.transform(prune());
    // escala, frente a +Z (el original mira a +X) y apoyado en y = 0, centrado en XZ
    const scene = r.listScenes()[0];
    const wrap = doc.createNode('truck');
    for (const c of scene.listChildren()) { scene.removeChild(c); wrap.addChild(c); }
    scene.addChild(wrap);
    wrap.setScale([TRUCK.scale, TRUCK.scale, TRUCK.scale]).setRotation([0, -Math.SQRT1_2, 0, Math.SQRT1_2]);
    const b = getBounds(scene);
    wrap.setTranslation([-(b.min[0] + b.max[0]) / 2, -b.min[1], -(b.min[2] + b.max[2]) / 2]);
    await doc.transform(
      dedup(), weld(),
      textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size / 2, size / 2], quality: 78 }),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' }), prune(),
    );
    doc.createExtension(EXTMeshoptCompression).setRequired(true);
    const glb = await io.writeBinary(doc);
    writeFileSync(join(out, `${TRUCK.name}_${suffix}.glb`), glb);
    const nb = getBounds(scene);
    report.push({ file: `${TRUCK.name}_${suffix}.glb`, kb: Math.round(glb.byteLength / 1024), size: nb.max.map((v, i) => +(v - nb.min[i]).toFixed(2)) });
  }
}
writeFileSync(join(out, 'index.json'), JSON.stringify(Object.fromEntries(report.filter((x) => x.file.endsWith('_1k.glb')).map((x) => [x.file.replace('_1k.glb', ''), x.size])), null, 1) + '\n');
console.table(report);
void readFileSync;
