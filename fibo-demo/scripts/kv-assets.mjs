// Sube a KV (fibo-collect-demo-assets) los archivos pesados que embed-assets.mjs dejó fuera del módulo.
// Clave = sha256 del contenido: solo se suben las que faltan. --local para wrangler dev (e2e).
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const NS = '824cdb5380494404ae4d4c44496068bd';
const local = process.argv.includes('--local');
const env = { ...process.env, CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN || 'inyectado-por-proxy', WRANGLER_SEND_METRICS: 'false', CI: '1' };
const items = JSON.parse(readFileSync(join(root, '.kv-assets.json'), 'utf8'));

let existing = new Set();
if (!local) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/ea060ae701e304a6d55624287327abdd/storage/kv/namespaces/${NS}/keys?limit=1000`, { headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}` } });
  const j = await res.json();
  if (!j.success) throw new Error(`KV: no se pudo listar (${JSON.stringify(j.errors)})`);
  existing = new Set(j.result.map((k) => k.name));
}
const missing = items.filter((i) => !existing.has(i.key));
if (!missing.length) { console.log(`KV${local ? ' local' : ''}: ${items.length} archivos ya presentes`); process.exit(0); }
const dir = mkdtempSync(join(tmpdir(), 'fibo-kv-'));
// Lotes de ~20 MB para no pasar el límite del pedido.
let batch = [], size = 0, n = 0;
const flush = () => {
  if (!batch.length) return;
  const f = join(dir, `bulk-${n++}.json`);
  writeFileSync(f, JSON.stringify(batch));
  execSync(`npx wrangler kv bulk put ${f} --namespace-id ${NS} ${local ? '--local' : '--remote'}`, { cwd: root, env, stdio: 'ignore' });
  batch = []; size = 0;
};
for (const i of missing) {
  const b64 = readFileSync(i.file).toString('base64');
  batch.push({ key: i.key, value: b64, base64: true });
  size += b64.length;
  if (size > 20e6) flush();
}
flush();
console.log(`KV${local ? ' local' : ''}: ${missing.length} archivos subidos (${(missing.reduce((a, b) => a + b.size, 0) / 1024).toFixed(0)} KB)`);
