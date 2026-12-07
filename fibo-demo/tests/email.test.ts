import { describe, expect, it } from 'vitest';
import { groupOptions } from '../src/core/summary';
import { money } from '../src/core/text';
import { buildMime, renderQuoteEmail, SHARE_BASE } from '../src/worker/email';
import { cfg, maxCase, minCase } from './fixtures/quote-email';

const mime = (input = maxCase(), contact = input.contact) => buildMime({
  id: input.id, from: 'demo@example.com', to: 'sales@example.com', date: input.date,
  replyTo: { name: contact.name, email: contact.email }, mail: renderQuoteEmail(cfg, { ...input, contact }),
});
const headersOf = (raw: string) => raw.split('\r\n\r\n')[0];
const decodeWords = (h: string) => h.replace(/\r\n /g, '').replace(/=\?UTF-8\?B\?([^?]+)\?=/g, (_, b) => Buffer.from(b, 'base64').toString('utf8'));
function parts(raw: string) {
  const boundary = /boundary="([^"]+)"/.exec(raw)![1];
  return raw.split(`--${boundary}`).slice(1, -1).map((p) => {
    const [head, body] = p.replace(/^\r\n/, '').split('\r\n\r\n');
    return { head, body: Buffer.from(body.replace(/\r\n/g, ''), 'base64').toString('utf8') };
  });
}

describe('email de cotización: caso mínimo (FS1200 sin extras)', () => {
  const input = minCase();
  const mail = renderQuoteEmail(cfg, input);

  it('asunto con modelo, total, empresa y país', () => {
    expect(mail.subject).toBe(`Quote request · FS1200 · ${money(cfg, input.price.total)} · Berg Byggvaror AB (Sweden)`);
  });

  it('todos los grupos sin extras; incluidos colapsados en una línea por grupo', () => {
    const groups = groupOptions(cfg, input.price);
    expect(groups.map((g) => g.label)).toEqual(['Aggregates', 'Mixing & water', 'Cement & conveyor', 'Payment & power', 'Finish']);
    expect(groups.every((g) => g.lines.length === 0)).toBe(true);
    expect(mail.html.match(/No extras/g)).toHaveLength(6); // 5 grupos + cabecera del bloque
    expect(mail.html.match(/Included: /g)).toHaveLength(2);
    expect(mail.text).toContain('Included: Self-cleaning mixer · Closed-loop water recycling');
    expect(mail.text).toContain('Included: Card payment terminal · fibo Link remote monitoring');
  });

  it('precio: base + opciones = total; sin aviso de diferencia ni mensaje', () => {
    expect(input.price.lines.filter((l) => l.kind === 'base')[0].amount).toBe(input.price.total);
    expect(mail.text).toMatch(/Options subtotal\s+€0/);
    expect(mail.text).toMatch(new RegExp(`INDICATIVE TOTAL\\s+${money(cfg, input.price.total).replace('€', '€')}`));
    expect(mail.html).not.toContain('differs from the server total');
    expect(mail.html).not.toContain('Customer message');
    expect(mail.html).not.toContain('Phone');
  });

  it('enlace a la configuración = base sin parámetros más el modelo', () => {
    expect(mail.html).toContain(`href="${SHARE_BASE}?model=FS1200"`);
    expect(mail.text).toContain(`${SHARE_BASE}?model=FS1200`);
  });

  it('texto plano: líneas ≤ 78 columnas (salvo la URL)', () => {
    for (const l of mail.text.split('\n')) if (!l.startsWith(SHARE_BASE)) expect(l.length).toBeLessThanOrEqual(78);
  });
});

describe('email de cotización: caso máximo (FP2200 con todo)', () => {
  const input = maxCase();
  const mail = renderQuoteEmail(cfg, input);
  const groups = groupOptions(cfg, input.price);

  it('agrupa por pasos: solo elegidas, subtotales que suman el total', () => {
    const optionLines = input.price.lines.filter((l) => l.kind === 'option');
    expect(groups.reduce((s, g) => s + g.lines.length, 0)).toBe(optionLines.length);
    const base = input.price.lines.filter((l) => l.kind === 'base' || l.kind === 'inliner').reduce((s, l) => s + l.amount, 0);
    expect(base + groups.reduce((s, g) => s + g.subtotal, 0)).toBe(input.price.total);
    for (const g of groups) expect(g.subtotal).toBe(g.lines.reduce((s, l) => s + l.amount, 0));
    expect(groups.find((g) => g.id === 'finish')!.lines.map((l) => l.id)).toEqual(['custom_color']);
    expect(groups.find((g) => g.id === 'payment')!.lines.map((l) => l.id)).toContain('generator');
    // Cabecera de grupo: "Mixing & water · N extras · €…"
    const mixing = groups.find((g) => g.id === 'mixing')!;
    expect(mail.html).toContain(`Mixing &amp; water</td>`);
    expect(mail.html).toContain(`${mixing.lines.length} extras · <b style="white-space:nowrap;font-variant-numeric:tabular-nums;">${money(cfg, mixing.subtotal)}</b>`);
    expect(mail.text).toMatch(new RegExp(`Mixing & water · ${mixing.lines.length} extras\\s+${money(cfg, mixing.subtotal)}`));
  });

  it('bloques en orden: vistazo, contacto, planta, opciones, precio', () => {
    const order = ['Open this configuration', 'Contact details', 'Plant', '>Options<', '>Price<'].map((s) => mail.html.indexOf(s));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(mail.html).toContain('Inliner configuration: 6 boxes × 25 m³ (150 m³)');
    expect(mail.html).toContain('Traffic red (RAL 3020)');
    expect(mail.html).toContain('href="mailto:mark.oneill@example.co.uk"');
  });

  it('enlace con la configuración completa', () => {
    const href = /href="(https:[^"]+)"/.exec(mail.html)![1].replace(/&amp;/g, '&');
    const q = new URL(href).searchParams;
    expect(q.get('model')).toBe('FP2200');
    expect(q.get('inliner_config')).toBe('25x6');
    expect(q.get('custom_color')).toBe('ral_3020');
    expect(q.get('generator')).toBe('1');
  });

  it('aviso de totales distintos solo si difieren', () => {
    expect(mail.html).toContain('differs from the server total');
    expect(mail.text).toContain('differs from the server total');
  });

  it('escapa los campos del cliente en el HTML', () => {
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).not.toContain('<b>Thanks</b>');
    expect(mail.html).toContain('Mark &quot;Doc&quot; O&#39;Neill &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(mail.html).toContain('O&#39;Neill &amp; Sons');
    expect(mail.html).toContain('Hi fibo team,<br>We run two yards');
    expect(mail.html).toContain('&lt;b&gt;Thanks&lt;/b&gt;');
  });

  it('HTML de 600 px y < 60 KB, sin imágenes ni fuentes externas', () => {
    expect(new TextEncoder().encode(mail.html).length).toBeLessThan(60 * 1024);
    expect(mail.html).toContain('width="600"');
    expect(mail.html).not.toMatch(/<img|<link|@import|@font-face|url\(/i);
  });

  it('texto plano: mismos grupos, columnas alineadas, líneas ≤ 78', () => {
    const lines = mail.text.split('\n');
    for (const l of lines) if (!l.startsWith(SHARE_BASE)) expect(l.length).toBeLessThanOrEqual(78);
    for (const g of groups) expect(mail.text).toContain(`${g.label} · `);
    // Importes de opción alineados a la derecha en la misma columna.
    const priced = lines.filter((l) => /^ {2}\S.*\s€[\d,]+$/.test(l));
    expect(priced.length).toBeGreaterThan(10);
    expect(new Set(priced.map((l) => l.length)).size).toBe(1);
    expect(mail.text).toContain('> Hi fibo team,');
  });
});

describe('MIME', () => {
  it('multipart/alternative con texto y HTML, Reply-To del cliente', () => {
    const raw = mime(minCase());
    const head = headersOf(raw);
    expect(head).toMatch(/^From: demo@example.com\r\nTo: sales@example.com\r\nReply-To: =\?UTF-8\?B\?/);
    expect(decodeWords(head)).toContain('Reply-To: Anna Berg <anna.berg@example.se>');
    expect(decodeWords(head)).toContain('Subject: Quote request · FS1200 · ');
    expect(head).toMatch(/Content-Type: multipart\/alternative;\r\n boundary="/);
    const p = parts(raw);
    expect(p.map((x) => /Content-Type: ([^;]+)/.exec(x.head)![1])).toEqual(['text/plain', 'text/html']);
    expect(p[0].body).toContain('NEW QUOTE REQUEST');
    expect(p[1].body).toMatch(/^<!DOCTYPE html>/);
    for (const l of raw.split('\r\n')) expect(l.length).toBeLessThanOrEqual(78);
  });

  it('sin inyección de cabeceras (CR/LF en nombre, empresa y país)', () => {
    const input = maxCase();
    const evil = { ...input.contact, name: 'Eve\r\nBcc: victim@example.com', company: 'ACME\nX-Injected: 1', country: 'DK\r\n\r\n<html>' };
    const raw = mime(input, evil);
    const head = headersOf(raw);
    for (const l of head.split('\r\n')) expect(l).toMatch(/^(?:[A-Za-z-]+: | )/);
    expect(head).not.toMatch(/^(Bcc|X-Injected):/m);
    const decoded = decodeWords(head);
    expect(decoded).toContain('Reply-To: Eve Bcc: victim@example.com <mark.oneill@example.co.uk>');
    expect(decoded).toContain('ACME X-Injected: 1 (DK <html>)');
    expect(parts(raw)).toHaveLength(2);
  });
});
