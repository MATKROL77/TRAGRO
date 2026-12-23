// Secuencia "See it in action": cuadros cada 1,5 s con la cámara del sitio (con cartel) y con cámaras fijas propias.
import { launch, open, set, look, shot, sleep, hideUI, showUI, log, sheet, OUT } from './lib.mjs';
import { DEF } from './common.mjs';
import fs from 'node:fs';
const COMBOS = [
  // [id, cfg, cámaras fijas extra]
  ['39-tailgate', { model: 'TZP-39', rear_unit: 'tailgate' }, ['side', 'inside']],
  ['39-auger', { model: 'TZP-39', rear_unit: 'reloading_auger' }, ['side', 'wide']],
  ['39-spreader', { model: 'TZP-39', rear_unit: 'manure_spreader' }, ['fan', 'close']],
  ['39-discs', { model: 'TZP-39', rear_unit: 'manure_spreader_discs' }, ['fan', 'close']],
  ['39-clamp', { model: 'TZP-39', rear_unit: 'beet_clamp' }, ['side']],
  ['39-reloader', { model: 'TZP-39', rear_unit: 'beet_reloader' }, ['side', 'wide']],
  ['22-tailgate', { model: 'TZP-22', rear_unit: 'tailgate' }, ['side']],
  ['22-auger', { model: 'TZP-22', rear_unit: 'reloading_auger' }, ['wide']],
  ['22-spreader', { model: 'TZP-22', rear_unit: 'manure_spreader' }, ['fan']],
  ['46-tailgate', { model: 'TZP-46', rear_unit: 'tailgate' }, ['side']],
  ['46-auger', { model: 'TZP-46', rear_unit: 'reloading_auger' }, ['wide']],
  ['46-spreader', { model: 'TZP-46', rear_unit: 'manure_spreader' }, ['fan']],
  ['46-clamp', { model: 'TZP-46', rear_unit: 'beet_clamp' }, ['side']],
  ['27-reloader', { model: 'TZP-27', rear_unit: 'beet_reloader' }, ['side']],
  ['35-discs', { model: 'TZP-35', rear_unit: 'manure_spreader_discs' }, ['fan']],
  // con lona y suplementos
  ['39-tailgate-ext-guides', { model: 'TZP-39', rear_unit: 'tailgate', extensions: true, cover: 'guides' }, ['side', 'inside']],
  ['39-spreader-ext-platform', { model: 'TZP-39', rear_unit: 'manure_spreader', extensions: true, cover: 'platform' }, ['close']],
  ['22-auger-ext-platform', { model: 'TZP-22', rear_unit: 'reloading_auger', extensions: true, cover: 'platform' }, ['wide']],
  ['46-clamp-ext-guides', { model: 'TZP-46', rear_unit: 'beet_clamp', extensions: true, cover: 'guides' }, ['side']],
  ['46-tailgate-ext', { model: 'TZP-46', rear_unit: 'tailgate', extensions: true }, ['inside']],
];
const only = process.argv[2] ? process.argv[2].split(',') : null;
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const fixed = (plan, k) => {
  const bx0 = plan.body[0], bx1 = plan.body[1], rx = plan.rear[0], top = plan.body[3], fl = plan.body[2];
  const pile = plan.pile || [rx - 3, 0, 0, 0, 0];
  const px = pile[0], pz = pile[1];
  return {
    side: [[(bx0 + Math.min(px, rx)) / 2 - 1, 2.6, -19], [(bx0 + Math.min(px, rx)) / 2 - 1, 2.4, 0]],
    wide: [[Math.min(px, rx) - 9, 9, -17 + pz], [bx0 - 1, 1.5, pz / 2]],
    fan: [[rx - 28, 18, -22], [rx - 9, 0.5, 0]],
    close: [[rx - 5.5, 3.2, -4.5], [rx + 0.3, 2.0, 0]],
    inside: [[bx0 - 3, top + 6, -0.4], [(bx0 + bx1) / 2 - 1, fl + 0.3, 0]],
  }[k].map((p) => p.map((v) => +v.toFixed(2)));
};
const b = await launch();
try {
  const { page, logs } = await open(b);
  let lookWorks = null;
  for (const [id, cfg, cams] of COMBOS) {
    if (only && !only.includes(id)) continue;
    if (fs.existsSync(`${OUT}/03-action/_sheet-${id}-${cams[cams.length - 1]}.jpg`)) { console.log('skip', id); continue; }
    await showUI(page);
    await page.evaluate(() => window.__kz.action.stop());
    await set(page, { ...DEF, ...cfg }, 2200);
    const st0 = await page.evaluate(() => ({ sel: window.__kz.selection, plan: window.__kz.plan(), dur: window.__kz.action.duration }));
    const times = []; for (let t = 0; t <= st0.dur + 0.01; t += 1.5) times.push(+t.toFixed(1));
    times.push(+st0.dur.toFixed(1));
    // 1) cámara del sitio, con cartel
    const siteFiles = [];
    for (const t of times) {
      await page.evaluate((t) => window.__kz.action.seek(t), t);
      await sleep(900);
      const s = await page.evaluate(() => ({ st: window.__kz.action.state, ph: window.__kz.action.phase, t: window.__kz.action.time, pose: window.__kz.pose().map((v) => +v.toFixed(2)), hud: document.querySelector('#action-hud')?.innerText.replace(/\n/g, ' | '), coll: window.__kz.collisions().length, frame: window.__kz.frame() }));
      log('03-action/log.jsonl', { id, t, cam: 'site', ...s });
      siteFiles.push(await shot(page, `03-action/${id}/site-t${String(Math.round(t * 10)).padStart(3, '0')}.jpg`, { clip: CLIP }));
    }
    sheet(siteFiles, `03-action/_sheet-${id}-site.jpg`, { tile: '4x', geom: '486x400+3+3' });
    // 2) cámaras fijas propias, sin interfaz
    await hideUI(page);
    for (const k of cams) {
      const [p, tg] = fixed(st0.plan, k);
      const files = [];
      for (const t of times) {
        await page.evaluate((t) => window.__kz.action.seek(t), t);
        await sleep(350);
        await look(page, p, tg, 650);
        if (lookWorks === null) {
          const ps = await page.evaluate(() => window.__kz.pose());
          lookWorks = Math.abs(ps[0] - p[0]) < 0.3 && Math.abs(ps[2] - p[2]) < 0.3;
          console.log('look after seek works:', lookWorks, JSON.stringify(ps), JSON.stringify(p));
        }
        files.push(await shot(page, `03-action/${id}/${k}-t${String(Math.round(t * 10)).padStart(3, '0')}.jpg`, { clip: CLIP }));
      }
      log('03-action/log.jsonl', { id, cam: k, look: [p, tg] });
      sheet(files, `03-action/_sheet-${id}-${k}.jpg`, { tile: '4x', geom: '486x400+3+3' });
    }
    // estado final tras stop
    await page.evaluate(() => window.__kz.action.stop());
    await sleep(1200);
    const end = await page.evaluate(() => ({ st: window.__kz.action.state, ph: window.__kz.action.phase, sel: window.__kz.selection, coll: window.__kz.collisions().length }));
    log('03-action/log.jsonl', { id, end });
    console.log('done', id, times.length, logs.length);
  }
  if (logs.length) console.log(logs.slice(0, 5));
} finally { await b.close(); }
