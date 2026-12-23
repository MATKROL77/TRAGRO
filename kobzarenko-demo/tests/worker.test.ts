import { describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../src/config';
import { CONFIG_NUMBER_RE, configNumber } from '../src/core/config-id';
import { computePrice } from '../src/core/price';
import { normalize } from '../src/core/rules';
import { money, t } from '../src/core/text';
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

describe('pedido: solo nombre y email son obligatorios; el navegador del cliente no se guarda', () => {
  it('acepta un pedido sin empresa ni país y los guarda vacíos (las columnas no admiten nulos)', async () => {
    const { env, rows } = fakeEnv();
    const contact = { name: 'Solo Name', email: 'solo@example.com', consent: true };
    const res = await handleQuote(req(validBody({ contact })), env, deps);
    expect(res.status).toBe(201);
    // columnas: sql, id, created_at, config, price, client_total, server_total, differ, name, company, email, phone, country, message, consent, locale, user_agent
    const r = rows[0] as unknown[];
    expect(r.slice(8, 13)).toEqual(['Solo Name', '', 'solo@example.com', null, '']);
  });

  it('nombre y email siguen siendo obligatorios', async () => {
    const { env, rows } = fakeEnv();
    const res = await handleQuote(req(validBody({ contact: { company: 'Only Co', country: 'DK', consent: true } })), env, deps);
    expect(res.status).toBe(400);
    expect(((await res.json()) as { fields: string[] }).fields.sort()).toEqual(['email', 'name']);
    expect(rows).toHaveLength(0);
  });

  it('el userAgent que mande un cliente viejo no llega a la base', async () => {
    const { env, rows } = fakeEnv();
    await handleQuote(req(validBody({ userAgent: 'Mozilla/5.0 (secret build)' })), env, deps);
    const r = rows[0] as unknown[];
    expect(r[16]).toBeNull();
    expect(JSON.stringify(r)).not.toContain('secret build');
  });

  it('el email sale sin huecos cuando faltan empresa y país', async () => {
    const { buildEmail } = await import('../src/worker/index');
    const { computePrice } = await import('../src/core/price');
    const { normalize } = await import('../src/core/rules');
    const selection = normalize(CONFIG, { model: 'TZP-27' }).selection;
    const price = computePrice(selection, CONFIG);
    const base = { id: 'x', from: 'demo@example.com', to: 'sales@example.com', date: new Date('2026-12-06T10:00:00Z'), selection, price, clientTotal: price.total };
    const bare = buildEmail(CONFIG, { ...base, contact: { name: 'Solo Name', company: '', email: 'solo@example.com', phone: '', country: '', message: '', consent: true, website: '' } });
    expect(bare.subject).toMatch(/· Solo Name$/);
    expect(bare.subject).not.toMatch(/\(\)|·\s*$/);
    expect(bare.text).not.toMatch(/^Company\b/m);
    expect(bare.text).not.toMatch(/^Country\b/m);
    expect(bare.text).not.toContain('()');
    const full = buildEmail(CONFIG, { ...base, contact: { name: 'Ann', company: 'Farm Ltd', email: 'a@example.com', phone: '', country: 'Denmark', message: '', consent: true, website: '' } });
    expect(full.subject).toMatch(/· Farm Ltd \(Denmark\)$/);
    expect(full.text).toMatch(/^Company\s+Farm Ltd$/m);
  });
});

describe('Worker: página 404 de marca y HTTPS estricto', () => {
  const env = { ASSETS: { fetch: vi.fn(async () => new Response('<html lang="en"></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })) } } as never;

  it('la 404 lleva el logo, los textos de ui.notfound, el botón a la app y una política de contenido cerrada', async () => {
    const r = await worker.fetch(new Request(`${ORIGIN}/no-existe`), env);
    expect(r.status).toBe(404);
    const html = await r.text();
    expect(html).toContain('<svg viewBox="0 0 205 39"');
    expect(html).toContain('aria-label="Kobzarenko"');
    expect(html).toContain(`<h1>${CONFIG.ui.notfound && (CONFIG.ui.notfound as Record<string, string>).title}</h1>`);
    expect(html).toContain('class="cta" href="/"');
    expect(html).toContain('Montserrat');
    // sin scripts ni recursos de otros sitios (la única dirección es el espacio de nombres del SVG)
    expect(html).not.toContain('<script');
    expect(html.replaceAll('http://www.w3.org/2000/svg', '')).not.toMatch(/https?:\/\//);
    const csp = r.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("font-src 'self'");
    // HEAD: mismo estado, sin cuerpo
    const head = await worker.fetch(new Request(`${ORIGIN}/no-existe`, { method: 'HEAD' }), env);
    expect(head.status).toBe(404);
    expect(await head.text()).toBe('');
  });

  it('el logo de la 404 es copia textual del SVG de la marca', async () => {
    const { readFileSync } = await import('node:fs');
    const { LOGO_SVG } = await import('../src/worker/brand-logo');
    expect(LOGO_SVG).toBe(readFileSync(new URL('../src/assets/brand/kobzarenko-logo.min.svg', import.meta.url), 'utf8').trim());
  });

  it('Strict-Transport-Security en el documento, la 404, la API y los errores', async () => {
    const hsts = 'max-age=31536000; includeSubDomains';
    const { env: qenv } = fakeEnv();
    const responses = [
      await worker.fetch(new Request(`${ORIGIN}/`), env),
      await worker.fetch(new Request(`${ORIGIN}/robots.txt`), env),
      await worker.fetch(new Request(`${ORIGIN}/no-existe`), env),
      await worker.fetch(new Request(`${ORIGIN}/api/nope`), env),
      await handleQuote(req(validBody()), qenv, deps),
      await handleQuote(req(null, {}, 'GET'), qenv, deps),
    ];
    for (const r of responses) expect(r.headers.get('strict-transport-security'), `${r.status} ${r.url}`).toBe(hsts);
  });
});

describe('F-044: el servidor no confía en el total ni en el número que manda el cliente', () => {
  const text = (raw: string) => Buffer.from(raw.split('\r\n\r\n')[2].replace(/\r\n/g, ''), 'base64').toString('utf8');
  const fullConfig = { model: 'TZP-39', rear_unit: 'manure_spreader_discs', shaft_set: true, extensions: true, cover: 'platform', tyres: '650_50_r22_5', suspension: 'hydraulic', steering_axle: true };

  it('el total guardado, el del email y el de la respuesta salen del cálculo del servidor, mande lo que mande el cliente', async () => {
    const real = computePrice(normalize(CONFIG, fullConfig).selection, CONFIG).total;
    for (const fake of [0, 1, -5000, real - 1, real + 1, 9_999_999, 12.4]) {
      const { env, rows, sent } = fakeEnv({ email: true });
      const res = await handleQuote(req(validBody({ config: fullConfig, clientTotal: fake })), env, deps);
      expect(res.status).toBe(201);
      expect(await res.json()).toMatchObject({ total: real });
      const r = rows[0] as unknown[];
      expect(JSON.parse(r[4] as string).total).toBe(real);
      // las líneas guardadas suman el total del servidor
      expect((JSON.parse(r[4] as string).lines as { amount: number }[]).reduce((s, l) => s + l.amount, 0)).toBe(real);
      expect(r[5]).toBe(Math.round(fake)); // lo que dijo el cliente queda solo como dato de control
      expect(r[6]).toBe(real);
      expect(r[7]).toBe(1);
      const mail = text((sent[0] as { raw: string }).raw).replace(/\s+/g, ' ');
      expect(mail).toContain(money(CONFIG, real));
      // el email avisa de la diferencia y nunca presenta el total del cliente como el del pedido
      expect(mail).toContain(t(CONFIG, 'quote.email_totals_differ', { client: money(CONFIG, Math.round(fake)), server: money(CONFIG, real) }));
    }
  });

  it('un total que no es un número finito se ignora: vale el del servidor y no se marca diferencia', async () => {
    const real = computePrice(normalize(CONFIG, { model: 'TZP-27', extensions: true }).selection, CONFIG).total;
    for (const junk of ['40600', null, undefined, {}, [1], true, '€1']) {
      const { env, rows } = fakeEnv();
      const res = await handleQuote(req(validBody({ clientTotal: junk })), env, deps);
      expect(res.status).toBe(201);
      expect(await res.json()).toMatchObject({ total: real });
      const r = rows[0] as unknown[];
      expect(r[5]).toBeNull();
      expect(r[6]).toBe(real);
      expect(r[7]).toBe(0);
    }
  });

  it('los precios que el cliente meta en la configuración no cuentan: solo se leen las opciones conocidas', async () => {
    const real = computePrice(normalize(CONFIG, { model: 'TZP-27', extensions: true }).selection, CONFIG).total;
    const { env, rows } = fakeEnv();
    const res = await handleQuote(req(validBody({ config: { model: 'TZP-27', extensions: true, price: 1, total: 1, base_price: 1 }, price: { total: 1 }, lines: [] })), env, deps);
    expect(res.status).toBe(201);
    const r = rows[0] as unknown[];
    expect(r[6]).toBe(real);
    expect(Object.keys(JSON.parse(r[3] as string)).sort()).toEqual(CONFIG.options.map((o) => o.id).sort());
    // y una configuración con valores que no son texto, número o sí/no se rechaza entera
    const bad = fakeEnv();
    const rb = await handleQuote(req(validBody({ config: { model: 'TZP-27', lines: [{ amount: 1 }] } })), bad.env, deps);
    expect(rb.status).toBe(400);
    expect(await rb.json()).toMatchObject({ error: 'invalid', fields: ['config'] });
    expect(bad.rows).toHaveLength(0);
  });

  it('configNumber: se valida el formato (KZ- y 7 caracteres del alfabeto) y se compara con la configuración recibida', async () => {
    const mine = configNumber(CONFIG, normalize(CONFIG, fullConfig).selection);
    // formato inválido: 400 con el campo, sin guardar
    for (const bad of ['', 'KZ-', 'KZ-ABCDEF', 'KZ-ABCDEFGH', ' ' + mine, mine + ' ', mine.toLowerCase(), 'XX-' + mine.slice(3), mine.replace('-', ''), 0, true, {}, []]) {
      const { env, rows } = fakeEnv();
      const res = await handleQuote(req(validBody({ config: fullConfig, configNumber: bad })), env, deps);
      expect([bad, res.status]).toEqual([bad, 400]);
      expect(await res.json()).toMatchObject({ error: 'invalid', fields: ['configNumber'] });
      expect(rows).toHaveLength(0);
    }
    // null o ausente: se acepta (cliente viejo) y vale el calculado
    for (const none of [null, undefined]) {
      const { env, rows } = fakeEnv();
      const res = await handleQuote(req(validBody({ config: fullConfig, configNumber: none })), env, deps);
      expect(res.status).toBe(201);
      expect(await res.json()).toMatchObject({ configNumber: mine });
      expect(JSON.parse((rows[0] as string[])[4])).toMatchObject({ configNumber: mine });
    }
    // bien formado pero de otra configuración: no se rechaza; la respuesta, la base y el email llevan el del servidor,
    // y el recibido queda anotado aparte para poder revisarlo
    const other = configNumber(CONFIG, normalize(CONFIG, { model: 'TZP-22' }).selection);
    expect(other).not.toBe(mine);
    const { env, rows, sent } = fakeEnv({ email: true });
    const res = await handleQuote(req(validBody({ config: fullConfig, configNumber: other })), env, deps);
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ configNumber: mine });
    expect(JSON.parse((rows[0] as string[])[4])).toMatchObject({ configNumber: mine, clientConfigNumber: other });
    const mail = text((sent[0] as { raw: string }).raw);
    expect(mail).toContain(mine);
    expect(mail).not.toContain(other);
  });

  it('el número de la respuesta es el de la configuración ya normalizada (lo que se guarda), no el de lo que llegó', async () => {
    // suspensión hidráulica y eje direccional en un TZP-22: no existen para ese modelo; el número corresponde a lo guardado
    const sent = { model: 'TZP-22', suspension: 'hydraulic', steering_axle: true };
    const stored = normalize(CONFIG, sent).selection;
    expect(stored.suspension).not.toBe('hydraulic');
    expect(stored.steering_axle).toBe(false);
    const { env, rows } = fakeEnv();
    const res = await handleQuote(req(validBody({ config: sent })), env, deps);
    const body = await res.json() as { configNumber: string; total: number };
    expect(body.configNumber).toBe(configNumber(CONFIG, stored));
    expect(body.total).toBe(computePrice(stored, CONFIG).total);
    expect(configNumber(CONFIG, JSON.parse((rows[0] as string[])[3]))).toBe(body.configNumber);
  });
});

describe('F-109: el idioma del navegador tampoco se guarda', () => {
  it('el locale que mande un cliente viejo no llega a la base', async () => {
    const { env, rows } = fakeEnv();
    await handleQuote(req(validBody({ locale: 'xx-SECRET' })), env, deps);
    const r = rows[0] as unknown[];
    expect(r[15]).toBeNull();
    expect(JSON.stringify(r)).not.toContain('xx-SECRET');
  });

  it('el texto de Privacy nombra lo que se envía y lo que no', () => {
    const items = (CONFIG.ui.privacy as { items: Record<string, string> }).items;
    for (const word of ['name', 'e-mail', 'company', 'phone', 'country', 'message', 'consent', 'configuration', 'number', 'total', 'date and time']) expect(items.order).toContain(word);
    expect(items.order_not).toMatch(/language/);
    expect(items.order_not).toMatch(/browser or device identifier/);
    expect(items.local).toMatch(/offline/);
  });
});
