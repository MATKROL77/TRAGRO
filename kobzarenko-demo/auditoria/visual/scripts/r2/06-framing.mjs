// Encuadre: cada paso (0-4, con clic real en el paso) y cada cámara (clic real), en 3 tamaños, con la interfaz a la vista.
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const SIZES = [[1440, 900, false], [1024, 768, false], [390, 844, true]];
const CFGS = [
  ['39-def', { model: 'TZP-39', ...DEF }],
  ['22-def', { model: 'TZP-22', ...DEF }],
  ['46-clamp-all', { model: 'TZP-46', ...DEF, rear_unit: 'beet_clamp', extensions: true, cover: 'platform', tyres: '650_50_r22_5' }],
  ['27-reloader', { model: 'TZP-27', ...DEF, rear_unit: 'beet_reloader' }],
  ['39-auger', { model: 'TZP-39', ...DEF, rear_unit: 'reloading_auger' }],
];
const only = process.argv[2] ? process.argv[2].split(',') : null;
const b = await launch();
try {
  for (const [w, h, touch] of SIZES) {
    if (only && !only.includes(String(w))) continue;
    const { ctx, page, logs } = await open(b, { w, h, touch, dpr: touch ? 2 : 1 });
    for (const [id, cfg] of CFGS) {
      await set(page, cfg, 2000);
      const files = [];
      for (let s = 0; s < 5; s++) {
        // clic real en el paso si el botón está a la vista; si no, gancho
        const loc = page.locator(`[data-step]`).nth(s);
        let how = 'click';
        try { await loc.click({ timeout: 2500 }); } catch { how = 'hook'; await page.evaluate((s) => window.__kz.step(s), s); }
        await sleep(2200);
        const fr = await page.evaluate(() => ({ frame: window.__kz.frame(), pose: window.__kz.pose().map((v) => +v.toFixed(2)), canvas: (() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); })(), scrollY: window.scrollY }));
        log('06-framing/log.jsonl', { w, h, id, step: s, how, ...fr });
        files.push(await shot(page, `06-framing/${w}x${h}/${id}__step${s}.jpg`));
      }
      await page.evaluate(() => window.__kz.step(0)); await sleep(800);
      await page.evaluate(() => window.scrollTo(0, 0));
      for (const c of ['overview', 'side', 'rear', 'axles', 'hitch', 'top', 'inside']) {
        let how = 'click';
        try {
          await page.locator('#cam-btn').click({ timeout: 2500 }); await sleep(350);
          await page.locator(`[data-camera=${c}]`).click({ timeout: 2500 });
        } catch { how = 'hook'; await page.evaluate((c) => window.__kz.camera(c), c); }
        await sleep(2200);
        await page.keyboard.press('Escape').catch(() => {});
        await sleep(200);
        const fr = await page.evaluate(() => ({ frame: window.__kz.frame(), pose: window.__kz.pose().map((v) => +v.toFixed(2)) }));
        log('06-framing/log.jsonl', { w, h, id, cam: c, how, ...fr });
        files.push(await shot(page, `06-framing/${w}x${h}/${id}__cam-${c}.jpg`));
      }
      sheet(files, `06-framing/_sheet-${w}x${h}-${id}.jpg`, { tile: '4x', geom: w > h ? `486x${Math.round(486 * h / w)}+3+3` : `300x${Math.round(300 * h / w)}+3+3` });
      console.log('done', w, id, logs.length);
    }
    await ctx.close();
  }
} finally { await b.close(); }
