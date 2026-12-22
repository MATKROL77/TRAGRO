import { launch, ctx, guard, SITES, shot, dump, text, sleep } from './lib.mjs';
const site = process.argv[2]; const vp = process.argv[3] || 'd';
const b = await launch();
const c = await ctx(b, vp);
const p = await c.newPage();
await guard(p, site);
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)); });
const t0 = Date.now();
await p.goto(SITES[site], { waitUntil: 'domcontentloaded', timeout: 120000 });
console.log('domcontentloaded ms', Date.now() - t0);
// loading captures
for (const ms of [300, 1500, 4000]) { await sleep(ms === 300 ? 300 : ms - (Date.now() - t0) > 0 ? ms - (Date.now() - t0) : 0); await shot(p, `${site}-${vp}-load-${ms}`); console.log('load shot', ms, 'at', Date.now() - t0, 'scene=', await p.evaluate(() => document.documentElement.dataset.scene)); }
let ready = null;
for (let i = 0; i < 150; i++) {
  const s = await p.evaluate(() => ({ scene: document.documentElement.dataset.scene, ds: { ...document.documentElement.dataset }, canvas: !!document.querySelector('canvas') }));
  if (i % 10 === 0) console.log('t', Date.now() - t0, JSON.stringify(s));
  if (s.scene === 'ready') { ready = Date.now() - t0; break; }
  if (site === 'semi' && s.canvas && i > 25) { ready = Date.now() - t0; break; }
  await sleep(1000);
}
console.log('ready ms', ready);
await sleep(4000);
await shot(p, `${site}-${vp}-01-inicio`);
console.log('TITLE', await p.title());
console.log('TEXT\n' + (await text(p)).slice(0, 5000));
console.log('CONTROLS\n' + (await dump(p)).map((o) => JSON.stringify(o)).join('\n'));
console.log('ERRS', errs.slice(0, 20));
await b.close();
