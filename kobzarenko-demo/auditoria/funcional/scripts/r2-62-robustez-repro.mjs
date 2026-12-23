// Ronda 2 · Robustez, segunda pasada de lo que el guion anterior no cerró: script principal 404, sin JavaScript, recarga sin conexión, pedido sin WebGL.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { launch, newPage, open, BASE, CAP, RES, urlFor, sleep, Tally, price } from './r2-lib.mjs';
const P = (o) => { const r = price(o); return typeof r === 'number' ? r : r.total; };
import { settle } from './r2-verify.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const t = new Tally('62-robustez-repro');
const data = {};
const save = () => fs.writeFileSync(path.join(RES, '62-robustez-repro-datos.json'), JSON.stringify(data, null, 1));
let browser = await launch();
for (const pass of [1, 2]) {
  const W = `[p${pass}]`;
  // 1. script principal 404
  try {
    const { ctx, page } = await newPage(browser, { viewport: { width: 1366, height: 800 } });
    await page.route(/\/assets\/index-[^/]+\.js/, (r) => r.fulfill({ status: 404, contentType: 'text/plain', body: 'Not found' }));
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    const seq = [];
    for (const s of [3, 10, 25, 45]) { await sleep((s - (seq.length ? [3, 10, 25, 45][seq.length - 1] : 0)) * 1000); seq.push({ s, r: await page.evaluate(() => { const bf = document.querySelector('#boot-fail'); const vis = (e) => { if (!e) return false; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; }; return { bootFail: bf ? { vis: vis(bf), text: bf.innerText.trim().slice(0, 200), hidden: bf.hidden } : null, loading: /Loading 3D view/.test(document.body.innerText), scene: document.documentElement.dataset.scene || null, body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 260) }; }) }); }
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'repro-404-script-principal.png') });
    data[`main404_p${pass}`] = seq;
    const last = seq[seq.length - 1].r;
    t.ok(last.bootFail && last.bootFail.vis && last.bootFail.text.length > 10, `${W} F-035: con el script principal en 404, a los 45 s hay un mensaje visible (no queda «Loading 3D view…»)`, last);
    await ctx.close();
  } catch (e) { t.ok(false, `${W} main404 excepción`, String(e).slice(0, 300)); }
  save();
  // 2. sin JavaScript
  try {
    const c2 = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1366, height: 800 } });
    const p2 = await c2.newPage(); await p2.goto(BASE, { waitUntil: 'load' }); await sleep(1500);
    const txt = await p2.locator('body').innerText(); const ns = await p2.locator('noscript').allInnerTexts().catch(() => []);
    if (pass === 1) await p2.screenshot({ path: path.join(CAP, 'repro-sin-js.png') });
    data[`sinjs_p${pass}`] = { txt: txt.replace(/\s+/g, ' ').slice(0, 500), ns };
    t.ok(/javascript/i.test(txt), `${W} F-035: sin JavaScript la página lo dice`, txt.replace(/\s+/g, ' ').slice(0, 300));
    await c2.close();
  } catch (e) { t.ok(false, `${W} sin JS excepción`, String(e).slice(0, 300)); }
  save();
  // 3. recarga sin conexión
  try {
    const { ctx, page, log } = await newPage(browser, { viewport: { width: 1366, height: 800 } });
    await open(page, urlFor({ model: 'TZP-27', rear_unit: 'manure_spreader', extensions: true })); await settle(page, 800);
    const sw = await page.evaluate(async () => { if (!('serviceWorker' in navigator)) return null; const r = await Promise.race([navigator.serviceWorker.ready.then((r) => ({ scope: r.scope, active: !!r.active })), new Promise((res) => setTimeout(() => res('timeout'), 15000))]); const keys = await caches.keys(); let n = 0; for (const k of keys) n += (await (await caches.open(k)).keys()).length; return { r, keys, n, controlled: !!navigator.serviceWorker.controller }; });
    await sleep(3000);
    await ctx.setOffline(true);
    let loaded = true; await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => { loaded = false; });
    let st = null;
    if (loaded) { await page.waitForFunction(() => ['ready', 'fallback'].includes(document.documentElement.dataset.scene), null, { timeout: 90000 }).catch(() => {}); st = await page.evaluate(() => ({ scene: document.documentElement.dataset.scene || null, kz: !!window.__kz, total: window.__kz ? window.__kz.total : null, sel: window.__kz ? window.__kz.selection.model : null, price: document.querySelector('#price-total')?.textContent.trim(), body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200), online: navigator.onLine, toasts: [...document.querySelectorAll('#toast .toast-item')].map((e) => e.innerText.trim()) })).catch((e) => ({ err: String(e) })); }
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'repro-recarga-sin-conexion.png') }).catch(() => {});
    data[`offline_p${pass}`] = { sw, loaded, st };
    t.note(`${W} recarga sin conexión`, { sw, loaded, st });
    t.ok(loaded && st && st.kz && st.total === P({ model: 'TZP-27', rear_unit: 'manure_spreader', extensions: true }), `${W} sin conexión, al recargar la app abre desde la copia guardada con la misma configuración y precio`, st);
    if (loaded && st && st.kz) {
      // pedido sin conexión: no sale nada; debe decir que no hay conexión
      await page.click('#quote-button').catch(async () => { await page.locator('button', { hasText: /^Order$/ }).first().click(); }); await sleep(600);
      for (const [k, v] of [['#q-name', 'Audit Test'], ['#q-company', 'AUDIT TEST'], ['#q-email', 'audit@example.com'], ['#q-country', 'Argentina']]) await page.fill(k, v);
      await page.click('label[for="q-consent"]'); await page.click('dialog.quote button[type=submit]'); await sleep(3000);
      const msg = await page.evaluate(() => { const d = document.querySelector('dialog.quote'); const e = d.querySelector('[role=alert], .quote-status, .form-status, [aria-live]'); return { status: e ? e.innerText.trim() : null, name: document.querySelector('#q-name').value, done: !!d.querySelector('.quote-done') && d.querySelector('.quote-done').getBoundingClientRect().height > 0 }; });
      data[`offlineOrder_p${pass}`] = msg;
      t.ok(/no connection|offline|network/i.test(msg.status || '') && msg.name === 'Audit Test' && !msg.done, `${W} pedido sin conexión: mensaje propio y datos conservados`, msg);
    }
    await ctx.setOffline(false); await ctx.close();
  } catch (e) { t.ok(false, `${W} offline excepción`, String(e).slice(0, 300)); }
  save(); t.save();
}
await browser.close();
// 4. pedido sin WebGL (navegador aparte, de a uno)
browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu'] });
for (const pass of [1, 2]) {
  const W = `[sin WebGL p${pass}]`;
  try {
    const ctx = await browser.newContext({ viewport: pass === 1 ? { width: 1366, height: 800 } : { width: 390, height: 844 }, isMobile: pass === 2, hasTouch: pass === 2 });
    await ctx.route('**/api/quote', (r) => r.request().method() === 'POST' ? r.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true,"id":"TEST-SINWEBGL"}' }) : r.continue());
    const page = await ctx.newPage(); let payload = null; page.on('request', (rq) => { if (/api\/quote/.test(rq.url()) && rq.method() === 'POST') payload = rq.postData(); });
    await page.goto(BASE + '&model=TZP-35&rear_unit=reloading_auger&extensions=1', { waitUntil: 'load' });
    await page.waitForFunction(() => ['ready', 'fallback'].includes(document.documentElement.dataset.scene), null, { timeout: 60000 });
    const st = await page.evaluate(() => { const ph = [...document.querySelectorAll('#viewer *')].filter((e) => /cannot display the 3D view/.test(e.textContent) && e.children.length === 0)[0]; const live = ph ? ph.closest('[role=status],[role=alert],[aria-live]') : null; return { scene: document.documentElement.dataset.scene, total: window.__kz.total, msg: ph ? ph.textContent.trim() : null, liveRole: live ? (live.getAttribute('role') || live.getAttribute('aria-live')) : null, progressbars: [...document.querySelectorAll('#viewer [role=progressbar]')].filter((e) => { const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden' && !e.closest('[hidden]') && !e.closest('[aria-hidden=true]'); }).length }; });
    data[`nogl_p${pass}`] = st;
    t.ok(st.scene === 'fallback' && /cannot display/.test(st.msg || ''), `${W} sin WebGL: cartel claro`, st);
    t.ok(!!st.liveRole, `${W} F-038: el cartel está en una región que se anuncia`, st);
    t.ok(st.progressbars === 0, `${W} F-038: no queda una barra de progreso expuesta`, st);
    t.ok(st.total === P({ model: 'TZP-35', rear_unit: 'reloading_auger', extensions: true }), `${W} sin WebGL: precio correcto (${st.total})`, st.total);
    const ob = page.locator('#quote-button:visible, #bar-primary:visible, button:visible', { hasText: /^Order$/ }).first();
    if (pass === 2) { for (let i = 0; i < 4; i++) { const nx = page.locator('#bar-primary:visible, .mbar button:visible', { hasText: /^Next$/ }).first(); if (await nx.count()) { await nx.tap(); await sleep(400); } } }
    await (pass === 2 ? ob.tap() : ob.click()); await sleep(600);
    for (const [k, v] of [['#q-name', 'Audit Test'], ['#q-company', 'AUDIT TEST'], ['#q-email', 'audit@example.com'], ['#q-country', 'Argentina']]) await page.fill(k, v);
    await page.locator('label[for="q-consent"]').click(); await page.locator('dialog.quote button[type=submit]').click(); await sleep(2000);
    const done = await page.evaluate(() => ({ ref: document.querySelector('#quote-ref')?.textContent.trim(), vis: !!document.querySelector('.quote-done') && document.querySelector('.quote-done').getBoundingClientRect().height > 0 }));
    const pl = payload ? JSON.parse(payload) : null;
    t.ok(done.vis && done.ref === 'TEST-SINWEBGL' && pl && pl.clientTotal === st.total, `${W} sin WebGL: el pedido (interceptado) sale con la configuración y el total`, { done, total: pl && pl.clientTotal, cfg: pl && pl.config });
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'repro-sin-webgl-pedido.png') });
    await ctx.close();
  } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 400)); }
  save(); t.save();
}
await browser.close();
