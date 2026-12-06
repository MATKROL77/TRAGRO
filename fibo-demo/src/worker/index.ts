// Worker del demo: las rutas /api/* llegan acá (run_worker_first); el resto lo sirve Static Assets.
import raw from '../config/fibo-collect-config.json';
import { assertConfig } from '../config/validate';
import type { FiboConfig, Selection } from '../config/types';
import { computePrice, type PriceResult } from '../core/price';
import { normalize } from '../core/rules';
import { buildSummary, summaryText } from '../core/summary';
import { money, t } from '../core/text';
import { hasEmbeddedAssets, serveEmbedded } from './assets';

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

let CONFIG: FiboConfig | null = null;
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

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  });
}

export interface Contact {
  name: string; company: string; email: string; phone: string; country: string; message: string; consent: boolean; website: string;
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;

function str(v: unknown, max: number): string | null {
  if (v === undefined || v === null) return '';
  if (typeof v !== 'string') return null;
  const s = v.trim();
  return s.length <= max ? s : null;
}

/** Valida el cuerpo. Devuelve los campos con error o los datos limpios. */
export function parseBody(body: unknown): { errors: string[]; data?: { config: Partial<Selection>; contact: Contact; clientTotal: number | null; locale: string; userAgent: string } } {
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
    company: field('company', 160, true),
    email: field('email', 200, true),
    phone: field('phone', 40, false),
    country: field('country', 80, true),
    message: field('message', 2000, false),
    consent: c.consent === true,
    website: typeof c.website === 'string' ? c.website : '',
  };
  if (contact.email && !EMAIL_RE.test(contact.email)) errors.push('email');
  if (!contact.consent) errors.push('consent');
  const clientTotal = typeof b.clientTotal === 'number' && Number.isFinite(b.clientTotal) ? Math.round(b.clientTotal) : null;
  const locale = (str(b.locale, 35) ?? '').slice(0, 35);
  const userAgent = typeof b.userAgent === 'string' ? b.userAgent.slice(0, 200) : '';
  return errors.length ? { errors: [...new Set(errors)] } : { errors, data: { config, contact, clientTotal, locale, userAgent } };
}

function b64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export function buildEmail(cfg: FiboConfig, opts: { id: string; from: string; to: string; date: Date; selection: Selection; price: PriceResult; contact: Contact; clientTotal: number | null }): { subject: string; raw: string; text: string } {
  const { id, price, contact, selection } = opts;
  const subject = t(cfg, 'quote.email_subject', { model: price.model, id });
  const F = (k: string) => t(cfg, `quote.fields.${k}`);
  const contactLines = [
    `${F('name')}: ${contact.name}`,
    `${F('company')}: ${contact.company}`,
    `${F('email')}: ${contact.email}`,
    contact.phone ? `${F('phone')}: ${contact.phone}` : '',
    `${F('country')}: ${contact.country}`,
    contact.message ? `${F('message')}: ${contact.message}` : '',
    t(cfg, 'quote.email_consent_given'),
  ].filter(Boolean);
  const differ = opts.clientTotal !== null && opts.clientTotal !== price.total
    ? ['', t(cfg, 'quote.email_totals_differ', { client: money(cfg, opts.clientTotal), server: money(cfg, price.total) })]
    : [];
  const text = [
    subject,
    '',
    summaryText(cfg, buildSummary(cfg, selection, price), price),
    ...differ,
    '',
    `${t(cfg, 'quote.email_contact_heading')}:`,
    ...contactLines,
  ].join('\r\n');
  const domain = opts.from.split('@')[1] ?? 'localhost';
  const raw = [
    `From: ${opts.from}`,
    `To: ${opts.to}`,
    `Subject: =?UTF-8?B?${b64(subject)}?=`,
    `Message-ID: <${id}@${domain}>`,
    `Date: ${opts.date.toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    (b64(text).match(/.{1,76}/g) ?? []).join('\r\n'),
  ].join('\r\n');
  return { subject, raw, text };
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
  const { config, contact, clientTotal, locale, userAgent } = parsed.data;

  const selection = normalize(cfg, config).selection;
  const price = computePrice(selection, cfg);
  const differ = clientTotal !== null && clientTotal !== price.total;
  const id = deps.uuid();
  const now = deps.now();

  await env.DB.prepare(
    `INSERT INTO quotes (id, created_at, config_json, price_json, client_total, server_total, totals_differ, name, company, email, phone, country, message, consent, locale, user_agent, status)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, 'new')`,
  ).bind(
    id, now.toISOString(), JSON.stringify(selection), JSON.stringify({ lines: price.lines, total: price.total }),
    clientTotal, price.total, differ ? 1 : 0,
    contact.name, contact.company, contact.email, contact.phone || null, contact.country, contact.message || null,
    1, locale || null, userAgent || null,
  ).run();

  const to = env.QUOTE_EMAIL_TO?.trim();
  const from = env.QUOTE_EMAIL_FROM?.trim();
  if (env.SEND_EMAIL && to && from) {
    try {
      const mail = buildEmail(cfg, { id, from, to, date: now, selection, price, contact, clientTotal });
      await env.SEND_EMAIL.send(await deps.createEmail(from, to, mail.raw));
    } catch (e) {
      console.warn('quote email failed', { id, error: (e as Error).name });
    }
  } else {
    console.warn('quote email not configured; quote stored', { id });
  }
  return json(201, { id });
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
    if (env.ASSETS && !hasEmbeddedAssets()) return env.ASSETS.fetch(request);
    return serveEmbedded(request, env.ASSETS_KV);
  },
} satisfies ExportedHandler<Env>;
