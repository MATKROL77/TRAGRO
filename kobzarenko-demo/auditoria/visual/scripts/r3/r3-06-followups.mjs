// Ronda 3 — repeticiones: (A) punto «rear unit» desde la cámara trasera con clic real y tecla H; (B) marcas negras bajo la lona en la cámara Inside (Field/Studio, calidad high/low).
import { launch, open, set, look, shot, sleep, log, sheet, OUT } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const D = '06-followups';
const camClick = async (page, c) => { try { await page.locator('#cam-btn').click({ timeout: 8000 }); await sleep(600); await page.locator(`[data-camera=${c}]`).click({ timeout: 8000 }); return 'click'; } catch (e) { await page.evaluate((c) => window.__kz.camera(c), c); return 'hook'; } };
const vis = (page) => page.evaluate(() => [...document.querySelectorAll('.hotspot')].filter((e) => getComputedStyle(e).opacity !== '0' && getComputedStyle(e).display !== 'none' && !e.hidden).map((e) => e.dataset.hotspot));
const b = await launch();
try {
  const sec = process.argv.slice(2);
  if (!sec.length || sec.includes('A')) {
    const { ctx, page } = await open(b); const f = [];
    for (const [id, cfg] of [['39-tailgate', { model: 'TZP-39', ...DEF }], ['22-auger', { model: 'TZP-22', ...DEF, rear_unit: 'reloading_auger' }], ['27-discs', { model: 'TZP-27', ...DEF, rear_unit: 'manure_spreader_discs' }], ['39-clamp', { model: 'TZP-39', ...DEF, rear_unit: 'beet_clamp' }], ['27-reloader', { model: 'TZP-27', ...DEF, rear_unit: 'beet_reloader' }]]) {
      await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); }); const how = await camClick(page, 'rear'); await sleep(2500);
      if ((await vis(page)).length === 0) { await page.locator('#hotspots-btn').click({ timeout: 8000 }); await sleep(1800); }
      const before = await vis(page); let click = 'click';
      try { await page.locator('.hotspot[data-hotspot=rear_unit]').click({ timeout: 6000 }); } catch (e) { click = 'no-click ' + String(e).split('\n')[0].slice(0, 80); }
      await sleep(2500); const card = await page.evaluate(() => { const c = document.getElementById('hotspot-card'); return c && !c.hidden ? c.innerText.replace(/\s+/g, ' ').trim() : null; });
      f.push(await shot(page, `${D}/A-${id}__rear-card.jpg`, { clip: CLIP })); console.log('A', id, how, JSON.stringify(before), click, card); log(`${D}/log.jsonl`, { sec: 'A', id, how, before, click, card });
      await page.keyboard.press('Escape'); await sleep(600);
    }
    // tecla H
    await page.evaluate(() => window.__kz.camera('overview')); await sleep(1800); const h0 = await vis(page); await page.mouse.move(500, 300); await page.keyboard.press('h'); await sleep(1500); const h1 = await vis(page); await page.keyboard.press('h'); await sleep(1500); const h2 = await vis(page);
    console.log('A tecla H', h0.length, h1.length, h2.length); log(`${D}/log.jsonl`, { sec: 'A-H', h0, h1, h2 });
    sheet(f, `${D}/_sheet-A-rear-unit.jpg`, { tile: '5x', geom: '510x420+3+3' }); await ctx.close();
  }
  if (!sec.length || sec.includes('B')) {
    const f = [];
    for (const q of ['high', 'low']) {
      const { ctx, page } = await open(b, { quality: q });
      for (const [id, cfg] of [['39-guides', { model: 'TZP-39', ...DEF, cover: 'guides' }], ['35-platform', { model: 'TZP-35', ...DEF, cover: 'platform' }], ['39-none', { model: 'TZP-39', ...DEF }]]) {
        for (const env of q === 'high' ? ['field', 'studio'] : ['field']) {
          await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); });
          try { await page.locator(`[data-env=${env}]`).click({ timeout: 6000 }); } catch {} await sleep(1500);
          const how = await camClick(page, 'inside'); await sleep(2800);
          f.push(await shot(page, `${D}/B-${id}-${q}-${env}__inside.png`, { clip: CLIP, type: 'png', quality: undefined }));
          if (id !== '39-none' && env === 'field') { const p = await page.evaluate(() => window.__kz.plan()); const xm = (p.body[0] + p.body[1]) / 2; for (const [k, a, c] of [['arcoCerca', [xm, p.body[2] + 1.1, 0.2], [xm + 1.6, p.body[3] + 0.25, -1.0]], ['arcoCentro', [xm, p.body[2] + 0.9, 0], [xm + 2.5, p.body[3] + 0.4, 0]], ['arcoAtras', [xm, p.body[2] + 1.1, -0.2], [xm - 1.6, p.body[3] + 0.25, 1.0]]]) { await look(page, a, c, 1200); f.push(await shot(page, `${D}/B-${id}-${q}-${env}__${k}.png`, { clip: CLIP, type: 'png', quality: undefined })); log(`${D}/log.jsonl`, { sec: 'B', id, q, env, k, look: [a, c], pose: await page.evaluate(() => window.__kz.pose()) }); } }
          console.log('B', id, q, env, how);
        }
      }
      try { await page.locator('[data-env=field]').click({ timeout: 4000 }); } catch {} await ctx.close();
    }
    sheet(f, `${D}/_sheet-B-lona-inside.jpg`, { tile: '5x', geom: '510x420+3+3' });
  }
} finally { await b.close(); console.log('FIN06'); }
