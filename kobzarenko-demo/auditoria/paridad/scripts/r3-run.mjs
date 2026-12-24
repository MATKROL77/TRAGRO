// Usage: node r2-run.mjs <site> <vp> <actions.json | inline-json> [urlExtra]
import fs from 'node:fs';
import { launch, ctx, guard, SITES, shot, dump, text, sleep, OUT } from './r3-lib.mjs';
const [site, vp, src, urlExtra] = process.argv.slice(2);
const actions = JSON.parse(fs.existsSync(src) ? fs.readFileSync(src, 'utf8') : src);
const b = await launch();
const extra = { permissions: ['clipboard-read', 'clipboard-write'] };
if (process.env.REDUCED) extra.reducedMotion = 'reduce';
const c = await ctx(b, vp, extra);
if (process.env.LS) { const ls = JSON.parse(process.env.LS); await c.addInitScript((kv) => { try { for (const [k, v] of Object.entries(kv)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); } catch {} }, ls); }
const p = await c.newPage();
await guard(p, site);
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)); });
const reqs = []; p.on('request', (r) => { if (r.method() !== 'GET') reqs.push(r.method() + ' ' + r.url()); });
p.on('dialog', (d) => { console.log('DIALOG', d.type(), d.message()); d.dismiss().catch(() => {}); });
p.on('download', async (d) => { const f = `${OUT}/r3-${site}-descarga-${d.suggestedFilename()}`; console.log('DOWNLOAD', d.suggestedFilename(), '->', f); await d.saveAs(f).catch((e) => console.log('saveAs fail', e.message)); });
c.on('page', (np) => console.log('NEWPAGE', np.url()));
let url = SITES[site]; if (urlExtra) url += (url.includes('?') ? '&' : '?') + urlExtra;
const t0 = Date.now();
const pre = process.env.LOADSHOTS ? process.env.LOADSHOTS.split(',').map(Number) : [];
const nav = p.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 });
for (const ms of pre) { const w = ms - (Date.now() - t0); if (w > 0) await sleep(w); try { await shot(p, `r3-${site}-${vp}-load-${ms}`); console.log('LOADSHOT', ms, 'at', Date.now() - t0); } catch (e) { console.log('loadshot fail', ms, String(e.message).split('\n')[0]); } }
await nav;
async function ready() {
  for (let i = 0; i < 200; i++) {
    const s = await p.evaluate(() => ({ scene: document.documentElement.dataset.scene, canvas: !!document.querySelector('canvas'), loading: /Preparando tu equipo|Preparing|Cargando/.test(document.body.innerText) })).catch(() => ({}));
    if (s.scene === 'ready' || s.scene === 'fallback') return s.scene;
    if ((site === 'semi' || site === 'pier') && s.canvas && !s.loading && i > 3) return 'semi-canvas';
    await sleep(500);
  }
  return 'timeout';
}
console.log('ready', await ready(), 'ms', Date.now() - t0); await sleep(3000);
const loc = (s) => s.startsWith('text=') ? p.getByText(s.slice(5), { exact: true }).first() : s.startsWith('role=') ? p.getByRole(s.slice(5).split('|')[0], { name: s.slice(5).split('|')[1], exact: s.endsWith('|x') }).first() : p.locator(s).first();
for (const a of actions) {
  const [k, x, y] = a;
  try {
    if (k === 'click') { await loc(x).click({ timeout: 15000, ...(y || {}) }); await sleep(1200); }
    else if (k === 'tap') { await loc(x).tap({ timeout: 15000 }); await sleep(1200); }
    else if (k === 'hover') { await loc(x).hover({ timeout: 15000 }); await sleep(800); }
    else if (k === 'shot') { await shot(p, `r3-${site}-${vp}-${x}`, y || {}); console.log('SHOT', x); }
    else if (k === 'dump') { console.log('CONTROLS[' + (x || '') + ']\n' + (await dump(p)).map((o) => JSON.stringify(o)).join('\n')); }
    else if (k === 'text') { console.log('TEXT[' + x + ']\n' + (await text(p, x)).slice(0, y || 3000)); }
    else if (k === 'wait') { await sleep(x); }
    else if (k === 'ready') { console.log('ready', await ready()); await sleep(2000); }
    else if (k === 'key') { await p.keyboard.press(x); await sleep(y || 1000); }
    else if (k === 'type') { await p.keyboard.type(x); await sleep(300); }
    else if (k === 'fill') { await loc(x).fill(y); await sleep(300); }
    else if (k === 'eval') { console.log('EVAL', x.slice(0, 70), '=>', JSON.stringify(await p.evaluate(x))); }
    else if (k === 'mouse') { await p.mouse.click(x, y); await sleep(1000); }
    else if (k === 'touch') { await p.touchscreen.tap(x, y); await sleep(1000); }
    else if (k === 'drag') { const [x1, y1, x2, y2] = x; await p.mouse.move(x1, y1); await p.mouse.down(); await p.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 5 }); await p.mouse.move(x2, y2, { steps: 5 }); await p.mouse.up(); await sleep(1500); }
    else if (k === 'wheel') { await p.mouse.move(x[0], x[1]); await p.mouse.wheel(0, y); await sleep(1500); }
    else if (k === 'viewport') { await p.setViewportSize({ width: x, height: y }); await sleep(1500); }
    else if (k === 'reload') { await p.reload({ waitUntil: 'domcontentloaded' }); console.log('ready', await ready()); await sleep(3000); }
    else if (k === 'url') { console.log('URL', p.url()); }
    else if (k === 'env') { process.env[x] = y; console.log('ENV', x, y); }
    else if (k === 'poll') { // ["poll", "js expr", {n, every, shotPrefix}]
      const o = y || {}; for (let i = 0; i < (o.n || 10); i++) { console.log('POLL', i, Date.now() - t0, JSON.stringify(await p.evaluate(x))); if (o.shot) await shot(p, `r3-${site}-${vp}-${o.shot}-${i}`); await sleep(o.every || 1000); } }
    else if (k === 'until') { // ["until","js bool expr", maxMs]
      const t1 = Date.now(); let ok = false; while (Date.now() - t1 < (y || 60000)) { if (await p.evaluate(x)) { ok = true; break; } await sleep(300); } console.log('UNTIL', x.slice(0, 50), ok, Date.now() - t1); }
  } catch (e) { console.log('FAIL', JSON.stringify(a).slice(0, 120), String(e.message).split('\n')[0]); }
}
console.log('NONGET', reqs); console.log('ERRS', errs.slice(0, 15));
await b.close();
