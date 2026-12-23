import { describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../src/config';
import { CONFIG_NUMBER_RE, configNumber } from '../src/core/config-id';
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
    const body = await res.json() as { id: string; configNumber: string };
    expect(body.id).toBe('00000000-0000-4000-8000-000000000001');
    expect(body.configNumber).toBe(configNumber(CONFIG, { model: 'TZP-27', extensions: true }));
    expect(rows).toHaveLength(1);
    const [sql, id, , configJson, priceJson, clientTotal, serverTotal, differ, name] = rows[0] as [string, string, string, string, string, number, number, number, string];
    expect(sql).toMatch(/INSERT INTO quotes/);
    expect(id).toBe('00000000-0000-4000-8000-000000000001');
    expect(JSON.parse(configJson).model).toBe('TZP-27');
    expect(JSON.parse(priceJson).total).toBe(40600);
    expect(JSON.parse(priceJson).configNumber).toBe(body.configNumber);
    expect(clientTotal).toBe(40600);
    expect(serverTotal).toBe(40600);
    expect(differ).toBe(0);
    expect(name).toBe('Test Person');
  });

  it('número de configuración: opcional, lo recalcula el servidor y uno mal formado da 400 en ese campo', async () => {
    const mine = configNumber(CONFIG, { model: 'TZP-27', extensions: true });
    expect(mine).toMatch(CONFIG_NUMBER_RE);
    // el del cliente coincide: no se guarda aparte
    const a = fakeEnv();
    const ra = await handleQuote(req(validBody({ configNumber: mine })), a.env, deps);
    expect(ra.status).toBe(201);
    expect(await ra.json()).toMatchObject({ configNumber: mine });
    expect(JSON.parse((a.rows[0] as string[])[4])).not.toHaveProperty('clientConfigNumber');
    // el del cliente es de otra configuración: vale el del servidor y queda registrado el recibido
    const other = configNumber(CONFIG, { model: 'TZP-46' });
    const b = fakeEnv();
    const rb = await handleQuote(req(validBody({ configNumber: other })), b.env, deps);
    expect(await rb.json()).toMatchObject({ configNumber: mine });
    expect(JSON.parse((b.rows[0] as string[])[4])).toMatchObject({ configNumber: mine, clientConfigNumber: other });
    // mal formado: 400 con el campo
    for (const bad of ['KZ-123', 'kz-fzcxtrz', 42, 'KZ-OOOOOOO']) {
      const c = fakeEnv();
      const rc = await handleQuote(req(validBody({ configNumber: bad })), c.env, deps);
      expect(rc.status).toBe(400);
      expect(await rc.json()).toMatchObject({ error: 'invalid', fields: ['configNumber'] });
      expect(c.rows).toHaveLength(0);
    }
  });

  it('el email lleva el número de configuración', async () => {
    const { env, sent } = fakeEnv({ email: true });
    await handleQuote(req(validBody()), env, deps);
    const raw = (sent[0] as { raw: string }).raw;
    const text = Buffer.from(raw.split('\r\n\r\n')[2].replace(/\r\n/g, ''), 'base64').toString('utf8');
    expect(text).toContain(configNumber(CONFIG, { model: 'TZP-27', extensions: true }));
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

describe('email, cabeceras y rutas inexistentes', () => {
  it('rechaza emails mal formados y acepta los normales (incluidos dominios con letras no latinas)', async () => {
    const { EMAIL_RE } = await import('../src/core/contact');
    for (const bad of ['a@b..com', 'a@b.com.', '.a@b.com', 'a..b@c.com', 'a@-b.com', 'a@b_c.com', 'a.@b.com', 'a@b', 'a b@c.com', 'a@b.c', '@b.com', 'a@@b.com']) expect(EMAIL_RE.test(bad), bad).toBe(false);
    for (const ok of ['juan.perez+x@mail.example.co.uk', "o'brien@farm-co.example", 'x@example.org', 'іван@ферма.example']) expect(EMAIL_RE.test(ok), ok).toBe(true);
  });

  it('una ruta que no es de la app responde 404 con una página mínima; "/" y los archivos siguen igual', async () => {
    const { default: w } = await import('../src/worker/index');
    const env = { ASSETS: { fetch: vi.fn(async () => new Response('<html lang="en"></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })) } } as never;
    for (const path of ['/no-existe', '/admin', '/a/b']) {
      const r = await w.fetch(new Request(`https://demo.example${path}`), env);
      expect(r.status, path).toBe(404);
      expect(r.headers.get('content-type')).toContain('text/html');
      expect(r.headers.get('x-robots-tag')).toContain('noindex');
      expect(await r.text()).toContain('href="/"');
    }
    expect((await w.fetch(new Request('https://demo.example/'), env)).status).toBe(200);
    expect((await w.fetch(new Request('https://demo.example/robots.txt'), env)).status).toBe(200);
    expect((await w.fetch(new Request('https://demo.example/api/nope'), env)).status).toBe(404);
  });

  it('el módulo de entrada del Worker solo exporta funciones y el manejador (workerd rechaza constantes sueltas)', async () => {
    const mod = (await import('../src/worker/index')) as Record<string, unknown>;
    for (const [name, value] of Object.entries(mod)) expect(name === 'default' || typeof value === 'function', name).toBe(true);
  });

  it('el documento sale con Content-Security-Policy y no se puede incrustar en un marco', async () => {
    const { default: w } = await import('../src/worker/index');
    const env = { ASSETS: { fetch: vi.fn(async () => new Response('<html lang="en"></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })) } } as never;
    const r = await w.fetch(new Request('https://demo.example/'), env);
    expect(r.headers.get('x-frame-options')).toBe('DENY');
    const csp = r.headers.get('content-security-policy') ?? '';
    if (csp) {
      for (const part of ["default-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "img-src 'self' data: blob:", "worker-src 'self' blob:"]) expect(csp).toContain(part);
      expect(csp).not.toContain("'unsafe-eval'");
    }
  });
});
