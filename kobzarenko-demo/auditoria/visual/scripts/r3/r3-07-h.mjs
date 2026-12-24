// Ronda 3 — atajo H de puntos de interés (lectura con :visible y gancho) y cámara Inside en plena secuencia con clic real.
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const b = await launch();
try {
  const { page } = await open(b); const f = [];
  await set(page, { model: 'TZP-39', ...DEF, rear_unit: 'manure_spreader' }, 2200);
  const st = async () => ({ n: await page.locator('.hotspot:visible').count(), on: await page.evaluate(() => { try { return typeof window.__kz.hotspotsOn === 'function' ? window.__kz.hotspotsOn() : window.__kz.hotspotsOn; } catch { return null; } }), api: await page.evaluate(() => window.__kz.hotspots().length) });
  const r = []; r.push(await st());
  for (const k of []) { await page.keyboard.press(k); await sleep(1500); r.push({ k, ...(await st()) }); }
  console.log('H', JSON.stringify(r)); log('06-followups/log.jsonl', { sec: 'H', r });
  // secuencia: clic real en play, a los 3 s clic real en Cameras > Inside; estado antes y después
  if ((await st()).n) { await page.keyboard.press('h'); await sleep(800); }
  await page.locator('#action-btn').click(); await sleep(3000); const a = await page.evaluate(() => window.__kz.debug().action); f.push(await shot(page, '06-followups/S-1-en-marcha.jpg', { clip: CLIP }));
  await page.locator('#cam-btn').click(); await sleep(500); await page.locator('[data-camera=inside]').click(); await sleep(2500); const c = await page.evaluate(() => ({ s: window.__kz.debug().action, t: window.__kz.debug().travel, pose: window.__kz.pose() })); f.push(await shot(page, '06-followups/S-2-inside-en-marcha.jpg', { clip: CLIP }));
  await sleep(2500); const d = await page.evaluate(() => ({ s: window.__kz.debug().action, t: window.__kz.debug().travel })); f.push(await shot(page, '06-followups/S-3-inside-mas-tarde.jpg', { clip: CLIP }));
  await page.keyboard.press('Escape'); await sleep(1200); const e = await page.evaluate(() => ({ s: window.__kz.debug().action, t: window.__kz.debug().travel, btn: document.getElementById('action-btn').innerText.trim() })); f.push(await shot(page, '06-followups/S-4-tras-escape.jpg', { clip: CLIP }));
  console.log('S', JSON.stringify({ a, c, d, e })); log('06-followups/log.jsonl', { sec: 'S', a, c, d, e });
  sheet(f, '06-followups/_sheet-S-inside-en-secuencia.jpg', { tile: '4x', geom: '510x420+3+3' });
} finally { await b.close(); console.log('FIN07'); }
