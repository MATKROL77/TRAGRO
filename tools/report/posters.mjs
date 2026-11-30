#!/usr/bin/env node
/**
 * Imágenes de carga y de respaldo (sin WebGL) de cada máquina, renderizadas desde el configurador:
 *   node tools/report/posters.mjs --url http://localhost:4173/
 * Escribe public/poster-<máquina>.jpg (820×800, como public/poster.jpg de la sembradora).
 */
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d);
const base = opt('url', 'http://localhost:4173/');
const only = opt('only', 'cabezal,pulverizadora,tolva,mixer').split(',');
const tmp = '/tmp/claude-0/gen/posters';
mkdirSync(tmp, { recursive: true });
const b = await chromium.launch();
for (const slug of only) {
  const page = await (await b.newContext({ viewport: { width: 1300, height: 820 } })).newPage();
  await page.goto(`${base}?maquina=${slug}&q=high`);
  await page.waitForFunction(() => window.__sp?.store.getState().viewerReady === true, null, { timeout: 300000 });
  await page.addStyleTag({ content: '.price-float,.topbar,.compare-fab,.sim,.toast-zone,.hotspot,.loader{display:none!important}' });
  await page.evaluate(() => {
    const s = window.__sp.store.getState();
    if (s.showHotspots) s.toggle('showHotspots');
    s.requestCam('front34');
  });
  await page.waitForTimeout(9000);
  const png = `${tmp}/${slug}.png`;
  await page.locator('.viewer canvas').screenshot({ path: png, timeout: 240000 });
  // recorte centrado 820×800 y JPEG (mismo formato que poster.jpg)
  execFileSync('python3', ['-c', `
from PIL import Image
im = Image.open('${png}').convert('RGB')
w, h = im.size
s = max(820 / w, 800 / h)
im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
w, h = im.size
l, t = (w - 820) // 2, (h - 800) // 2
im.crop((l, t, l + 820, t + 800)).save('public/poster-${slug}.jpg', quality=82, optimize=True, progressive=True)
`]);
  console.log('✓', `public/poster-${slug}.jpg`);
  await page.context().close();
}
await b.close();
