// Integración del endpoint con Miniflare (workerd real): D1 local con la migración, rate limit y binding send_email.
import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { build } from 'esbuild';
import { convertV4MiniflareOptions, Log, LogLevel, Miniflare } from 'miniflare';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '..');
const ORIGIN = 'http://localhost';

class CaptureLog extends Log {
  lines: string[] = [];
  constructor() { super(LogLevel.DEBUG); }
  log(message: string) { this.lines.push(message); }
}

let mf: Miniflare;
const logs = new CaptureLog();

async function makeWorker(vars: Record<string, string>) {
  const out = await build({
    entryPoints: [resolve(root, 'src/worker/index.ts')],
    bundle: true, format: 'esm', write: false, platform: 'neutral', target: 'es2022',
    external: ['cloudflare:*'], mainFields: ['module', 'main'],
  });
  return new Miniflare(convertV4MiniflareOptions({
    log: logs,
    name: 'kobzarenko-tzp-demo',
    modules: true,
    script: out.outputFiles[0].text,
    compatibilityDate: '2026-11-01',
    d1Databases: { DB: 'kobzarenko-tzp-demo-orders' },
    ratelimits: { QUOTE_LIMITER: { namespace_id: '4874', simple: { limit: 5, period: 60 } } },
    email: { send_email: [{ name: 'SEND_EMAIL' }] },
    bindings: vars,
  } as never));
}

const body = (over: Record<string, unknown> = {}) => JSON.stringify({
  config: { model: 'TZP-27', rear_unit: 'reloading_auger' },
  contact: { name: 'Integration Test', company: 'Test Ltd', email: 'it@example.com', phone: '', country: 'Denmark', message: '', consent: true, website: '' },
  clientTotal: 49700, locale: 'en-IE', userAgent: 'vitest', ...over,
});
const post = (b: string, ip = '198.51.100.1') => mf.dispatchFetch(`${ORIGIN}/api/quote`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'CF-Connecting-IP': ip }, body: b });

beforeAll(async () => {
  mf = await makeWorker({ QUOTE_EMAIL_TO: 'sales@example.com', QUOTE_EMAIL_FROM: 'demo@example.com' });
  const db = await mf.getD1Database('DB');
  const sql = readFileSync(resolve(root, 'migrations/0001_create_quotes.sql'), 'utf8');
  for (const stmt of sql.split(';').map((s) => s.replace(/--.*$/gm, '').trim()).filter(Boolean)) await db.prepare(stmt).run();
}, 60000);

afterAll(async () => { await mf?.dispose(); });

describe('integración /api/quote (Miniflare)', () => {
  it('guarda en D1, recalcula el precio e intenta enviar el email', async () => {
    const res = await post(body());
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: string };
    const db = await mf.getD1Database('DB');
    const row = await db.prepare('SELECT * FROM quotes WHERE id = ?').bind(id).first<Record<string, unknown>>();
    expect(row).toBeTruthy();
    expect(row!.server_total).toBe(49700);
    expect(row!.totals_differ).toBe(0);
    expect(row!.status).toBe('new');
    expect(row!.email).toBe('it@example.com');
    expect(JSON.parse(String(row!.price_json)).lines.some((l: { id: string }) => l.id === 'shaft_set')).toBe(true);
    // send_email de Miniflare valida el MIME y lo registra
    await new Promise((r) => setTimeout(r, 300));
    expect(logs.lines.join('\n')).toMatch(/send_email binding called/);
  });

  it('rate limit: 5 por minuto por IP', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await post('{bad', '198.51.100.77')).status);
    expect(statuses.slice(0, 5).every((s) => s === 400)).toBe(true);
    expect(statuses[5]).toBe(429);
  });
});
