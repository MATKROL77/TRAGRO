// Vista previa del email de cotización (casos mínimo y máximo de tests/fixtures/quote-email.ts):
// escribe docs/capturas/email-quote-{min,max}.{png,txt} (Chromium de Playwright, ancho 700).
// Uso: node scripts/email-preview.mjs [--dark]
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dark = process.argv.includes('--dark');
const entry = `
import { cfg, minCase, maxCase } from './tests/fixtures/quote-email';
import { renderQuoteEmail } from './src/worker/email';
export const min = renderQuoteEmail(cfg, minCase());
export const max = renderQuoteEmail(cfg, maxCase());
`;
const out = await build({ stdin: { contents: entry, resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false });
mkdirSync(resolve(root, '.cache'), { recursive: true });
const mod = resolve(root, '.cache/email-preview.mjs');
writeFileSync(mod, out.outputFiles[0].text);
const mails = await import(pathToFileURL(mod).href);

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 700, height: 600 }, colorScheme: dark ? 'dark' : 'light' });
const dir = resolve(root, 'docs/capturas');
for (const k of ['min', 'max']) {
  const { html, text, subject } = mails[k];
  await page.setContent(html, { waitUntil: 'load' });
  const name = `email-quote-${k}${dark ? '-dark' : ''}`;
  await page.screenshot({ path: resolve(dir, `${name}.png`), fullPage: true });
  if (!dark) writeFileSync(resolve(dir, `${name}.txt`), `Subject: ${subject}\n\n${text}\n`);
  console.log(`${name}: HTML ${(Buffer.byteLength(html) / 1024).toFixed(1)} KB`);
}
await browser.close();
