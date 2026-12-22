// Capturas de revisión del 3D con la página de desarrollo (dev-scene.html).
// Uso: npx vite --port 5199   (en otra terminal)
//      node scripts/capturas-entorno.mjs <carpeta de salida> [lista.json]
// lista.json: [{ "name": "tzp46-auger", "q": "model=TZP-46&rear_unit=reloading_auger&cam=rear", "w": 1440, "h": 900 }]
// Sin lista saca el juego representativo. Imprime por captura: draw calls, triángulos, choques y errores de consola.
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');

const out = resolve(process.argv[2] ?? 'capturas');
const base = process.env.KZ_DEV_URL ?? 'http://localhost:5199/dev-scene.html';
const D = [1440, 900], M = [390, 844];
const DEFAULT = [
  ['01-tzp39-overview', 'model=TZP-39', D],
  ['02-tzp46-side', 'model=TZP-46&cam=side', D],
  ['03-tzp22-rear', 'model=TZP-22&cam=rear', D],
  ['04-tzp39-axles-hydraulic', 'model=TZP-39&suspension=hydraulic&cam=axles', D],
  ['05-tzp35-hitch', 'model=TZP-35&shaft_set=1&cam=hitch', D],
  ['06-tzp46-auger', 'model=TZP-46&rear_unit=reloading_auger&cam=rear', D],
  ['07-tzp35-3-spreader-discs', 'model=TZP-35-3&rear_unit=manure_spreader_discs&cam=rear', D],
  ['08-tzp27-beet-reloader', 'model=TZP-27&rear_unit=beet_reloader&cam=side', D],
  ['09-tzp39-ext-tarp-platform', 'model=TZP-39&extensions=1&cover=platform&tyres=710_50_r26_5', D],
  ['10-tzp27-3-studio-dims', 'model=TZP-27-3&env=studio&dims=1&tractor=0', D],
  ['11-tzp39-action-stage1', 'model=TZP-39&t=5.5', D],
  ['12-tzp39-action-stage2', 'model=TZP-39&t=14', D],
  ['13-tzp46-mobile-overview', 'model=TZP-46', M],
  ['14-tzp22-mobile-rear', 'model=TZP-22&rear_unit=manure_spreader&cam=rear', M],
].map(([name, q, [w, h]]) => ({ name, q, w, h }));
const shots = process.argv[3] ? JSON.parse(readFileSync(process.argv[3], 'utf8')) : DEFAULT;

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
let failed = 0;
for (const s of shots) {
  const page = await browser.newPage({ viewport: { width: s.w ?? D[0], height: s.h ?? D[1] }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GPU stall')) errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  await page.goto(`${base}?${s.q}`);
  try {
    await page.waitForFunction(() => window.__kzReady && window.__kzScene && !window.__kzScene.rebuilding && window.__kzScene.debug().media[0] === 'true', null, { timeout: 90000 });
    await page.waitForTimeout(s.wait ?? 1600);
    const info = await page.evaluate(() => { const k = window.__kzScene, d = k.debug(); const by = {}; for (const n of ['ground', 'horizon', 'contact', 'trailer', 'tractor', 'shaft', 'dims']) by[n] = 0; return { render: d.render, hit: k.collisions(), action: d.action.slice(0, 2), frame: k.frameCheck(), tier: d.tier[0] }; });
    await page.screenshot({ path: resolve(out, `${s.name}.png`) });
    const f = info.frame, inside = f.subject[0] >= f.free[0] - 2 && f.subject[1] >= f.free[1] - 2 && f.subject[2] <= f.free[2] + 2 && f.subject[3] <= f.free[3] + 2;
    console.log(s.name, info.tier, info.render.join(' '), info.action.join('/'), `choques:${info.hit.length}`, f.preset ? `encuadre:${inside ? 'ok' : 'FUERA ' + f.subject}` : '', errors.length ? `ERRORES: ${errors.join(' | ')}` : '');
    if (info.hit.length) console.log('   ', info.hit.join(', '));
    if (errors.length) failed++;
  } catch (e) {
    failed++;
    console.log(s.name, 'FALLÓ', String(e).slice(0, 200), errors.join(' | '));
  }
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
