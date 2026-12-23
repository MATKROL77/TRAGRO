// Link compartido: cada URL única que produjo la matriz se abre de cero (contexto limpio) y debe dar la misma selección y precio.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, RES, sleep, Tally, parseMoney } from './r2-lib.mjs';
const t = new Tally('11-links');
const src = JSON.parse(fs.readFileSync(path.join(RES, '10-matriz.json'), 'utf8')).urls;
const max = Number(process.argv[2] || 9999);
const list = src.slice(0, max);
const browser = await launch();
let { ctx, page, log } = await newPage(browser);
let i = 0;
for (const [url, { exp, total, number }] of list) {
  i++;
  try {
    if (i % 25 === 1 && i > 1) { await ctx.close(); ({ ctx, page, log } = await newPage(browser)); } // contexto nuevo cada 25: sin last-config guardado
    await page.evaluate(() => { try { localStorage.removeItem('kobzarenko-tzp:last-config'); } catch {} }).catch(() => {});
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => !!window.__kz && document.querySelector('#price-total')?.textContent.trim().length > 0, null, { timeout: 90000 });
    if (i % 10 === 1) await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 150000 });
    else await sleep(250);
    const d = await page.evaluate(() => ({ sel: { ...window.__kz.selection }, total: window.__kz.total, price: document.querySelector('#price-total').textContent.trim(), href: location.href, toast: document.querySelector('#toast .toast-item') ? document.querySelector('#toast').textContent.trim() : null, number: document.querySelector('#summary [data-key=number]')?.textContent.trim() }));
    t.ok(JSON.stringify(d.sel) === JSON.stringify(exp), `link ${i}: misma selección`, { url, got: d.sel, exp });
    t.ok(d.total === total && parseMoney(d.price) === total, `link ${i}: mismo precio`, { url, got: d.total, price: d.price, total });
    const a = new URL(url), b = new URL(d.href); a.searchParams.delete('v'); b.searchParams.delete('v'); a.searchParams.sort(); b.searchParams.sort();
    t.ok(a.search === b.search, `link ${i}: la URL queda con los mismos parámetros`, { in: a.search, out: b.search });
    t.ok(d.number === number, `link ${i}: mismo número de configuración`, { url, got: d.number, number });
    t.ok(d.toast === null, `link ${i}: abre sin avisos (configuración válida)`, { url, toast: d.toast });
  } catch (e) { t.ok(false, `link ${i}: EXCEPCIÓN`, { url, e: String(e).slice(0, 300) }); }
  if (i % 40 === 0) t.save();
}
const errs = log.console.filter((c) => c.type === 'error');
t.ok(errs.length === 0, 'consola sin errores (último contexto)', errs.slice(0, 5));
t.ok(log.bad.length === 0, 'red sin 4xx/5xx (último contexto)', log.bad.slice(0, 5));
await browser.close();
t.save({ urls: list.length });
