// Barrido numérico: collisions() y posición de la pila para cada modelo x equipo, todo activado y todo desactivado.
import { launch, open, sleep, OUT } from './lib.mjs';
import fs from 'node:fs';
const U = { 'TZP-22': ['tailgate','reloading_auger','manure_spreader'], 'TZP-27': ['tailgate','reloading_auger','manure_spreader','manure_spreader_discs','beet_clamp','beet_reloader'], 'TZP-27-3': ['tailgate','reloading_auger','manure_spreader','manure_spreader_discs','beet_clamp','beet_reloader'], 'TZP-35': ['tailgate','reloading_auger','manure_spreader','manure_spreader_discs','beet_clamp'], 'TZP-35-3': ['tailgate','reloading_auger','manure_spreader','manure_spreader_discs','beet_clamp'], 'TZP-39': ['tailgate','reloading_auger','manure_spreader','manure_spreader_discs','beet_clamp','beet_reloader'], 'TZP-46': ['tailgate','reloading_auger','manure_spreader','beet_clamp'] };
const T = { 'TZP-22': ['850_40_r26_5'], 'TZP-27': ['710_50_r26_5','850_40_r26_5','650_55_r26_5'], 'TZP-27-3': ['710_50_r26_5','650_55_r26_5'], 'TZP-35': ['850_40_r26_5','710_50_r26_5'], 'TZP-35-3': ['850_40_r26_5','710_50_r26_5'], 'TZP-39': ['650_55_r26_5','650_50_r22_5'], 'TZP-46': ['650_50_r22_5'] };
const b = await launch();
const { page } = await open(b);
const out = [];
for (const m of Object.keys(U)) for (const u of U[m]) for (const on of [false, true]) for (const ty of on ? T[m] : ['560_60_r22_5']) for (const cover of on ? ['platform', 'guides'] : ['none']) {
  const cfg = { model: m, rear_unit: u, extensions: on, cover, tyres: ty, shaft_set: on, suspension: on && m === 'TZP-39' ? 'hydraulic' : 'leaf', steering_axle: on && !['TZP-22','TZP-46'].includes(m) };
  await page.evaluate((c) => window.__kz.set(c), cfg);
  await sleep(500);
  for (const veh of [false, true]) {
    await page.evaluate((v) => window.__kz.view({ show_vehicle: v }), veh);
    await sleep(350);
    const r = await page.evaluate(() => ({ sel: window.__kz.selection, c: window.__kz.collisions(), p: window.__kz.plan(), t: window.__kz.total }));
    const p = r.p;
    out.push({ m, u, on, ty, cover, veh, total: r.t, ncol: r.c.length, col: r.c.slice(0, 6), pile: p.pile.map((v) => +v.toFixed(2)), rear: p.rear.map((v) => +v.toFixed(2)), dims: p.dims, body: p.body.map((v) => +v.toFixed(2)), tyre: p.tyre, axles: p.axles.map((v) => +v.toFixed(2)), mismatch: Object.keys(cfg).filter((k) => r.sel[k] !== cfg[k]) });
  }
}
fs.mkdirSync(`${OUT}/06-sweep`, { recursive: true });
fs.writeFileSync(`${OUT}/06-sweep/sweep.json`, JSON.stringify(out, null, 0));
console.log('combos', out.length, 'con colisiones', out.filter((o) => o.ncol).length);
for (const o of out.filter((o) => o.ncol).slice(0, 12)) console.log(o.m, o.u, o.on, o.ty, o.cover, o.veh, JSON.stringify(o.col).slice(0, 200));
// pila: borde cercano contra la parte trasera
const seen = new Set();
for (const o of out) { if (o.veh) continue; const k = [o.m, o.u, o.on].join(); if (seen.has(k)) continue; seen.add(k); const [px, pz, pl, pw, ph] = o.pile; if (!pl) continue; console.log(k, 'pile', o.pile.join(' '), 'rear x', o.rear[0], 'gapX', (o.rear[0] - (px + pl / 2)).toFixed(2), 'innerZ', (Math.abs(pz) - pw / 2).toFixed(2), 'dims', o.dims.join('/'), 'tyre', o.tyre.join('/')); }
await b.close();
