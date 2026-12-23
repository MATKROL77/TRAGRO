// Calidades, Studio, cotas, exportar PNG, celular apaisado.
import { launch, open, set, look, shot, sleep, hideUI, showUI, log, sheet, OUT } from './lib.mjs';
import { DEF, genViews, rearViews } from './common.mjs';
import fs from 'node:fs';
const parts = process.argv[2] ? process.argv[2].split(',') : ['quality', 'studio', 'dims', 'png', 'landscape'];
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const b = await launch();
try {
  if (parts.includes('quality')) {
    const all = [];
    for (const q of ['low', 'medium', 'high', 'auto']) {
      const { ctx, page } = await open(b, { quality: q });
      const tier = await page.evaluate(() => ({ tier: window.__kz.debug().tier, gpu: window.__kz.debug().gpu, contact: window.__kz.debug().contact, render: window.__kz.debug().render, ls: localStorage.getItem('kobzarenko-tzp-quality'), pressed: [...document.querySelectorAll('[data-quality]')].map((e) => e.dataset.quality + ':' + (e.getAttribute('aria-pressed') ?? e.getAttribute('aria-checked'))) }));
      log('07-modes/log.jsonl', { part: 'quality', q, ...tier });
      console.log(q, JSON.stringify(tier));
      await shot(page, `07-modes/quality/${q}__ui-default.jpg`);
      await hideUI(page);
      for (const [m, cfg] of [['39', { model: 'TZP-39', ...DEF }], ['27', { model: 'TZP-27', ...DEF, rear_unit: 'manure_spreader' }]]) {
        await set(page, cfg, 2000);
        const plan = await page.evaluate(() => window.__kz.plan());
        const V = { ...genViews(plan, true), rq: rearViews(plan).q3L };
        for (const k of ['lo45', 'axlesL', 'wheel1', 'rq']) { const [p, t] = V[k]; await look(page, p, t, 900); all.push(await shot(page, `07-modes/quality/${q}-${m}__${k}.jpg`, { clip: CLIP })); }
      }
      await ctx.close();
    }
    for (const m of ['39', '27']) sheet(all.filter((f) => f.includes(`-${m}__`)), `07-modes/_sheet-quality-${m}.jpg`, { tile: '4x', geom: '486x400+3+3' });
  }
  if (parts.includes('studio') || parts.includes('dims') || parts.includes('png')) {
    const { ctx, page, logs } = await open(b);
    if (parts.includes('studio')) {
      await page.locator('[data-env=studio]').click(); await sleep(2500);
      await shot(page, '07-modes/studio/ui-39.jpg');
      log('07-modes/log.jsonl', { part: 'studio', debug: await page.evaluate(() => window.__kz.debug()) });
      await hideUI(page);
      const files = [];
      for (const [m, cfg, T] of [['39', { model: 'TZP-39', ...DEF }, true], ['27rel', { model: 'TZP-27', ...DEF, rear_unit: 'beet_reloader', cover: 'platform', extensions: true }, false], ['46spr', { model: 'TZP-46', ...DEF, rear_unit: 'manure_spreader' }, true]]) {
        await page.evaluate((T) => window.__kz.view({ show_vehicle: T }), T);
        await set(page, cfg, 2200);
        const plan = await page.evaluate(() => window.__kz.plan());
        const V = { ...genViews(plan, T), rq: rearViews(plan).q3L, rs: rearViews(plan).sideR };
        for (const k of ['lo45', 'lo225', 'hi135', 'axlesL', 'hitchL', 'rq', 'topDown', 'lo270']) { const [p, t] = V[k]; await look(page, p, t, 900); files.push(await shot(page, `07-modes/studio/${m}__${k}.jpg`, { clip: CLIP })); }
      }
      // secuencia en Studio: 4 cuadros
      await page.evaluate(() => window.__kz.view({ show_vehicle: true }));
      await set(page, { model: 'TZP-39', ...DEF, rear_unit: 'manure_spreader' }, 2000);
      await showUI(page);
      for (const t of [1.5, 6, 12, 21.3]) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1200); files.push(await shot(page, `07-modes/studio/act-spreader-t${t}.jpg`, { clip: CLIP })); }
      await page.evaluate(() => window.__kz.action.stop()); await sleep(800);
      for (let i = 0; i < files.length; i += 12) sheet(files.slice(i, i + 12), `07-modes/_sheet-studio-${i / 12 + 1}.jpg`, { tile: '4x', geom: '486x400+3+3' });
      await page.locator('[data-env=site]').click(); await sleep(2000);
    }
    if (parts.includes('dims')) {
      await showUI(page);
      await page.evaluate(() => window.__kz.view({ show_vehicle: true, environment: 'site' }));
      await page.locator('[data-view=show_dimensions]').click(); await sleep(1500);
      const files = [];
      for (const [id, cfg] of [['39-def', { model: 'TZP-39', ...DEF }], ['27-auger', { model: 'TZP-27', ...DEF, rear_unit: 'reloading_auger' }], ['35-clamp', { model: 'TZP-35', ...DEF, rear_unit: 'beet_clamp' }], ['46-all', { model: 'TZP-46', ...DEF, rear_unit: 'beet_clamp', extensions: true, cover: 'platform' }], ['22-ext', { model: 'TZP-22', ...DEF, extensions: true }]]) {
        await set(page, cfg, 2200);
        for (const c of ['overview', 'side', 'rear', 'top']) {
          await page.evaluate((c) => window.__kz.camera(c), c); await sleep(2200);
          const labels = await page.evaluate(() => [...document.querySelectorAll('.dim-label')].map((e) => { const r = e.getBoundingClientRect(); return { t: e.innerText.replace(/\s+/g, ' '), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vis: getComputedStyle(e).visibility + '/' + getComputedStyle(e).display + '/' + getComputedStyle(e).opacity }; }));
          log('07-modes/log.jsonl', { part: 'dims', id, cam: c, labels, plan: await page.evaluate(() => window.__kz.plan()) });
          files.push(await shot(page, `07-modes/dims/${id}__${c}.jpg`));
        }
      }
      for (let i = 0; i < files.length; i += 8) sheet(files.slice(i, i + 8), `07-modes/_sheet-dims-${i / 8 + 1}.jpg`, { tile: '2x', geom: '960x600+3+3' });
      await page.locator('[data-view=show_dimensions]').click(); await sleep(800);
    }
    if (parts.includes('png')) {
      await showUI(page);
      await set(page, { model: 'TZP-27', ...DEF, rear_unit: 'beet_reloader', cover: 'guides' }, 2200);
      const btns = await page.evaluate(() => [...document.querySelectorAll('#view-tools button')].map((e) => ({ id: e.id, label: e.getAttribute('aria-label'), dv: e.dataset.view, vis: !!e.offsetParent })));
      console.log('toolbar', JSON.stringify(btns));
      const cand = btns.find((x) => /image|png|picture|screenshot|photo|save/i.test(x.label || ''));
      for (let n = 1; n <= 2; n++) {
        try {
          const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.locator(`#view-tools button[aria-label="${cand.label}"]`).click()]);
          const f = `${OUT}/07-modes/png/export-${n}-${dl.suggestedFilename()}`;
          fs.mkdirSync(`${OUT}/07-modes/png`, { recursive: true });
          await dl.saveAs(f);
          console.log('png', n, f, fs.statSync(f).size);
          log('07-modes/log.jsonl', { part: 'png', n, file: f, size: fs.statSync(f).size, toast: await page.evaluate(() => [...document.querySelectorAll('.toast-item')].map((e) => e.innerText)) });
        } catch (e) { console.log('png fail', n, e.message.slice(0, 200)); }
        await sleep(1500);
        if (n === 1) { await page.locator('[data-view=show_dimensions]').click(); await sleep(1500); }
      }
      await shot(page, '07-modes/png/ui-al-exportar.jpg');
    }
    if (logs.length) console.log(logs.slice(0, 5));
    await ctx.close();
  }
  if (parts.includes('landscape')) {
    for (const [w, h, name] of [[844, 390, 'landscape'], [390, 844, 'portrait']]) {
      const { ctx, page } = await open(b, { w, h, touch: true, dpr: 2, helpSeen: name !== 'landscape' });
      const files = [];
      await sleep(1500);
      files.push(await shot(page, `07-modes/${name}/00-carga.jpg`));
      for (const [id, cfg] of [['39-def', { model: 'TZP-39', ...DEF }], ['27-auger', { model: 'TZP-27', ...DEF, rear_unit: 'reloading_auger' }], ['46-clamp', { model: 'TZP-46', ...DEF, rear_unit: 'beet_clamp' }]]) {
        await set(page, cfg, 2200);
        for (const c of ['overview', 'side', 'rear', 'axles', 'top']) {
          await page.evaluate((c) => window.__kz.camera(c), c); await sleep(2200);
          const fr = await page.evaluate(() => ({ frame: window.__kz.frame(), canvas: (() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); })() }));
          log('07-modes/log.jsonl', { part: name, id, cam: c, ...fr });
          files.push(await shot(page, `07-modes/${name}/${id}__${c}.jpg`));
        }
      }
      // secuencia: 3 cuadros
      await set(page, { model: 'TZP-39', ...DEF, rear_unit: 'reloading_auger' }, 2000);
      for (const t of [1.5, 6, 12]) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1200); files.push(await shot(page, `07-modes/${name}/act-auger-t${t}.jpg`)); }
      sheet(files, `07-modes/_sheet-${name}.jpg`, name === 'landscape' ? { tile: '3x', geom: '640x296+3+3' } : { tile: '6x', geom: '300x650+3+3' });
      await ctx.close();
    }
  }
} finally { await b.close(); }
