// Ronda 4 — (L) primer clic en Studio apenas la escena está lista: dónde se va el tiempo; (D) cotas prendidas + secuencia con camión (sinfín y cargador).
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 }; const D = '08-latencia-cotas';
const SECS = process.argv[2] ? process.argv[2].split(',') : ['L', 'D'];
const b = await launch();
try {
  if (SECS.includes('L')) for (const [i, target, pre] of [[1, 'studio', 0], [2, 'studio', 0], [3, 'cam', 0], [4, 'studio', 8000], [5, 'cam', 8000]]) {
    const { ctx, page } = await open(b); const tReady = Date.now();
    await page.evaluate(() => { const w = window; w.__aud = { frames: [], ev: {} }; const tick = () => { w.__aud.frames.push(Date.now()); if (w.__aud.frames.length < 4000) requestAnimationFrame(tick); }; requestAnimationFrame(tick); for (const sel of ['[data-env=studio]', '#cam-btn']) { const el = document.querySelector(sel); for (const t of ['pointerdown', 'click']) el.addEventListener(t, () => { w.__aud.ev[sel + ':' + t] ??= Date.now(); }, true); } const st = document.querySelector('[data-env=studio]'); new MutationObserver(() => { if (st.getAttribute('aria-pressed') === 'true') w.__aud.ev.pressed ??= Date.now(); }).observe(st, { attributes: true }); });
    const tInst = Date.now(); if (pre) await sleep(pre);
    const sel = target === 'studio' ? '[data-env=studio]' : '#cam-btn'; const t1 = Date.now(); let err = null;
    await page.locator(sel).click({ timeout: 60000 }).catch((e) => { err = String(e).split('\n')[0].slice(0, 100); }); const t2 = Date.now(); await sleep(4000);
    const a = await page.evaluate(() => window.__aud); const fr = a.frames; const gaps = fr.slice(1).map((t, k) => t - fr[k]);
    const win = (from, to) => { const g = gaps.filter((_, k) => fr[k] >= from && fr[k] < to); return g.length ? { n: g.length, medio: Math.round(g.reduce((s, x) => s + x, 0) / g.length), max: Math.max(...g) } : { n: 0 }; };
    const r = { intento: i, target, esperaPrevia: pre, instrumentarMs: tInst - tReady, clicPlaywrightMs: t2 - t1, hastaPointerdownMs: (a.ev[sel + ':pointerdown'] ?? NaN) - t1, hastaClickMs: (a.ev[sel + ':click'] ?? NaN) - t1, hastaPressedMs: target === 'studio' ? (a.ev.pressed ?? NaN) - t1 : null, err, cuadrosAntesDelClic: win(tReady, t1), cuadrosDuranteElClic: win(t1, t2), cuadrosDespues: win(t2, t2 + 4000) };
    console.log('L', JSON.stringify(r)); log(`${D}/log.jsonl`, { sec: 'L', ...r }); await shot(page, `${D}/L-${i}-${target}.jpg`, { clip: CLIP }); await ctx.close();
  }
  if (SECS.includes('D')) {
    const { ctx, page, logs } = await open(b); const f = []; const dimBtn = page.getByRole('button', { name: /Dimensions/i }).first();
    await dimBtn.click({ timeout: 30000 }); await sleep(1500);
    for (const [id, cfg, tsq] of [['22-auger', { model: 'TZP-22', ...DEF, rear_unit: 'reloading_auger' }, [5, 13, 21.3]], ['46-auger', { model: 'TZP-46', ...DEF, rear_unit: 'reloading_auger' }, [13, 21.3]], ['27-reloader', { model: 'TZP-27', ...DEF, rear_unit: 'beet_reloader' }, [5, 13, 21.3]], ['39-reloader', { model: 'TZP-39', ...DEF, rear_unit: 'beet_reloader' }, [13, 21.3]], ['35-discs', { model: 'TZP-35', ...DEF, rear_unit: 'manure_spreader_discs' }, [13, 21.3]]]) {
      await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2200); f.push(await shot(page, `${D}/D-${id}__0-antes.jpg`, { clip: CLIP }));
      await page.locator('#action-btn').click({ timeout: 30000 }); await sleep(800);
      for (const t of tsq) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1700); const n = await page.evaluate(() => [...document.querySelectorAll('.dim-label')].filter((e) => e.offsetParent !== null).map((e) => e.innerText.trim())); f.push(await shot(page, `${D}/D-${id}__t${String(t).replace('.', '_')}.jpg`, { clip: CLIP })); console.log('D', id, t, JSON.stringify(n)); log(`${D}/log.jsonl`, { sec: 'D', id, t, dims: n }); }
      await page.keyboard.press('Escape'); await sleep(1200);
    }
    sheet(f, `${D}/_sheet-cotas-camion.jpg`, { tile: '4x', geom: '640x526+3+3' }); console.log('errores consola', logs.length); await ctx.close();
  }
} finally { await b.close(); console.log('FIN08'); }
