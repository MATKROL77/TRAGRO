// Ronda 4 · Giro automático y secuencia: encendido antes o durante; qué pasa al terminar y al cortar. 2 pasadas por variante.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally } from './r4-lib.mjs';
const t = new Tally('12-giro-antes'); const out = {}; const browser = await launch();
const S = (page) => page.evaluate(() => { const a = window.__kz.action; const g = (k) => (typeof a[k] === 'function' ? a[k]() : a[k]); return { s: g('state'), t: Math.round(g('time') * 10) / 10, p: window.__kz.pose().map((x) => Math.round(x * 100) / 100), sw: document.querySelector('#more-pop [data-view="auto_rotate"]').getAttribute('aria-checked'), preset: window.__kz.frame().preset }; });
const moving = async (page, ms = 3000) => { const a = await S(page); await sleep(ms); const b = await S(page); return { d: Math.round(Math.hypot(...a.p.slice(0, 3).map((x, i) => x - b.p[i])) * 100) / 100, a: a.p, b: b.p, sw: b.sw, s: b.s }; };
const toggle = async (page) => { await page.click('#more-btn'); await sleep(300); await page.click('#more-pop [data-view="auto_rotate"]'); await sleep(200); if (await page.locator('#more-pop').isVisible()) await page.click('#more-btn'); };
for (const variant of ['antes', 'durante']) for (const rep of [1, 2]) {
  const { ctx, page, log } = await newPage(browser, { viewport: { width: 1440, height: 900 } }); const W = `[giro encendido ${variant} p${rep}]`; const r = {};
  try {
    await open(page, urlFor({ model: 'TZP-39' })); await sleep(1500); r.p0 = (await S(page)).p;
    if (variant === 'antes') { await toggle(page); await sleep(500); r.base = await moving(page); t.ok(r.base.d > 0.2 && r.base.sw === 'true', `${W} en reposo el giro automático gira la cámara`, r.base); }
    await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.click('#action-btn'); await sleep(2500);
    if (variant === 'durante') { await toggle(page); await sleep(500); }
    r.play = await moving(page, 2500); t.ok(r.play.s === 'playing' || r.play.s === 'done', `${W} la secuencia sigue con el giro encendido`, r.play);
    for (let i = 0; i < 120; i++) { if ((await S(page)).s === 'done') break; await sleep(500); }
    await sleep(1500); r.done = await moving(page, 4000); await page.screenshot({ path: path.join(CAP, `giro-${variant}-fin-p${rep}.png`) });
    t.ok(r.done.s === 'done', `${W} la secuencia llega al final`, r.done.s);
    t.ok(r.done.sw !== 'true' || r.done.d > 0.2, `${W} terminada la secuencia, si el interruptor dice encendido la cámara gira`, r.done);
    await page.keyboard.press('Escape'); await sleep(2500); r.after = await moving(page, 4000);
    t.ok(r.after.s === 'idle', `${W} Escape corta`, r.after.s);
    t.ok(r.after.sw !== 'true' || r.after.d > 0.2, `${W} tras cortar, si el interruptor dice encendido la cámara gira`, r.after);
    await toggle(page); await sleep(800); r.off = await moving(page, 2500);
    t.ok(r.off.sw === 'false' && r.off.d < 0.05, `${W} al apagar el interruptor la cámara queda quieta`, r.off);
    t.ok(log.pageerror.length === 0, `${W} sin errores de JavaScript`, log.pageerror.slice(0, 3));
  } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
  out[`${variant}-p${rep}`] = r; console.log(variant, rep, JSON.stringify(r)); await ctx.close();
}
fs.writeFileSync(path.join(RES, '12-giro-antes-datos.json'), JSON.stringify(out, null, 1)); t.save(); await browser.close();
