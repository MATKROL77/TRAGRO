// Ronda 5 · Cotas con camión: datos de las cotas (independientes de la cámara) en reposo, en marcha, terminada y tras cortar; vista Top y Rear con la secuencia terminada.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally } from './r5-lib.mjs';
const t = new Tally('12-cotas-planta'); const out = {}; const browser = await launch();
const A = (page, k) => page.evaluate((k) => { const v = window.__kz.action[k]; return typeof v === 'function' ? v() : v; }, k);
const D = (page) => page.evaluate(() => JSON.stringify(window.__kz.debug().dims));
const waitTime = async (page, s) => { for (let i = 0; i < 150; i++) { if ((await A(page, 'time')) >= s || (await A(page, 'state')) !== 'playing') break; await sleep(200); } };
const waitDone = async (page) => { for (let i = 0; i < 200; i++) { if ((await A(page, 'state')) === 'done') break; await sleep(400); } await sleep(1500); };
for (const u of ['reloading_auger', 'beet_reloader']) for (const rep of [1, 2]) {
  const { ctx, page, log } = await newPage(browser, { viewport: { width: 1440, height: 900 } }); const W = `[${u} p${rep}]`; const r = {};
  try {
    await open(page, urlFor({ model: 'TZP-39', rear_unit: u })); await sleep(1500);
    await page.click('[data-view="show_dimensions"]'); await sleep(1800); r.base = await D(page);
    await page.click('[data-view="show_dimensions"]'); await sleep(600);
    await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.click('#action-btn'); await waitTime(page, 3); await page.keyboard.press('d'); await waitTime(page, 9); r.play = await D(page); r.playT = await A(page, 'time'); r.playS = await A(page, 'state');
    t.ok(r.playS === 'playing' && r.play !== r.base, `${W} en marcha (t=${Math.round(r.playT)} s) las cotas están corridas respecto del reposo`, { base: r.base.slice(0, 600), play: r.play.slice(0, 600) });
    await waitDone(page); r.done = await D(page);
    t.ok((await A(page, 'state')) === 'done' && r.done === r.play, `${W} con la secuencia terminada las cotas siguen en el lugar corrido`, { play: r.play.slice(0, 400), done: r.done.slice(0, 400) });
    for (const cam of ['top', 'rear']) { await page.click('#cam-btn'); await sleep(400); await page.click(`#cam-pop [data-camera="${cam}"]`); await sleep(2500); if (await page.locator('#cam-pop').isVisible()) await page.keyboard.press('Escape'); await sleep(400); const s = await A(page, 'state'); await page.screenshot({ path: path.join(CAP, `cotas-planta-${u}-terminada-${cam}-p${rep}.png`) }); t.ok(s === 'done', `${W} elegir la cámara ${cam} con la secuencia terminada no la cierra`, s); }
    await page.keyboard.press('Escape'); await sleep(3500); r.after = await D(page); r.afterS = await A(page, 'state');
    t.ok(r.afterS === 'idle' && r.after === r.base, `${W} al cortar con Escape las cotas vuelven a su lugar (mismos datos que en reposo)`, { base: r.base.slice(0, 600), after: r.after.slice(0, 600) });
    await page.click('#cam-btn'); await sleep(400); await page.click('#cam-pop [data-camera="top"]'); await sleep(2500); await page.keyboard.press('Escape'); await sleep(300); await page.screenshot({ path: path.join(CAP, `cotas-planta-${u}-reposo-top-p${rep}.png`) });
    const e = log.pageerror.length + log.console.filter((c) => c.type === 'error').length; t.ok(e === 0, `${W} consola sin errores`, e);
  } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
  out[`${u}|${rep}`] = r; await ctx.close();
}
fs.writeFileSync(path.join(RES, '12-cotas-planta-datos.json'), JSON.stringify(out, null, 1)); t.save(); await browser.close();
