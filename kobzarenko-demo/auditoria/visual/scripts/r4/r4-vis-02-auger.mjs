// Ronda 4 — V-019: sinfín, toma de llegada desde Overview en los 7 modelos (escritorio y 390×844), recorrido de cámara de los últimos 4 s, vuelta a la vista de partida al cortar; cargador sin cambios.
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { MODELS, DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 }; const D = '02-auger';
const r1 = (a) => a.map((n) => Math.round(n * 10) / 10);
const st = (page) => page.evaluate(() => { const a = window.__kz.action; const v = (x) => (typeof x === 'function' ? x() : x); return { state: v(a.state), phase: v(a.phase), time: v(a.time), btn: document.getElementById('action-btn').innerText.trim(), pose: window.__kz.pose(), hud: (document.getElementById('action-hud')?.innerText || '').replace(/\s+/g, ' ').trim() }; });
const ts = (t) => String(t).replace('.', '_');
const b = await launch();
try {
  { // escritorio
    const { ctx, page, logs } = await open(b); const f = [], g = [];
    for (const m of MODELS) {
      await set(page, { model: m, ...DEF, rear_unit: 'reloading_auger' }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2200);
      const plan = await page.evaluate(() => window.__kz.plan()); const start = (await st(page)).pose;
      f.push(await shot(page, `${D}/desk-${m}__0-partida.jpg`, { clip: CLIP }));
      await page.locator('#action-btn').click({ timeout: 15000 }); await sleep(600);
      const path = [];
      for (const t of [1.5, 13]) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1400); const s = await st(page); path.push([t, r1(s.pose), s.phase]); f.push(await shot(page, `${D}/desk-${m}__t${ts(t)}.jpg`, { clip: CLIP })); }
      for (let t = 17.25; t <= 21.31; t += 0.25) { const tt = Math.min(21.3, Math.round(t * 100) / 100); await page.evaluate((t) => window.__kz.action.seek(t), tt); await sleep(650); const s = await st(page); path.push([tt, r1(s.pose), s.phase]); if (['TZP-22', 'TZP-35-3', 'TZP-46'].includes(m) && [17.5, 18.5, 19, 19.5, 20, 20.5].includes(tt)) g.push(await shot(page, `${D}/rec-${m}__t${ts(tt)}.jpg`, { clip: CLIP })); }
      await sleep(900); const fin = await st(page); f.push(await shot(page, `${D}/desk-${m}__t21_3-llegada.jpg`, { clip: CLIP }));
      // cortar a mitad: volver a reproducir con clic real, ir a t=12 y cortar con Stop o Escape
      await page.locator('#action-btn').click({ timeout: 15000 }); await sleep(500); await page.evaluate(() => window.__kz.action.seek(12)); await sleep(1200); const mid = await st(page);
      const how = ['TZP-27', 'TZP-35', 'TZP-39'].includes(m) ? 'Escape' : 'Stop'; if (how === 'Stop') await page.locator('#action-btn').click({ timeout: 15000 }); else await page.keyboard.press('Escape');
      await sleep(3000); const cut = await st(page); f.push(await shot(page, `${D}/desk-${m}__corte-${how}.jpg`, { clip: CLIP }));
      const d = Math.hypot(...cut.pose.slice(0, 3).map((v, i) => v - start[i]));
      const minY = Math.min(...path.map((p) => p[1][1]));
      log(`${D}/log.jsonl`, { dev: 'desk', m, plan, start: r1(start), path, fin: { state: fin.state, pose: r1(fin.pose), hud: fin.hud }, mid: { state: mid.state, btn: mid.btn, pose: r1(mid.pose) }, how, cut: { state: cut.state, btn: cut.btn, pose: r1(cut.pose) }, distPartida: d, minY });
      console.log('desk', m, 'partida', JSON.stringify(r1(start)), 'fin', JSON.stringify(r1(fin.pose)), fin.state, '| minY', minY, '| corte', how, mid.state, '->', cut.state, cut.btn, 'dist a partida', d.toFixed(2));
    }
    sheet(f, `${D}/_sheet-escritorio.jpg`, { tile: '5x', geom: '510x420+3+3' }); sheet(g, `${D}/_sheet-recorrido.jpg`, { tile: '6x', geom: '510x420+3+3' });
    // tiempo real: muestreo de la cámara en los últimos segundos (TZP-27)
    await set(page, { model: 'TZP-27', ...DEF, rear_unit: 'reloading_auger' }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2000); const s0 = (await st(page)).pose;
    await page.locator('#action-btn').click({ timeout: 15000 }); await sleep(400); await page.evaluate(() => window.__kz.action.seek(15.5)); const live = [];
    for (let i = 0; i < 80; i++) { await sleep(150); const s = await st(page); live.push([Math.round(s.time * 100) / 100, r1(s.pose.slice(0, 3))]); if (s.state === 'done' && i > 5) { await sleep(1500); const e = await st(page); live.push(['fin', r1(e.pose.slice(0, 3))]); break; } }
    log(`${D}/log.jsonl`, { dev: 'desk-live', m: 'TZP-27', start: r1(s0), live }); console.log('live TZP-27 minY', Math.min(...live.map((l) => l[1][1])), 'muestras', live.length, 'fin', JSON.stringify(live[live.length - 1]));
    // cargador: sin cambios
    const k = [];
    for (const m of ['TZP-27', 'TZP-27-3', 'TZP-39']) { await set(page, { model: m, ...DEF, rear_unit: 'beet_reloader' }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2000); await page.locator('#action-btn').click({ timeout: 15000 }); await sleep(500); const o = { m }; for (const t of [13, 21.3]) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1500); o['t' + t] = r1((await st(page)).pose); k.push(await shot(page, `${D}/rel-${m}__t${ts(t)}.jpg`, { clip: CLIP })); } log(`${D}/log.jsonl`, { dev: 'desk-reloader', ...o }); console.log('reloader', JSON.stringify(o)); await page.keyboard.press('Escape'); await sleep(800); }
    sheet(k, `${D}/_sheet-cargador.jpg`, { tile: '6x', geom: '510x420+3+3' }); console.log('errores consola', logs.length, logs.slice(0, 2)); await ctx.close();
  }
  { // celular 390×844
    const { ctx, page, logs } = await open(b, { w: 390, h: 844, touch: true, dpr: 2 }); const f = []; const C = { x: 0, y: 0, width: 390, height: 430 };
    for (const m of MODELS) {
      await set(page, { model: m, ...DEF, rear_unit: 'reloading_auger' }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); window.scrollTo(0, 0); }); await sleep(2200); const start = (await st(page)).pose;
      await page.locator('#action-btn').tap({ timeout: 15000 }); await sleep(600); const o = { m, start: r1(start) };
      for (const t of [13, 19.5, 21.3]) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1500); const s = await st(page); o['t' + t] = r1(s.pose); f.push(await shot(page, `${D}/cel-${m}__t${ts(t)}.jpg`, { clip: C })); }
      await page.locator('#action-btn').tap({ timeout: 15000 }); await sleep(500); await page.evaluate(() => window.__kz.action.seek(12)); await sleep(1000); await page.locator('#action-btn').tap({ timeout: 15000 }); await sleep(3000); const cut = await st(page); o.cut = { state: cut.state, pose: r1(cut.pose), dist: Math.hypot(...cut.pose.slice(0, 3).map((v, i) => v - start[i])) };
      log(`${D}/log.jsonl`, { dev: 'cel', ...o }); console.log('cel', m, JSON.stringify(o.t21_3 || o['t21.3']), 'corte', cut.state, o.cut.dist.toFixed(2));
    }
    sheet(f, `${D}/_sheet-celular.jpg`, { tile: '6x', geom: '390x430+3+3' }); console.log('errores consola cel', logs.length, logs.slice(0, 2)); await ctx.close();
  }
} finally { await b.close(); console.log('FIN02'); }
