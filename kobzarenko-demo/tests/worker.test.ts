import { describe, expect, it, vi } from 'vitest';
import worker, { handleQuote, type Deps, type Env } from '../src/worker/index';

const ORIGIN = 'https://kobzarenko-tzp-demo.example.workers.dev';

function fakeEnv(opts: { limited?: boolean; email?: boolean } = {}) {
  const rows: unknown[][] = [];
  const sent: unknown[] = [];
  const env = {
    ASSETS: { fetch: vi.fn(async () => new Response('asset')) },
    DB: {
      prepare: (sql: string) => ({
        bind: (...args: unknown[]) => ({ run: async () => { rows.push([sql, ...args]); return { success: true }; } }),
      }),
    },
    QUOTE_LIMITER: { limit: vi.fn(async () => ({ success: !opts.limited })) },
    SEND_EMAIL: { send: vi.fn(async (m: unknown) => { sent.push(m); }) },
    QUOTE_EMAIL_TO: opts.email ? 'sales@example.com' : '',
    QUOTE_EMAIL_FROM: opts.email ? 'demo@example.com' : '',
  } as unknown as Env;
  return { env, rows, sent };
}

const deps: Deps = {
  createEmail: async (from, to, raw) => ({ from, to, raw }),
  uuid: () => '00000000-0000-4000-8000-000000000001',
  now: () => new Date('2026-12-06T10:00:00Z'),
};

const validBody = (over: Record<string, unknown> = {}) => ({
  config: { model: 'TZP-27', extensions: true },
  contact: { name: 'Test Person', company: 'Test Ltd', email: 'test@example.com', phone: '', country: 'Denmark', message: 'Hello', consent: true, website: '' },
  clientTotal: 40600,
  locale: 'en-IE',
  userAgent: 'vitest',
  ...over,
});

function req(body: unknown, headers: Record<string, string> = {}, method = 'POST') {
  return new Request(`${ORIGIN}/api/quote`, {
    method,
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'CF-Connecting-IP': '203.0.113.9', ...headers },
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
}

describe('POST /api/quote', () => {
  it('guarda en D1, recalcula el precio y responde 201 con id', async () => {
    const { env, rows } = fakeEnv();
    const res = await handleQuote(req(validBody()), env, deps);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: '00000000-0000-4000-8000-000000000001' });
    expect(rows).toHaveLength(1);
    const [sql, id, , configJson, priceJson, clientTotal, serverTotal, differ, name] = rows[0] as [string, string, string, string, string, number, number, number, string];
    expect(sql).toMatch(/INSERT INTO quotes/);
    expect(id).toBe('00000000-0000-4000-8000-000000000001');
    expect(JSON.parse(configJson).model).toBe('TZP-27');
    expect(JSON.parse(priceJson).total).toBe(40600);
    expect(clientTotal).toBe(40600);
    expect(serverTotal).toBe(40600);
    expect(differ).toBe(0);
    expect(name).toBe('Test Person');
  });

  it('marca si los totales difieren', async () => {
    const { env, rows } = fakeEnv();
    await handleQuote(req(validBody({ clientTotal: 1 })), env, deps);
    expect((rows[0] as unknown[])[7]).toBe(1);
  });

  it('intenta enviar el email cuando hay destinatario configurado', async () => {
    const { env, sent } = fakeEnv({ email: true });
    const res = await handleQuote(req(validBody()), env, deps);
    expect(res.status).toBe(201);
    expect(sent).toHaveLength(1);
    const m = sent[0] as { from: string; to: string; raw: string };
    expect(m.to).toBe('sales@example.com');
    expect(m.raw).toMatch(/^From: demo@example.com/);
    expect(m.raw).toMatch(/Subject: =\?UTF-8\?B\?/);
    expect(m.raw).toMatch(/\r\nReply-To: =\?UTF-8\?B\?[^\r]+ <test@example.com>\r\n/);
    expect(m.raw).toMatch(/Content-Type: multipart\/alternative;/);
    // Partes en base64: texto plano y HTML.
    const bodies = m.raw.split('\r\n\r\n').slice(2).map((p) => Buffer.from(p.split('\r\n--')[0].replace(/\r\n/g, ''), 'base64').toString('utf8'));
    const [text, html] = bodies;
    expect(text).toContain('NEW ORDER');
    expect(text).toContain('00000000-0000-4000-8000-000000000001');
    expect(text).toContain('Indicative price, excl. VAT');
    expect(text).toContain('test@example.com');
    expect(html).toContain('href="https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?model=TZP-27&amp;extensions=1"');
    expect(html).toContain('href="mailto:test@example.com"');
  });

  it('si el envío falla, igual guarda y responde 201', async () => {
    const { env, rows } = fakeEnv({ email: true });
    (env.SEND_EMAIL as { send: unknown }).send = vi.fn(async () => { throw new Error('destination not verified'); });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const res = await handleQuote(req(validBody()), env, deps);
    expect(res.status).toBe(201);
    expect(rows).toHaveLength(1);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('sin destinatario guarda igual, no envía y responde 201', async () => {
    const { env, rows, sent } = fakeEnv();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const res = await handleQuote(req(validBody()), env, deps);
    expect(res.status).toBe(201);
    expect(rows).toHaveLength(1);
    expect(sent).toHaveLength(0);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('test@example.com');
    warn.mockRestore();
  });

  it('honeypot con contenido: 200 sin guardar', async () => {
    const { env, rows } = fakeEnv();
    const b = validBody();
    (b.contact as Record<string, unknown>).website = 'http://spam';
    const res = await handleQuote(req(b), env, deps);
    expect(res.status).toBe(200);
    expect(rows).toHaveLength(0);
  });

  it('rechaza otro origen, método, content-type, tamaño, JSON inválido y esquema', async () => {
    const { env, rows } = fakeEnv();
    expect((await handleQuote(req(validBody(), { Origin: 'https://evil.example' }), env, deps)).status).toBe(403);
    expect((await handleQuote(req(validBody(), { Origin: '' }), env, deps)).status).toBe(403);
    expect((await handleQuote(req(null, {}, 'GET'), env, deps)).status).toBe(405);
    expect((await handleQuote(req(validBody(), { 'Content-Type': 'text/plain' }), env, deps)).status).toBe(415);
    const big = validBody({ contact: { ...validBody().contact, message: 'x'.repeat(40000) } });
    expect((await handleQuote(req(big), env, deps)).status).toBe(413);
    const bad = new Request(`${ORIGIN}/api/quote`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN }, body: '{nope' });
    expect((await handleQuote(bad, env, deps)).status).toBe(400);
    const res = await handleQuote(req(validBody({ contact: { name: '', company: 'x', email: 'no-at', country: 'DK', consent: false } })), env, deps);
    expect(res.status).toBe(400);
    expect(((await res.json()) as { fields: string[] }).fields).toEqual(expect.arrayContaining(['name', 'email', 'consent']));
    expect(rows).toHaveLength(0);
  });

  it('rate limit: 429', async () => {
    const { env, rows } = fakeEnv({ limited: true });
    const res = await handleQuote(req(validBody()), env, deps);
    expect(res.status).toBe(429);
    expect(rows).toHaveLength(0);
  });

  it('el servidor normaliza la configuración (reglas aplicadas)', async () => {
    const { env, rows } = fakeEnv();
    await handleQuote(req(validBody({ config: { model: 'TZP-46', rear_unit: 'reloading_auger', shaft_set: false, suspension: 'hydraulic' }, clientTotal: 76700 })), env, deps);
    const cfg = JSON.parse((rows[0] as string[])[3]);
    expect(cfg.shaft_set).toBe(true);
    expect(cfg.suspension).toBe('leaf');
    expect((rows[0] as unknown[])[6]).toBe(76700);
  });

  it('rutas: /api desconocida 404, resto a assets', async () => {
    const { env } = fakeEnv();
    expect((await worker.fetch(new Request(`${ORIGIN}/api/nope`), env)).status).toBe(404);
    const r = await worker.fetch(new Request(`${ORIGIN}/`), env);
    expect(r.status).toBe(200);
    const body = await r.text();
    // Con build: index.html embebido (X-Robots-Tag noindex). Sin build: binding ASSETS.
    if (body !== 'asset') {
      expect(body).toContain('<html lang="en">');
      expect(r.headers.get('x-robots-tag')).toContain('noindex');
      expect(r.headers.get('cache-control')).toBe('no-cache');
    }
  });
});
