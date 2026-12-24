// Ronda 4 — V-019 (tiempo real, sin seek): recorrido de la cámara al pasar a la toma de llegada y vuelta a la vista de partida al cortar (Stop / Escape) y al terminar sola.
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 }; const D = '06-auger-live';
const r1 = (a) => a.map((n) => Math.round(n * 10) / 10);
const st = (page) => page.evaluate(() => { const a = window.__kz.action; const v = (x) => (typeof x === 'function' ? x() : x); return { state: v(a.state), time: Math.round(v(a.time) * 100) / 100, btn: document.getElementById('action-btn').innerText.trim(), pose: window.__kz.pose() }; });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ts = (t) => String(t).replace('.', '_');
// sigue la cámara hasta que queda quieta; opcionalmente saca capturas en el camino
const settle = async (page, start, secs, shots) => { const tr = []; const t0 = Date.now(); let last = null, still = 0, n = 0; while (Date.now() - t0 < secs * 1000) { const s = await st(page); const el = Math.round((Date.now() - t0) / 100) / 10; tr.push([el, r1(s.pose), s.state]); if (last && dist(last, s.pose) < 0.02) still++; else still = 0; last = s.pose; if (still >= 8) break; if (shots && n < shots.max && still === 0 && tr.length > 1) { shots.files.push(await shot(page, `${D}/${shots.prefix}-vuelta-${n}_s${ts(el)}.jpg`, { clip: CLIP })); n++; } else await sleep(200); } const s = await st(page); return { tr, fin: r1(s.pose), state: s.state, btn: s.btn, distPartida: Math.round(dist(s.pose, start) * 100) / 100, distMira: Math.round(dist(s.pose.slice(3), start.slice(3)) * 100) / 100, tAsentada: tr.length ? tr[Math.max(0, tr.length - 9)][0] : 0, minY: Math.min(...tr.map((x) => x[1][1])) }; };
const waitTime = async (page, T, max = 40) => { const t0 = Date.now(); while (Date.now() - t0 < max * 1000) { const s = await st(page); if (s.time >= T || s.state !== 'playing') return s; await sleep(120); } return st(page); };
const b = await launch();
try {
  const { ctx, page, logs } = await open(b); const f = [];
  for (const [m, cuts] of [['TZP-22', [['Stop', 12], ['Escape', 19.5]]], ['TZP-39', [['Escape', 12], ['Stop', 19.5]]], ['TZP-46', [['Stop', 19.5]]], ['TZP-35-3', [['Stop', 17.3], ['Escape', 19.5]]]]) {
    await set(page, { model: m, ...DEF, rear_unit: 'reloading_auger' }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2500);
    const plan = await page.evaluate(() => window.__kz.plan()); const start = (await st(page)).pose;
    // A) secuencia completa en tiempo real; capturas en el cruce a la toma de llegada
    await page.locator('#action-btn').click({ timeout: 15000 }); const live = []; let n = 0; const tA = Date.now();
    while (Date.now() - tA < 60000) { const s = await st(page); if (s.time >= 15.5 || s.state !== 'playing') live.push([s.time, r1(s.pose), s.state]); if (s.state !== 'playing' && s.time > 1) break; if (s.time >= 16.2 && s.time <= 19 && n < 7) { f.push(await shot(page, `${D}/${m}-cruce-${n}_t${ts(s.time)}.jpg`, { clip: CLIP })); n++; } else await sleep(100); }
    const end = await settle(page, start, 7); f.push(await shot(page, `${D}/${m}-fin-sola.jpg`, { clip: CLIP }));
    const minY = Math.min(...live.map((l) => l[1][1])); log(`${D}/log.jsonl`, { m, sec: 'A', plan, start: r1(start), live, end, minY, durReal: (Date.now() - tA) / 1000 }); console.log(m, 'A minY', minY, 'muestras', live.length, '| al terminar sola', end.state, end.btn, JSON.stringify(end.fin.slice(0, 3)), 'dist a partida', end.distPartida, 'minY vuelta', end.minY);
    // B) cortar a mitad con Stop / Escape (clics y teclas reales, tiempo real)
    for (const [how, T] of cuts) {
      await page.evaluate(() => window.__kz.camera('overview')); await sleep(2800); const s0 = (await st(page)).pose;
      await page.locator('#action-btn').click({ timeout: 15000 }); const mid = await waitTime(page, T); f.push(await shot(page, `${D}/${m}-${how}-t${ts(T)}-antes.jpg`, { clip: CLIP }));
      const mid2 = await st(page); if (how === 'Stop') await page.locator('#action-btn').click({ timeout: 15000 }); else await page.keyboard.press('Escape');
      const r = await settle(page, s0, 12, { max: 4, files: f, prefix: `${m}-${how}-t${ts(T)}` }); f.push(await shot(page, `${D}/${m}-${how}-t${ts(T)}-despues.jpg`, { clip: CLIP }));
      log(`${D}/log.jsonl`, { m, sec: 'B', how, T, s0: r1(s0), mid: { state: mid2.state, time: mid2.time, pose: r1(mid2.pose) }, ...r }); console.log(m, 'B', how, 'pedido t', T, 'real t', mid2.time, mid2.state, 'partida', JSON.stringify(r1(s0.slice(0, 3))), 'antes', JSON.stringify(r1(mid2.pose.slice(0, 3))), '->', r.state, r.btn, JSON.stringify(r.fin.slice(0, 3)), 'dist', r.distPartida, 'mira', r.distMira, 'asentada s', r.tAsentada, 'minY', r.minY);
    }
  }
  sheet(f, `${D}/_sheet-auger-live.jpg`, { tile: '8x', geom: '380x313+2+2' }); console.log('errores consola', logs.length, logs.slice(0, 2)); await ctx.close();
} finally { await b.close(); console.log('FIN06'); }
