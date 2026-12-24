// Ronda 3 — esparcidores, segunda pasada: el conjunto queda en el origen de la escena y el piso corre, así que las vistas van referidas al equipo sin sumar el avance.
import { launch, open, set, look, shot, sleep, hideUI, log, sheet, OUT } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const b = await launch();
try {
  const { page } = await open(b); await hideUI(page);
  for (const [id, cfg] of [['39-spreader', { model: 'TZP-39', rear_unit: 'manure_spreader' }], ['39-discs', { model: 'TZP-39', rear_unit: 'manure_spreader_discs' }], ['22-spreader', { model: 'TZP-22', rear_unit: 'manure_spreader' }], ['35-discs', { model: 'TZP-35', rear_unit: 'manure_spreader_discs' }]]) {
    await page.evaluate(() => { try { window.__kz.action.stop(); } catch {} }); await set(page, { ...DEF, ...cfg }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(1500);
    const plan = await page.evaluate(() => window.__kz.plan()); const x = plan.rear[0], f = [];
    for (const t of [5, 9, 14]) {
      await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1100);
      for (const [k, p, c] of [['cerca', [x - 3.5, 2.4, -5], [x, 1.2, 0]], ['atrasBajo', [x - 7, 1.6, 0.1], [x, 1.4, 0]], ['ladoBajo', [x - 2, 1.2, -9], [x - 2, 1.2, 0]], ['arriba', [x - 4, 14, -6], [x - 4, 0, 0]], ['lejos', [x - 22, 7, -16], [x - 2, 1, 0]]]) {
        await look(page, p, c, 1000); log('05-spread/log.jsonl', { id, t, v: k, look: [p, c], pose: await page.evaluate(() => window.__kz.pose()), travel: (await page.evaluate(() => window.__kz.debug())).travel }); f.push(await shot(page, `05-spread/${id}__t${t}-${k}.jpg`, { clip: CLIP }));
      }
    }
    await page.evaluate(() => window.__kz.action.seek(21.3)); await sleep(1300);
    for (const [k, p, c] of [['franjaAlta', [x - 9, 80, 0.1], [x - 9, 0, 0]], ['franjaAtras', [x + 14, 14, 0.1], [x - 14, 0, 0]], ['franjaDesdeAtras', [x - 42, 16, 0.1], [x - 6, 0, 0]], ['franjaLado', [x - 9, 20, -48], [x - 9, 0, 0]], ['franjaQ', [x + 6, 22, -30], [x - 10, 0, 0]], ['ruedas', [plan.axles[0] + 2.5, 0.9, -5], [plan.axles[plan.axles.length - 1] - 3, 0.5, 0]]]) {
      await look(page, p, c, 1100); log('05-spread/log.jsonl', { id, t: 21.3, v: k, look: [p, c], pose: await page.evaluate(() => window.__kz.pose()), plan }); f.push(await shot(page, `05-spread/${id}__fin-${k}.png`, { clip: CLIP, type: 'png', quality: undefined }));
    }
    sheet(f, `05-spread/_sheet-${id}.jpg`, { tile: '5x', geom: '510x420+3+3' }); console.log('ok', id);
  }
} finally { await b.close(); console.log('FIN05'); }
