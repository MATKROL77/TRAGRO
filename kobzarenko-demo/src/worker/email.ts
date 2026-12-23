// Email del pedido de cotización: multipart/alternative (texto + HTML con tablas y estilos en línea).
// Bloques: de un vistazo, contacto, datos de la planta, opciones agrupadas por paso, precio.
import type { KzConfig, Selection } from '../config/types';
import type { PriceResult } from '../core/price';
import { extrasCount, extrasLabel, groupOptions, includedLine, optionsText, plantFacts, TEXT_WIDTH, textRow, wrapText, type OptionGroup } from '../core/summary';
import { money, t } from '../core/text';
import { encodeSelection } from '../ui/url-state';

/** Base del enlace "Open this configuration". */
export const SHARE_BASE = 'https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/';

export interface QuoteContact { name: string; company: string; email: string; phone: string; country: string; message: string }

export interface QuoteEmailInput {
  id: string;
  date: Date;
  selection: Selection;
  price: PriceResult;
  contact: QuoteContact;
  clientTotal: number | null;
  /** Número de configuración (KZ-…), el mismo que ve el cliente en el resumen y el PDF. */
  configNumber?: string;
}

export interface QuoteEmail { subject: string; text: string; html: string }

// ---------- Utilidades ----------

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Texto multilínea del cliente: escapado y con saltos de línea como <br>. */
function htmlMultiline(s: string): string {
  return escapeHtml(s.replace(/\r\n?/g, '\n')).replace(/\n/g, '<br>');
}

/** Una sola línea: sin CR/LF ni otros controles (evita inyección de cabeceras y filas falsas). */
export function oneLine(s: string): string {
  // eslint-disable-next-line no-control-regex
  return s.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/ {2,}/g, ' ').trim();
}

export function shareLink(cfg: KzConfig, sel: Selection): string {
  return `${SHARE_BASE}${encodeSelection(cfg, sel)}`;
}

function quoteDate(d: Date): string {
  return `${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }).format(d)} UTC`;
}

function clean(c: QuoteContact): QuoteContact {
  return { name: oneLine(c.name), company: oneLine(c.company), email: oneLine(c.email), phone: oneLine(c.phone), country: oneLine(c.country), message: c.message.replace(/\r\n?/g, '\n').trim() };
}

interface View {
  subject: string;
  modelLabel: string;
  total: string;
  date: string;
  link: string;
  number: string;
  contact: QuoteContact;
  facts: { label: string; value: string }[];
  groups: OptionGroup[];
  extrasCount: number;
  optionsSum: number;
  head: { label: string; amount: number }[];
  differ: string;
}

function view(cfg: KzConfig, input: QuoteEmailInput): View {
  const { price } = input;
  const contact = clean(input.contact);
  const groups = groupOptions(cfg, price);
  const total = money(cfg, price.total);
  // empresa y país son opcionales: el asunto usa lo que haya (empresa o nombre; país solo si vino)
  const who = contact.company || contact.name;
  const subject = oneLine(contact.country
    ? t(cfg, 'quote.email_subject', { model: price.model, total, company: who, country: contact.country })
    : t(cfg, 'quote.email_subject_short', { model: price.model, total, company: who }));
  return {
    subject,
    modelLabel: t(cfg, `models.${price.model}.label`),
    total,
    date: quoteDate(input.date),
    link: shareLink(cfg, input.selection),
    number: input.configNumber ?? '',
    contact,
    facts: plantFacts(cfg, input.selection),
    groups,
    extrasCount: groups.reduce((s, g) => s + extrasCount(g), 0),
    optionsSum: groups.reduce((s, g) => s + g.subtotal, 0),
    head: price.lines.filter((l) => l.kind === 'base'),
    differ: input.clientTotal !== null && input.clientTotal !== price.total
      ? t(cfg, 'quote.email_totals_differ', { client: money(cfg, input.clientTotal), server: total })
      : '',
  };
}

// ---------- Texto plano ----------

function kv(label: string, value: string, col = 19): string[] {
  const lines = wrapText(value, TEXT_WIDTH - col);
  return lines.map((l, i) => `${i ? '' : label}`.padEnd(col) + l);
}

function heading(title: string, right = ''): string[] {
  return [...textRow(title.toUpperCase(), right), '-'.repeat(TEXT_WIDTH)];
}

function renderText(cfg: KzConfig, v: View, id: string): string {
  const Q = (k: string, vars?: Record<string, string | number>) => t(cfg, `quote.${k}`, vars);
  const L = (k: string) => Q(`email_labels.${k}`);
  const c = v.contact;
  const out: string[] = [
    ...wrapText(`${Q('email_title').toUpperCase()} · ${Q('email_kicker')}`, TEXT_WIDTH),
    '='.repeat(TEXT_WIDTH),
    ...kv(Q('email_model'), v.modelLabel),
    ...kv(Q('email_total'), v.total),
    ...kv(Q('email_date'), v.date),
    ...kv(Q('email_request_id'), id),
    ...(v.number ? kv(Q('email_config_number'), v.number) : []),
    '',
    `${Q('email_open')}:`,
    // La URL va entera en su línea: cortarla rompería el enlace.
    v.link,
    '',
    ...heading(Q('email_contact_heading')),
    ...kv(L('name'), c.name),
    ...(c.company ? kv(L('company'), c.company) : []),
    ...kv(L('email'), c.email),
    ...(c.phone ? kv(L('phone'), c.phone) : []),
    ...(c.country ? kv(L('country'), c.country) : []),
  ];
  if (c.message) {
    out.push('', `${Q('email_message')}:`);
    for (const line of wrapText(c.message, TEXT_WIDTH - 2)) out.push(`> ${line}`.trimEnd());
  }
  out.push('', ...heading(Q('email_plant_heading')));
  for (const f of v.facts) out.push(...kv(f.label, f.value));
  out.push('', ...textRow(`${Q('email_options_heading').toUpperCase()} · ${extrasLabel(cfg, v.extrasCount)}`, v.extrasCount ? money(cfg, v.optionsSum) : ''), '='.repeat(TEXT_WIDTH));
  out.push(...optionsText(cfg, v.groups));
  out.push('', ...heading(Q('email_price_heading')));
  for (const l of v.head) out.push(...textRow(l.label, money(cfg, l.amount)));
  out.push(...textRow(t(cfg, 'summary.options_subtotal'), money(cfg, v.optionsSum)));
  out.push('='.repeat(TEXT_WIDTH), ...textRow(t(cfg, 'price.total_label').toUpperCase(), v.total));
  out.push(...wrapText(`${t(cfg, 'price.disclaimer')}. ${t(cfg, 'price.terms')}`, TEXT_WIDTH));
  if (v.differ) out.push('', ...wrapText(`! ${v.differ}`, TEXT_WIDTH, '  '));
  out.push('', ...wrapText(Q('email_reply_hint', { name: c.name }), TEXT_WIDTH), Q('email_consent_given'));
  return out.map((l) => l.trimEnd()).join('\n');
}

// ---------- HTML ----------

const C = {
  page: '#eff1ec', card: '#ffffff', line: '#e2e5dc', head: '#22201e', headSub: '#c9d3bd',
  text: '#262626', muted: '#5f645a', faint: '#7b8074', brand: '#3e4430', accent: '#f2b800', accentText: '#22201e',
  groupBg: '#f3f5ef', noteBg: '#fff7e0', noteLine: '#e8a800', warnBg: '#fdecea', warnLine: '#d93025',
};
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const NUM = 'white-space:nowrap;font-variant-numeric:tabular-nums;';

const DARK_CSS = `
:root{color-scheme:light dark;supported-color-schemes:light dark}
@media (prefers-color-scheme:dark){
.e-page{background:#121310!important}
.e-card{background:#1b1d18!important;border-color:#31342b!important}
.e-tx{color:#e6ecea!important}
.e-mu{color:#a2adaa!important}
.e-br{color:#c9d3bd!important}
.e-ln{border-color:#31342b!important}
.e-gh{background:#24271f!important}
.e-note{background:#2b2512!important}
.e-warn{background:#311a18!important}
.e-link{color:#f2b800!important}
}
[data-ogsc] .e-tx{color:#e6ecea!important}
[data-ogsc] .e-mu{color:#a2adaa!important}
[data-ogsc] .e-br{color:#c9d3bd!important}
@media only screen and (max-width:620px){.e-card{width:100%!important}.e-pad{padding-left:18px!important;padding-right:18px!important}}`;

function section(title: string, body: string, right = ''): string {
  return `<tr><td class="e-pad e-ln" style="padding:22px 32px;border-top:1px solid ${C.line};">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>`
    + `<td class="e-mu" style="font:700 11px/16px ${FONT};letter-spacing:1.2px;text-transform:uppercase;color:${C.muted};padding:0 0 10px;">${escapeHtml(title)}</td>`
    + (right ? `<td align="right" class="e-mu" style="font:600 12px/16px ${FONT};color:${C.muted};padding:0 0 10px;${NUM}">${right}</td>` : '')
    + `</tr></table>${body}</td></tr>`;
}

function kvTable(rows: [string, string][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">`
    + rows.map(([k, val]) => `<tr><td class="e-mu" valign="top" width="110" style="width:110px;padding:4px 12px 4px 0;font:14px/20px ${FONT};color:${C.muted};">${escapeHtml(k)}</td>`
      + `<td class="e-tx" valign="top" style="padding:4px 0;font:600 14px/20px ${FONT};color:${C.text};word-break:break-word;">${val}</td></tr>`).join('')
    + `</table>`;
}

function groupTable(cfg: KzConfig, g: OptionGroup): string {
  const count = extrasLabel(cfg, extrasCount(g));
  const right = g.lines.length ? `${escapeHtml(count)} · <b style="${NUM}">${escapeHtml(money(cfg, g.subtotal))}</b>` : escapeHtml(count);
  let rows = `<tr><td class="e-gh e-br" bgcolor="${C.groupBg}" style="background:${C.groupBg};padding:8px 12px;font:700 14px/20px ${FONT};color:${C.brand};border-radius:6px 0 0 6px;">${escapeHtml(g.label)}</td>`
    + `<td class="e-gh e-br" bgcolor="${C.groupBg}" align="right" style="background:${C.groupBg};padding:8px 12px;font:13px/20px ${FONT};color:${C.brand};white-space:nowrap;border-radius:0 6px 6px 0;">${right}</td></tr>`;
  for (const l of g.lines) {
    const detail = l.detail ? `<br><span class="e-mu" style="font:12px/16px ${FONT};color:${C.faint};">${escapeHtml(l.detail)}</span>` : '';
    rows += `<tr><td class="e-tx e-ln" valign="top" style="padding:7px 12px;border-bottom:1px solid ${C.line};font:14px/20px ${FONT};color:${C.text};">${escapeHtml(l.label)}${detail}</td>`
      + `<td class="e-tx e-ln" valign="top" align="right" style="padding:7px 12px;border-bottom:1px solid ${C.line};font:14px/20px ${FONT};color:${C.text};${NUM}">${escapeHtml(money(cfg, l.amount))}</td></tr>`;
  }
  const inc = includedLine(cfg, g);
  if (inc) rows += `<tr><td colspan="2" class="e-mu" style="padding:6px 12px 0;font:12px/17px ${FONT};color:${C.faint};">${escapeHtml(inc)}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border-spacing:0;margin:0 0 14px;">${rows}</table>`;
}

function priceRow(label: string, amount: string, strong = false): string {
  const st = strong
    ? `padding:10px 0 2px;font:700 18px/24px ${FONT};color:${C.brand};border-top:2px solid ${C.brand};`
    : `padding:5px 0;font:14px/20px ${FONT};color:${C.text};`;
  const cls = strong ? 'e-br e-ln' : 'e-tx';
  return `<tr><td class="${cls}" style="${st}">${escapeHtml(label)}</td><td class="${cls}" align="right" style="${st}${NUM}">${escapeHtml(amount)}</td></tr>`;
}

function renderHtml(cfg: KzConfig, v: View, id: string): string {
  const Q = (k: string, vars?: Record<string, string | number>) => t(cfg, `quote.${k}`, vars);
  const L = (k: string) => Q(`email_labels.${k}`);
  const c = v.contact;
  const e = escapeHtml;
  const link = e(v.link);

  const glance = `<tr><td class="e-pad" bgcolor="${C.head}" style="background:${C.head};padding:26px 32px 28px;border-radius:10px 10px 0 0;">`
    + `<div style="font:700 11px/16px ${FONT};letter-spacing:1.2px;text-transform:uppercase;color:${C.headSub};">${e(Q('email_kicker'))} · ${e(Q('email_title'))}</div>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin-top:14px;"><tr>`
    + `<td valign="bottom" style="font:13px/18px ${FONT};color:${C.headSub};">${e(Q('email_model'))}<br><span style="font:700 26px/32px ${FONT};color:#ffffff;">${e(v.modelLabel)}</span></td>`
    + `<td valign="bottom" align="right" style="font:13px/18px ${FONT};color:${C.headSub};">${e(Q('email_total'))}<br><span style="font:700 26px/32px ${FONT};color:#ffffff;${NUM}">${e(v.total)}</span></td>`
    + `</tr></table>`
    + `<div style="margin-top:12px;font:13px/20px ${FONT};color:${C.headSub};">${e(Q('email_date'))}: <span style="color:#ffffff;">${e(v.date)}</span><br>${e(Q('email_request_id'))}: <span style="color:#ffffff;font-family:Consolas,Menlo,monospace;font-size:12px;">${e(id)}</span>${v.number ? `<br>${e(Q('email_config_number'))}: <span style="color:#ffffff;font-family:Consolas,Menlo,monospace;font-size:12px;">${e(v.number)}</span>` : ''}</div>`
    + `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px;"><tr><td bgcolor="${C.accent}" style="background:${C.accent};border-radius:6px;">`
    + `<a href="${link}" target="_blank" style="display:inline-block;padding:11px 20px;font:700 14px/20px ${FONT};color:${C.accentText};text-decoration:none;border-radius:6px;">${e(Q('email_open'))} &rarr;</a>`
    + `</td></tr></table></td></tr>`;

  const contactRows: [string, string][] = [
    [L('name'), e(c.name)],
    ...(c.company ? [[L('company'), e(c.company)] as [string, string]] : []),
    [L('email'), `<a class="e-link" href="mailto:${e(c.email)}" style="color:${C.brand};">${e(c.email)}</a>`],
    ...(c.phone ? [[L('phone'), e(c.phone)] as [string, string]] : []),
    ...(c.country ? [[L('country'), e(c.country)] as [string, string]] : []),
  ];
  const message = c.message
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin-top:14px;"><tr>`
      + `<td class="e-note" bgcolor="${C.noteBg}" style="background:${C.noteBg};border-left:4px solid ${C.noteLine};padding:12px 16px;border-radius:0 6px 6px 0;">`
      + `<div class="e-mu" style="font:700 11px/16px ${FONT};letter-spacing:1px;text-transform:uppercase;color:${C.muted};padding-bottom:4px;">${e(Q('email_message'))}</div>`
      + `<div class="e-tx" style="font:14px/21px ${FONT};color:${C.text};word-break:break-word;">${htmlMultiline(c.message)}</div></td></tr></table>`
    : '';

  // Datos clave: grilla compacta de 3 columnas (etiqueta arriba, valor abajo).
  const cell = (f: { label: string; value: string }) => `<td class="e-tx" valign="top" width="33%" style="width:33%;padding:0 12px 12px 0;font:600 14px/19px ${FONT};color:${C.text};">`
    + `<div class="e-mu" style="font:12px/16px ${FONT};color:${C.muted};padding-bottom:2px;">${e(f.label)}</div>${e(f.value)}</td>`;
  let factRows = '';
  for (let i = 0; i < v.facts.length; i += 3) factRows += `<tr>${v.facts.slice(i, i + 3).map(cell).join('')}${'<td width="33%"></td>'.repeat(Math.max(0, 3 - v.facts.slice(i, i + 3).length))}</tr>`;
  const facts = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;table-layout:fixed;margin-bottom:-12px;">${factRows}</table>`;

  const options = v.groups.map((g) => groupTable(cfg, g)).join('');
  const optionsRight = v.extrasCount ? `${e(extrasLabel(cfg, v.extrasCount))} · ${e(money(cfg, v.optionsSum))}` : e(extrasLabel(cfg, 0));

  const priceTable = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">`
    + v.head.map((l) => priceRow(l.label, money(cfg, l.amount))).join('')
    + priceRow(t(cfg, 'summary.options_subtotal'), money(cfg, v.optionsSum))
    + priceRow(t(cfg, 'price.total_label'), v.total, true)
    + `</table>`
    + `<p class="e-mu" style="margin:10px 0 0;font:12px/17px ${FONT};color:${C.faint};">${e(t(cfg, 'price.disclaimer'))}. ${e(t(cfg, 'price.terms'))}</p>`
    + (v.differ
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin-top:12px;"><tr><td class="e-warn e-tx" bgcolor="${C.warnBg}" style="background:${C.warnBg};border-left:4px solid ${C.warnLine};padding:10px 14px;font:13px/19px ${FONT};color:${C.text};">${e(v.differ)}</td></tr></table>`
      : '');

  const footer = `<tr><td class="e-pad e-ln e-mu" style="padding:18px 32px 24px;border-top:1px solid ${C.line};font:12px/18px ${FONT};color:${C.faint};">`
    + `${e(Q('email_reply_hint', { name: c.name }))}<br>${e(Q('email_consent_given'))}</td></tr>`;

  const preheader = `${v.modelLabel} · ${v.total} · ${[c.name, c.company].filter(Boolean).join(', ')}${c.country ? ` (${c.country})` : ''}`;
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">'
    + `<title>${e(v.subject)}</title><style>${DARK_CSS}</style></head>`
    + `<body class="e-page" style="margin:0;padding:0;background:${C.page};-webkit-text-size-adjust:100%;">`
    + `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${e(preheader)}</div>`
    + `<table role="presentation" class="e-page" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" style="background:${C.page};"><tr><td align="center" style="padding:24px 10px;">`
    + `<table role="presentation" class="e-card" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.card}" style="width:600px;max-width:600px;background:${C.card};border:1px solid ${C.line};border-radius:10px;border-collapse:separate;">`
    + glance
    + section(Q('email_contact_heading'), kvTable(contactRows) + message)
    + section(Q('email_plant_heading'), facts)
    + section(Q('email_options_heading'), options, optionsRight)
    + section(Q('email_price_heading'), priceTable)
    + footer
    + '</table></td></tr></table></body></html>';
}

export function renderQuoteEmail(cfg: KzConfig, input: QuoteEmailInput): QuoteEmail {
  const v = view(cfg, input);
  return { subject: v.subject, text: renderText(cfg, v, input.id), html: renderHtml(cfg, v, input.id) };
}

// ---------- MIME ----------

function b64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

const b64Body = (s: string) => (b64(s).match(/.{1,76}/g) ?? []).join('\r\n');

/** RFC 2047: palabras codificadas cortas (≤ 39 bytes UTF-8 cada una: líneas de cabecera ≤ 78), plegadas en líneas de continuación. */
export function encodeHeaderWords(value: string): string {
  const s = oneLine(value);
  const words: string[] = [];
  let chunk = '';
  for (const ch of s) {
    if (new TextEncoder().encode(chunk + ch).length > 39) { words.push(chunk); chunk = ''; }
    chunk += ch;
  }
  if (chunk) words.push(chunk);
  return words.map((w) => `=?UTF-8?B?${b64(w)}?=`).join('\r\n ');
}

const EMAIL_ADDR = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+$/;

export function buildMime(opts: { id: string; from: string; to: string; date: Date; replyTo?: { name: string; email: string }; mail: QuoteEmail }): string {
  const from = oneLine(opts.from);
  const to = oneLine(opts.to);
  const domain = (from.split('@')[1] ?? 'localhost').replace(/[^a-z0-9.-]/gi, '') || 'localhost';
  const boundary = `=_kz_${opts.id.replace(/[^a-z0-9]/gi, '')}`;
  const reply = opts.replyTo && EMAIL_ADDR.test(oneLine(opts.replyTo.email))
    ? [`Reply-To: ${opts.replyTo.name ? `${encodeHeaderWords(opts.replyTo.name)} ` : ''}<${oneLine(opts.replyTo.email)}>`]
    : [];
  return [
    `From: ${from}`,
    `To: ${to}`,
    ...reply,
    `Subject: ${encodeHeaderWords(opts.mail.subject)}`,
    `Message-ID: <${opts.id.replace(/[^a-z0-9-]/gi, '')}@${domain}>`,
    `Date: ${opts.date.toUTCString()}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative;\r\n boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64Body(opts.mail.text.replace(/\r?\n/g, '\r\n')),
    `--${boundary}`,
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64Body(opts.mail.html),
    `--${boundary}--`,
    '',
  ].join('\r\n');
}
