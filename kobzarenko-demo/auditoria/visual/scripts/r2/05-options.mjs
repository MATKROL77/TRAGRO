// Opciones con geometría propia, solas: suplementos, lonas, cubiertas, suspensión, eje direccional, cardanes.
import { launch, open, set, look, shot, sleep, hideUI, log, sheet, OUT } from './lib.mjs';
import fs from 'node:fs';
import { MODELS, TYRES, STEER, DEF, genViews } from './common.mjs';
const only = process.argv[2] ? process.argv[2].split(',') : MODELS;
const parts = process.argv[3] ? process.argv[3].split(',') : ['body', 'tyres', 'steer', 'susp', 'shaft'];
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const b = await launch();
try {
  const { page, logs } = await open(b);
  await hideUI(page);
  const cap = async (dir, tag, cfg, keys, extra = {}) => {
    await set(page, cfg, 1800);
    const st = await page.evaluate(() => ({ sel: window.__kz.selection, plan: window.__kz.plan(), coll: window.__kz.collisions(), total: window.__kz.total }));
    const V = { ...genViews(st.plan, !!extra.tractor), ...(extra.views ? extra.views(st.plan) : {}) };
    log('05-options/log.jsonl', { tag, ...st, views: Object.fromEntries(keys.map((k) => [k, V[k]])) });
    const files = [];
    const real = {};
    for (const k of keys) { const [p, t] = V[k]; await look(page, p, t, 650); real[k] = await page.evaluate(() => window.__kz.pose().map((v) => +v.toFixed(2))); files.push(await shot(page, `${dir}/${tag}__${k}.jpg`, { clip: CLIP })); }
    log('05-options/poses.jsonl', { dir, tag, real });
    return files;
  };
  await page.evaluate(() => window.__kz.view({ show_vehicle: false }));
  for (const m of only) {
    const dir = `05-options/${m}`;
    if (fs.existsSync(`${OUT}/05-options/_done-${m}`)) { console.log('skip', m); continue; }
    if (parts.includes('body')) {
      const f = [];
      f.push(...await cap(dir, 'ext', { model: m, ...DEF, extensions: true }, ['topEdgeL', 'topEdgeRearL', 'gate', 'insideRear']));
      f.push(...await cap(dir, 'guides', { model: m, ...DEF, cover: 'guides' }, ['topEdgeL', 'topEdgeRearL', 'roofSide', 'frontTopR']));
      f.push(...await cap(dir, 'platform', { model: m, ...DEF, cover: 'platform' }, ['frontTopL', 'frontTopR', 'frontFace', 'hi45']));
      f.push(...await cap(dir, 'ext-platform', { model: m, ...DEF, extensions: true, cover: 'platform' }, ['frontTopL', 'frontTopR', 'lo90', 'hi225']));
      sheet(f, `05-options/_sheet-${m}-body.jpg`, { tile: '4x', geom: '486x400+3+3' });
    }
    if (parts.includes('tyres')) {
      const f = [];
      for (const ty of TYRES[m]) f.push(...await cap(dir, `ty-${ty}`, { model: m, ...DEF, tyres: ty }, ['axlesL', 'wheel1', 'fender', 'gateBack']));
      sheet(f, `05-options/_sheet-${m}-tyres.jpg`, { tile: '4x', geom: '486x400+3+3' });
    }
    if (parts.includes('steer') && STEER.includes(m)) {
      const xv = { views: (plan) => { const ax = plan.axles, am = (ax[0] + ax[ax.length - 1]) / 2; return { axTop: [[am, 9.5, -0.6], [am, 0, 0]], axBack: [[ax[ax.length - 1] - 4.5, 0.9, 0.3], [ax[ax.length - 1], 0.7, 0]] }; } };
      const f = [];
      f.push(...await cap(dir, 'steer-off', { model: m, ...DEF, steering_axle: false }, ['axTop', 'axlesLow', 'axBack', 'axlesL'], xv));
      f.push(...await cap(dir, 'steer-on', { model: m, ...DEF, steering_axle: true }, ['axTop', 'axlesLow', 'axBack', 'axlesL'], xv));
      for (const s of ['off', 'on']) { await set(page, { model: m, ...DEF, steering_axle: s === 'on' }, 1500); await page.evaluate(() => window.__kz.camera('axles')); await sleep(1800); f.push(await shot(page, `${dir}/steer-${s}__camAxles.jpg`, { clip: CLIP })); }
      sheet(f, `05-options/_sheet-${m}-steer.jpg`, { tile: '4x', geom: '486x400+3+3' });
    }
    if (parts.includes('susp') && m === 'TZP-39') {
      const f = [];
      for (const s of ['leaf', 'hydraulic']) {
        f.push(...await cap(dir, `susp-${s}`, { model: m, ...DEF, suspension: s }, ['axlesL', 'axlesLow', 'underL']));
        await page.evaluate(() => window.__kz.camera('axles')); await sleep(1800); f.push(await shot(page, `${dir}/susp-${s}__camAxles.jpg`, { clip: CLIP }));
      }
      sheet(f, `05-options/_sheet-${m}-susp.jpg`, { tile: '4x', geom: '486x400+3+3' });
    }
    if (parts.includes('shaft') && ['TZP-22', 'TZP-39', 'TZP-46'].includes(m)) {
      await page.evaluate(() => window.__kz.view({ show_vehicle: true })); await sleep(1200);
      const f = [];
      for (const s of [false, true]) f.push(...await cap(dir, `shaft-${s ? 'on' : 'off'}`, { model: m, ...DEF, shaft_set: s }, ['couplingL', 'couplingTop', 'hitchL', 'couplingR'], { tractor: true, views: (plan) => ({ couplingR: [[plan.eye[0] + 0.9, 1.4, 3.4], [plan.eye[0] + 0.7, 0.8, 0]] }) }));
      await page.evaluate(() => window.__kz.view({ show_vehicle: false })); await sleep(1200);
      f.push(...await cap(dir, 'shaft-on-notractor', { model: m, ...DEF, shaft_set: true }, ['hitchL', 'hitchTop', 'hitchR', 'frontQ']));
      sheet(f, `05-options/_sheet-${m}-shaft.jpg`, { tile: '4x', geom: '486x400+3+3' });
    }
    fs.writeFileSync(`${OUT}/05-options/_done-${m}`, '');
    console.log('done', m, logs.length);
  }
  if (logs.length) console.log(logs.slice(0, 5));
} finally { await b.close(); }
