// Ronda 2 · Opciones que cambian el dibujo: con clics reales en cada opción, comparar plan(), piezas de debug() y la imagen del visor antes y después. 2 pasadas.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally, CFG } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('52-dibujo'); const data = {};
const browser = await launch();
const hasV2 = (o) => o.values && o.values.length > 0;
const STEP = { rear_unit: 1, shaft_set: 1, extensions: 2, cover: 2, tyres: 3, suspension: 3, steering_axle: 3 };
for (const pass of [1, 2]) {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1366, height: 800 } });
  try {
    await open(page, urlFor({ model: 'TZP-39' })); await settle(page, 800);
    const snap = async (tag) => { await sleep(1800); const s = await page.evaluate(() => { const d = window.__kz.debug(); return { plan: JSON.stringify(window.__kz.plan()), trailer: JSON.stringify(d.trailer), shaft: JSON.stringify(d.shaft), tractor: JSON.stringify(d.tractor), sel: window.__kz.selection, col: window.__kz.collisions().length }; }); const file = path.join(CAP, `dibujo-p${pass}-${tag}.png`); await page.locator('#stage').screenshot({ path: file }); return { ...s, file }; };
    let prev = await snap('00-base');
    const opts = CFG.options.filter((o) => o.id !== 'model');
    for (const o of opts) {
      await page.evaluate((i) => window.__kz.step(i), STEP[o.id]); await sleep(500);
      const hasV = o.values && o.values.length > 0; const ids = hasV ? o.values.map((v) => v.id).filter((v) => v !== CFG.defaults[o.id]) : [null];
      for (const v of ids) {
        const forId = v === null ? `opt-${o.id}` : `opt-${o.id}-${v}`;
        const lab = page.locator(`label[for="${forId}"]`);
        if (!(await lab.count())) { t.note(`[p${pass}] sin control ${forId}`); continue; }
        const dis = await page.evaluate((id) => document.getElementById(id)?.disabled, forId);
        if (dis) { t.note(`[p${pass}] ${forId} no disponible en TZP-39`); continue; }
        await lab.scrollIntoViewIfNeeded(); await lab.click();
        const cur = await snap(`${o.id}-${v ?? 'on'}`);
        const changed = { plan: cur.plan !== prev.plan, trailer: cur.trailer !== prev.trailer, shaft: cur.shaft !== prev.shaft };
        data[`p${pass}-${o.id}-${v ?? 'on'}`] = { changed, before: prev.file, after: cur.file, col: cur.col, sel: cur.sel };
        t.ok(changed.plan || changed.trailer || changed.shaft, `[p${pass}] ${o.id} = ${v ?? 'sí'}: el dibujo cambia (plano o piezas)`, changed);
        t.ok(cur.col === 0, `[p${pass}] ${o.id} = ${v ?? 'sí'}: sin piezas cruzadas`, cur.col);
        prev = cur;
      }
      // volver al valor de serie de esta opción para aislar la siguiente
      const defId = hasV2(o) ? `opt-${o.id}-${CFG.defaults[o.id]}` : `opt-${o.id}`;
      const back = page.locator(`label[for="${defId}"]`); if (await back.count()) { const checked = await page.evaluate((id) => document.getElementById(id)?.checked, defId); if (hasV2(o) ? !checked : checked) { await back.scrollIntoViewIfNeeded(); await back.click().catch(() => {}); } }
      prev = await snap(`${o.id}-vuelta`);
    }
  } catch (e) { t.ok(false, `[p${pass}] excepción`, String(e).slice(0, 300)); }
  fs.writeFileSync(path.join(RES, '52-dibujo-datos.json'), JSON.stringify(data, null, 1));
  await ctx.close(); t.save();
}
await browser.close();
