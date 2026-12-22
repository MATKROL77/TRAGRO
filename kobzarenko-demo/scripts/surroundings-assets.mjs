// Atlas de árboles del horizonte (public/tex/trees_<512|1k>.webp).
// Sale del atlas CC0 que ya se había armado para la demo anterior del repo (fibo-demo/public/models/surround_*.glb,
// imagen "trees": vistas laterales y cenital de dos árboles de Poly Haven, ver CREDITS.md). Este script solo saca
// esa imagen del GLB, sin recodificarla. Uso: node scripts/surroundings-assets.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GLB_MAGIC = 0x46546c67, CHUNK_JSON = 0x4e4f534a, CHUNK_BIN = 0x004e4942;

function chunks(buf) {
  if (buf.readUInt32LE(0) !== GLB_MAGIC) throw new Error('no es un GLB');
  let off = 12, json = null, bin = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4), data = buf.subarray(off + 8, off + 8 + len);
    if (type === CHUNK_JSON) json = JSON.parse(data.toString('utf8'));
    else if (type === CHUNK_BIN) bin = data;
    off += 8 + len;
  }
  return { json, bin };
}

mkdirSync(resolve(root, 'public/tex'), { recursive: true });
for (const size of ['512', '1k']) {
  const { json, bin } = chunks(readFileSync(resolve(root, `../fibo-demo/public/models/surround_${size}.glb`)));
  const img = json.images.find((i) => i.name === 'trees');
  if (!img || img.mimeType !== 'image/webp') throw new Error(`surround_${size}.glb: no hay imagen "trees" en WebP`);
  const view = json.bufferViews[img.bufferView];
  const bytes = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
  writeFileSync(resolve(root, `public/tex/trees_${size}.webp`), bytes);
  console.log(`trees_${size}.webp`, bytes.length, 'bytes');
}
