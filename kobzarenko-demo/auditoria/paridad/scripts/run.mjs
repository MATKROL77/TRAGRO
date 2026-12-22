// Usage: node run.mjs <site> <vp> <actions.json | inline-json>
// actions: [["click","css or text=..."],["shot","name"],["dump"],["text","sel"],["wait",ms],["key","?"],["eval","js"],["hover","sel"],["tap","sel"]]
import fs from 'node:fs';
import { launch, ctx, guard, SITES, shot, dump, text, sleep } from './lib.mjs';
const [site, vp, src, urlExtra] = process.argv.slice(2);
const actions = JSON.parse(fs.existsSync(src) ? fs.readFileSync(src, 'utf8') : src);
const b = await launch();
const c = await ctx(b, vp, { permissions: ['clipboard-read', 'clipboard-write'] });
const p = await c.newPage();
await guard(p, site);
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)); });
const reqs = []; p.on('request', (r) => { if (r.method() !== 'GET') reqs.push(r.method() + ' ' + r.url()); });
p.on('dialog', (d) => { console.log('DIALOG', d.type(), d.message()); d.dismiss().catch(() => {}); });
p.on('download', (d) => console.log('DOWNLOAD', d.suggestedFilename()));
let url = SITES[site]; if (urlExtra) url += (url.includes('?') ? '&' : '?') + urlExtra;
const t0 = Date.now();
await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
async function ready() {
  for (let i = 0; i < 150; i++) {
    const s = await p.evaluate(() => ({ scene: document.documentElement.dataset.scene, canvas: !!document.querySelector('canvas'), loading: /Preparando tu equipo|Preparing/.test(document.body.innerText) }));
    if (s.scene === 'ready' || s.scene === 'fallback') return;
    if (site === 'semi' && s.canvas && !s.loading && i > 3) return;
    await sleep(1000);
  }
}
await ready(); console.log('ready ms', Date.now() - t0); await sleep(3000);
const loc = (s) => s.startsWith('text=') ? p.getByText(s.slice(5), { exact: true }).first() : s.startsWith('role=') ? p.getByRole(s.slice(5).split('|')[0], { name: s.slice(5).split('|')[1], exact: s.endsWith('|x') ? true : false }).first() : p.locator(s).first();
for (const a of actions) {
  const [k, x, y] = a;
  try {
    if (k === 'click') { await loc(x).click({ timeout: 15000, ...(y || {}) }); await sleep(1200); }
    else if (k === 'tap') { await loc(x).tap({ timeout: 15000 }); await sleep(1200); }
    else if (k === 'hover') { await loc(x).hover({ timeout: 15000 }); await sleep(800); }
    else if (k === 'shot') { await shot(p, `${site}-${vp}-${x}`, y || {}); console.log('SHOT', x); }
    else if (k === 'dump') { console.log('CONTROLS[' + (x || '') + ']\n' + (await dump(p)).map((o) => JSON.stringify(o)).join('\n')); }
    else if (k === 'text') { console.log('TEXT[' + x + ']\n' + (await text(p, x)).slice(0, y || 3000)); }
    else if (k === 'wait') { await sleep(x); }
    else if (k === 'ready') { await ready(); await sleep(2000); }
    else if (k === 'key') { await p.keyboard.press(x); await sleep(1000); }
    else if (k === 'type') { await p.keyboard.type(x); await sleep(300); }
    else if (k === 'fill') { await loc(x).fill(y); await sleep(300); }
    else if (k === 'eval') { console.log('EVAL', x.slice(0, 60), '=>', JSON.stringify(await p.evaluate(x))); }
    else if (k === 'mouse') { await p.mouse.click(x, y); await sleep(1000); }
    else if (k === 'drag') { const [x1, y1, x2, y2] = x; await p.mouse.move(x1, y1); await p.mouse.down(); await p.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 5 }); await p.mouse.move(x2, y2, { steps: 5 }); await p.mouse.up(); await sleep(1500); }
    else if (k === 'wheel') { await p.mouse.move(x[0], x[1]); await p.mouse.wheel(0, y); await sleep(1500); }
    else if (k === 'viewport') { await p.setViewportSize({ width: x, height: y }); await sleep(1500); }
    else if (k === 'reload') { await p.reload({ waitUntil: 'domcontentloaded' }); await ready(); await sleep(3000); }
    else if (k === 'url') { console.log('URL', p.url()); }
  } catch (e) { console.log('FAIL', JSON.stringify(a), String(e.message).split('\n')[0]); }
}
console.log('NONGET', reqs); console.log('ERRS', errs.slice(0, 15));
await b.close();
