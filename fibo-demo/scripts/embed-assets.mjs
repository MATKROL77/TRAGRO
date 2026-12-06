// Embebe dist/ en el Worker (src/worker/assets.generated.ts).
// Motivo: en este entorno el proxy reemplaza el JWT de subida de Workers Static Assets (401),
// así que el Worker sirve los archivos desde su propio módulo. Ver NOTAS.md.
// --stub: crea un módulo vacío si no existe (para typecheck y tests sin build).
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'src/worker/assets.generated.ts');
const header = '// Generado por scripts/embed-assets.mjs. No editar.\nimport type { EmbeddedAsset } from \'./assets\';\n';

if (process.argv.includes('--stub')) {
  if (!existsSync(out)) writeFileSync(out, `${header}export const ASSETS: Record<string, EmbeddedAsset> = {};\n`);
  process.exit(0);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.hdr': 'application/octet-stream', '.jpg': 'image/jpeg', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.webp': 'image/webp',
};
/** Archivos pesados (HDRI, texturas KTX2, transcoder Basis): van a KV, no al módulo del Worker. */
const IN_KV = /^\/(env|tex|basis|models)\//;
const dist = join(root, 'dist');
const files = [];
(function list(dir) { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) { if (f !== '.vite') list(p); } else files.push(p); } })(dist);

const entries = [];
const kv = [];
let total = 0;
for (const p of files.sort()) {
  const rel = '/' + p.slice(dist.length + 1).split('\\').join('/');
  if (rel === '/_headers') continue;
  const buf = readFileSync(p);
  const type = TYPES[extname(p)];
  if (!type) throw new Error(`Tipo desconocido para ${rel}`);
  const immutable = rel.startsWith('/assets/');
  const etag = '"' + createHash('sha256').update(buf).digest('base64url').slice(0, 22) + '"';
  if (IN_KV.test(rel)) {
    const key = 'sha256-' + createHash('sha256').update(buf).digest('hex');
    kv.push({ rel, key, file: p, size: buf.length });
    entries.push(`  ${JSON.stringify(rel)}: { type: ${JSON.stringify(type)}, etag: ${JSON.stringify(etag)}, immutable: false, kv: ${JSON.stringify(key)} },`);
    continue;
  }
  total += buf.length;
  entries.push(`  ${JSON.stringify(rel)}: { type: ${JSON.stringify(type)}, etag: ${JSON.stringify(etag)}, immutable: ${immutable}, b64: ${JSON.stringify(buf.toString('base64'))} },`);
}
writeFileSync(out, `${header}export const ASSETS: Record<string, EmbeddedAsset> = {\n${entries.join('\n')}\n};\n`);
writeFileSync(join(root, '.kv-assets.json'), JSON.stringify(kv, null, 1));
console.log(`En KV: ${kv.length} archivos (${(kv.reduce((a, b) => a + b.size, 0) / 1024).toFixed(0)} KB), ver scripts/kv-assets.mjs`);
console.log(`Embebidos ${entries.length} archivos (${(total / 1024).toFixed(0)} KB) en src/worker/assets.generated.ts`);
