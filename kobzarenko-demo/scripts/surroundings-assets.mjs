// Medios del entorno (public/tex y public/env). Uso: node scripts/surroundings-assets.mjs [--download]
// 1) Atlas de árboles (trees_<512|1k>.webp): sale del atlas CC0 que ya se había armado para la demo anterior del
//    repo (fibo-demo/public/models/surround_*.glb, imagen "trees"), sin recodificarlo.
// 2) Texturas del campo (rastrojo, camino de tierra, chapa del galpón, paja de los rollos): difusos CC0 de
//    Poly Haven reducidos con sharp. Con --download se bajan a .cache/polyhaven; sin él se usan los ya bajados.
// 3) Cielo del nivel low (kd_3k.jpg): reducción del JPG 6k que ya está en public/env.
// Créditos y licencias: CREDITS.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const sharp = createRequire(import.meta.url)('sharp');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cache = resolve(root, '.cache/polyhaven');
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

const out = (rel, bytes) => { writeFileSync(resolve(root, 'public', rel), bytes); console.log(rel.padEnd(24), (bytes.length / 1024).toFixed(0).padStart(6), 'KB'); };

mkdirSync(resolve(root, 'public/tex'), { recursive: true });
for (const size of ['512', '1k']) {
  const glb = resolve(root, `../fibo-demo/public/models/surround_${size}.glb`);
  if (!existsSync(glb)) { console.log(`(sin ${glb}: se conserva trees_${size}.webp)`); continue; }
  const { json, bin } = chunks(readFileSync(glb));
  const img = json.images.find((i) => i.name === 'trees');
  if (!img || img.mimeType !== 'image/webp') throw new Error(`surround_${size}.glb: no hay imagen "trees" en WebP`);
  const view = json.bufferViews[img.bufferView];
  out(`tex/trees_${size}.webp`, bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength));
}

// Difusos de Poly Haven (CC0): [id, archivo de salida, tamaños, recorte opcional (fracciones), calidad]
const TEXTURES = [
  { id: 'withered_grass', name: 'stubble', sizes: [512, 1024], q: 78 },
  { id: 'dry_mud_field_001', name: 'track', sizes: [512, 1024], q: 76 },
  { id: 'corrugated_iron_03', name: 'metal', sizes: [512], q: 74 },
  // techo de paja: se usa solo la franja pareja de abajo (sin las varas del alero)
  { id: 'reed_roof_03', name: 'straw', sizes: [512], q: 76, crop: { top: 0.36, height: 0.5 } },
];
mkdirSync(cache, { recursive: true });
for (const t of TEXTURES) {
  const src = resolve(cache, `${t.id}_diff_2k.jpg`);
  if (!existsSync(src)) {
    if (!process.argv.includes('--download')) { console.log(`(falta ${src}: corré con --download)`); continue; }
    const res = await fetch(`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/${t.id}/${t.id}_diff_2k.jpg`, { headers: { 'user-agent': 'asset-fetcher/1.0' } });
    if (!res.ok) throw new Error(`${t.id}: ${res.status}`);
    writeFileSync(src, Buffer.from(await res.arrayBuffer()));
  }
  for (const s of t.sizes) {
    let im = sharp(src);
    let w = s, h = s;
    if (t.crop) {
      const meta = await sharp(src).metadata();
      im = im.extract({ left: 0, top: Math.round(meta.height * t.crop.top), width: meta.width, height: Math.round(meta.height * t.crop.height) });
      h = s / 2;
    }
    out(`tex/${t.name}_${s === 1024 ? '1k' : s}.webp`, await im.resize(w, h, { kernel: 'lanczos3', fit: 'fill' }).webp({ quality: t.q, effort: 6 }).toBuffer());
  }
}

// Cielo del nivel low: 3072 × 1536 (el de 2k se veía con bandas al ampliarlo).
const sky = resolve(root, 'public/env/kd_6k.jpg');
if (existsSync(sky)) out('env/kd_3k.jpg', await sharp(sky).resize(3072, 1536, { kernel: 'lanczos3' }).jpeg({ quality: 80, mozjpeg: true }).toBuffer());
