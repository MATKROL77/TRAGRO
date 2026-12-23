// Por modelo: órbita 8×2 con tractor, primeros planos sin tractor, tractor y cámaras del sitio, y todo activado.
import { launch, open, set, look, shot, sleep, hideUI, showUI, log, sheet, OUT } from './lib.mjs';
import fs from 'node:fs';
import { MODELS, UNITS, TYRES, STEER, DEF, genViews, rearViews } from './common.mjs';
const only = process.argv[2] ? process.argv[2].split(',') : MODELS;
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const ALLON = (m) => ({
  model: m, extensions: true, cover: 'platform', shaft_set: true,
  rear_unit: UNITS[m].includes('beet_reloader') ? 'beet_reloader' : UNITS[m].includes('beet_clamp') ? 'beet_clamp' : 'manure_spreader',
  tyres: TYRES[m][TYRES[m].length - 1], steering_axle: STEER.includes(m), suspension: m === 'TZP-39' ? 'hydraulic' : 'leaf',
});
const b = await launch();
try {
  const { page, logs } = await open(b);
  await hideUI(page);
  const run = async (dir, tag, V, keys) => {
    const files = [];
    const real = {};
    for (const k of keys) { const [p, t] = V[k]; await look(page, p, t, 650); real[k] = await page.evaluate(() => window.__kz.pose().map((v) => +v.toFixed(2))); files.push(await shot(page, `${dir}/${tag}__${k}.jpg`, { clip: CLIP })); }
    log('04-orbit/poses.jsonl', { dir, tag, real });
    return files;
  };
  for (const m of only) {
    const dir = `04-orbit/${m}`;
    if (fs.existsSync(`${OUT}/04-orbit/_sheet-${m}-4-todo.jpg`)) { console.log('skip', m); continue; }
    // A) por defecto con tractor: órbita
    await set(page, { model: m, ...DEF }, 2000);
    await page.evaluate(() => window.__kz.view({ show_vehicle: true, environment: 'site', show_dimensions: false }));
    await sleep(1200);
    let plan = await page.evaluate(() => window.__kz.plan());
    let V = genViews(plan, true);
    log('04-orbit/log.jsonl', { m, tag: 'orbT', plan, views: V, coll: await page.evaluate(() => window.__kz.collisions()) });
    const orb = [];
    for (const h of ['lo', 'hi']) for (let i = 0; i < 8; i++) orb.push(`${h}${i * 45}`);
    sheet(await run(dir, 'orbT', V, orb), `04-orbit/_sheet-${m}-1-orbita.jpg`, { tile: '4x', geom: '486x400+3+3' });
    // C) tractor y cámaras del sitio
    const tfiles = await run(dir, 'trac', V, ['tractorL', 'tractorFront', 'tractorRearR', 'couplingL', 'couplingTop']);
    for (const c of ['overview', 'side', 'rear', 'axles', 'hitch', 'top', 'inside']) {
      await page.evaluate((c) => window.__kz.camera(c), c); await sleep(1800);
      const pose = await page.evaluate(() => window.__kz.pose().map((v) => +v.toFixed(2)));
      log('04-orbit/log.jsonl', { m, tag: 'cam', cam: c, pose, frame: await page.evaluate(() => window.__kz.frame()) });
      tfiles.push(await shot(page, `${dir}/cam__${c}.jpg`, { clip: CLIP }));
    }
    sheet(tfiles, `04-orbit/_sheet-${m}-3-tractor-camaras.jpg`, { tile: '4x', geom: '486x400+3+3' });
    // B) primeros planos sin tractor
    await page.evaluate(() => window.__kz.view({ show_vehicle: false })); await sleep(1500);
    plan = await page.evaluate(() => window.__kz.plan());
    V = genViews(plan, false);
    log('04-orbit/log.jsonl', { m, tag: 'cu', plan, views: V });
    sheet(await run(dir, 'cu', V, ['hitchL', 'hitchR', 'hitchTop', 'frontFace', 'frontQ', 'fender', 'axlesL', 'axlesLow', 'underL', 'wheel1', 'gate', 'gateBack', 'insideTop', 'insideRear', 'person', 'topDown']), `04-orbit/_sheet-${m}-2-primeros-planos.jpg`, { tile: '4x', geom: '486x400+3+3' });
    // D) todo activado con tractor
    await page.evaluate(() => window.__kz.view({ show_vehicle: true }));
    await set(page, ALLON(m), 2500);
    const st = await page.evaluate(() => ({ sel: window.__kz.selection, plan: window.__kz.plan(), coll: window.__kz.collisions(), total: window.__kz.total }));
    V = { ...genViews(st.plan, true) };
    const RV = rearViews(st.plan); V.rearCloseR = RV.closeR; V.rearQ3L = RV.q3L;
    log('04-orbit/log.jsonl', { m, tag: 'allon', ...st, views: V });
    sheet(await run(dir, 'allon', V, ['lo45', 'lo135', 'lo225', 'lo315', 'hi90', 'hi270', 'person', 'topDown', 'frontTopL', 'frontTopR', 'fender', 'axlesL', 'hitchL', 'couplingL', 'rearCloseR', 'rearQ3L']), `04-orbit/_sheet-${m}-4-todo.jpg`, { tile: '4x', geom: '486x400+3+3' });
    console.log('done', m, logs.length);
  }
  if (logs.length) console.log(logs.slice(0, 5));
} finally { await b.close(); }
