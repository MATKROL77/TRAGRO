// Secuencia desde las cámaras propias del sitio (overview y la del paso "Rear unit"): primer y último cuadro, y dos corridas con clic real.
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const COMBOS = [
  ['39-tailgate', { model: 'TZP-39', rear_unit: 'tailgate' }], ['39-auger', { model: 'TZP-39', rear_unit: 'reloading_auger' }],
  ['39-spreader', { model: 'TZP-39', rear_unit: 'manure_spreader' }], ['39-discs', { model: 'TZP-39', rear_unit: 'manure_spreader_discs' }],
  ['39-clamp', { model: 'TZP-39', rear_unit: 'beet_clamp' }], ['39-reloader', { model: 'TZP-39', rear_unit: 'beet_reloader' }],
  ['22-auger', { model: 'TZP-22', rear_unit: 'reloading_auger' }], ['22-spreader', { model: 'TZP-22', rear_unit: 'manure_spreader' }],
  ['46-tailgate', { model: 'TZP-46', rear_unit: 'tailgate' }], ['46-clamp', { model: 'TZP-46', rear_unit: 'beet_clamp' }],
  ['46-auger', { model: 'TZP-46', rear_unit: 'reloading_auger' }], ['27-reloader', { model: 'TZP-27', rear_unit: 'beet_reloader' }],
];
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const b = await launch();
try {
  const { page } = await open(b);
  const ov = [], st = [];
  for (const [id, cfg] of COMBOS) {
    await page.evaluate(() => window.__kz.action.stop());
    await set(page, { ...DEF, ...cfg }, 2000);
    for (const [start, arr] of [['overview', ov], ['step1', st]]) {
      await page.evaluate(() => window.__kz.action.stop()); await sleep(500);
      if (start === 'overview') { await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); }
      else { await page.evaluate(() => window.__kz.step(1)); }
      await sleep(2200);
      const pose0 = await page.evaluate(() => window.__kz.pose().map((v) => +v.toFixed(2)));
      for (const t of [0, 13.5, 21.3]) {
        await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1100);
        const fr = await page.evaluate(() => ({ frame: window.__kz.frame(), pose: window.__kz.pose().map((v) => +v.toFixed(2)), hud: document.querySelector('#action-hud')?.innerText.replace(/\n/g, ' | ') }));
        log('03b-action-clean/log.jsonl', { id, start, t, pose0, ...fr });
        if (t !== 0 || start === 'overview') arr.push(await shot(page, `03b-action-clean/${id}__${start}-t${Math.round(t * 10)}.jpg`, { clip: CLIP }));
      }
    }
    console.log('done', id);
  }
  sheet(ov.filter((f) => /39-/.test(f)), '03b-action-clean/_sheet-overview-39.jpg', { tile: '3x', geom: '640x526+3+3' });
  sheet(ov.filter((f) => !/39-/.test(f)), '03b-action-clean/_sheet-overview-otros.jpg', { tile: '3x', geom: '640x526+3+3' });
  sheet(st, '03b-action-clean/_sheet-step1.jpg', { tile: '4x', geom: '486x400+3+3' });
  // Clic real: dos corridas completas en tiempo real
  for (const [id, cfg] of [['real-39-spreader', { model: 'TZP-39', rear_unit: 'manure_spreader' }], ['real-27-reloader', { model: 'TZP-27', rear_unit: 'beet_reloader' }]]) {
    await page.evaluate(() => window.__kz.action.stop());
    await set(page, { ...DEF, ...cfg }, 2000);
    await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2200);
    const files = [];
    const t0 = Date.now();
    await page.locator('#action-btn').click();
    for (let i = 0; i < 12; i++) {
      await sleep(2500);
      const s = await page.evaluate(() => ({ st: window.__kz.action.state, ph: window.__kz.action.phase, t: +window.__kz.action.time.toFixed(2), hud: document.querySelector('#action-hud')?.innerText.replace(/\n/g, ' | '), btn: document.querySelector('#action-btn')?.innerText }));
      log('03b-action-clean/log.jsonl', { id, wall: Date.now() - t0, ...s });
      files.push(await shot(page, `03b-action-clean/${id}__w${String(i).padStart(2, '0')}-t${s.t}.jpg`, { clip: CLIP }));
      if (s.st !== 'playing' && i > 2) break;
    }
    await sleep(3000);
    files.push(await shot(page, `03b-action-clean/${id}__fin+3s.jpg`, { clip: CLIP }));
    sheet(files, `03b-action-clean/_sheet-${id}.jpg`, { tile: '4x', geom: '486x400+3+3' });
    console.log('done', id);
  }
} finally { await b.close(); }
