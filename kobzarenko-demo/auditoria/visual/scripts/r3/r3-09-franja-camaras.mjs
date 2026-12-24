// Ronda 3 — al terminar de esparcir, ¿la franja se sigue viendo al elegir otra cámara? Clic real en play y en las cámaras.
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const b = await launch();
try {
  const { page } = await open(b); const f = [];
  const rd = () => page.evaluate(() => { const a = window.__kz.action; const v = (x) => (typeof x === 'function' ? x() : x); return { state: v(a.state), time: v(a.time), travel: window.__kz.debug().travel, pose: window.__kz.pose().map((n) => Math.round(n * 10) / 10) }; });
  for (const [id, cfg] of [['39-spreader', { model: 'TZP-39', ...DEF, rear_unit: 'manure_spreader' }], ['35-discs', { model: 'TZP-35', ...DEF, rear_unit: 'manure_spreader_discs' }]]) {
    await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(1500);
    await page.locator('#action-btn').click();
    for (let i = 0; i < 60; i++) { await sleep(1000); if ((await rd()).state === 'done') break; }
    await sleep(800); f.push(await shot(page, `06-followups/F-${id}-0-fin-overview.jpg`, { clip: CLIP })); const R = { id, fin: await rd() };
    for (const c of ['rear', 'top', 'side', 'overview']) { await page.locator('#cam-btn').click(); await sleep(400); await page.locator(`[data-camera=${c}]`).click(); await sleep(2500); R[c] = await rd(); f.push(await shot(page, `06-followups/F-${id}-cam-${c}.jpg`, { clip: CLIP })); }
    console.log('F', JSON.stringify(R)); log('06-followups/log.jsonl', { sec: 'F', ...R });
  }
  sheet(f, '06-followups/_sheet-F-franja-camaras.jpg', { tile: '5x', geom: '510x420+3+3' });
} finally { await b.close(); console.log('FIN09'); }
