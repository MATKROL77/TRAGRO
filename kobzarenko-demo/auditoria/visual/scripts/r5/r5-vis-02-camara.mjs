// Ronda 5 — N-1: recorrido de la cámara con sinfín desde el arranque (7 modelos, escritorio y 390×844), toma de llegada y Escape con la secuencia terminada.
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { MODELS, DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 }; const D = '03-camara';
const r1 = (a) => a.map((n) => Math.round(n * 10) / 10);
const st = (page) => page.evaluate(() => { const a = window.__kz.action; const v = (x) => (typeof x === 'function' ? x() : x); return { state: v(a.state), time: Math.round(v(a.time) * 100) / 100, btn: document.getElementById('action-btn').innerText.trim(), pose: window.__kz.pose() }; });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ts = (t) => String(t).replace('.', '_');
const TIMES = [...Array.from({ length: 25 }, (_, i) => Math.round((0.1 + i * 0.1) * 100) / 100), 3, 4, 5, 7, 9, 11, 13, 15, 16, ...Array.from({ length: 23 }, (_, i) => Math.round((16.1 + i * 0.1) * 100) / 100), 19, 20, 21.3];
const SHOTS = [0.3, 0.6, 1, 1.5, 5, 13, 21.3]; const CROSS = [16.5, 16.7, 16.9, 17.1, 17.3, 17.5, 17.7, 17.9];
const b = await launch();
try {
  { const { ctx, page, logs } = await open(b); const f = [], g = [], h = [];
    for (const m of MODELS) {
      await set(page, { model: m, ...DEF, rear_unit: 'reloading_auger' }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2600);
      const plan = await page.evaluate(() => window.__kz.plan()); const s0 = (await st(page)).pose; f.push(await shot(page, `${D}/desk-${m}__0-partida.jpg`, { clip: CLIP }));
      await page.locator('#action-btn').click({ timeout: 30000 }); await sleep(600); const path = [];
      for (const t of TIMES) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(420); const p = await page.evaluate(() => window.__kz.pose()); path.push([t, r1(p)]); if (SHOTS.includes(t)) { await sleep(700); f.push(await shot(page, `${D}/desk-${m}__t${ts(t)}.jpg`, { clip: CLIP })); } if (['TZP-22', 'TZP-35', 'TZP-46'].includes(m) && CROSS.includes(t)) g.push(await shot(page, `${D}/cruce-${m}__t${ts(t)}.jpg`, { clip: CLIP })); }
      await sleep(1500); const fin = await st(page);
      const early = path.filter((p) => p[0] <= 3); const zsign = (p) => Math.sign(p[1][2]); const s0sign = Math.sign(s0[2]);
      const firstOpp = path.find((p) => zsign(p) !== s0sign); const minAbsZEarly = Math.min(...early.map((p) => Math.abs(p[1][2]))); const minY = Math.min(...path.map((p) => p[1][1]));
      const minCamTgt = Math.min(...path.map((p) => dist(p[1], p[1].slice(3))));
      // Escape con la secuencia terminada: cierra el final y vuelve a la vista de partida
      await page.keyboard.press('Escape'); await sleep(3500); const esc = await st(page); h.push(await shot(page, `${D}/desk-${m}__tras-escape-final.jpg`, { clip: CLIP }));
      log(`${D}/log.jsonl`, { dev: 'desk', m, plan, start: r1(s0), path, fin: { state: fin.state, btn: fin.btn, pose: r1(fin.pose) }, esc: { state: esc.state, btn: esc.btn, pose: r1(esc.pose), dist: dist(esc.pose, s0) } });
      console.log('desk', m, 'partida', JSON.stringify(r1(s0.slice(0, 3))), '| primer cambio de costado en t', firstOpp ? firstOpp[0] : 'nunca', '| min |z| en 0–3 s', minAbsZEarly, '| minY', minY, '| min cámara-mira', minCamTgt.toFixed(1), '| t0.1', JSON.stringify(path[0][1].slice(0, 3)), 't0.5', JSON.stringify(path[4][1].slice(0, 3)), 't1', JSON.stringify(path[9][1].slice(0, 3)), 't2', JSON.stringify(path[19][1].slice(0, 3)), '| fin', fin.state, JSON.stringify(r1(fin.pose.slice(0, 3))), '| Escape al final ->', esc.state, esc.btn, 'dist', dist(esc.pose, s0).toFixed(2));
    }
    sheet(f, `${D}/_sheet-escritorio.jpg`, { tile: '8x', geom: '380x313+2+2' }); sheet(g, `${D}/_sheet-cruce.jpg`, { tile: '8x', geom: '380x313+2+2' }); sheet(h, `${D}/_sheet-tras-escape.jpg`, { tile: '7x', geom: '380x313+2+2' });
    // tiempo real: primeros segundos (sin seek), 3 modelos
    for (const m of ['TZP-22', 'TZP-39', 'TZP-46']) {
      await set(page, { model: m, ...DEF, rear_unit: 'reloading_auger' }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2600); const s0 = (await st(page)).pose;
      await page.locator('#action-btn').click({ timeout: 30000 }); const live = []; const t0 = Date.now(); while (Date.now() - t0 < 6000) { const s = await st(page); live.push([s.time, r1(s.pose.slice(0, 3))]); await sleep(60); }
      const s0sign = Math.sign(s0[2]); const opp = live.filter((l) => Math.sign(l[1][2]) !== s0sign); log(`${D}/log.jsonl`, { dev: 'desk-real', m, start: r1(s0), live }); console.log('real', m, 'muestras', live.length, 'tiempos', live.map((l) => l[0]).join(','), '| muestras en el costado opuesto', opp.length, '| min |z|', Math.min(...live.map((l) => Math.abs(l[1][2]))), '| z', live.map((l) => l[1][2]).join(','));
      await page.keyboard.press('Escape'); await sleep(2500);
    }
    console.log('errores consola', logs.length, logs.slice(0, 2)); await ctx.close(); }
  { const { ctx, page, logs } = await open(b, { w: 390, h: 844, touch: true, dpr: 2 }); const f = []; const C = { x: 0, y: 0, width: 390, height: 430 };
    for (const m of MODELS) {
      await set(page, { model: m, ...DEF, rear_unit: 'reloading_auger' }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); window.scrollTo(0, 0); }); await sleep(2400); const s0 = (await st(page)).pose;
      await page.locator('#action-btn').tap({ timeout: 30000 }); await sleep(600); const o = { m, start: r1(s0) };
      for (const t of [0.2, 0.4, 0.6, 0.8, 1, 1.5, 2, 13, 16, 17, 18, 21.3]) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(500); o['t' + t] = r1((await st(page)).pose.slice(0, 3)); if ([0.6, 13, 21.3].includes(t)) { await sleep(900); f.push(await shot(page, `${D}/cel-${m}__t${ts(t)}.jpg`, { clip: C })); } }
      await sleep(1200); const fin = await st(page); await page.keyboard.press('Escape'); await sleep(3000); const esc = await st(page); o.fin = fin.state; o.esc = { state: esc.state, btn: esc.btn, dist: dist(esc.pose, s0) }; f.push(await shot(page, `${D}/cel-${m}__tras-escape.jpg`, { clip: C }));
      log(`${D}/log.jsonl`, { dev: 'cel', ...o }); console.log('cel', m, 'partida z', o.start[2], '| z en t0.2..2:', [0.2, 0.4, 0.6, 0.8, 1, 1.5, 2].map((t) => o['t' + t][2]).join(','), '| t13', JSON.stringify(o.t13), 't18', JSON.stringify(o.t18), '| fin', fin.state, '| Escape ->', esc.state, esc.btn, o.esc.dist.toFixed(2));
    }
    sheet(f, `${D}/_sheet-celular.jpg`, { tile: '8x', geom: '390x430+3+3' }); console.log('errores consola cel', logs.length, logs.slice(0, 2)); await ctx.close(); }
} finally { await b.close(); console.log('FIN02'); }
