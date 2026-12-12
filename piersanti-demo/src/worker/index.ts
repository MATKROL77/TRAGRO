/**
 * Worker de la demo Piersanti: sirve el build desde KV (ASSETS) y recibe los pedidos en POST /api/pedido.
 * El pedido se valida y el precio se recalcula en el servidor con el mismo código del configurador
 * (sanitizeConfig + resolve + computePrice). Se guarda en D1 (tabla pedidos). Sin email: queda apagado
 * hasta que el usuario dé un destino (irá como secreto del Worker, nunca en el repo).
 */
import { sanitizeConfig } from '../domain/catalog';
import { resolve, isValid } from '../domain/rules';
import { computePrice } from '../domain/pricing';
import type { Configuration } from '../domain/types';

interface KV {
  get(key: string, opts: { type: 'arrayBuffer' }): Promise<ArrayBuffer | null>;
}
interface D1 {
  prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown> } };
}
interface Limiter {
  limit(o: { key: string }): Promise<{ success: boolean }>;
}
interface Env {
  ASSETS: KV;
  PEDIDOS?: D1;
  LIMITER?: Limiter;
}

const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
  json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp',
  woff2: 'font/woff2', wasm: 'application/wasm', ktx2: 'image/ktx2', woff: 'font/woff', ttf: 'font/ttf', hdr: 'application/octet-stream',
  ico: 'image/x-icon', txt: 'text/plain; charset=utf-8', webmanifest: 'application/manifest+json',
};
const MAX_BODY = 16 * 1024;
const NOINDEX = 'noindex, nofollow';

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': NOINDEX, ...extra } });

const str = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : '');
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

export interface OrderContact {
  name: string;
  company: string;
  phone: string;
  email: string;
  locality: string;
  message: string;
}

/** Valida el cuerpo del pedido. Devuelve el error (código) o los datos normalizados. */
export function parseOrder(raw: unknown): { error: string } | { config: Configuration; contact: OrderContact; clientTotal: number | null; honeypot: boolean } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: 'bad-json' };
  const r = raw as Record<string, unknown>;
  const honeypot = typeof r.website === 'string' && r.website.trim() !== '';
  const c = (r.contact && typeof r.contact === 'object' ? r.contact : {}) as Record<string, unknown>;
  const contact: OrderContact = {
    name: str(c.name, 120),
    company: str(c.company, 160),
    phone: str(c.phone, 40),
    email: str(c.email, 160),
    locality: str(c.locality, 120),
    message: str(c.message, 2000),
  };
  if (!contact.name) return { error: 'name-required' };
  if (!contact.phone && !contact.email) return { error: 'contact-required' };
  if (contact.email && !EMAIL.test(contact.email)) return { error: 'bad-email' };
  if (contact.phone && !/^[+\d][\d\s().-]{5,39}$/.test(contact.phone)) return { error: 'bad-phone' };
  if (r.consent !== true) return { error: 'consent-required' };
  const cfgIn = r.config && typeof r.config === 'object' ? (r.config as Partial<Configuration>) : null;
  if (!cfgIn || cfgIn.family !== 'draper') return { error: 'bad-config' };
  const config = resolve(sanitizeConfig(cfgIn)).config;
  if (!isValid(config)) return { error: 'bad-config' };
  const ct = Number(r.clientTotal);
  return { config, contact, clientTotal: Number.isFinite(ct) ? Math.round(ct) : null, honeypot };
}

/** Referencia legible del pedido: PS-AAMMDD-XXXX. */
export function orderRef(now = new Date()): string {
  const d = now.toISOString().slice(2, 10).replace(/-/g, '');
  const rnd = crypto.getRandomValues(new Uint8Array(3));
  const code = Array.from(rnd, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 4).toUpperCase();
  return `PS-${d}-${code}`;
}

async function savePedido(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, { Allow: 'POST' });
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({ ok: false, error: 'origin' }, 403);
  if (!(request.headers.get('content-type') ?? '').includes('application/json')) return json({ ok: false, error: 'content-type' }, 415);
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > MAX_BODY) return json({ ok: false, error: 'too-large' }, 413);
  const buf = await request.arrayBuffer();
  if (buf.byteLength > MAX_BODY) return json({ ok: false, error: 'too-large' }, 413);
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(buf));
  } catch {
    return json({ ok: false, error: 'bad-json' }, 400);
  }
  const ip = request.headers.get('cf-connecting-ip') ?? 'local';
  if (env.LIMITER) {
    const { success } = await env.LIMITER.limit({ key: ip });
    if (!success) return json({ ok: false, error: 'rate-limited' }, 429, { 'Retry-After': '60' });
  }
  const p = parseOrder(raw);
  if ('error' in p) return json({ ok: false, error: p.error }, 400);
  const ref = orderRef();
  // honeypot con contenido: respondemos como si estuviera todo bien, sin guardar
  if (p.honeypot) return json({ ok: true, ref }, 201);
  const price = computePrice(p.config, 'local');
  if (!env.PEDIDOS) return json({ ok: false, error: 'no-storage' }, 503);
  try {
    await env.PEDIDOS.prepare(
      `INSERT INTO pedidos (ref, created_at, config_json, price_json, total_usd, client_total_usd, total_mismatch, name, company, phone, email, locality, message, consent, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'nuevo')`,
    )
      .bind(
        ref,
        new Date().toISOString(),
        JSON.stringify(p.config),
        JSON.stringify(price),
        price.total,
        p.clientTotal,
        p.clientTotal !== null && p.clientTotal !== price.total ? 1 : 0,
        p.contact.name,
        p.contact.company || null,
        p.contact.phone || null,
        p.contact.email || null,
        p.contact.locality || null,
        p.contact.message || null,
      )
      .run();
  } catch {
    return json({ ok: false, error: 'storage' }, 500);
  }
  return json({ ok: true, ref, total: price.total }, 201);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/pedido') return savePedido(request, env);
    if (url.pathname.startsWith('/api/')) return json({ ok: false, error: 'not-found' }, 404);
    if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': NOINDEX } });
    let path = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    if (path === '') path = 'index.html';
    let body = await env.ASSETS.get(path, { type: 'arrayBuffer' });
    if (body === null && !path.includes('.')) {
      path = 'index.html';
      body = await env.ASSETS.get(path, { type: 'arrayBuffer' });
    }
    if (body === null) return new Response('Not found', { status: 404, headers: { 'X-Robots-Tag': NOINDEX } });
    const ext = path.split('.').pop() ?? '';
    const headers = new Headers({
      'Content-Type': TYPES[ext] ?? 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Robots-Tag': NOINDEX,
      'Cache-Control': path.startsWith('assets/') ? 'public, max-age=31536000, immutable' : path === 'index.html' || path === 'sw.js' ? 'no-cache' : 'public, max-age=3600',
    });
    // sólo se puede insertar en un iframe desde la propia demo o desde la web de Piersanti (modo ?embed)
    if (ext === 'html') headers.set('Content-Security-Policy', "frame-ancestors 'self' https://piersanti.com.ar https://*.piersanti.com.ar");
    if (['hdr', 'json', 'svg', 'js', 'css', 'html', 'wasm', 'txt'].includes(ext) && /\bgzip\b/.test(request.headers.get('accept-encoding') ?? '')) headers.set('Content-Encoding', 'gzip');
    return new Response(body, { headers });
  },
};
