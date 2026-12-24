// Ronda 4 · (A) Con la secuencia del sinfín terminada: cómo se vuelve a la vista de partida. (B) P-033: línea de cifras de la leyenda en celular, 3 tamaños × 4 unidades.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally, devices } from './r4-lib.mjs';
const only = process.argv[2] || 'all';
const t = new Tally('13-fin-y-leyenda' + (only === 'all' ? '' : '-' + only)); const out = {}; const browser = await launch();
const UA = devices['iPhone 13'].userAgent; const cel = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
const S = (page) => page.evaluate(() => { const a = window.__kz.action; const g = (k) => (typeof a[k] === 'function' ? a[k]() : a[k]); return { s: g('state'), p: window.__kz.pose().map((x) => Math.round(x * 100) / 100), act: [...document.querySelectorAll('#cam-pop [data-camera]')].filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.dataset.camera), btn: document.querySelector('#action-btn').innerText.trim() || document.querySelector('#action-btn').getAttribute('aria-label'), hud: !document.querySelector('#action-hud').hidden, live: [...document.querySelectorAll('[aria-live]')].map((e) => e.textContent.trim()).filter(Boolean).join(' | ').slice(0, 140) }; });
const dist = (a, b) => Math.round(Math.hypot(...a.map((x, i) => x - b[i])) * 100) / 100;
const toDone = async (page) => { for (let i = 0; i < 160; i++) { if ((await S(page)).s === 'done') break; await sleep(500); } await sleep(1500); };
if (only === 'all' || only === 'fin') for (const [dev, opts] of [['escritorio', { viewport: { width: 1440, height: 900 } }], ['escritorio-2', { viewport: { width: 1440, height: 900 } }], ['celular', cel(390, 844)]]) {
  const { ctx, page } = await newPage(browser, opts); const tapc = dev === 'celular'; const W = `[fin sinfín ${dev}]`; const r = {};
  const press = async (sel) => { if (tapc) await page.locator(sel).tap(); else await page.click(sel); };
  try {
    await open(page, urlFor({ model: 'TZP-22', rear_unit: 'reloading_auger' })); await sleep(1500); r.s0 = await S(page);
    await page.evaluate(() => document.activeElement && document.activeElement.blur()); await press('#action-btn'); await toDone(page); r.done = await S(page);
    t.ok(r.done.s === 'done', `${W} llega al final`, r.done.s);
    // 1) Escape con la secuencia terminada (sin foco en ningún control, y con foco en el botón)
    await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.keyboard.press('Escape'); await sleep(2500); r.esc = await S(page);
    await page.focus('#action-btn'); await page.keyboard.press('Escape'); await sleep(2500); r.esc2 = await S(page);
    t.ok(r.esc2.s === 'idle' && dist(r.esc2.p, r.s0.p) < 0.3, `${W} Escape con la secuencia terminada vuelve a la vista de partida`, { esc: r.esc, esc2: r.esc2, p0: r.s0.p });
    await page.screenshot({ path: path.join(CAP, `fin-sinfin-tras-escape-${dev}.png`) });
    // 2) elegir la cámara Overview de la lista
    await press('#cam-btn'); await sleep(400); await press('#cam-pop [data-camera="overview"]'); await sleep(2800); if (await page.locator('#cam-pop').isVisible()) { if (tapc) await press('#cam-btn'); else await page.keyboard.press('Escape'); await sleep(300); } r.cam = await S(page);
    t.ok(dist(r.cam.p, r.s0.p) < 0.3 && r.cam.act.join() === 'overview', `${W} con la secuencia terminada, elegir Overview en Cameras lleva a la vista de partida y la marca`, { cam: r.cam, p0: r.s0.p });
    await page.screenshot({ path: path.join(CAP, `fin-sinfin-tras-overview-${dev}.png`) });
    t.ok(true, `${W} estado tras elegir Overview: ${r.cam.s}, botón «${r.cam.btn}»`, r.cam);
    // 3) desde ahí, Play again y Stop
    await press('#action-btn'); await sleep(2500); r.again = await S(page); await press('#action-btn'); await sleep(3000); r.stop = await S(page);
    t.ok(r.again.s === 'playing' && r.stop.s === 'idle' && dist(r.stop.p, r.s0.p) < 0.3 && r.stop.act.join() === 'overview', `${W} «Play again» y luego Stop: vuelve a la vista de partida con Overview marcada`, { again: r.again, stop: r.stop });
  } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
  out['fin-' + dev] = r; console.log(dev, JSON.stringify(r)); await ctx.close();
}
if (only === 'all' || only === 'leyenda') for (const [w, h] of [[320, 568], [568, 320], [390, 844], [360, 740]]) {
  const name = `${w}x${h}`; const { ctx, page } = await newPage(browser, cel(w, h));
  try {
    await open(page, urlFor({ model: 'TZP-39' })); await sleep(1500);
    for (const [u, re] of [['tailgate', /tailgate|two stages/i], ['manure_spreader', /18 m|540/], ['beet_clamp', /900 mm|3 m/], ['reloading_auger', /500 mm|4\.5 m|6 t\/min/]]) for (const rep of [1, 2]) {
      const W = `[leyenda ${name} ${u} p${rep}]`;
      await page.evaluate((u) => window.__kz.set({ ...window.__kz.selection, rear_unit: u }), u); await sleep(1200);
      await page.locator('#action-btn').tap(); for (let i = 0; i < 60; i++) { if ((await page.evaluate(() => window.__kz.action.time)) >= 2.5) break; await sleep(200); }
      const hud = await page.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); const f = document.querySelector('#action-hud .ah-facts'); const c = document.querySelector('#action-hud .ah-chip'); const b = f.getBoundingClientRect(), cb = c.getBoundingClientRect(); const cs = getComputedStyle(f); const btn = document.querySelector('#action-btn').getBoundingClientRect(); const fab = document.querySelector('#compare-fab')?.getBoundingClientRect(); const hit = (a, r) => r && r.width > 0 && a.left < r.right - 1 && a.right > r.left + 1 && a.top < r.bottom - 1 && a.bottom > r.top + 1; return { state: window.__kz.action.state, text: f.innerText.trim(), vis: !f.hidden && b.width > 0 && b.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0', r: [b.x, b.y, b.right, b.bottom].map(Math.round), chip: [cb.x, cb.y, cb.right, cb.bottom].map(Math.round), stage: [st.x, st.y, st.right, st.bottom].map(Math.round), clipW: f.scrollWidth - f.clientWidth, clipH: f.scrollHeight - f.clientHeight, fs: cs.fontSize, onBtn: hit(cb, btn), onFab: hit(cb, fab) }; });
      out[`leyenda-${name}-${u}-${rep}`] = hud; if (rep === 1) await page.screenshot({ path: path.join(CAP, `p033-leyenda-${name}-${u}.png`) });
      t.ok(hud.state === 'playing' && hud.vis && re.test(hud.text), `${W} la leyenda muestra la línea de cifras («${hud.text}»)`, hud);
      t.ok(hud.chip[0] >= hud.stage[0] && hud.chip[2] <= hud.stage[2] && hud.chip[1] >= hud.stage[1] && hud.chip[3] <= hud.stage[3] && hud.r[0] >= hud.chip[0] - 1 && hud.r[2] <= hud.chip[2] + 1 && hud.r[3] <= hud.chip[3] + 1 && hud.clipW <= 1 && hud.clipH <= 1, `${W} la leyenda entra en el visor y la línea de cifras no se corta`, hud);
      t.ok(!hud.onBtn && !hud.onFab && parseFloat(hud.fs) >= 9, `${W} la leyenda no tapa el botón Stop ni Compare; letra de ${hud.fs}`, hud);
      await page.locator('#action-btn').tap(); await sleep(900);
    }
  } catch (e) { t.ok(false, `[leyenda ${name}] excepción`, String(e).slice(0, 300)); }
  await ctx.close();
}
fs.writeFileSync(path.join(RES, t.name + '-datos.json'), JSON.stringify(out, null, 1)); t.save(); await browser.close();
