// "Download PDF": resumen A4 de la configuración (logo, número, fecha, tres vistas, datos clave, desglose
// agrupado con total, nota de precio indicativo y link). Chunk diferido: jsPDF se pide recién al descargar.
import type { KzConfig, Selection } from '../config/types';
import type { PriceResult } from '../core/price';
import { buildSummary, extrasCount, extrasLabel, groupOptions, includedLine } from '../core/summary';
import { money, t } from '../core/text';
import { rasterLogo } from './brand-image';

export interface PdfInput {
  sel: Selection;
  price: PriceResult;
  number: string;
  date: string;
  /** Vistas JPEG (data URL) en el orden overview, side, rear; [] sin 3D. */
  views: string[];
  url: string;
  hidePrices: boolean;
  /** SVG del logo (el de la cabecera): se rasteriza acá, sin archivos de imagen en el paquete. */
  logoSvg: string;
}

const W = 210, H = 297, M = 14, INNER = W - M * 2;
const INK = [34, 36, 28] as const, MUTED = [98, 102, 92] as const, LINE = [218, 221, 212] as const, SOFT = [244, 246, 240] as const, GREEN = [44, 96, 52] as const;

/** Helvetica estándar (WinAnsi): lo que no existe ahí se reemplaza por su equivalente más cercano. */
export function pdfSafe(text: string): string {
  return text
    .replace(/\u2192/g, '>').replace(/\u2212/g, '-').replace(/[\u00a0\u2007\u202f\u2009]/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[^\u0009\u000a\u0020-\u007e\u00a1-\u00ff\u20ac\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u2122]/g, '');
}

/**
 * Parte un texto sin espacios (el link de la configuración) en renglones que entran en `max`, sin perder ni agregar
 * ningún carácter: quien lo tipea desde el papel obtiene el link completo. Corta, si puede, después de un separador.
 */
export function splitByWidth(text: string, widthOf: (s: string) => number, max: number): string[] {
  const lines: string[] = [];
  let rest = text;
  while (rest) {
    if (widthOf(rest) <= max) { lines.push(rest); break; }
    let n = 1;
    while (n < rest.length && widthOf(rest.slice(0, n + 1)) <= max) n++;
    // mejor cortar después de & ? / = que en medio de una palabra, si no acorta demasiado el renglón
    let cut = n;
    for (let i = n; i > n * 0.6; i--) if ('&?/='.includes(rest[i - 1])) { cut = i; break; }
    lines.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  return lines;
}

export function pdfFileName(sel: Selection, number: string): string {
  const model = String(sel.model).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `kobzarenko-atlant-${model}-${number}.pdf`;
}

/** Arma el PDF y lo descarga. Devuelve el nombre del archivo. */
export async function savePdf(cfg: KzConfig, input: PdfInput): Promise<string> {
  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), rasterLogo(input.logoSvg)]);
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const { sel, price, hidePrices } = input;
  const modelLabel = t(cfg, `models.${String(sel.model)}.label`);
  const S = (k: string, v?: Record<string, string | number>) => pdfSafe(t(cfg, `summary.${k}`, v));
  const font = (style: 'normal' | 'bold', size: number, color: readonly [number, number, number] = INK) => {
    doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(color[0], color[1], color[2]);
  };
  const text = (s: string, x: number, y: number, align: 'left' | 'right' = 'left') => doc.text(pdfSafe(s), x, y, { align });
  const wrap = (s: string, width: number): string[] => doc.splitTextToSize(pdfSafe(s), width) as string[];
  const rule = (y: number, x0 = M, x1 = W - M) => { doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.setLineWidth(0.25); doc.line(x0, y, x1, y); };
  doc.setProperties({ title: `${modelLabel} · ${input.number}`, subject: S('pdf.title'), creator: t(cfg, 'app.title') });

  // ---- Cabecera: logo, título, número y fecha ----
  let y = M;
  if (logo) doc.addImage(logo.data, 'PNG', M, y, 9.4 * logo.ratio, 9.4);
  else { font('bold', 15); text(t(cfg, 'app.brand_name'), M, y + 7); }
  font('normal', 8.5, MUTED);
  text(S('pdf.kicker'), W - M, y + 6, 'right');
  y += 19;
  font('bold', 21);
  text(modelLabel, M, y);
  font('normal', 10.5, MUTED);
  text(S('pdf.title'), M, y + 6);
  font('normal', 8.5, MUTED);
  text(S('number'), W - M - 36, y - 5, 'right');
  text(S('date'), W - M - 36, y + 2, 'right');
  font('bold', 12);
  text(input.number, W - M, y - 5, 'right');
  font('normal', 10);
  text(input.date, W - M, y + 2, 'right');
  y += 11;
  rule(y);
  y += 6;

  // ---- Tres vistas: una grande (3/4) y dos chicas (lateral y trasera) ----
  if (input.views.length) {
    const gap = 4, small = (INNER - gap - 2 * gap * 1.6) / 3, big = INNER - gap - small;
    const bh = big * 0.625, sh = small * 0.625;
    const put = (src: string, x: number, yy: number, w: number, hh: number) => { try { doc.addImage(src, 'JPEG', x, yy, w, hh, undefined, 'FAST'); } catch { /* vista omitida */ } };
    put(input.views[0], M, y, big, bh);
    if (input.views[1]) put(input.views[1], M + big + gap, y, small, sh);
    if (input.views[2]) put(input.views[2], M + big + gap, y + bh - sh, small, sh);
    y += bh + 8;
  }

  // ---- Pie (se mide antes del cuerpo: el link impreso va completo, en los renglones que haga falta) ----
  const linkLabel = `${S('pdf.link_label')}:`;
  font('bold', 8, GREEN);
  const linkX = M + doc.getTextWidth(pdfSafe(linkLabel)) + 1.6;
  font('normal', 7.5, GREEN);
  const linkLines = splitByWidth(pdfSafe(input.url), (s) => doc.getTextWidth(s), W - M - linkX);
  font('normal', 7.5, MUTED);
  const noteLines = wrap(t(cfg, 'app.demo_note'), INNER);
  const LINK_LH = 3.5, NOTE_LH = 3.3;
  /** Alto donde empieza el pie: nota del demo, link y, abajo, número y página. */
  const footTop = H - 7 - 4.4 - linkLines.length * LINK_LH - 2.2 - noteLines.length * NOTE_LH - 2.4;

  // ---- Dos columnas: datos clave | desglose ----
  const colL = 78, gapC = 10, xR = M + colL + gapC, colR = INNER - colL - gapC;
  const top = y;
  const head = (label: string, x: number, yy: number) => { font('bold', 8, MUTED); text(label.toUpperCase(), x, yy, 'left'); };

  head(S('key_data'), M, y);
  let yl = y + 6;
  for (const item of buildSummary(cfg, sel, price).filter((i) => i.key !== 'total' && i.key !== 'options')) {
    font('normal', 8.5, MUTED);
    const label = wrap(item.label, 30);
    doc.text(label, M, yl);
    font('bold', 9);
    const lines = wrap(item.value, colL - 34);
    doc.text(lines, M + 34, yl);
    yl += Math.max(1, lines.length, label.length) * 4.2 + 1.6;
  }

  // Desglose agrupado por paso, con "Included: …" por grupo. Si no entra, sigue en otra página.
  let yr = top;
  const need = (h: number) => { if (yr + h > footTop - 6) { doc.addPage(); yr = M + 4; } };
  head(S('breakdown'), xR, yr);
  yr += 6;
  const amount = (v: number) => (hidePrices ? '' : money(cfg, v));
  const row = (label: string, right: string, bold = false, indent = 0) => {
    font(bold ? 'bold' : 'normal', 9);
    const lines = wrap(label, colR - indent - (right ? 26 : 0));
    need(lines.length * 4.2 + 2);
    doc.text(lines, xR + indent, yr);
    if (right) text(right, xR + colR, yr, 'right');
    yr += lines.length * 4.2 + 1.8;
  };
  for (const l of price.lines.filter((x) => x.kind === 'base')) row(l.label, amount(l.amount), true);
  for (const g of groupOptions(cfg, price, sel)) {
    need(12);
    yr += 1.2;
    doc.setFillColor(SOFT[0], SOFT[1], SOFT[2]);
    doc.rect(xR, yr - 3.6, colR, 5.6, 'F');
    font('bold', 8.5);
    text(g.label, xR + 2, yr + 0.3);
    font('normal', 8, MUTED);
    const meta = [extrasLabel(cfg, extrasCount(g)), g.lines.length && !hidePrices ? money(cfg, g.subtotal) : ''].filter(Boolean).join(' · ');
    text(meta, xR + colR - 2, yr + 0.3, 'right');
    yr += 6.4;
    for (const l of g.lines) {
      row(l.label, amount(l.amount), false, 2);
      if (l.detail && !hidePrices) { font('normal', 7.5, MUTED); need(4); text(l.detail, xR + 2, yr - 0.6); yr += 3.4; }
    }
    const inc = includedLine(cfg, g);
    if (inc) {
      font('normal', 7.5, MUTED);
      const lines = wrap(inc, colR - 4);
      need(lines.length * 3.5 + 1);
      doc.text(lines, xR + 2, yr - 0.4);
      yr += lines.length * 3.5 + 1.2;
    }
  }
  need(16);
  yr += 1.5;
  rule(yr - 2.5, xR, xR + colR);
  font('bold', 11);
  text(t(cfg, 'price.total_label'), xR, yr + 3);
  text(hidePrices ? S('pdf.prices_hidden') : money(cfg, price.total), xR + colR, yr + 3, 'right');
  yr += 8.5;
  if (!hidePrices) {
    font('bold', 8.5, GREEN);
    text(t(cfg, 'price.disclaimer'), xR, yr);
    yr += 4.4;
    font('normal', 7.5, MUTED);
    const terms = wrap(t(cfg, 'price.terms'), colR);
    need(terms.length * 3.4);
    doc.text(terms, xR, yr);
    yr += terms.length * 3.4;
  }

  // ---- Pie de cada página: nota del demo, link a la configuración, número y página ----
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    const fy = footTop;
    rule(fy);
    font('normal', 7.5, MUTED);
    doc.text(noteLines, M, fy + 4.6, { lineHeightFactor: NOTE_LH / (7.5 * 0.3528) });
    const ly = fy + 4.6 + noteLines.length * NOTE_LH + 2.2;
    font('bold', 8, GREEN);
    text(linkLabel, M, ly);
    // el link completo, renglón por renglón, y toda la zona clicable
    font('normal', 7.5, GREEN);
    linkLines.forEach((line, i) => doc.text(line, linkX, ly + i * LINK_LH));
    doc.link(M, ly - 3, INNER, linkLines.length * LINK_LH + 1, { url: input.url });
    font('normal', 7.5, MUTED);
    text(S('pdf.footer', { model: modelLabel, number: input.number }), M, H - 7);
    text(S('pdf.page', { n: p, total: pages }), W - M, H - 7, 'right');
  }

  const file = pdfFileName(sel, input.number);
  doc.save(file);
  return file;
}
