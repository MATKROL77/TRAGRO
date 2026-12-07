// Medios del entorno (polígono industrial alrededor del predio), todo CC0 de Poly Haven (ver CREDITS.md):
//  - tarjetas de árboles: vistas ortográficas (2 laterales + cenital) de "jacaranda_tree" e "island_tree_02",
//    renderizadas con three en Chromium sin cabeza (los modelos originales tienen millones de triángulos);
//  - texturas: chapa trapezoidal (color en gris neutro + normal), pasto de cerca (matiz corrido al verde) y vereda de hormigón.
// Todo va dentro de un GLB por tier (public/models/surround_<512|1k>.glb): la escena lo recibe con el resto
// de la utilería (loadModels) y solo usa sus materiales. Descargas en .cache/surroundings (fuera del repo).
// Uso: node scripts/surroundings-assets.mjs
import http from 'node:http';
import { mkdirSync, existsSync, writeFileSync, statSync, createReadStream } from 'node:fs';
import { join, dirname, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cache = join(root, '.cache/surroundings');
const out = join(root, 'public/models');
mkdirSync(cache, { recursive: true });

const get = async (url, path) => {
  if (existsSync(path)) return path;
  mkdirSync(dirname(path), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  return path;
};
const filesOf = async (id) => (await fetch(`https://api.polyhaven.com/files/${id}`)).json();

/** Mapa 1k de una textura de Poly Haven. */
async function texMap(id, map) {
  const f = await filesOf(id);
  const key = Object.keys(f).find((k) => k.toLowerCase() === map.toLowerCase());
  const e = f[key]['1k'];
  const fmt = e.jpg ? 'jpg' : 'png';
  return get(e[fmt].url, join(cache, id, `${map}.${fmt}`));
}
/** glTF 1k de un modelo de Poly Haven (con su .bin y texturas). */
async function model(id) {
  const g = (await filesOf(id)).gltf['1k'].gltf;
  const file = await get(g.url, join(cache, id, `${id}_1k.gltf`));
  for (const [rel, v] of Object.entries(g.include ?? {})) await get(v.url, join(cache, id, rel));
  return file;
}

/** Vistas del árbol (PNG RGBA, CELL px): 0°, 90° y cenital, con el pie del tronco centrado abajo. */
async function renderTree(id, CELL) {
  await model(id);
  const three = join(root, 'node_modules/three');
  const SS = 2;
  const html = `<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><body><script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const S = ${CELL * SS};
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setSize(S, S); r.setPixelRatio(1);
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xe6ecff, 0x6a6448, 3.4));
const sun = new THREE.DirectionalLight(0xfff2dd, 3.2); scene.add(sun);
const g = (await new GLTFLoader().loadAsync('/dl/${id}/${id}_1k.gltf')).scene;
g.traverse((o) => { if (o.isMesh) o.material = new THREE.MeshLambertMaterial({ map: o.material.map, side: THREE.DoubleSide }); });
scene.add(g);
const box = new THREE.Box3().setFromObject(g);
const size = box.getSize(new THREE.Vector3());
// el pie del tronco: centro de los vértices más bajos
let sx = 0, sz = 0, n = 0; const v = new THREE.Vector3();
g.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 7) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y < box.min.y + size.y * 0.04) { sx += v.x; sz += v.z; n++; } } });
const cx = sx / n, cz = sz / n;
const half = Math.max(box.max.x - cx, cx - box.min.x, box.max.z - cz, cz - box.min.z, size.y / 2) * 1.02;
window.info = { half, height: size.y };
window.shot = (view) => {
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 500);
  if (view === 'top') { cam.position.set(cx, box.max.y + 50, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, cz); sun.position.set(0.3, 1, 0.2); }
  else { const a = view * Math.PI / 180; cam.position.set(cx + Math.sin(a) * 100, box.min.y + half, cz + Math.cos(a) * 100); cam.lookAt(cx, box.min.y + half, cz); sun.position.set(Math.sin(a + 0.7), 1.1, Math.cos(a + 0.7)); }
  r.setClearColor(0x000000, 0); r.render(scene, cam);
  return r.domElement.toDataURL('image/png');
};
window.done = true;
</script>`;
  const mime = { '.js': 'text/javascript', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.jpg': 'image/jpeg', '.png': 'image/png' };
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    if (u === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(html); return; }
    const f = u.startsWith('/three/') ? join(three, u.slice(7)) : u.startsWith('/dl/') ? join(cache, u.slice(4)) : null;
    if (!f || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': mime[extname(f)] ?? 'application/octet-stream' });
    createReadStream(f).pipe(res);
  }).listen(0);
  const { chromium } = require('playwright');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage();
    p.on('pageerror', (e) => console.log('[render]', e.message));
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction('window.done', null, { timeout: 900000 });
    const info = await p.evaluate('window.info');
    const views = [];
    for (const v of [0, 90, 'top']) {
      const url = await p.evaluate((vv) => window.shot(vv), v);
      views.push(await sharp(Buffer.from(url.split(',')[1], 'base64')).resize(CELL, CELL, { kernel: 'lanczos3' }).png().toBuffer());
    }
    return { info, views };
  } finally { await b.close(); srv.close(); }
}

/** Corre el color de las hojas hacia los píxeles transparentes vecinos (sin halo oscuro en los mipmaps). */
async function bleed(png, passes = 6) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const filled = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) filled[i] = data[i * 4 + 3] > 24 ? 1 : 0;
  for (let p = 0; p < passes; p++) {
    const next = filled.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (filled[i]) continue;
      let r = 0, g = 0, b = 0, n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = yy * w + xx;
        if (filled[j]) { r += data[j * 4]; g += data[j * 4 + 1]; b += data[j * 4 + 2]; n++; }
      }
      if (n) { data[i * 4] = r / n; data[i * 4 + 1] = g / n; data[i * 4 + 2] = b / n; next[i] = 1; }
    }
    filled.set(next);
  }
  // fondo restante: verde medio del follaje
  for (let i = 0; i < w * h; i++) if (!filled[i]) { data[i * 4] = 62; data[i * 4 + 1] = 74; data[i * 4 + 2] = 38; }
  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

/**
 * Autos estacionados: modelos low-poly CC BY 4.0 de Sketchfab (vía Objaverse), sin marcas ni patentes legibles.
 * Se aplanan a una sola malla sin texturas: el color de cada material pasa a color por vértice y el de la
 * carrocería (el material de mayor superficie) queda blanco para teñirlo por instancia en la escena.
 * Largo a lo largo de Z, apoyados en y = 0 y centrados.
 */
const CARS = [
  { name: 'car_a', uid: '9540ab3579ef46c5a81128f64f07f058', dir: '000-000', length: 4.45 },
  { name: 'car_b', uid: 'b7e6963f9fa144cc84c3a10f93933f86', dir: '000-000', length: 3.75 },
];
async function carGeometry(c) {
  const file = await get(`https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/${c.dir}/${c.uid}.glb`, join(cache, 'cars', `${c.uid}.glb`));
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(file);
  const pos = [], nor = [], col = [], idx = [];
  const area = new Map();
  const parts = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const m = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), I = prim.getIndices();
      const mat = prim.getMaterial();
      const key = mat ? mat.getName() : '-';
      const base = pos.length / 3;
      const v = [0, 0, 0];
      for (let i = 0; i < P.getCount(); i++) {
        P.getElement(i, v);
        pos.push(m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]);
        if (N) N.getElement(i, v); else v[0] = v[2] = 0, v[1] = 1;
        const n = [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]];
        const l = Math.hypot(...n) || 1;
        nor.push(n[0] / l, n[1] / l, n[2] / l);
      }
      const n = I ? I.getCount() : P.getCount();
      const first = idx.length;
      for (let i = 0; i < n; i++) idx.push(base + (I ? I.getScalar(i) : i));
      let a = 0;
      for (let i = first; i < idx.length; i += 3) {
        const [p, q, r] = [idx[i], idx[i + 1], idx[i + 2]].map((k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]);
        const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], w = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
        a += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
      }
      area.set(key, (area.get(key) ?? 0) + a);
      // vidrios: oscuros (en los originales son claros y translúcidos; acá la malla es opaca)
      const glass = /glass|vidrio|window/i.test(key) || (mat && mat.getAlphaMode() === 'BLEND');
      parts.push({ key, base, count: P.getCount(), color: glass ? [0.03, 0.04, 0.05] : mat ? mat.getBaseColorFactor().slice(0, 3) : [0.5, 0.5, 0.5] });
    }
  }
  const body = [...area.entries()].sort((a, b) => b[1] - a[1])[0][0];
  for (const p of parts) for (let i = 0; i < p.count; i++) col.push(...(p.key === body ? [1, 1, 1] : p.color));
  // largo sobre Z, escala al largo real, apoyo en y = 0 y centro en XZ
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], pos[i + k]); max[k] = Math.max(max[k], pos[i + k]); }
  const swap = max[0] - min[0] > max[2] - min[2];
  const s = c.length / Math.max(max[0] - min[0], max[2] - min[2]);
  for (let i = 0; i < pos.length; i += 3) {
    const x = (pos[i] - (min[0] + max[0]) / 2) * s, y = (pos[i + 1] - min[1]) * s, z = (pos[i + 2] - (min[2] + max[2]) / 2) * s;
    pos[i] = swap ? -z : x; pos[i + 1] = y; pos[i + 2] = swap ? x : z;
    if (swap) { const nx = nor[i]; nor[i] = -nor[i + 2]; nor[i + 2] = nx; }
  }
  return { pos, nor, col, idx, body, size: [(swap ? max[2] - min[2] : max[0] - min[0]) * s, (max[1] - min[1]) * s, c.length] };
}

const TREES = ['jacaranda_tree', 'island_tree_02'];
const tiers = [
  { suffix: '512', cell: 256, clad: 512, normal: 0, grass: 512, paving: 256 },
  { suffix: '1k', cell: 512, clad: 512, normal: 1024, grass: 1024, paving: 512 },
];
const renders = {};
for (const id of TREES) renders[id] = await renderTree(id, 512);
const report = [];
for (const t of tiers) {
  // atlas 3 × 2: fila por especie; columnas 0°, 90°, cenital
  const cells = [];
  for (const [row, id] of TREES.entries()) for (const [col, png] of renders[id].views.entries()) {
    const cell = await bleed(await sharp(png).resize(t.cell, t.cell).png().toBuffer());
    cells.push({ input: cell, left: col * t.cell, top: row * t.cell });
  }
  const atlas = await sharp({ create: { width: t.cell * 3, height: t.cell * 2, channels: 4, background: { r: 62, g: 74, b: 38, alpha: 0 } } })
    .composite(cells).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toBuffer();
  // chapa trapezoidal: el color original es rojo; queda en gris claro neutro y la escena lo tiñe por edificio
  const cladGrey = await sharp(await texMap('box_profile_metal_sheet', 'Diffuse')).resize(t.clad, t.clad).greyscale().normalise().png().toBuffer();
  const clad = await sharp(cladGrey).linear(0.38, 150).toColourspace('srgb').webp({ quality: 82 }).toBuffer();
  const cladN = t.normal ? await sharp(await texMap('box_profile_metal_sheet', 'nor_gl')).resize(t.normal, t.normal).webp({ quality: 84 }).toBuffer() : null;
  const grass = await sharp(await texMap('leafy_grass', 'Diffuse')).resize(t.grass, t.grass).modulate({ hue: 28, saturation: 1.05, brightness: 0.92 }).webp({ quality: 74 }).toBuffer();
  const paving = await sharp(await texMap('concrete_pavement', 'Diffuse')).resize(t.paving, t.paving).webp({ quality: 78 }).toBuffer();

  const doc = new Document();
  doc.createBuffer();
  const scene = doc.createScene('surround');
  const quad = (name, material) => {
    const pos = doc.createAccessor().setType('VEC3').setArray(new Float32Array([0, 0, 0, 0.01, 0, 0, 0, 0.01, 0]));
    const uv = doc.createAccessor().setType('VEC2').setArray(new Float32Array([0, 0, 1, 0, 0, 1]));
    const prim = doc.createPrimitive().setAttribute('POSITION', pos).setAttribute('TEXCOORD_0', uv).setMaterial(material);
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  };
  const tex = (name, buf) => doc.createTexture(name).setImage(new Uint8Array(buf)).setMimeType('image/webp');
  const cm = doc.createMaterial('cladding').setBaseColorTexture(tex('cladding', clad)).setRoughnessFactor(0.5).setMetallicFactor(0.3);
  if (cladN) cm.setNormalTexture(tex('cladding_n', cladN));
  quad('cladding', cm);
  quad('grass', doc.createMaterial('grass').setBaseColorTexture(tex('grass', grass)).setRoughnessFactor(1).setMetallicFactor(0));
  quad('paving', doc.createMaterial('paving').setBaseColorTexture(tex('paving', paving)).setRoughnessFactor(0.9).setMetallicFactor(0));
  quad('trees', doc.createMaterial('trees').setBaseColorTexture(tex('trees', atlas)).setRoughnessFactor(0.9).setMetallicFactor(0).setAlphaMode('MASK').setAlphaCutoff(0.5).setDoubleSided(true));
  const carMat = doc.createMaterial('car').setRoughnessFactor(0.45).setMetallicFactor(0.3);
  for (const c of CARS) {
    const g = await carGeometry(c);
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.pos)))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.nor)))
      .setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setNormalized(true).setArray(new Uint8Array(g.col.map((v) => Math.round(Math.min(1, Math.max(0, v)) ** (1 / 2.2) * 255)))))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(g.idx)))
      .setMaterial(carMat);
    scene.addChild(doc.createNode(c.name).setMesh(doc.createMesh(c.name).addPrimitive(prim)));
    if (t.suffix === '1k') console.log(c.name, 'tamaño (m):', g.size.map((v) => +v.toFixed(2)), 'triángulos:', g.idx.length / 3, 'carrocería:', g.body);
  }
  doc.createExtension((await import('@gltf-transform/extensions')).EXTTextureWebP).setRequired(true);
  const io = new NodeIO().registerExtensions((await import('@gltf-transform/extensions')).ALL_EXTENSIONS);
  const glb = await io.writeBinary(doc);
  writeFileSync(join(out, `surround_${t.suffix}.glb`), glb);
  report.push({ file: `surround_${t.suffix}.glb`, kb: Math.round(glb.byteLength / 1024), atlas: Math.round(atlas.length / 1024), clad: Math.round(clad.length / 1024), normal: cladN ? Math.round(cladN.length / 1024) : 0, grass: Math.round(grass.length / 1024), paving: Math.round(paving.length / 1024) });
}
console.table(report);
console.log('Árboles (m): ', Object.fromEntries(TREES.map((id) => [id, renders[id].info])));
