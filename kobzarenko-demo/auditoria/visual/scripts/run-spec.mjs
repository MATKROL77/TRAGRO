// Ejecuta una lista de capturas descrita en un JSON:
// { dir, w, h, quality, sheetTile, items: [ { name, cfg, view:{...}, looks:[nombre | [pos,tgt]], action:segundos } ] }
// Uso: node run-spec.mjs specs/xx.json
import { launch, open, hideUI, look, canvasShot, log, sleep, OUT } from './lib.mjs';
import { views } from './views.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const dir = spec.dir;
fs.mkdirSync(`${OUT}/${dir}`, { recursive: true });
const b = await launch();
const { page, logs } = await open(b, { w: spec.w || 1440, h: spec.h || 900, quality: spec.quality || 'high' });
await hideUI(page);
const DEF = { model: 'TZP-39', rear_unit: 'tailgate', shaft_set: false, extensions: false, cover: 'none', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false };
const DEFV = { environment: 'site', show_vehicle: false, show_dimensions: false };
const tw = spec.tileW || 510, th = spec.tileH || 420;
let lastKey = '';
let group = [], groupName = '';
const flush = () => {
  if (!group.length) return;
  const tile = spec.sheetTile || '4x2';
  const per = tile.split('x').reduce((a, v) => a * +v, 1);
  for (let i = 0, n = 0; i < group.length; i += per, n++) {
    const out = `${OUT}/${dir}/_sheet-${groupName}${group.length > per ? '-' + (n + 1) : ''}.jpg`;
    execFileSync('montage', [...group.slice(i, i + per), '-tile', tile, '-geometry', `${tw}x${th}+2+2`, '-background', '#222', out]);
  }
  group = [];
};
for (const it of spec.items) {
  const cfg = { ...DEF, ...(it.cfg || {}) };
  const view = { ...DEFV, ...(it.view || {}) };
  const key = JSON.stringify([cfg, view]);
  if (key !== lastKey) {
    await page.evaluate(() => { try { window.__kz.action.stop(); } catch {} });
    await page.evaluate((c) => window.__kz.set(c), cfg);
    await sleep(1800);
    await page.evaluate((v) => window.__kz.view(v), view);
    await sleep(1800);
    lastKey = key;
  }
  if (it.sheet && it.sheet !== groupName) { flush(); groupName = it.sheet; }
  const sel = await page.evaluate(() => ({ s: window.__kz.selection, t: window.__kz.total, c: window.__kz.collisions(), p: window.__kz.plan() }));
  const V = views(sel.p);
  if (it.action !== undefined) {
    await page.evaluate((t) => { window.__kz.action.seek(t); }, it.action);
    await sleep(1200);
  }
  let i = 0;
  for (const lk of it.looks) {
    const [pos, tgt] = typeof lk === 'string' ? V[lk] : lk;
    const nm = `${it.name}__${typeof lk === 'string' ? lk : 'v' + i}`;
    await look(page, pos, tgt, it.wait || 1000);
    const f = await canvasShot(page, `${dir}/${nm}.jpg`);
    const act = it.action !== undefined ? await page.evaluate(() => ({ st: window.__kz.action.state, ph: window.__kz.action.phase, t: window.__kz.action.time, d: window.__kz.action.duration })) : undefined;
    log(`${dir}/log.jsonl`, { name: nm, sel: sel.s, total: sel.t, collisions: sel.c, view, look: [pos.map((v) => +v.toFixed(2)), tgt.map((v) => +v.toFixed(2))], act });
    group.push(f);
    i++;
  }
  if (sel.c.length) console.log('COLLISIONS', it.name, JSON.stringify(sel.c).slice(0, 300));
}
flush();
console.log('LOGS', logs.filter((l) => !/ReadPixels/.test(l)).slice(0, 10));
await b.close();
