// Referencia de calidad (solo mirar): Piersanti. No se envía ni se guarda nada.
import { launch, shot, sleep } from './lib.mjs';
const URL = 'https://piersanti-configurador.matiascolimodio.workers.dev';
const b = await launch();
try {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const t0 = Date.now();
  try { await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 90000 }); } catch { console.log('no dataset.scene ready'); }
  console.log('ms', Date.now() - t0);
  await sleep(6000);
  await shot(page, '01-piersanti/p-00-inicio.jpg');
  const info = await page.evaluate(() => ({
    hooks: Object.keys(window).filter((k) => k.startsWith('__')),
    buttons: [...document.querySelectorAll('button, [role=button], label, a')].filter((e) => e.offsetParent).map((e) => (e.id ? '#' + e.id + ' ' : '') + (e.getAttribute('aria-label') || e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 50)).filter(Boolean).slice(0, 120),
    canvas: (() => { const c = document.querySelector('canvas'); if (!c) return null; const r = c.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })(),
  }));
  console.log(JSON.stringify(info, null, 0));
} finally { await b.close(); }
