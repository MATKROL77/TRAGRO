// Segunda pasada: reproducciones y controles finos. Caja negra.
import { launch, ctx, guard, SITES, shot, sleep } from './lib.mjs';
const b = await launch();
const log = (k, v) => console.log(k + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));
const ready = async (p) => { for (let i = 0; i < 150; i++) { const s = await p.evaluate(() => document.documentElement.dataset.scene); if (s === 'ready' || s === 'fallback') return s; await sleep(1000); } return 'timeout'; };
const only = process.argv[2] || 'all';
const run = async (name, fn) => { if (only !== 'all' && only !== name) return; try { await fn(); } catch (e) { log('FAIL ' + name, String(e.message).split('\n')[0]); } };
const open = async (site, vp = 'd', extra = {}) => { const c = await ctx(b, vp, extra); const p = await c.newPage(); await guard(p, site); await p.goto(SITES[site], { waitUntil: 'domcontentloaded' }); await ready(p); await sleep(2500); return { c, p }; };

await run('offline', async () => {
  for (const site of ['kz', 'fibo']) {
    const { c, p } = await open(site); await sleep(12000);
    const sw = await p.evaluate(async () => { const ks = await caches.keys(); const out = {}; for (const k of ks) out[k] = (await (await caches.open(k)).keys()).map((r) => r.url.replace(/^https:\/\/[^/]+/, '')); return out; });
    log('SW cache ' + site, Object.fromEntries(Object.entries(sw).map(([k, v]) => [k, v.length + ' entradas: ' + v.filter((u) => /tex|env|webp|jpg|ktx|hdr|glb/.test(u)).join(' ')])));
    await c.setOffline(true); const failed = []; p.on('requestfailed', (r) => failed.push(r.url().replace(/^https:\/\/[^/]+/, '')));
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 30000 }).catch((e) => log('OFFLINE reload ' + site, e.message.split('\n')[0])); const s = await ready(p); await sleep(4000);
    log('OFFLINE ' + site, { scene: s, failed: failed.slice(0, 10) }); await shot(p, `${site}-d-27b-sin-red`); await c.close();
  }
});

await run('toast', async () => {
  const { c, p } = await open('kz');
  await p.locator('#step-next').click(); await sleep(2500);
  await p.locator('label[for="opt-rear_unit-reloading_auger"]').click(); const t0 = Date.now(); const seen = [];
  for (let i = 0; i < 14; i++) { await sleep(1000); seen.push(await p.evaluate(() => { const t = document.querySelector('#toast'); if (!t) return 'none'; const cs = getComputedStyle(t); const r = t.getBoundingClientRect(); return (t.innerText || '').slice(0, 20) + '|op' + cs.opacity + '|vis:' + cs.visibility + '|' + Math.round(r.x) + ',' + Math.round(r.y) + ',' + Math.round(r.width) + 'x' + Math.round(r.height) + '|hidden:' + t.hidden; })); }
  log('TOAST timeline (1 s)', seen); await shot(p, 'kz-d-07e-toast-14s');
  log('TOAST vs barra', await p.evaluate(() => { const r = (s) => { const e = document.querySelector(s); const q = e.getBoundingClientRect(); return [Math.round(q.x), Math.round(q.y), Math.round(q.right), Math.round(q.bottom)]; }; return { toast: r('#toast'), tools: r('#view-tools') }; }));
  await c.close();
});

await run('zoom', async () => {
  for (const site of ['kz', 'fibo']) {
    const { c, p } = await open(site); const hook = site === 'kz' ? '__kz' : '__fibo';
    await p.mouse.move(620, 520); for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, 800); await sleep(150); } await sleep(2500);
    log('ZOOM out ' + site, await p.evaluate((h) => JSON.stringify(window[h].pose()), hook)); await shot(p, `${site}-d-21b-zoom-out`);
    for (let i = 0; i < 30; i++) { await p.mouse.wheel(0, -800); await sleep(120); } await sleep(2500);
    log('ZOOM in ' + site, await p.evaluate((h) => JSON.stringify(window[h].pose()), hook)); await shot(p, `${site}-d-21b-zoom-in`);
    await p.mouse.move(620, 420); await p.mouse.down(); await p.mouse.move(620, 120, { steps: 12 }); await p.mouse.up(); await sleep(2000);
    log('ORBIT abajo ' + site, await p.evaluate((h) => JSON.stringify(window[h].pose()), hook)); await shot(p, `${site}-d-21b-orbita-baja`);
    await c.close();
  }
});

await run('misc', async () => {
  const { c, p } = await open('kz');
  // Rotación automática
  await p.locator('#more-btn').click(); await sleep(800); await p.getByText('Rotate automatically').click(); await sleep(500); await p.keyboard.press('Escape');
  const a = await p.evaluate(() => JSON.stringify(window.__kz.pose())); await sleep(4000); const a2 = await p.evaluate(() => JSON.stringify(window.__kz.pose()));
  log('ROTATE auto', { a, a2 }); await p.locator('#more-btn').click(); await sleep(600); await p.getByText('Rotate automatically').click(); await sleep(400); await p.keyboard.press('Escape'); await sleep(800);
  // Acción interrumpida por cambio de paso y de opción
  await p.locator('#action-btn').click(); await sleep(5000); const s1 = await p.evaluate(() => window.__kz.action.state);
  await p.locator('#step-next').click(); await sleep(2500); const s2 = await p.evaluate(() => ({ st: window.__kz.action.state, btn: document.querySelector('#action-btn').innerText }));
  await p.locator('#action-btn').click(); await sleep(5000); await p.locator('label[for="opt-rear_unit-manure_spreader"]').click(); await sleep(2500);
  const s3 = await p.evaluate(() => ({ st: window.__kz.action.state, btn: document.querySelector('#action-btn').innerText, frame: JSON.stringify(window.__kz.frame()) }));
  log('ACTION interrumpida', { s1, pasoCambia: s2, opcionCambia: s3 }); await shot(p, 'kz-d-16g-interrumpida');
  // Modales: Enter abre, foco entra, Escape cierra, foco vuelve
  await p.locator('#summary-button').focus(); await p.keyboard.press('Enter'); await sleep(1200);
  const m1 = await p.evaluate(() => ({ open: !!document.querySelector('dialog[open]'), focusIn: !!document.activeElement.closest('dialog[open]'), el: document.activeElement.tagName + ':' + (document.activeElement.innerText || document.activeElement.getAttribute('aria-label') || '').slice(0, 20) }));
  await p.keyboard.press('Escape'); await sleep(900); const m2 = await p.evaluate(() => ({ open: !!document.querySelector('dialog[open]'), back: document.activeElement.id }));
  log('MODAL teclado', { m1, m2 });
  // Contraste puntual
  log('CONTRASTE', await p.evaluate(() => { const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }; const bg = (e) => { while (e) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; e = e.parentElement; } return 'rgb(255,255,255)'; }; const pick = (sel, n = 1) => [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().width > 0).slice(0, n); const items = [['.step-desc, [class*=step] p', 1], ['label[for^="opt-"] small, label[for^="opt-"] p, label[for^="opt-"] span', 6], ['#step-prev', 1], ['.chip, [class*=chip]', 3], ['#price-total', 1], ['#quote-button', 1], ['#step-next', 1], ['[class*=eyebrow], [class*=kicker]', 2], ['footer, [class*=foot] p, [class*=note]', 2]]; const out = []; for (const [sel, n] of items) for (const e of pick(sel, n)) { const cs = getComputedStyle(e); const f = cs.color, b = bg(e); const L1 = lum(f), L2 = lum(b); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); out.push((e.innerText || '').slice(0, 22).replace(/\n/g, ' ') + ' | ' + f + ' / ' + b + ' | ' + ratio.toFixed(2) + ' | ' + cs.fontSize); } return out; }));
  await c.close();
  // Éxito del pedido (2.ª vez, interceptado)
  const o = await open('kz'); const q = o.p; const posts = []; q.on('request', (r) => { if (r.method() === 'POST') posts.push(r.url().replace(/^https:\/\/[^/]+/, '')); });
  await q.locator('#quote-button').click(); await sleep(1200);
  await q.fill('dialog[open] input[name=name]', 'Audit Tester'); await q.fill('dialog[open] input[name=company]', 'AUDIT TEST'); await q.fill('dialog[open] input[name=email]', 'audit@example.com'); await q.fill('dialog[open] input[name=country]', 'Argentina');
  await q.locator('dialog[open] input[name=consent]').click(); await q.getByRole('button', { name: 'Send order' }).dblclick(); await sleep(2500);
  log('PEDIDO éxito (interceptado)', await q.evaluate(() => ({ status: [...document.querySelectorAll('dialog[open] [role=status], dialog[open] [role=alert]')].map((e) => e.innerText).filter(Boolean), camposVisibles: [...document.querySelectorAll('dialog[open] input:not([type=hidden])')].filter((e) => e.getBoundingClientRect().width > 0 && e.name !== 'website').map((e) => e.name + '=' + (e.type === 'checkbox' ? e.checked : e.value)), botones: [...document.querySelectorAll('dialog[open] button')].map((x) => (x.innerText || x.getAttribute('aria-label')) + (x.disabled ? ' (disabled)' : '')) })));
  log('PEDIDO posts', posts); await shot(q, 'kz-d-09f-pedido-exito-2'); await o.c.close();
});
await b.close();
