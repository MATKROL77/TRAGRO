// Ronda 4 — V-019: cortar la secuencia estando en la toma de llegada (y en el cruce): ¿vuelve a la vista de partida?, ¿por dónde pasa la cámara?
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 }; const D = '09-auger-corte';
const r1 = (a) => a.map((n) => Math.round(n * 10) / 10);
const st = (page) => page.evaluate(() => { const a = window.__kz.action; const v = (x) => (typeof x === 'function' ? x() : x); return { state: v(a.state), time: Math.round(v(a.time) * 100) / 100, btn: document.getElementById('action-btn').innerText.trim(), pose: window.__kz.pose() }; });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ts = (t) => String(t).replace('.', '_');
const follow = async (page, start, secs, files, prefix, maxShots) => { const tr = []; const t0 = Date.now(); let last = null, still = 0, n = 0; while (Date.now() - t0 < secs * 1000) { const s = await st(page); const el = Math.round((Date.now() - t0) / 100) / 10; tr.push([el, r1(s.pose), s.state]); if (last && dist(last, s.pose) < 0.02) still++; else still = 0; last = s.pose; if (still >= 6) break; if (n < maxShots && still === 0 && tr.length > 1) { files.push(await shot(page, `${D}/${prefix}-vuelta${n}_s${ts(el)}.jpg`, { clip: CLIP })); n++; } else await sleep(150); } const s = await st(page); return { tr, fin: r1(s.pose), state: s.state, btn: s.btn, distPartida: Math.round(dist(s.pose, start) * 100) / 100, distMira: Math.round(dist(s.pose.slice(3), start.slice(3)) * 100) / 100, seg: tr.length ? tr[Math.max(0, tr.length - 7)][0] : 0, minY: Math.min(...tr.map((x) => x[1][1])) }; };
const b = await launch();
try {
  const { ctx, page, logs } = await open(b); const f = [];
  for (const [m, cuts] of [['TZP-22', [['Escape', 19.5], ['Stop', 19.5]]], ['TZP-35-3', [['Stop', 19.5], ['Escape', 17.5]]], ['TZP-46', [['Escape', 19.5], ['Stop', 17.5]]], ['TZP-39', [['Stop', 20.5]]]]) {
    await set(page, { model: m, ...DEF, rear_unit: 'reloading_auger' }, 2200); await page.evaluate(() => window.__kz.step(0));
    const plan = await page.evaluate(() => window.__kz.plan());
    for (const [how, T] of cuts) {
      await page.evaluate(() => window.__kz.camera('overview')); await sleep(3000); const s0 = (await st(page)).pose;
      await page.locator('#action-btn').click({ timeout: 30000 }); await sleep(500); await page.evaluate((t) => window.__kz.action.seek(t), T); await sleep(1800); const mid = await st(page);
      f.push(await shot(page, `${D}/${m}-${how}-t${ts(T)}-antes.jpg`, { clip: CLIP }));
      if (how === 'Stop') await page.locator('#action-btn').click({ timeout: 30000 }); else await page.keyboard.press('Escape');
      const r = await follow(page, s0, 15, f, `${m}-${how}-t${ts(T)}`, 4); f.push(await shot(page, `${D}/${m}-${how}-t${ts(T)}-despues.jpg`, { clip: CLIP }));
      log(`${D}/log.jsonl`, { m, how, T, plan, s0: r1(s0), mid: { state: mid.state, btn: mid.btn, time: mid.time, pose: r1(mid.pose) }, ...r });
      console.log(m, how, 't', T, mid.state, mid.btn, 'partida', JSON.stringify(r1(s0.slice(0, 3))), 'antes', JSON.stringify(r1(mid.pose.slice(0, 3))), '->', r.state, r.btn, JSON.stringify(r.fin.slice(0, 3)), 'dist', r.distPartida, 'mira', r.distMira, 'seg', r.seg, 'minY', r.minY, 'recorrido', JSON.stringify(r.tr.map((x) => x[1].slice(0, 3))).slice(0, 260));
    }
  }
  // en tiempo real (sin seek): Escape apenas el tiempo pasa de 17.9 s
  for (const m of ['TZP-27', 'TZP-39']) {
    await set(page, { model: m, ...DEF, rear_unit: 'reloading_auger' }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(3000); const s0 = (await st(page)).pose;
    await page.locator('#action-btn').click({ timeout: 30000 }); let s; for (;;) { s = await st(page); if (s.time >= 17.9 || s.state !== 'playing') break; await sleep(80); }
    await page.keyboard.press('Escape'); const r = await follow(page, s0, 15, f, `${m}-real-Escape`, 3); f.push(await shot(page, `${D}/${m}-real-Escape-despues.jpg`, { clip: CLIP }));
    log(`${D}/log.jsonl`, { m, how: 'Escape-real', at: s.time, stateAt: s.state, s0: r1(s0), poseAt: r1(s.pose), ...r }); console.log(m, 'real Escape en t', s.time, s.state, 'pose', JSON.stringify(r1(s.pose.slice(0, 3))), '->', r.state, r.btn, JSON.stringify(r.fin.slice(0, 3)), 'dist', r.distPartida, 'seg', r.seg, 'minY', r.minY);
  }
  sheet(f, `${D}/_sheet-auger-corte.jpg`, { tile: '6x', geom: '510x420+3+3' }); console.log('errores consola', logs.length, logs.slice(0, 2)); await ctx.close();
} finally { await b.close(); console.log('FIN09'); }
