// Ronda 4 — seguimiento V-030: punto «rear unit» visto de atrás con el apilador y el cargador de remolacha (¿cae sobre la unidad?).
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 }; const D = '07-hs-rear';
const LABELS = `.hotspot::after{content:attr(data-hotspot);position:absolute;left:105%;top:-2px;font:700 11px/1.2 sans-serif;background:#fff;color:#000;padding:1px 4px;border-radius:3px;white-space:nowrap;pointer-events:none}`;
const b = await launch();
try {
  const { ctx, page, logs } = await open(b); const f = [];
  await page.locator('#hotspots-btn').click({ timeout: 15000 }); await sleep(1500);
  for (const [id, cfg] of [['39-clamp', { model: 'TZP-39', ...DEF, rear_unit: 'beet_clamp' }], ['46-clamp', { model: 'TZP-46', ...DEF, rear_unit: 'beet_clamp' }], ['27-clamp', { model: 'TZP-27', ...DEF, rear_unit: 'beet_clamp' }], ['27-reloader', { model: 'TZP-27', ...DEF, rear_unit: 'beet_reloader' }], ['39-reloader', { model: 'TZP-39', ...DEF, rear_unit: 'beet_reloader' }], ['35-spreader', { model: 'TZP-35', ...DEF, rear_unit: 'manure_spreader' }]]) {
    await set(page, cfg, 2200); await page.evaluate(() => window.__kz.step(0));
    for (const c of ['rear', 'overview']) {
      await page.locator('#cam-btn').click({ timeout: 15000 }); await sleep(500); await page.locator(`[data-camera=${c}]`).click({ timeout: 15000 }); await sleep(2600);
      await page.evaluate((css) => { document.getElementById('audit-lbl')?.remove(); const s = document.createElement('style'); s.id = 'audit-lbl'; s.textContent = css; document.head.appendChild(s); }, LABELS);
      const hs = await page.evaluate(() => ({ api: window.__kz.hotspots(), plan: window.__kz.plan(), pose: window.__kz.pose() })); log(`${D}/log.jsonl`, { id, cam: c, ...hs });
      f.push(await shot(page, `${D}/${id}__${c}.jpg`, { clip: CLIP })); console.log(id, c, JSON.stringify(hs.api.filter((h) => h.id === 'rear_unit')));
    }
    // dos vistas libres más desde atrás (arrastre real del mouse)
    await page.locator('#cam-btn').click({ timeout: 15000 }); await sleep(500); await page.locator('[data-camera=rear]').click({ timeout: 15000 }); await sleep(2400);
    await page.mouse.move(600, 500); await page.mouse.down(); await page.mouse.move(480, 470, { steps: 8 }); await page.mouse.up(); await sleep(1600); f.push(await shot(page, `${D}/${id}__rear-arrastre.jpg`, { clip: CLIP }));
  }
  sheet(f, `${D}/_sheet-hs-rear.jpg`, { tile: '3x', geom: '860x707+3+3' }); console.log('errores consola', logs.length); await ctx.close();
} finally { await b.close(); console.log('FIN07'); }
