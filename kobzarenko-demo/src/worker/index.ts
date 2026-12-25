// Worker del demo: las rutas /api/* llegan acá (run_worker_first); el resto lo sirve Static Assets.
import raw from '../config/kobzarenko-config.json';
import { assertConfig } from '../config/validate';
import type { KzConfig, Selection } from '../config/types';
import { CONFIG_NUMBER_RE, configNumber } from '../core/config-id';
import { computePrice, type PriceResult } from '../core/price';
import { normalize } from '../core/rules';
import { hasEmbeddedAssets, serveEmbedded } from './assets';
import { ASSETS } from './assets.generated';
import { LOGO_SVG } from './brand-logo';
import { t } from '../core/text';
import { EMAIL_RE } from '../core/contact';
import { buildMime, renderQuoteEmail } from './email';

export interface Env {
  /** Binding de Static Assets (opcional: en este entorno se usan archivos embebidos). */
  ASSETS?: Fetcher;
  DB: D1Database;
  /** HDRI, texturas y transcoder (ver scripts/kv-assets.mjs). */
  ASSETS_KV?: KVNamespace;
  QUOTE_LIMITER?: { limit(opts: { key: string }): Promise<{ success: boolean }> };
  SEND_EMAIL?: { send(message: unknown): Promise<void> };
  QUOTE_EMAIL_TO?: string;
  QUOTE_EMAIL_FROM?: string;
}

export interface Deps {
  /** Crea el mensaje para la binding send_email (inyectable en tests). */
  createEmail(from: string, to: string, raw: string): Promise<unknown>;
  uuid(): string;
  now(): Date;
}

const MAX_BODY = 32 * 1024;

let CONFIG: KzConfig | null = null;
let CONFIG_ERROR: string | null = null;
try {
  CONFIG = assertConfig(raw);
} catch (e) {
  CONFIG_ERROR = (e as Error).message;
}

const defaultDeps: Deps = {
  async createEmail(from, to, rawMessage) {
    const mod = (await import('cloudflare:email')) as { EmailMessage: new (f: string, t: string, r: string) => unknown };
    return new mod.EmailMessage(from, to, rawMessage);
  },
  uuid: () => crypto.randomUUID(),
  now: () => new Date(),
};

/**
 * Política de contenido ajustada a lo que la app usa: scripts y fuentes propios, el CSS va inline en el HTML,
 * imágenes en data:/blob: (capturas, miniaturas, PDF), un worker propio para el HDR, y nadie puede incrustarla en un marco.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  // el video de la configuración se arma en el navegador y se muestra desde un blob
  "media-src 'self' blob:",
  "connect-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** Solo HTTPS durante un año, también en subdominios (el navegador la ignora si la respuesta llegó por HTTP, como en desarrollo). */
const HSTS = 'max-age=31536000; includeSubDomains';

/** Agrega HTTPS estricto y la protección contra marcos a toda respuesta, y la CSP a los documentos HTML. */
function secured(res: Response): Response {
  const headers = new Headers(res.headers);
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Strict-Transport-Security', HSTS);
  if ((headers.get('Content-Type') ?? '').includes('text/html')) headers.set('Content-Security-Policy', CSP);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

/** Montserrat de la app, si los archivos del build están embebidos (nombres con hash): la 404 usa la misma letra. */
function brandFonts(): string {
  let css = '';
  for (const weight of [400, 700]) {
    const re = new RegExp(`^/assets/montserrat-latin-${weight}-normal-[\\w-]+\\.woff2$`);
    const path = Object.keys(ASSETS).find((p) => re.test(p));
    if (path) css += `@font-face{font-family:Montserrat;font-weight:${weight};font-display:swap;src:url(${path}) format("woff2")}`;
  }
  return css;
}

const escapeText = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Página 404 con el logo, la letra y los colores de la marca. Textos de ui.notfound (con respaldo si la config no cargó). */
function notFoundPage(method: string): Response {
  const cfg = CONFIG;
  const text = (key: string, fallback: string) => { try { return cfg ? t(cfg, `notfound.${key}`) || fallback : fallback; } catch { return fallback; } };
  const color = (key: string, fallback: string) => { const v = cfg?.brand.colors[key]?.value; return typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v) ? v : fallback; };
  const ink = color('ink', '#262626'), accent = color('accent', '#f2b800'), olive = color('olive_dark', '#3e4430');
  const title = escapeText(text('title', 'Page not found'));
  const css = `${brandFonts()}*{box-sizing:border-box}html{height:100%}`
    + `body{margin:0;min-height:100%;display:grid;place-items:center;padding:24px;background:#f4f5f1;color:${ink};font:16px/1.5 Montserrat,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}`
    + `main{width:100%;max-width:30rem;padding:32px 28px;border-radius:16px;background:#fff;box-shadow:0 1px 2px rgb(0 0 0/.06),0 12px 32px rgb(0 0 0/.08)}`
    + `.logo{display:block;width:205px;max-width:70%;height:auto}.logo svg{display:block;width:100%;height:auto}`
    + `.code{margin:28px 0 0;font-size:.75rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${olive}}`
    + `h1{margin:4px 0 8px;font-size:1.5rem;line-height:1.25;font-weight:700}p{margin:0 0 20px}`
    + `a.cta{display:inline-flex;align-items:center;min-height:44px;padding:0 22px;border-radius:999px;background:${accent};color:${ink};font-weight:700;text-decoration:none}`
    + `a.cta:focus-visible{outline:3px solid ${olive};outline-offset:2px}`;
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${title}</title><style>${css}</style></head>`
    + `<body><main><span class="logo" role="img" aria-label="${escapeText(cfg?.brand.name ?? 'Kobzarenko')}">${LOGO_SVG}</span>`
    + `<p class="code">${escapeText(text('code', 'Error 404'))}</p><h1>${title}</h1>`
    + `<p>${escapeText(text('body', 'This address is not part of the ATLANT TZP configurator.'))}</p>`
    + `<a class="cta" href="/">${escapeText(text('cta', 'Open the configurator'))}</a></main></body></html>`;
  return new Response(method === 'HEAD' ? null : body, {
    status: 404,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Strict-Transport-Security': HSTS,
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      'Strict-Transport-Security': HSTS,
      ...extra,
    },
  });
}

export interface Contact {
  name: string; company: string; email: string; phone: string; country: string; message: string; consent: boolean; website: string;
}


function str(v: unknown, max: number): string | null {
  if (v === undefined || v === null) return '';
  if (typeof v !== 'string') return null;
  const s = v.trim();
  return s.length <= max ? s : null;
}

/** Valida el cuerpo. Devuelve los campos con error o los datos limpios. */
export function parseBody(body: unknown): { errors: string[]; data?: { config: Partial<Selection>; contact: Contact; clientTotal: number | null; configNumber: string | null } } {
  const errors: string[] = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { errors: ['body'] };
  const b = body as Record<string, unknown>;
  const c = (b.contact && typeof b.contact === 'object' ? b.contact : {}) as Record<string, unknown>;

  const config: Partial<Selection> = {};
  if (!b.config || typeof b.config !== 'object' || Array.isArray(b.config)) errors.push('config');
  else {
    const entries = Object.entries(b.config as Record<string, unknown>);
    if (entries.length > 80) errors.push('config');
    for (const [k, v] of entries) {
      if (!/^[a-z0-9_]{1,40}$/.test(k)) { errors.push('config'); break; }
      if (typeof v === 'string' && v.length <= 40) config[k] = v;
      else if (typeof v === 'number' && Number.isFinite(v)) config[k] = v;
      else if (typeof v === 'boolean') config[k] = v;
      else { errors.push('config'); break; }
    }
  }
  const field = (k: keyof Contact, max: number, required: boolean): string => {
    const s = str(c[k], max);
    if (s === null || (required && !s)) { errors.push(k); return ''; }
    return s;
  };
  const contact: Contact = {
    name: field('name', 120, true),
    company: field('company', 160, false),
    email: field('email', 200, true),
    phone: field('phone', 40, false),
    country: field('country', 80, false),
    message: field('message', 2000, false),
    consent: c.consent === true,
    website: typeof c.website === 'string' ? c.website : '',
  };
  if (contact.email && !EMAIL_RE.test(contact.email)) errors.push('email');
  if (!contact.consent) errors.push('consent');
  const clientTotal = typeof b.clientTotal === 'number' && Number.isFinite(b.clientTotal) ? Math.round(b.clientTotal) : null;
  // El navegador del cliente (userAgent) no se usa para nada: ni se lee ni se guarda, aunque un cliente viejo lo mande.
  // Número de configuración que vio el cliente: opcional (clientes viejos no lo mandan); si viene, tiene que tener el formato.
  let clientNumber: string | null = null;
  if (b.configNumber !== undefined && b.configNumber !== null) {
    if (typeof b.configNumber === 'string' && CONFIG_NUMBER_RE.test(b.configNumber)) clientNumber = b.configNumber;
    else errors.push('configNumber');
  }
  return errors.length ? { errors: [...new Set(errors)] } : { errors, data: { config, contact, clientTotal, configNumber: clientNumber } };
}

/** Email del pedido (multipart/alternative, ver ./email.ts). Reply-To: el cliente. */
export function buildEmail(cfg: KzConfig, opts: { id: string; from: string; to: string; date: Date; selection: Selection; price: PriceResult; contact: Contact; clientTotal: number | null; configNumber?: string }): { subject: string; raw: string; text: string; html: string } {
  const mail = renderQuoteEmail(cfg, opts);
  const raw = buildMime({ id: opts.id, from: opts.from, to: opts.to, date: opts.date, replyTo: { name: opts.contact.name, email: opts.contact.email }, mail });
  return { ...mail, raw };
}

export async function handleQuote(request: Request, env: Env, deps: Deps = defaultDeps): Promise<Response> {
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' }, { Allow: 'POST' });
  const origin = request.headers.get('Origin');
  if (!origin || origin !== new URL(request.url).origin) return json(403, { error: 'forbidden_origin' });
  if (!(request.headers.get('Content-Type') ?? '').toLowerCase().startsWith('application/json')) return json(415, { error: 'unsupported_media_type' });
  const declared = Number(request.headers.get('Content-Length') ?? '0');
  if (declared > MAX_BODY) return json(413, { error: 'payload_too_large' });

  if (env.QUOTE_LIMITER) {
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const { success } = await env.QUOTE_LIMITER.limit({ key: ip });
    if (!success) return json(429, { error: 'rate_limited' }, { 'Retry-After': '60' });
  }

  const buf = await request.arrayBuffer();
  if (buf.byteLength > MAX_BODY) return json(413, { error: 'payload_too_large' });
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(buf));
  } catch {
    return json(400, { error: 'invalid_json' });
  }

  // Honeypot: parece éxito, no guarda nada.
  const hp = (body as { contact?: { website?: unknown } })?.contact?.website;
  if (typeof hp === 'string' && hp.trim() !== '') return json(200, { ok: true });

  const parsed = parseBody(body);
  if (!parsed.data) return json(400, { error: 'invalid', fields: parsed.errors });
  const cfg = CONFIG!;
  const { config, contact, clientTotal } = parsed.data;

  const selection = normalize(cfg, config).selection;
  const price = computePrice(selection, cfg);
  const differ = clientTotal !== null && clientTotal !== price.total;
  // El número se recalcula acá sobre la selección normalizada (el del cliente solo se guarda si difiere).
  const number = configNumber(cfg, selection);
  const id = deps.uuid();
  const now = deps.now();

  await env.DB.prepare(
    `INSERT INTO quotes (id, created_at, config_json, price_json, client_total, server_total, totals_differ, name, company, email, phone, country, message, consent, locale, user_agent, status)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, 'new')`,
  ).bind(
    id, now.toISOString(), JSON.stringify(selection), JSON.stringify({ lines: price.lines, total: price.total, configNumber: number, ...(parsed.data.configNumber && parsed.data.configNumber !== number ? { clientConfigNumber: parsed.data.configNumber } : {}) }),
    clientTotal, price.total, differ ? 1 : 0,
    contact.name, contact.company, contact.email, contact.phone || null, contact.country, contact.message || null,
    // locale y user_agent: columnas que ya no se llenan (no se guarda idioma ni identificador del navegador)
    1, null, null,
  ).run();

  const to = env.QUOTE_EMAIL_TO?.trim();
  const from = env.QUOTE_EMAIL_FROM?.trim();
  if (env.SEND_EMAIL && to && from) {
    try {
      const mail = buildEmail(cfg, { id, from, to, date: now, selection, price, contact, clientTotal, configNumber: number });
      await env.SEND_EMAIL.send(await deps.createEmail(from, to, mail.raw));
    } catch (e) {
      console.warn('quote email failed', { id, error: (e as Error).name });
    }
  } else {
    console.warn('quote email not configured; quote stored', { id });
  }
  // número y total recalculados acá: son los que la confirmación le muestra al cliente
  return json(201, { id, configNumber: number, total: price.total });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      if (CONFIG_ERROR) {
        console.error('invalid config', CONFIG_ERROR.slice(0, 300));
        return json(500, { error: 'config_invalid' });
      }
      if (url.pathname === '/api/quote') {
        try {
          return await handleQuote(request, env);
        } catch (e) {
          console.error('quote failed', (e as Error).name);
          return json(500, { error: 'internal' });
        }
      }
      return json(404, { error: 'not_found' });
    }
    // Rutas que no son de la app (sin extensión y distintas de "/"): 404 con una página mínima, no la app con 200.
    if (url.pathname !== '/' && !/\.[a-z0-9]+$/i.test(url.pathname)) return notFoundPage(request.method);
    const res = env.ASSETS && !hasEmbeddedAssets() ? await env.ASSETS.fetch(request) : await serveEmbedded(request, env.ASSETS_KV);
    return secured(res);
  },
} satisfies ExportedHandler<Env>;
