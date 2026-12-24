// Ronda 4 — alrededor de los arreglos: secuencia con cotas prendidas, leyenda en celular, primer clic en Studio.
import { launch, open, set, shot, sleep, log, sheet, BASE } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 }; const D = '05-extras';
const st = (page) => page.evaluate(() => { const a = window.__kz.action; const v = (x) => (typeof x === 'function' ? x() : x); const cv = document.querySelector('canvas').getBoundingClientRect(); const hud = document.getElementById('action-hud'); const hr = hud && getComputedStyle(hud).display !== 'none' ? hud.getBoundingClientRect() : null; return { state: v(a.state), phase: v(a.phase), time: Math.round(v(a.time) * 100) / 100, btn: document.getElementById('action-btn').innerText.trim(), dims: [...document.querySelectorAll('.dim-label')].filter((e) => getComputedStyle(e).display !== 'none' && getComputedStyle(e).opacity !== '0' && e.offsetParent !== null).map((e) => { const r = e.getBoundingClientRect(); return [e.innerText.trim(), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; }), canvas: [cv.x, cv.y, cv.right, cv.bottom].map(Math.round), hud: hr ? { rect: [hr.x, hr.y, hr.right, hr.bottom].map(Math.round), text: hud.innerText.replace(/\s+/g, ' ').trim() } : null, frame: window.__kz.frame() }; });
const SECS = process.argv[2] ? process.argv[2].split(',') : ['S', 'C', 'M'];
const b = await launch();
try {
  if (SECS.includes('S')) { // primer clic en Studio apenas la escena está lista
    for (let i = 0; i < 4; i++) {
      const t0 = Date.now(); const { ctx, page } = await open(b); const tReady = Date.now() - t0; if (i === 3) await sleep(6000);
      const t1 = Date.now(); let tClick = null, tPressed = null, err = null; let done = false;
      const pc = page.locator('[data-env=studio]').click({ timeout: 60000 }).then(() => { tClick = Date.now() - t1; }).catch((e) => { err = String(e).split('\n')[0].slice(0, 100); }).finally(() => { done = true; });
      for (let k = 0; k < 400 && tPressed === null; k++) { const p = await page.evaluate(() => document.querySelector('[data-env=studio]').getAttribute('aria-pressed')).catch(() => null); if (p === 'true') tPressed = Date.now() - t1; else await sleep(100); if (done && tPressed === null && k > 380) break; }
      await pc; await sleep(1500); const fin = await page.evaluate(() => ({ pressed: document.querySelector('[data-env=studio]').getAttribute('aria-pressed'), scene: document.documentElement.dataset.scene }));
      await shot(page, `${D}/studio-clic-${i + 1}.jpg`, { clip: CLIP }); const r = { intento: i + 1, esperaPrevia: i === 3 ? 6000 : 0, tReady, tClick, tPressed, err, fin }; console.log('S', JSON.stringify(r)); log(`${D}/log.jsonl`, { sec: 'S', ...r }); await ctx.close();
    }
  }
  if (SECS.includes('C')) { // cotas prendidas durante la secuencia (clic real en Dimensions)
    const { ctx, page, logs } = await open(b); const f = [];
    const dimBtn = page.getByRole('button', { name: /Dimensions/i }).first();
    for (const [id, cfg, tsq] of [['39-spreader', { model: 'TZP-39', ...DEF, rear_unit: 'manure_spreader' }, [5, 9, 13, 21.3]], ['39-auger', { model: 'TZP-39', ...DEF, rear_unit: 'reloading_auger' }, [5, 13, 19.5, 21.3]], ['22-tailgate', { model: 'TZP-22', ...DEF }, [5, 13, 21.3]], ['46-clamp', { model: 'TZP-46', ...DEF, rear_unit: 'beet_clamp' }, [13, 21.3]]]) {
      await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2000);
      await page.locator('#action-btn').click({ timeout: 15000 }); await sleep(1200); const a = await st(page);
      let how = 'click'; try { await dimBtn.click({ timeout: 15000 }); } catch (e) { how = 'FALLO ' + String(e).split('\n')[0].slice(0, 80); } await sleep(1500); const c = await st(page);
      console.log('C', id, 'antes', a.state, a.time, '| Dimensions', how, '| después', c.state, c.time, c.btn, 'cotas', c.dims.length);
      for (const t of tsq) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1600); const s = await st(page); f.push(await shot(page, `${D}/cotas-${id}__t${String(t).replace('.', '_')}.jpg`, { clip: CLIP })); log(`${D}/log.jsonl`, { sec: 'C', id, t, state: s.state, dims: s.dims, frame: s.frame }); console.log('  t', t, s.state, JSON.stringify(s.dims).slice(0, 330)); }
      await sleep(1200); const e = await st(page); f.push(await shot(page, `${D}/cotas-${id}__fin.jpg`, { clip: CLIP })); await dimBtn.click({ timeout: 15000 }).catch(() => {}); await sleep(600); await page.keyboard.press('Escape'); await sleep(800);
    }
    sheet(f, `${D}/_sheet-cotas-secuencia.jpg`, { tile: '5x', geom: '510x420+3+3' }); console.log('errores consola', logs.length, logs.slice(0, 2)); await ctx.close();
  }
  if (SECS.includes('M')) { // leyenda en celular con su línea de cifras
    const { ctx, page, logs } = await open(b, { w: 390, h: 844, touch: true, dpr: 2 }); const f = [];
    for (const [id, cfg] of [['39-spreader', { model: 'TZP-39', ...DEF, rear_unit: 'manure_spreader' }], ['22-auger', { model: 'TZP-22', ...DEF, rear_unit: 'reloading_auger' }], ['46-clamp', { model: 'TZP-46', ...DEF, rear_unit: 'beet_clamp' }], ['27-discs', { model: 'TZP-27', ...DEF, rear_unit: 'manure_spreader_discs' }], ['35-tailgate', { model: 'TZP-35', ...DEF }]]) {
      await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); window.scrollTo(0, 0); }); await sleep(2000); await page.locator('#action-btn').tap({ timeout: 15000 }); await sleep(600);
      for (const t of [1.5, 5, 13, 21.3]) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1500); const s = await st(page); const fr = s.hud ? (s.hud.rect[3] - s.canvas[1]) / (s.canvas[3] - s.canvas[1]) : null; f.push(await shot(page, `${D}/cel-leyenda-${id}__t${String(t).replace('.', '_')}.jpg`, { clip: { x: 0, y: 0, width: 390, height: 430 } })); log(`${D}/log.jsonl`, { sec: 'M', id, t, hud: s.hud, canvas: s.canvas, frame: s.frame, fracAlto: fr }); console.log('M', id, t, JSON.stringify(s.hud), 'visor', JSON.stringify(s.canvas), 'fracción del alto', fr && fr.toFixed(2), 'sujeto', JSON.stringify(s.frame && s.frame.subject)); }
      await page.keyboard.press('Escape').catch(() => {}); await sleep(800);
    }
    sheet(f, `${D}/_sheet-celular-leyenda.jpg`, { tile: '4x', geom: '390x430+3+3' }); console.log('errores consola cel', logs.length); await ctx.close();
  }
} finally { await b.close(); console.log('FIN05'); }
