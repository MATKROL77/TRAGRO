// Capturas de las dos referencias (solo para comparar criterio; no se auditan).
import { launch, sleep, OUT } from './lib.mjs';
import fs from 'node:fs';
const b = await launch();
fs.mkdirSync(`${OUT}/10-referencias`, { recursive: true });
for (const [n, u] of [['semirremolques', 'https://configurador-semirremolques.matiascolimodio.workers.dev'], ['fibo', 'https://fibo-collect-demo.matiascolimodio.workers.dev']]) {
  for (const [w, h, touch] of [[1440, 900, false], [390, 844, true]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    const page = await ctx.newPage();
    try {
      await page.goto(u, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' || document.querySelector('canvas'), null, { timeout: 90000 }).catch(() => {});
      await sleep(15000);
      await page.screenshot({ path: `${OUT}/10-referencias/${n}-${w}x${h}.jpg`, type: 'jpeg', quality: 85 });
      console.log(n, w, 'ok', await page.evaluate(() => { const c = document.querySelector('canvas'); const r = c?.getBoundingClientRect(); return r ? [r.width, r.height] : null; }));
    } catch (e) { console.log(n, w, 'error', String(e).slice(0, 150)); }
    await ctx.close();
  }
}
await b.close();
