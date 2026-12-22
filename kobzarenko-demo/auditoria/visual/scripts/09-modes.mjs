// Modos de vista: Studio, cotas, calidad baja/alta, captura PNG, cartel de etapas, celular horizontal.
import { launch, open, shot, sleep, hideUI, showUI, canvasShot, OUT, log } from './lib.mjs';
import fs from 'node:fs';
const b = await launch();
const D = '09-modes';
{
  const { ctx, page } = await open(b);
  const kz = (fn, arg) => page.evaluate(fn, arg);
  const dimsText = () => page.evaluate(() => [...document.querySelectorAll('[class*=dim] , [id*=dim]')].filter((e) => e.offsetParent !== null && e.children.length === 0 && e.innerText.trim()).map((e) => { const r = e.getBoundingClientRect(); return `${e.innerText.trim()}@${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)}x${Math.round(r.height)}`; }));
  await kz(() => window.__kz.view({ environment: 'studio' })); await sleep(3000); await shot(page, `${D}/studio-overview.jpg`);
  await kz(() => window.__kz.view({ environment: 'studio', show_vehicle: false })); await kz(() => window.__kz.camera('side')); await sleep(3000); await shot(page, `${D}/studio-side-notractor.jpg`);
  await kz(() => window.__kz.camera('rear')); await sleep(2500); await shot(page, `${D}/studio-rear.jpg`);
  await kz(() => window.__kz.view({ environment: 'site', show_vehicle: true, show_dimensions: true })); await kz(() => window.__kz.camera('overview')); await sleep(3000); await shot(page, `${D}/dims-overview.jpg`);
  console.log('dims overview', JSON.stringify(await dimsText()));
  await kz(() => window.__kz.camera('side')); await sleep(2500); await shot(page, `${D}/dims-side.jpg`);
  await kz(() => window.__kz.camera('rear')); await sleep(2500); await shot(page, `${D}/dims-rear.jpg`);
  console.log('dims rear', JSON.stringify(await dimsText()));
  await kz(() => window.__kz.set({ model: 'TZP-39', extensions: true, cover: 'platform', tyres: '650_55_r26_5', rear_unit: 'reloading_auger' })); await kz(() => window.__kz.camera('overview')); await sleep(3000); await shot(page, `${D}/dims-allon-overview.jpg`);
  console.log('dims allon', JSON.stringify(await dimsText()));
  await kz(() => window.__kz.camera('rear')); await sleep(2500); await shot(page, `${D}/dims-allon-rear.jpg`);
  await kz(() => window.__kz.set({ model: 'TZP-22', extensions: false, cover: 'none', tyres: '560_60_r22_5', rear_unit: 'tailgate' })); await kz(() => window.__kz.camera('side')); await sleep(3000); await shot(page, `${D}/dims-22-side.jpg`);
  console.log('dims 22', JSON.stringify(await dimsText()));
  await kz(() => window.__kz.set({ model: 'TZP-46' })); await kz(() => window.__kz.view({ environment: 'studio', show_dimensions: true })); await kz(() => window.__kz.camera('overview')); await sleep(3000); await shot(page, `${D}/dims-46-studio-overview.jpg`);
  console.log('dims 46', JSON.stringify(await dimsText()));
  // cartel de etapas con sinfín
  await kz(() => window.__kz.view({ environment: 'site', show_dimensions: false })); await kz(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'reloading_auger' })); await sleep(1500);
  await kz(() => window.__kz.action.seek(1.5)); await sleep(2000); await shot(page, `${D}/hud-auger-1.5s.jpg`);
  console.log('hud', await page.evaluate(() => document.querySelector('[class*=action-hud],#action-hud')?.innerText));
  await kz(() => window.__kz.action.stop()); await sleep(800);
  // guardar imagen (clic real)
  await kz(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'tailgate' })); await kz(() => window.__kz.camera('overview')); await sleep(2500);
  try {
    const btn = page.getByRole('button', { name: /save image/i }).first();
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), btn.click()]);
    const p = `${OUT}/${D}/save-image-${dl.suggestedFilename()}`;
    await dl.saveAs(p); console.log('download', p, fs.statSync(p).size);
  } catch (e) { console.log('save image falló', String(e).slice(0, 200)); await shot(page, `${D}/save-image-fail.jpg`); }
  await ctx.close();
}
for (const q of ['low', 'high']) {
  const { ctx, page } = await open(b, { quality: q });
  console.log(q, JSON.stringify(await page.evaluate(() => window.__kz.debug().tier)));
  await sleep(2000); await shot(page, `${D}/quality-${q}-ui.jpg`);
  await hideUI(page);
  await page.evaluate(() => window.__kz.view({ show_vehicle: false }));
  for (const [n, p, t] of [['q3', [10.6, 3.2, -12], [0.65, 1.7, 0]], ['axles', [-1.1, 1.0, -5.6], [-1.5, 0.8, 0]], ['rear', [-11.6, 2.6, -6.5], [-5.7, 2.2, -0.6]]]) {
    await page.evaluate(([pp, tt]) => window.__kz.look(pp, tt), [p, t]); await sleep(1500); await canvasShot(page, `${D}/quality-${q}-${n}.jpg`);
  }
  await ctx.close();
}
{
  const { ctx, page } = await open(b, { w: 844, h: 390, touch: true });
  await sleep(2500); await shot(page, `${D}/landscape-step0.jpg`);
  console.log('landscape frame', JSON.stringify(await page.evaluate(() => window.__kz.frame())));
  await page.evaluate(() => window.__kz.step(1)); await sleep(2500); await shot(page, `${D}/landscape-step1.jpg`);
  await page.evaluate(() => window.__kz.set({ rear_unit: 'beet_reloader' })); await sleep(2500); await shot(page, `${D}/landscape-step1-reloader.jpg`);
  console.log('landscape frame2', JSON.stringify(await page.evaluate(() => window.__kz.frame())));
  await ctx.close();
}
await b.close();
