// Dos pestañas abiertas a la vez: «Save to compare» en una y después en la otra. 2 pasadas.
import path from 'node:path';
import { launch, newPage, open, BASE, urlFor, CAP, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('61-pestanas-repro');
const browser = await launch();
for (const pass of [1, 2]) {
  const W = `[pasada ${pass}]`;
  const { ctx, page: p1 } = await newPage(browser);
  try {
    await open(p1, BASE);
    await p1.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:compare:v1'); localStorage.removeItem('kobzarenko-tzp:last-config'); });
    await open(p1, urlFor({ model: 'TZP-22', rear_unit: 'reloading_auger', shaft_set: 1 }));
    const p2 = await ctx.newPage();
    await open(p2, urlFor({ model: 'TZP-46' }));
    const store = (p) => p.evaluate(() => { const o = JSON.parse(localStorage.getItem('kobzarenko-tzp:compare:v1') || '{}'); return { A: o.A?.query || null, B: o.B?.query || null, n: window.__kz.compareCount, fab: document.querySelector('#compare-fab').textContent.trim(), toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim() }; });
    await p1.bringToFront(); await p1.click('#save-compare-btn'); await sleep(1000);
    const s1 = await store(p1);
    t.ok(/TZP-22/.test(s1.A || '') && /Saved as Configuration A/.test(s1.toast || ''), `${W} pestaña 1 guarda su TZP-22 con sinfín como A`, s1);
    await p2.bringToFront(); await sleep(1200);
    const s2a = await store(p2);
    t.ok(s2a.n === 1 || /1/.test(s2a.fab), `${W} la pestaña 2 (ya abierta) se entera de que A ya está ocupada (el botón Compare muestra «· 1»)`, s2a);
    await p2.click('#save-compare-btn'); await sleep(1000);
    const s2 = await store(p2);
    t.note(`${W} pestaña 2 después de «Save to compare»`, s2);
    t.ok(/TZP-22/.test(s2.A || ''), `${W} guardar desde la pestaña 2 no pisa la configuración A guardada en la pestaña 1 (debería ir a B o preguntar)`, s2);
    await p2.screenshot({ path: path.join(CAP, `rob-2pestanas-${pass}.png`) });
    // la pestaña 1 abre el comparador: ¿qué ve?
    await p1.bringToFront(); await sleep(600); await p1.click('#compare-fab'); await sleep(1000);
    const c1 = await p1.evaluate(() => [...document.querySelectorAll('#compare thead th[data-col]')].map((th) => ({ col: th.dataset.col, total: th.querySelector('.cmpx-total')?.textContent.trim() || null })));
    t.note(`${W} pestaña 1 al abrir el comparador`, c1);
    await p1.screenshot({ path: path.join(CAP, `rob-2pestanas-${pass}-comparador-pestana1.png`) });
  } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e.stack || e).slice(0, 400)); }
  await ctx.close(); t.save();
}
await browser.close();
t.save();
