// Ronda 4 — V-031: franja de los dos esparcidores desde arriba y desde la vista final; cómo se va destapando durante la secuencia.
import { launch, open, set, look, shot, sleep, log, sheet, hideUI, showUI } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 }; const D = '04-franja';
const b = await launch();
try {
  const { ctx, page, logs } = await open(b); const f = [], g = [];
  for (const [id, cfg, full] of [['39-spreader', { model: 'TZP-39', ...DEF, rear_unit: 'manure_spreader' }, true], ['39-discs', { model: 'TZP-39', ...DEF, rear_unit: 'manure_spreader_discs' }, true], ['22-spreader', { model: 'TZP-22', ...DEF, rear_unit: 'manure_spreader' }, false], ['35-discs', { model: 'TZP-35', ...DEF, rear_unit: 'manure_spreader_discs' }, false]]) {
    await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(1800); const p = await page.evaluate(() => window.__kz.plan()); const x = p.rear[0];
    await page.locator('#action-btn').click({ timeout: 15000 }); await sleep(500);
    if (full) { await hideUI(page); for (let t = 3; t <= 18; t += 1) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(700); await look(page, [x - 12, 80, 0.1], [x - 12, 0, 0], 900); g.push(await shot(page, `${D}/dest-${id}__t${String(t).padStart(2, '0')}.png`, { clip: CLIP, type: 'png', quality: undefined })); } await showUI(page); }
    for (const t of [9, 13]) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1500); f.push(await shot(page, `${D}/${id}__t${t}-toma.jpg`, { clip: CLIP })); }
    await page.evaluate(() => window.__kz.action.seek(21.3)); await sleep(2500); f.push(await shot(page, `${D}/${id}__fin-toma.jpg`, { clip: CLIP }));
    await page.locator('#cam-btn').click({ timeout: 15000 }); await sleep(500); await page.locator('[data-camera=overview]').click({ timeout: 15000 }); await sleep(2500); f.push(await shot(page, `${D}/${id}__fin-overview.jpg`, { clip: CLIP }));
    await hideUI(page);
    for (const [k, a, c] of [['arriba', [x - 12, 80, 0.1], [x - 12, 0, 0]], ['arribaCerca', [x - 12, 30, -6], [x - 12, 0, 0]], ['desdeAtras', [x - 42, 16, 0.1], [x - 6, 0, 0]], ['bordeLado', [x - 14, 6, -20], [x - 14, 0, -6]], ['inicio', [x - 1, 7, -9], [x - 8, 0, 0]]]) { await look(page, a, c, 1100); f.push(await shot(page, `${D}/${id}__fin-${k}.png`, { clip: CLIP, type: 'png', quality: undefined })); log(`${D}/log.jsonl`, { id, k, look: [a, c], pose: await page.evaluate(() => window.__kz.pose()), rear: x }); }
    await showUI(page); await page.keyboard.press('Escape'); await sleep(800); console.log('franja', id);
  }
  sheet(f, `${D}/_sheet-franja.jpg`, { tile: '9x', geom: '510x420+3+3' }); sheet(g, `${D}/_sheet-destapado.jpg`, { tile: '8x', geom: '380x313+2+2' });
  console.log('errores consola', logs.length, logs.slice(0, 2)); await ctx.close();
} finally { await b.close(); console.log('FIN04'); }
