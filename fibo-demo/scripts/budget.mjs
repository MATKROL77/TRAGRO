// Control de presupuestos (gzip). Falla el build si algo se pasa.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const KB = 1024;
const BUDGET = { initialJs: 60 * KB, chunk3d: 200 * KB, css: 20 * KB };
const gz = (buf) => gzipSync(buf, { level: 9 }).length;
const manifest = JSON.parse(readFileSync(join(dist, '.vite/manifest.json'), 'utf8'));

// JS inicial = entrada + imports estáticos (recursivo).
const entry = Object.values(manifest).find((m) => m.isEntry);
const initial = new Set();
(function walk(m) { if (!m || initial.has(m.file)) return; initial.add(m.file); for (const i of m.imports ?? []) walk(manifest[i]); })(entry);

const files = [];
(function list(dir) { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) { if (f !== '.vite') list(p); } else files.push(p); } })(dist);

const rows = [];
let initialJs = 0;
let fail = false;
for (const p of files.sort()) {
  const rel = p.slice(dist.length + 1);
  const buf = readFileSync(p);
  const size = gz(buf);
  let kind = 'otro';
  if (rel.endsWith('.js') && rel.startsWith('assets/')) {
    if (initial.has(rel)) { kind = 'JS inicial'; initialJs += size; }
    else if (/three|scene/.test(rel)) { kind = '3D'; if (size > BUDGET.chunk3d) { fail = true; kind += ' ✗'; } }
    else kind = 'JS diferido';
  } else if (rel.endsWith('.css')) kind = 'CSS';
  else if (rel === 'index.html') kind = 'HTML (con CSS inline)';
  rows.push([rel, (buf.length / KB).toFixed(1), (size / KB).toFixed(1), kind]);
}
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('');
const cssGz = gz(Buffer.from(css));
const raster = files.filter((f) => /\.(png|jpe?g|webp|gif|avif)$/i.test(f));

console.log('\nArchivo'.padEnd(52) + 'KB'.padStart(8) + 'gzip KB'.padStart(10) + '  tipo');
for (const [f, s, g, k] of rows) console.log(f.padEnd(51) + s.padStart(8) + g.padStart(10) + '  ' + k);
console.log(`\nJS inicial: ${(initialJs / KB).toFixed(1)} KB gzip (máx ${BUDGET.initialJs / KB})`);
console.log(`CSS inline: ${(cssGz / KB).toFixed(1)} KB gzip (máx ${BUDGET.css / KB})`);
if (initialJs > BUDGET.initialJs) { console.error('✗ JS inicial supera el presupuesto'); fail = true; }
if (cssGz > BUDGET.css) { console.error('✗ CSS supera el presupuesto'); fail = true; }
if (raster.length) { console.error('✗ Hay imágenes raster:', raster.join(', ')); fail = true; }
if (fail) { console.error('\nPresupuestos: FALLA'); process.exit(1); }
console.log('Presupuestos: OK\n');
