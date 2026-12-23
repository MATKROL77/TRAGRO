// Ronda 3: el link de la configuración en "Copy summary" (F-107) y el link impreso del PDF partido en renglones (F-101).
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { computePrice } from '../src/core/price';
import { normalize } from '../src/core/rules';
import { buildSummary, summaryText } from '../src/core/summary';
import { t } from '../src/core/text';
import { splitByWidth } from '../src/ui/pdf';

const URL_LONG = 'https://kobzarenko-tzp-demo.example.workers.dev/?rear_unit=manure_spreader_discs&shaft_set=1&extensions=1&cover=platform&tyres=650_50_r22_5&suspension=hydraulic&steering_axle=1';

describe('Copy summary', () => {
  const sel = normalize(CONFIG, { model: 'TZP-39', rear_unit: 'beet_reloader', extensions: true }).selection;
  const price = computePrice(sel, CONFIG);

  it('trae el link de la configuración en la última línea, con precios y con los precios ocultos', () => {
    for (const hidePrices of [false, true]) {
      const text = summaryText(CONFIG, buildSummary(CONFIG, sel, price), price, { number: 'KZ-2345678', date: '23 December 2026', hidePrices, url: URL_LONG });
      const lines = text.split('\n');
      expect(lines[lines.length - 1]).toBe(`${t(CONFIG, 'share.link_label')}: ${URL_LONG}`);
      expect(lines[lines.length - 2]).toBe('');
      expect(text.split(URL_LONG)).toHaveLength(2);
    }
  });

  it('sin link (correo del pedido, usos viejos) el texto queda igual que antes', () => {
    const text = summaryText(CONFIG, buildSummary(CONFIG, sel, price), price, { number: 'KZ-2345678' });
    expect(text).not.toContain('http');
    expect(text).not.toContain(t(CONFIG, 'share.link_label'));
  });
});

describe('PDF: link impreso completo', () => {
  // ancho de prueba: un carácter = una unidad (jsPDF mide en mm con la letra real)
  const width = (s: string) => s.length;

  it('los renglones, pegados, son exactamente el link: nada se pierde ni se agrega', () => {
    for (const max of [20, 37, 64, 100, 400]) {
      const lines = splitByWidth(URL_LONG, width, max);
      expect(lines.join('')).toBe(URL_LONG);
      for (const l of lines) expect(l.length).toBeLessThanOrEqual(max);
      expect(lines.every((l) => l.length > 0)).toBe(true);
    }
    expect(splitByWidth(URL_LONG, width, 400)).toEqual([URL_LONG]);
  });

  it('corta después de un separador cuando no acorta demasiado el renglón', () => {
    const lines = splitByWidth(URL_LONG, width, 64);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines.slice(0, -1)) expect('&?/=').toContain(l[l.length - 1]);
  });

  it('un texto sin separadores igual entra (corte por caracteres) y un ancho mínimo no cuelga', () => {
    const raw = 'x'.repeat(95);
    expect(splitByWidth(raw, width, 30).map((l) => l.length)).toEqual([30, 30, 30, 5]);
    expect(splitByWidth('abc', width, 0)).toEqual(['a', 'b', 'c']);
    expect(splitByWidth('', width, 10)).toEqual([]);
  });
});
