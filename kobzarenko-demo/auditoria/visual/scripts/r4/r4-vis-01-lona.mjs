// Ronda 4 — V-029: techo de lona desde la cámara Inside (clic real), Field/Studio, calidad alta/baja; lona desde afuera; lona durante la secuencia.
import { launch, open, set, look, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 }; const D = '01-lona';
const clk = async (page, sel, t = 15000) => { try { await page.locator(sel).click({ timeout: t }); return 'click'; } catch (e) { return 'FALLO'; } };
const b = await launch();
try {
  const f = [];
  for (const q of ['high', 'low']) {
    const { ctx, page, logs } = await open(b, { quality: q });
    const CASES = q === 'high' ? [['22-guides', 'TZP-22', 'guides', false], ['22-platform', 'TZP-22', 'platform', false], ['35-guides', 'TZP-35', 'guides', false], ['35-platform', 'TZP-35', 'platform', false], ['39-guides', 'TZP-39', 'guides', false], ['39-platform', 'TZP-39', 'platform', false], ['46-guides', 'TZP-46', 'guides', false], ['46-platform', 'TZP-46', 'platform', false], ['39-guides-ext', 'TZP-39', 'guides', true], ['46-platform-ext', 'TZP-46', 'platform', true], ['22-guides-ext', 'TZP-22', 'guides', true]] : [['22-guides', 'TZP-22', 'guides', false], ['35-platform', 'TZP-35', 'platform', false], ['39-guides-ext', 'TZP-39', 'guides', true], ['46-platform', 'TZP-46', 'platform', false]];
    for (const [id, model, cover, ext] of CASES) {
      await set(page, { model, ...DEF, cover, extensions: ext }, 2000); await page.evaluate(() => window.__kz.step(0));
      for (const env of ['site', 'studio']) {
        const e = await clk(page, `[data-env=${env}]`); await sleep(1500);
        const c1 = await clk(page, '#cam-btn'); await sleep(500); const c2 = await clk(page, '[data-camera=inside]'); await sleep(2600);
        const st = await page.evaluate(() => ({ env: [...document.querySelectorAll('[data-env]')].filter((x) => x.getAttribute('aria-pressed') === 'true').map((x) => x.dataset.env)[0], sel: window.__kz.selection, pose: window.__kz.pose(), tier: window.__kz.debug().tier }));
        f.push(await shot(page, `${D}/in-${q}-${id}-${env}.png`, { clip: CLIP, type: 'png', quality: undefined })); log(`${D}/log.jsonl`, { sec: 'in', q, id, env, e, c1, c2, ...st }); console.log('in', q, id, env, e, c1, c2, st.env, st.sel.cover, st.sel.extensions);
      }
      await clk(page, '[data-env=site]'); await sleep(800);
    }
    console.log('errores consola', q, logs.length, logs.slice(0, 2)); await ctx.close();
  }
  sheet(f, `${D}/_sheet-inside.jpg`, { tile: '6x', geom: '510x420+3+3' });
  // desde afuera y en la secuencia (calidad alta, Field)
  const { ctx, page } = await open(b); const g = [], h = [];
  for (const [id, model, cover, ext] of [['39-guides', 'TZP-39', 'guides', false], ['46-platform-ext', 'TZP-46', 'platform', true], ['22-guides', 'TZP-22', 'guides', false], ['35-platform', 'TZP-35', 'platform', false]]) {
    await set(page, { model, ...DEF, cover, extensions: ext }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(1200);
    const p = await page.evaluate(() => window.__kz.plan()); const [xR, xF] = p.body; const top = ext ? Math.max(p.body[3], p.body[4]) : p.body[3]; const xm = (xR + xF) / 2;
    for (const [k, a, c] of [['arriba', [xm, top + 10, -0.2], [xm, top, 0]], ['cercaLado', [xm + 1.5, top + 0.9, -3.2], [xm, top + 0.2, 0]], ['rasante', [xR - 1.6, top + 0.9, -0.7], [xF, top + 0.35, 0.3]], ['esquina', [xF + 2.2, top + 1.3, -2.6], [xF - 1.5, top + 0.2, 0]], ['borde', [xm, top + 0.35, -2.6], [xm, top + 0.25, 0]]]) { await look(page, a, c, 1100); g.push(await shot(page, `${D}/out-${id}__${k}.png`, { clip: CLIP, type: 'png', quality: undefined })); log(`${D}/log.jsonl`, { sec: 'out', id, k, look: [a, c], pose: await page.evaluate(() => window.__kz.pose()) }); }
    console.log('out', id);
  }
  sheet(g, `${D}/_sheet-afuera.jpg`, { tile: '5x', geom: '510x420+3+3' });
  for (const [id, cfg, ts] of [['39-guides-tailgate', { model: 'TZP-39', ...DEF, cover: 'guides' }, [0.8, 2.5, 5, 9, 14, 18, 20.3, 21.3]], ['35-platform-spreader', { model: 'TZP-35', ...DEF, cover: 'platform', rear_unit: 'manure_spreader' }, [1, 5, 12, 19, 21.3]]]) {
    await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(1200); const p = await page.evaluate(() => window.__kz.plan()); const xm = (p.body[0] + p.body[1]) / 2, top = p.body[3];
    await clk(page, '#action-btn');
    for (const t of ts) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1300); h.push(await shot(page, `${D}/seq-${id}__t${String(t).replace('.', '_')}-toma.jpg`, { clip: CLIP })); await look(page, [xm - 8, top + 6, -9], [xm, top, 0], 1000); h.push(await shot(page, `${D}/seq-${id}__t${String(t).replace('.', '_')}-alta.jpg`, { clip: CLIP })); }
    await page.keyboard.press('Escape'); await sleep(1500); h.push(await shot(page, `${D}/seq-${id}__tras-escape.jpg`, { clip: CLIP })); console.log('seq', id);
  }
  sheet(h, `${D}/_sheet-secuencia.jpg`, { tile: '6x', geom: '510x420+3+3' }); await ctx.close();
} finally { await b.close(); console.log('FIN01'); }
