// Encuadre con la interfaz visible: pasos 0-4 y cámaras, en 3 tamaños de pantalla. Lee __kz.frame().
import { launch, open, shot, sleep, OUT, log } from './lib.mjs';
import { execFileSync } from 'node:child_process';
const VP = [[1440, 900, false], [1024, 768, false], [390, 844, true]];
const b = await launch();
for (const [w, h, touch] of VP) {
  const { ctx, page } = await open(b, { w, h, touch });
  const tag = `${w}x${h}`;
  const files = [];
  const rec = async (name) => {
    await sleep(2600);
    const f = await shot(page, `08-framing/${tag}/${name}.jpg`);
    const fr = await page.evaluate(() => {
      const fr = window.__kz.frame(); const c = document.querySelector('canvas').getBoundingClientRect();
      const vis = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null; };
      return { ...fr, canvas: [Math.round(c.left), Math.round(c.top), Math.round(c.right), Math.round(c.bottom)], fab: vis('#compare-fab'), tools: vis('#view-tools'), pcard: vis('.pcard') || vis('[class*=pcard]'), bar: vis('#mbar'), step: window.__kz.state().step, pose: window.__kz.pose() };
    });
    const [fx0, fy0, fx1, fy1] = fr.free, [sx0, sy0, sx1, sy1] = fr.subject;
    const inside = sx0 >= fx0 - 1 && sy0 >= fy0 - 1 && sx1 <= fx1 + 1 && sy1 <= fy1 + 1;
    const fill = ((sx1 - sx0) * (sy1 - sy0)) / ((fx1 - fx0) * (fy1 - fy0));
    const cv = fr.canvas; const fillCanvas = ((sx1 - sx0) * (sy1 - sy0)) / ((cv[2] - cv[0]) * (cv[3] - cv[1]));
    const o = { tag, name, inside, fillFree: +fill.toFixed(2), fillCanvas: +fillCanvas.toFixed(2), wFrac: +((sx1 - sx0) / (cv[2] - cv[0])).toFixed(2), ...fr };
    log('08-framing/log.jsonl', o);
    console.log(tag, name, 'inside', inside, 'fillFree', o.fillFree, 'fillCanvas', o.fillCanvas, 'wFrac', o.wFrac, 'free', fr.free.join(','), 'subj', fr.subject.join(','), 'preset', fr.preset);
    files.push(f);
  };
  for (let i = 0; i < 5; i++) { await page.evaluate((s) => window.__kz.step(s), i); await rec(`step${i}`); }
  await page.evaluate(() => window.__kz.step(0));
  for (const c of ['overview', 'side', 'rear', 'axles', 'hitch']) { await page.evaluate((cc) => window.__kz.camera(cc), c); await rec(`cam-${c}`); }
  for (const m of ['TZP-22', 'TZP-46']) {
    await page.evaluate((mm) => { window.__kz.set({ model: mm, rear_unit: mm === 'TZP-46' ? 'beet_clamp' : 'reloading_auger', extensions: true, cover: 'platform' }); window.__kz.camera('overview'); }, m);
    await rec(`${m}-allon-overview`);
    await page.evaluate(() => window.__kz.step(1)); await rec(`${m}-allon-step1`);
    await page.evaluate(() => window.__kz.view({ show_vehicle: false })); await rec(`${m}-allon-notractor`);
    await page.evaluate(() => { window.__kz.view({ show_vehicle: true }); window.__kz.step(0); });
  }
  const tile = touch ? '8x2' : '4x4';
  const geo = touch ? '195x422+2+2' : `${Math.round(w / 3)}x${Math.round(h / 3)}+2+2`;
  execFileSync('montage', [...files, '-tile', tile, '-geometry', geo, '-background', '#222', `${OUT}/08-framing/_sheet-${tag}.jpg`]);
  await ctx.close();
}
await b.close();
