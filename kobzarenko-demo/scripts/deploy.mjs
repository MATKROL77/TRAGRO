// Deploy del Worker kobzarenko-tzp-demo: migraciones D1 remotas + wrangler deploy + verificación con anti-caché.
// El proxy del entorno inyecta el token: CLOUDFLARE_API_TOKEN lleva un valor de relleno.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const env = { ...process.env, CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN || 'inyectado-por-proxy', WRANGLER_SEND_METRICS: 'false' };
const run = (cmd) => { console.log(`$ ${cmd}`); execSync(cmd, { stdio: 'inherit', env }); };
const URL_BASE = 'https://kobzarenko-tzp-demo.matiascolimodio.workers.dev';

if (!process.argv.includes('--skip-build')) run('npm run build');
run('npx wrangler d1 migrations apply kobzarenko-tzp-demo-orders --remote');
run('node scripts/kv-assets.mjs');
run('npx wrangler deploy');

const html = readFileSync('dist/index.html', 'utf8');
const hash = createHash('sha256').update(html).digest('hex').slice(0, 10);
for (let i = 0; i < 6; i++) {
  const res = await fetch(`${URL_BASE}/?v=${hash}`, { headers: { 'Cache-Control': 'no-cache' } });
  const body = await res.text();
  if (res.ok && body === html) {
    console.log(`✓ Publicado y verificado: ${URL_BASE}/?v=${hash} (X-Robots-Tag: ${res.headers.get('x-robots-tag')})`);
    process.exit(0);
  }
  console.log(`… esperando propagación (${res.status})`);
  await new Promise((r) => setTimeout(r, 4000));
}
console.error('✗ La URL pública no devuelve el index.html recién publicado');
process.exit(1);
