// Usage: node r4-arrival.mjs <vp> <rear_unit> <tag>
// Reads canvas frames at given sequence times (read-only recorder), sequence started with a real click.
import fs from 'node:fs';
import { launch, ctx, guard, SITES, sleep, OUT } from './r4-lib.mjs';
const [vp, unit, tag] = process.argv.slice(2);
const b = await launch();
const c = await ctx(b, vp);
const p = await c.newPage();
await guard(p, 'kz');
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(SITES.kz, { waitUntil: 'domcontentloaded', timeout: 180000 });
for (let i = 0; i < 200; i++) { if (await p.evaluate(() => document.documentElement.dataset.scene === 'ready').catch(() => false)) break; await sleep(500); }
await sleep(3000);
await p.evaluate((u) => { window.__kz.set({ rear_unit: u }); }, unit);
await sleep(4000);
const before = await p.evaluate(() => ({ pre: __kz.frame().preset, p: __kz.pose().map((v) => Math.round(v * 10) / 10) }));
console.log('BEFORE', JSON.stringify(before));
const T = () => p.evaluate(() => ({ t: Math.round(__kz.action.time * 100) / 100, ph: __kz.action.phase, p: __kz.pose().map((v) => Math.round(v * 10) / 10) }));
const bb = await p.locator('#action-btn').boundingBox();
if (vp === 'd' || vp === 'w') await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); else await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
for (let i = 1; i <= 4; i++) {
  const a = await T();
  const path = `${OUT}/r4-kz-${vp}-16e-${tag}-${i}.jpg`;
  await p.screenshot({ path, type: 'jpeg', quality: 82 });
  const z = await T();
  console.log('SHOT', i, 'between t=', a.t, a.ph, JSON.stringify(a.p), 'and t=', z.t, z.ph, JSON.stringify(z.p), path);
}
await p.keyboard.press('Escape'); await sleep(3000);
const after = await p.evaluate(() => ({ s: __kz.action.state, pre: __kz.frame().preset, p: __kz.pose().map((v) => Math.round(v * 10) / 10) }));
console.log('AFTER', JSON.stringify(after));
console.log('ERRS', JSON.stringify(errs));
await b.close();
