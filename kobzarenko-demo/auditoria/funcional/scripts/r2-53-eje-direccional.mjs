// Ronda 2 · ¿El eje direccional cambia el dibujo? Cámaras general, ejes y lateral; antes y después del clic real. 2 pasadas.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('53-eje-direccional'); const data = {};
const browser = await launch();
for (const pass of [1, 2]) {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1366, height: 800 } });
  try {
    await open(page, urlFor({ model: 'TZP-39' })); await settle(page, 800);
    await page.evaluate(() => window.__kz.step(3)); await sleep(600);
    const shots = async (tag) => { const out = {}; for (const cam of ['overview', 'axles', 'side', 'rear']) { await page.evaluate((c) => window.__kz.camera(c), cam); await sleep(2500); const f = path.join(CAP, `eje-p${pass}-${tag}-${cam}.png`); const st = await page.locator('#stage').boundingBox(); await page.screenshot({ path: f, clip: { x: st.x + st.width * 0.25, y: st.y + st.height * 0.25, width: st.width * 0.7, height: st.height * 0.6 } }); out[cam] = f; } out.debug = await page.evaluate(() => JSON.stringify(window.__kz.debug())); out.plan = await page.evaluate(() => JSON.stringify(window.__kz.plan())); out.sel = await page.evaluate(() => window.__kz.selection.steering_axle); return out; };
    const a = await shots('sin');
    const lab = page.locator('label[for="opt-steering_axle"]'); await lab.scrollIntoViewIfNeeded(); await lab.click(); await sleep(800);
    const b = await shots('con');
    const rows = await page.evaluate(() => { const l = document.querySelector('label[for="opt-steering_axle"]'); return l ? l.innerText.replace(/\s+/g, ' ').slice(0, 200) : null; });
    data[`p${pass}`] = { a: { ...a, debug: undefined }, b: { ...b, debug: undefined }, debugIgual: a.debug === b.debug, planIgual: a.plan === b.plan, sel: [a.sel, b.sel], rows };
    t.ok(a.sel === false && b.sel === true, `[p${pass}] el eje direccional queda marcado`, [a.sel, b.sel]);
    t.note(`[p${pass}] debug() igual: ${a.debug === b.debug}; plan() igual: ${a.plan === b.plan}; texto de la opción: ${rows}`);
  } catch (e) { t.ok(false, `[p${pass}] excepción`, String(e).slice(0, 300)); }
  fs.writeFileSync(path.join(RES, '53-eje-direccional-datos.json'), JSON.stringify(data, null, 1));
  await ctx.close(); t.save();
}
await browser.close();
