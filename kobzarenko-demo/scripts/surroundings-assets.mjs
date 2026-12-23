// Medios del entorno (public/tex y public/env). Uso: node scripts/surroundings-assets.mjs [--download]
// 1) Atlas de árboles (trees_<512|1k>.webp): sale del atlas CC0 que ya se había armado para la demo anterior del
//    repo (fibo-demo/public/models/surround_*.glb, imagen "trees"), sin recodificarlo.
// 2) Texturas del campo (rastrojo, camino de tierra, chapa del galpón, paja de los rollos): difusos CC0 de
//    Poly Haven reducidos con sharp. Con --download se bajan a .cache/polyhaven; sin él se usan los ya bajados.
// 3) Cielo (sky_<4k|6k|8k>.jpg): la franja de arriba (del cenit a 5° bajo el horizonte) del JPG 8k de Poly Haven
//    "Kloofendal 48d Partly Cloudy" (CC0), a 4096, 6144 y 8192 px de ancho, sin submuestreo de color. Con --download
//    se baja a .cache/polyhaven-sky. Lo de abajo del horizonte lo tapa el campo 3D (ver SKY_BAND en env-assets.ts).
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

// Cielo: franja de arriba de la panorámica 8192 × 4096 (2171 filas = SKY_BAND de env-assets.ts).
const skyDir = resolve(root, '.cache/polyhaven-sky'), sky = resolve(skyDir, 'kloofendal_48d_partly_cloudy.jpg'), SKY_ROWS = 2171;
if (!existsSync(sky) && process.argv.includes('--download')) {
  mkdirSync(skyDir, { recursive: true });
  const res = await fetch('https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/kloofendal_48d_partly_cloudy.jpg', { headers: { 'user-agent': 'asset-fetcher/1.0' } });
  if (!res.ok) throw new Error(`cielo: ${res.status}`);
  writeFileSync(sky, Buffer.from(await res.arrayBuffer()));
}
if (existsSync(sky)) {
  mkdirSync(resolve(root, 'public/env'), { recursive: true });
  const band = await sharp(sky, { limitInputPixels: false }).extract({ left: 0, top: 0, width: 8192, height: SKY_ROWS }).toBuffer();
  // [archivo, ancho, calidad, desenfoque]: a tamaño completo se suaviza apenas el bloque de 8 px del original
  for (const [name, w, q, blur] of [['sky_4k', 4096, 86, 0], ['sky_6k', 6144, 86, 0], ['sky_8k', 8192, 84, 0.6]]) {
    let im = sharp(band, { limitInputPixels: false });
    if (blur) im = im.blur(blur);
    if (w !== 8192) im = im.resize(w, Math.round((SKY_ROWS * w) / 8192), { kernel: 'lanczos3', fit: 'fill' });
    out(`env/${name}.jpg`, await im.jpeg({ quality: q, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer());
  }
} else console.log(`(falta ${sky}: corré con --download)`);
