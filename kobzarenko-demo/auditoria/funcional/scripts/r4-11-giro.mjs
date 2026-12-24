// Ronda 4 · Detalle: secuencia + giro automático, muestreo de estado y tiempo.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep } from './r4-lib.mjs';
const browser = await launch(); const out = {};
const A = (page) => page.evaluate(() => { const a = window.__kz.action; const g = (k) => (typeof a[k] === 'function' ? a[k]() : a[k]); return { s: g('state'), t: Math.round(g('time') * 10) / 10, ph: g('phase'), d: g('duration'), p: window.__kz.pose().map((x) => Math.round(x * 10) / 10), sw: document.querySelector('#more-pop [data-view="auto_rotate"]').getAttribute('aria-checked'), btn: document.querySelector('#action-btn').innerText.trim() }; });
for (const variant of ['sin-giro', 'con-giro', 'con-giro-2', 'giro-antes']) {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1440, height: 900 } }); const rows = [];
  await open(page, urlFor({ model: 'TZP-39' })); await sleep(1500);
  if (variant === 'giro-antes') { await page.click('#more-btn'); await sleep(300); await page.click('#more-pop [data-view="auto_rotate"]'); await sleep(200); if (await page.locator('#more-pop').isVisible()) await page.click('#more-btn'); await sleep(500); }
  const t0 = Date.now(); await page.click('#action-btn'); await sleep(3000); rows.push([Date.now() - t0, await A(page)]);
  if (variant.startsWith('con-giro')) { await page.click('#more-btn'); await sleep(300); await page.click('#more-pop [data-view="auto_rotate"]'); await sleep(200); if (await page.locator('#more-pop').isVisible()) await page.click('#more-btn'); rows.push([Date.now() - t0, 'GIRO ON']); }
  for (let i = 0; i < 70; i++) { const a = await A(page); rows.push([Date.now() - t0, a]); if (a.s !== 'playing') break; await sleep(500); }
  if (variant === 'con-giro') await page.screenshot({ path: path.join(CAP, 'giro-fin.png') });
  out[variant] = rows; console.log(variant); for (const r of rows) console.log('  ', r[0], JSON.stringify(r[1]));
  await ctx.close();
}
fs.writeFileSync(path.join(RES, '11-giro.json'), JSON.stringify(out, null, 1)); await browser.close();
