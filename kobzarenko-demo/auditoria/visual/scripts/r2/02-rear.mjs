// Equipos traseros: 7 modelos × equipos admitidos, 12 vistas, sin tractor, calidad alta.
import { launch, open, set, look, shot, sleep, hideUI, log, sheet, OUT } from './lib.mjs';
import { MODELS, UNITS, DEF, rearViews } from './common.mjs';
import fs from 'node:fs';
const only = process.argv[2] ? process.argv[2].split(',') : MODELS;
const b = await launch();
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
try {
  const { page, logs } = await open(b);
  await page.evaluate(() => window.__kz.view({ show_vehicle: false }));
  await hideUI(page);
  for (const m of only) {
    const perUnit = {};
    for (const u of UNITS[m]) {
      await set(page, { model: m, ...DEF, rear_unit: u, shaft_set: false }, 2000);
      const st = await page.evaluate(() => ({ sel: window.__kz.selection, plan: window.__kz.plan(), coll: window.__kz.collisions(), total: window.__kz.total }));
      const V = rearViews(st.plan);
      log('02-rear/log.jsonl', { m, u, sel: st.sel, plan: st.plan, coll: st.coll, total: st.total, views: V });
      perUnit[u] = {};
      for (const [k, [p, t]] of Object.entries(V)) {
        await look(page, p, t, 650);
        perUnit[u][k] = await shot(page, `02-rear/${m}/${u}__${k}.jpg`, { clip: CLIP });
      }
    }
    // hojas: 3 equipos por hoja, 4 vistas por equipo
    const us = UNITS[m];
    for (let i = 0; i < us.length; i += 3) {
      const files = [];
      for (const u of us.slice(i, i + 3)) for (const k of ['sideL', 'back', 'q3L', 'q3R']) files.push(perUnit[u][k]);
      sheet(files, `02-rear/_sheet-${m}-${i / 3 + 1}.jpg`, { tile: '4x', geom: '486x400+3+3' });
    }
    console.log('done', m, logs.length);
  }
  if (logs.length) fs.writeFileSync(OUT + '/02-rear/console.txt', logs.join('\n'));
} finally { await b.close(); }
