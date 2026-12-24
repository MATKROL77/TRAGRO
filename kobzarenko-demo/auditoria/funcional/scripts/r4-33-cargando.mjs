// Ronda 4 · F-203: con el módulo 3D demorado 6 s la pista «Drag to rotate…» no aparece sobre la carga; aparece con la escena lista y se va sola o al primer gesto.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, CAP, RES, urlFor, sleep, Tally, devices } from './r4-lib.mjs';
const t = new Tally('33-cargando'); const data = {}; const browser = await launch();
const pill = (page) => page.evaluate(() => { const e = document.querySelector('#help-pill'); if (!e) return { vis: false, none: true }; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { vis: b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > 0.05 && !e.hidden, op: cs.opacity, cls: e.className, text: e.innerText.trim(), r: [b.x, b.y, b.right, b.bottom].map(Math.round), scene: document.documentElement.dataset.scene }; });
const cases = [];
for (const pass of [1, 2]) for (const mode of ['solo', 'gesto']) { cases.push(['1366x800', { viewport: { width: 1366, height: 800 } }, true, mode, pass]); cases.push(['390x844', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent }, true, mode, pass]); }
cases.push(['1440x900-primera-visita', { viewport: { width: 1440, height: 900 } }, false, 'solo', 1]); cases.push(['1440x900-primera-visita', { viewport: { width: 1440, height: 900 } }, false, 'gesto', 2]);
for (const [name, opts, help, mode, pass] of cases) {
  const { ctx, page, log } = await newPage(browser, { ...opts, serviceWorkers: 'block' }, { quality: 'low', seenHelp: help }); const W = `[${name} ${mode} p${pass}]`; const rec = {};
  try {
    await page.route('**/assets/scene-entry-*', async (route) => { await sleep(6000); return route.continue(); });
    const tGo = Date.now(); await page.goto(urlFor({ model: 'TZP-39' }), { waitUntil: 'domcontentloaded' });
    // muestreo durante la carga: ¿se vio la pista antes de que la escena estuviera lista?
    let early = 0, samples = 0, load = null;
    while (Date.now() - tGo < 60000) {
      const p = await pill(page); if (p.scene === 'ready') break; samples++; if (p.vis) early++;
      if (samples === 6) { load = await page.evaluate(() => { const R = (e) => { const b = e.getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { t: (e.innerText || e.id || e.className.toString()).trim().slice(0, 30), r: [b.x, b.y, b.right, b.bottom].map(Math.round), covered: top && !(e.contains(top) || top.contains(e)) ? (top.id || top.className || top.tagName).toString().slice(0, 30) : null }; }; return ['.placeholder-text', '#load-bar', '#load-pct'].map((s) => document.querySelector(s)).filter((e) => e && e.getBoundingClientRect().width > 0).map(R); }); await page.screenshot({ path: path.join(CAP, `f203-cargando-${name}-${mode}-p${pass}.png`) }); }
      await sleep(350);
    }
    rec.early = { samples, early, load };
    t.ok(samples >= 6, `${W} se alcanzó a ver la pantalla de carga (${samples} muestras)`, samples);
    t.ok(early === 0, `${W} durante la carga la pista «Drag to rotate…» no aparece`, { early, samples });
    t.ok(!!load && load.length >= 2 && load.every((x) => !x.covered), `${W} texto, barra y porcentaje de carga a la vista, sin nada encima`, load);
    await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 120000 }); const tReady = Date.now();
    let tOn = null; for (let i = 0; i < 40; i++) { const p = await pill(page); if (p.vis) { tOn = Date.now() - tReady; rec.pill = p; break; } await sleep(150); }
    t.ok(tOn !== null, `${W} con la escena lista aparece la pista (a los ${tOn} ms)`, rec.pill || (await pill(page)));
    if (tOn !== null) {
      await page.screenshot({ path: path.join(CAP, `f203-pista-${name}-${mode}-p${pass}.png`) });
      const st = await page.evaluate(() => { const s = document.querySelector('#stage').getBoundingClientRect(); return [s.x, s.y, s.right, s.bottom].map(Math.round); });
      t.ok(/Drag to rotate/.test(rec.pill.text) && rec.pill.r[0] >= st[0] && rec.pill.r[2] <= st[2] && rec.pill.r[1] >= st[1] && rec.pill.r[3] <= st[3], `${W} la pista se lee y queda dentro del visor`, { pill: rec.pill, st });
      if (mode === 'solo') {
        let tOff = null; for (let i = 0; i < 150; i++) { const p = await pill(page); if (!p.vis) { tOff = Date.now() - tReady - tOn; break; } await sleep(200); }
        rec.solo = tOff; t.ok(tOff !== null && tOff >= 1500 && tOff <= 15000, `${W} sin tocar nada la pista se va sola a los pocos segundos (${tOff} ms)`, tOff);
      } else {
        const cx = (st[0] + st[2]) / 2, cy = (st[1] + st[3]) / 2;
        if (opts.hasTouch) { const c = await ctx.newCDPSession(page); const tp = (x, y) => [{ x, y, id: 1 }]; await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(cx, cy) }); for (let i = 1; i <= 6; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(cx + i * 10, cy) }); await sleep(30); } await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
        else { await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 80, cy, { steps: 6 }); await page.mouse.up(); }
        const tG = Date.now(); let tOff = null; for (let i = 0; i < 20; i++) { const p = await pill(page); if (!p.vis) { tOff = Date.now() - tG; break; } await sleep(100); }
        rec.gesto = { tOff, despuesDeAparecer: tG - tReady - tOn }; t.ok(tOff !== null && tOff <= 1500, `${W} al primer gesto (arrastre) la pista se va (${tOff} ms)`, rec.gesto);
      }
    }
    t.ok(log.pageerror.length === 0, `${W} sin errores de JavaScript`, log.pageerror.slice(0, 3));
  } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
  data[`${name}-${mode}-p${pass}`] = rec; await ctx.close();
}
fs.writeFileSync(path.join(RES, '33-cargando-datos.json'), JSON.stringify(data, null, 1)); t.save(); await browser.close();
