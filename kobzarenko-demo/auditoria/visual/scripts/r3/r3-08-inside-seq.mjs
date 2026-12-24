// Ronda 3 — ¿la cámara Inside corta la secuencia? Clic real en play, clic real en Cameras > Inside, tiempos de reloj y de secuencia.
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const b = await launch();
try {
  const { page } = await open(b); const f = [];
  const rd = () => page.evaluate(() => { const a = window.__kz.action; const v = (x) => (typeof x === 'function' ? x() : x); return { state: v(a.state), phase: v(a.phase), time: v(a.time), btn: document.getElementById('action-btn').innerText.trim(), pose: window.__kz.pose().map((n) => Math.round(n * 10) / 10) }; });
  for (const [id, cfg] of [['39-spreader', { model: 'TZP-39', ...DEF, rear_unit: 'manure_spreader' }], ['27-auger', { model: 'TZP-27', ...DEF, rear_unit: 'reloading_auger' }]]) {
    await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(1500);
    const t0 = Date.now(); const R = { id };
    await page.locator('#action-btn').click(); await sleep(1500); R.a = { ms: Date.now() - t0, ...(await rd()) };
    await page.locator('#cam-btn').click(); await sleep(400); await page.locator('[data-camera=inside]').click(); await sleep(1200); R.b = { ms: Date.now() - t0, ...(await rd()) };
    f.push(await shot(page, `06-followups/S-${id}-1-inside.jpg`, { clip: CLIP })); R.c = { ms: Date.now() - t0, ...(await rd()) };
    await page.locator('#cam-btn').click(); await sleep(400); await page.locator('[data-camera=rear]').click(); await sleep(1500); R.d = { ms: Date.now() - t0, ...(await rd()) };
    f.push(await shot(page, `06-followups/S-${id}-2-rear.jpg`, { clip: CLIP })); R.e = { ms: Date.now() - t0, ...(await rd()) };
    await page.keyboard.press('Escape'); await sleep(900); R.f = { ms: Date.now() - t0, ...(await rd()) };
    console.log('S', JSON.stringify(R)); log('06-followups/log.jsonl', { sec: 'S2', ...R });
  }
  sheet(f, '06-followups/_sheet-S-camaras-en-secuencia.jpg', { tile: '4x', geom: '510x420+3+3' });
} finally { await b.close(); console.log('FIN08'); }
