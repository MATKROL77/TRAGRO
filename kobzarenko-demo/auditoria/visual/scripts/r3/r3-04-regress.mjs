// Ronda 3 — regresión por muestreo: colisiones en combinaciones al azar, 7 cámaras × 3 modelos × Field/Studio, calidad Low/High, celular vertical y apaisado.
import { launch, open, set, look, shot, sleep, hideUI, showUI, log, sheet, OUT } from './lib.mjs';
import { MODELS, UNITS, TYRES, STEER, DEF, genViews, rearViews } from './common.mjs';
import fs from 'node:fs';
const ex = (n) => fs.existsSync(`${OUT}/${n}`);
const D = '04-regress';
const SECS = process.argv[2] ? process.argv[2].split(',') : ['K', 'C', 'Q', 'M', 'L'];
let seed = 20261224; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; const pick = (a) => a[Math.floor(rnd() * a.length)];
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const b = await launch();
try {
  if (SECS.includes('K') && !ex(`${D}/colisiones.json`)) {
    const { ctx, page, logs } = await open(b); const rows = []; let bad = 0, mism = 0;
    for (let i = 0; i < 175; i++) {
      const m = i < 7 ? MODELS[i] : pick(MODELS);
      const cfg = { model: m, rear_unit: pick(UNITS[m]), tyres: pick(TYRES[m]), extensions: rnd() < 0.5, cover: pick(['none', 'guides', 'platform']), suspension: pick(['leaf', 'hydraulic']), steering_axle: STEER.includes(m) ? rnd() < 0.5 : false, shaft_set: rnd() < 0.5 };
      const veh = rnd() < 0.5; await page.evaluate((v) => window.__kz.view({ show_vehicle: v }), veh);
      await page.evaluate((c) => window.__kz.set(c), cfg);
      for (let k = 0; k < 40; k++) { await sleep(150); const busy = await page.evaluate(() => { const s = window.__kz.debug().state; return s.includes('busy:true') || s.includes('queued:true'); }); if (!busy) break; }
      await sleep(250);
      const r = await page.evaluate(() => ({ coll: window.__kz.collisions(), sel: window.__kz.selection, total: window.__kz.total }));
      const applied = r.sel && r.sel.model === cfg.model && r.sel.rear_unit === cfg.rear_unit;
      if (r.coll && r.coll.length) bad++; if (!applied) mism++;
      rows.push({ i, cfg, veh, coll: r.coll, sel: r.sel, total: r.total });
      if (r.coll && r.coll.length) console.log('COLISION', JSON.stringify(cfg), JSON.stringify(r.coll).slice(0, 300));
    }
    fs.mkdirSync(`${OUT}/${D}`, { recursive: true }); fs.writeFileSync(`${OUT}/${D}/colisiones.json`, JSON.stringify(rows));
    const byM = {}; for (const r of rows) byM[r.cfg.model] = (byM[r.cfg.model] || 0) + 1;
    console.log('K combos', rows.length, 'con colision', bad, 'no aplicadas', mism, JSON.stringify(byM), 'errores consola', logs.length, logs.slice(0, 3)); await ctx.close();
  }
  if (SECS.includes('C') && !ex(`${D}/_sheet-camaras.jpg`)) {
    const { ctx, page, logs } = await open(b); const f = [];
    for (const [id, cfg] of [['22-auger', { model: 'TZP-22', ...DEF, rear_unit: 'reloading_auger', shaft_set: true }], ['35-3-discs-platform', { model: 'TZP-35-3', ...DEF, rear_unit: 'manure_spreader_discs', cover: 'platform' }], ['46-clamp-ext-guides', { model: 'TZP-46', ...DEF, rear_unit: 'beet_clamp', extensions: true, cover: 'guides' }]]) {
      await set(page, cfg, 2200);
      for (const env of ['field', 'studio']) {
        try { await page.locator(`[data-env=${env}]`).click({ timeout: 8000 }); } catch { await page.evaluate((e) => window.__kz.view({ environment: e }), env); }
        await sleep(1800);
        for (const c of ['overview', 'side', 'rear', 'axles', 'hitch', 'top', 'inside']) {
          let how = 'click'; try { await page.locator('#cam-btn').click({ timeout: 8000 }); await sleep(500); await page.locator(`[data-camera=${c}]`).click({ timeout: 8000 }); } catch (e) { how = 'hook'; await page.evaluate((c) => window.__kz.camera(c), c); }
          await sleep(2600); await page.keyboard.press('Escape').catch(() => {}); await sleep(300);
          const fr = await page.evaluate(() => window.__kz.frame()); const inside = fr && fr.subject && fr.free ? (fr.subject[0] >= fr.free[0] - 1 && fr.subject[1] >= fr.free[1] - 1 && fr.subject[2] <= fr.free[2] + 1 && fr.subject[3] <= fr.free[3] + 1) : null;
          log(`${D}/log.jsonl`, { sec: 'C', id, env, c, how, frame: fr, inside, coll: await page.evaluate(() => window.__kz.collisions()) });
          f.push(await shot(page, `${D}/cam-${id}-${env}__${c}.jpg`, { clip: CLIP }));
        }
        console.log('C', id, env);
      }
    }
    sheet(f, `${D}/_sheet-camaras.jpg`, { tile: '7x', geom: '400x330+2+2' }); console.log('C errores consola', logs.length, logs.slice(0, 3)); await ctx.close();
  }
  if (SECS.includes('Q') && !ex(`${D}/_sheet-calidad.jpg`)) {
    const f = [];
    for (const q of ['low', 'high']) {
      const { ctx, page } = await open(b, { quality: q }); await hideUI(page);
      for (const [id, cfg] of [['27-spreader', { model: 'TZP-27', ...DEF, rear_unit: 'manure_spreader' }], ['39-reloader-platform', { model: 'TZP-39', ...DEF, rear_unit: 'beet_reloader', cover: 'platform' }]]) {
        await set(page, cfg, 2400); const pl = await page.evaluate(() => window.__kz.plan()); const V = { ...genViews(pl, true), rq: rearViews(pl).q3L };
        log(`${D}/log.jsonl`, { sec: 'Q', q, id, tier: (await page.evaluate(() => window.__kz.debug())).tier });
        for (const k of ['lo45', 'axlesL', 'wheel1', 'rq', 'tractorL', 'frontTopL']) { const [p, c] = V[k]; await look(page, p, c, 1000); f.push(await shot(page, `${D}/q-${q}-${id}__${k}.jpg`, { clip: CLIP })); }
      }
      await page.evaluate(() => { window.__kz.set({ model: 'TZP-39', rear_unit: 'manure_spreader' }); }); await sleep(2200); await page.evaluate(() => { window.__kz.camera('overview'); window.__kz.action.seek(13); }); await sleep(1500); f.push(await shot(page, `${D}/q-${q}-39-spreader__seq-t13.jpg`, { clip: CLIP }));
      await ctx.close(); console.log('Q', q);
    }
    sheet(f, `${D}/_sheet-calidad.jpg`, { tile: '13x', geom: '300x247+2+2' });
  }
  const mobile = async (tag, w, h) => {
    const { ctx, page, logs } = await open(b, { w, h, touch: true, dpr: 2 }); const f = []; const full = () => ({});
    const snap = async (n) => { f.push(await shot(page, `${D}/${tag}-${n}.jpg`)); };
    for (const [id, cfg] of [['39-def', { model: 'TZP-39', ...DEF }], ['39-auger', { model: 'TZP-39', ...DEF, rear_unit: 'reloading_auger' }], ['27-auger', { model: 'TZP-27', ...DEF, rear_unit: 'reloading_auger' }], ['46-clamp-all', { model: 'TZP-46', ...DEF, rear_unit: 'beet_clamp', extensions: true, cover: 'platform' }]]) {
      await set(page, cfg, 2400); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); window.scrollTo(0, 0); }); await sleep(2200);
      const info = await page.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.right), Math.round(b.bottom)]; }; return { frame: window.__kz.frame(), canvas: r('canvas'), fab: r('#compare-fab'), hud: r('#action-hud') }; });
      log(`${D}/log.jsonl`, { sec: tag, id, ...info }); await snap(`${id}__overview`);
    }
    // menú de cámaras con toque real
    await set(page, { model: 'TZP-39', ...DEF }, 2000);
    let how = 'tap'; try { await page.locator('#cam-btn').tap({ timeout: 8000 }); await sleep(900); } catch (e) { how = 'fallo ' + String(e).split('\n')[0].slice(0, 80); }
    const cams = await page.evaluate(() => [...document.querySelectorAll('[data-camera]')].map((e) => { const r = e.getBoundingClientRect(); return { c: e.dataset.camera, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), inView: r.width > 0 && r.x >= 0 && r.right <= innerWidth + 1 && r.y >= 0 && r.bottom <= innerHeight + 1 }; }));
    log(`${D}/log.jsonl`, { sec: tag, test: 'menu camaras', how, cams }); console.log(tag, 'camaras', how, JSON.stringify(cams)); await snap('menu-camaras');
    try { await page.locator('[data-camera=inside]').tap({ timeout: 6000 }); await sleep(2800); } catch (e) { console.log(tag, 'inside tap fallo'); } await page.keyboard.press('Escape').catch(() => {}); await snap('camara-inside');
    await page.evaluate(() => window.__kz.camera('overview')); await sleep(1500);
    // secuencia
    for (const [id, cfg] of [['39-spreader', { model: 'TZP-39', ...DEF, rear_unit: 'manure_spreader' }], ['22-auger', { model: 'TZP-22', ...DEF, rear_unit: 'reloading_auger' }]]) {
      await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); window.scrollTo(0, 0); }); await sleep(1800);
      for (const t of [5, 13, 21.3]) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1300); log(`${D}/log.jsonl`, { sec: tag, id, t, frame: await page.evaluate(() => window.__kz.frame()), hud: await page.evaluate(() => document.querySelector('#action-hud')?.innerText) }); await snap(`${id}__seq-t${String(t).replace('.', '_')}`); }
      await page.evaluate(() => window.__kz.action.stop()); await sleep(600);
    }
    sheet(f, `${D}/_sheet-${tag}.jpg`, { tile: tag === 'vertical' ? '6x' : '4x', geom: tag === 'vertical' ? '390x844+3+3' : '844x390+3+3' });
    console.log(tag, 'errores consola', logs.length, logs.slice(0, 3)); await ctx.close();
  };
  if (SECS.includes('M') && !ex(`${D}/_sheet-vertical.jpg`)) await mobile('vertical', 390, 844);
  if (SECS.includes('L') && !ex(`${D}/_sheet-apaisado.jpg`)) await mobile('apaisado', 844, 390);
} finally { await b.close(); console.log('FIN04'); }
