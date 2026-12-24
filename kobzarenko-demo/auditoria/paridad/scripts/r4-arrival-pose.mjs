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
await p.evaluate(() => {
  window.__r4 = [];
  const loop = () => {
    try { window.__r4.push([Math.round(__kz.action.time * 100) / 100, __kz.action.phase, __kz.action.state, ...__kz.pose().map((v) => Math.round(v * 10) / 10)]); } catch (e) {}
    if (window.__r4.length < 400) requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});
await p.locator('#action-btn').click({ timeout: 15000, noWaitAfter: true });
for (let i = 0; i < 40; i++) { if (await p.evaluate(() => __kz.action.time) > 4.2) break; await sleep(300); }
const rec = await p.evaluate(() => window.__r4);
let last = '';
for (const r of rec) { const k = r.slice(3).join(','); if (r[2] === 'playing' || k !== last) console.log('POSE', JSON.stringify(r)); last = k; }
await p.keyboard.press('Escape'); await sleep(3000);
const after = await p.evaluate(() => ({ s: __kz.action.state, pre: __kz.frame().preset, p: __kz.pose().map((v) => Math.round(v * 10) / 10) }));
console.log('AFTER', JSON.stringify(after));
console.log('ERRS', JSON.stringify(errs));
await b.close();
