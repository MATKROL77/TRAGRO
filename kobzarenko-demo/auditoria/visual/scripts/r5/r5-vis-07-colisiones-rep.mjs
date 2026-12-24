// Ronda 5 — segunda pasada de las 30 combinaciones (misma semilla): colisiones y qué opciones ajustó el configurador por sus reglas.
import fs from 'node:fs';
import { launch, open, set, OUT } from './lib.mjs';
import { MODELS, UNITS, TYRES, STEER } from './common.mjs';
const b = await launch();
try { const { ctx, page, logs } = await open(b); let seed = 20261231; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; const pick = (a) => a[Math.floor(rnd() * a.length)]; const rows = [];
  for (let i = 0; i < 30; i++) { const m = MODELS[i % 7]; const cfg = { model: m, rear_unit: pick(UNITS[m]), tyres: pick(TYRES[m]), extensions: rnd() < 0.5, cover: pick(['none', 'guides', 'platform']), suspension: pick(['leaf', 'hydraulic']), steering_axle: STEER.includes(m) ? rnd() < 0.5 : false, shaft_set: rnd() < 0.5 };
    const veh = rnd() < 0.5; await page.evaluate((v) => window.__kz.view({ show_vehicle: v }), veh); await set(page, cfg, 1300);
    const r = await page.evaluate(() => ({ coll: window.__kz.collisions(), sel: window.__kz.selection })); const diff = Object.keys(cfg).filter((k) => r.sel[k] !== cfg[k]).map((k) => `${k}: pedí ${cfg[k]} → quedó ${r.sel[k]}`); rows.push({ i, cfg, veh, coll: r.coll, diff });
    console.log('K', i, m, cfg.rear_unit, '| colisiones', JSON.stringify(r.coll), '| ajustes', JSON.stringify(diff)); }
  fs.writeFileSync(`${OUT}/06-regresion/colisiones-pasada2.json`, JSON.stringify(rows)); console.log('K resumen: combinaciones', rows.length, 'con colisiones', rows.filter((x) => x.coll && x.coll.length).length, 'con ajustes', rows.filter((x) => x.diff.length).length, '| errores consola', logs.length); await ctx.close();
} finally { await b.close(); console.log('FIN07'); }
