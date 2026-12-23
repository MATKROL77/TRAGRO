// Lista de control del manual (secciones 2-4) sobre la demo de Kobzarenko. Caja negra.
import { launch, ctx, guard, SITES, shot, sleep, OUT } from './r2-lib.mjs';
const b = await launch();
const base = SITES.kz;
const ready = async (p) => { for (let i = 0; i < 150; i++) { const s = await p.evaluate(() => document.documentElement.dataset.scene); if (s === 'ready' || s === 'fallback' || s === 'gpu-fatal') return s; await sleep(1000); } return 'timeout'; };
const log = (k, v) => console.log(k + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));
const only = process.argv[2] || 'all';
const run = async (name, fn) => { if (only !== 'all' && only !== name) return; try { await fn(); } catch (e) { log('FAIL ' + name, String(e.message).split('\n')[0]); } };

await run('widths', async () => {
  for (const w of [320, 360, 412]) {
    const c = await b.newContext({ viewport: { width: w, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const p = await c.newPage(); await guard(p, 'kz'); await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready(p); await sleep(2500);
    const m = await p.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return [Math.round(q.x), Math.round(q.y), Math.round(q.right), Math.round(q.bottom)]; }; const over = [...document.querySelectorAll('body *')].filter((e) => { const q = e.getBoundingClientRect(); return q.width > 0 && q.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('[hidden]'); }).slice(0, 5).map((e) => e.tagName + '#' + e.id + '.' + String(e.className).slice(0, 30)); const steps = [...document.querySelectorAll('[data-step]')].map((e) => { const q = e.getBoundingClientRect(); return [Math.round(q.x), Math.round(q.right), Math.round(q.height)]; }); return { sw: document.documentElement.scrollWidth, iw: innerWidth, tools: r('#view-tools'), bar: r('#bar-primary'), total: r('#bar-total'), fab: r('#compare-fab'), action: r('#action-btn'), over, steps }; });
    log('WIDTH ' + w, m); await shot(p, `r2c-kz-w${w}-inicio`);
    if (w === 320) { await p.locator('#bar-primary').tap(); await sleep(2500); await shot(p, 'r2c-kz-w320-paso2'); await p.evaluate(() => window.scrollTo(0, 500)); await sleep(800); await shot(p, 'r2c-kz-w320-paso2-scroll'); }
    await c.close();
  }
});

await run('share', async () => {
  const c = await ctx(b, 'd', { permissions: ['clipboard-read', 'clipboard-write'] }); const p = await c.newPage(); await guard(p, 'kz');
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready(p); await sleep(2000);
  await p.locator('label[for="opt-model-TZP-27"]').click(); await sleep(800);
  await p.locator('#step-next').click(); await sleep(1500); await p.locator('label[for="opt-rear_unit-manure_spreader_discs"]').click(); await sleep(800);
  await p.locator('#step-next').click(); await sleep(1500); await p.locator('label[for="opt-extensions"]').click(); await sleep(500); await p.locator('label[for="opt-cover-platform"]').click(); await sleep(800);
  const st = await p.evaluate(() => ({ s: window.__kz.state(), sel: window.__kz.selection }));
  await p.locator('#share-button').click(); await sleep(1000);
  const link = await p.evaluate(() => document.querySelector('dialog[open] input')?.value);
  await p.getByRole('button', { name: 'Copy link' }).click(); await sleep(800);
  const fb = await p.evaluate(async () => ({ btn: [...document.querySelectorAll('dialog[open] button')].map((x) => x.innerText), toast: document.querySelector('.toast-item')?.innerText, clip: await navigator.clipboard.readText().catch((e) => 'ERR ' + e.message) }));
  await shot(p, 'r2c-kz-d-11b-copiado'); log('SHARE state', st); log('SHARE link', link); log('SHARE feedback', fb);
  const c2 = await ctx(b, 'd'); const p2 = await c2.newPage(); await guard(p2, 'kz'); await p2.goto(link, { waitUntil: 'domcontentloaded' }); await ready(p2); await sleep(2500);
  log('SHARE reopened', await p2.evaluate(() => ({ s: window.__kz.state(), sel: window.__kz.selection, price: document.querySelector('#price-total').innerText, toast: document.querySelector('.toast-item')?.innerText })));
  await shot(p2, 'r2c-kz-d-11c-link-abierto');
  // URL inválida / inyección
  const errs = []; p2.on('pageerror', (e) => errs.push(e.message)); p2.on('dialog', (d) => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  await p2.goto(base + '&model=TZP-99&rear_unit=%3Cscript%3Ealert(1)%3C/script%3E&tyres=850_40_r26_5&suspension=hydraulic&extensions=maybe&cover=%22%3E%3Cimg%20src=x%20onerror=alert(2)%3E', { waitUntil: 'domcontentloaded' }); await ready(p2); await sleep(2500);
  log('INVALID url', await p2.evaluate(() => ({ s: window.__kz.state(), url: location.search, price: document.querySelector('#price-total').innerText, toast: document.querySelector('.toast-item')?.innerText, imgs: document.querySelectorAll('img[src="x"]').length })));
  log('INVALID errs', errs); await shot(p2, 'r2c-kz-d-11d-url-invalida');
  await c.close(); await c2.close();
});

await run('restore', async () => {
  const c = await ctx(b, 'd'); const p = await c.newPage(); await guard(p, 'kz');
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready(p); await sleep(2000);
  await p.locator('label[for="opt-model-TZP-46"]').click(); await sleep(1500);
  log('RESTORE keys', await p.evaluate(() => Object.fromEntries(Object.entries(localStorage).map(([k, v]) => [k, v.slice(0, 200)]))));
  log('RESTORE cookies', (await c.cookies()).map((x) => x.name));
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready(p); await sleep(1200);
  log('RESTORE after reload', await p.evaluate(() => ({ s: window.__kz.state(), toast: document.querySelector('.toast-item')?.innerText, toastBtns: [...document.querySelectorAll('.toast-item button')].map((x) => x.innerText) })));
  await shot(p, 'r2c-kz-d-22-restaurada');
  const btn = p.locator('.toast-item button').first(); if (await btn.count()) { await btn.click(); await sleep(1500); log('RESTORE start new', await p.evaluate(() => ({ s: window.__kz.state(), toast: document.querySelector('.toast-item')?.innerText }))); }
  await c.close();
});

await run('nowebgl', async () => {
  const c = await ctx(b, 'd'); await c.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { if (/webgl/i.test(t)) return null; return o.call(this, t, ...a); }; if (window.OffscreenCanvas) { const oo = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (t, ...a) { if (/webgl/i.test(t)) return null; return oo.call(this, t, ...a); }; } });
  const p = await c.newPage(); await guard(p, 'kz'); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(base, { waitUntil: 'domcontentloaded' }); const s = await ready(p); await sleep(2500);
  log('NOWEBGL scene', s); await shot(p, 'r2c-kz-d-23-sin-webgl');
  log('NOWEBGL viewer text', await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /3D|WebGL|browser|view/i.test(e.textContent) && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().x < 1020 && e.getBoundingClientRect().y > 60).map((e) => e.textContent.trim()).slice(0, 8)));
  await p.locator('label[for="opt-model-TZP-27"]').click(); await sleep(800);
  log('NOWEBGL usable', await p.evaluate(() => ({ price: document.querySelector('#price-total').innerText, tools: [...document.querySelectorAll('#view-tools button')].map((x) => (x.getAttribute('aria-label') || x.innerText) + (x.disabled ? ' (disabled)' : '')) })));
  log('NOWEBGL errs', errs); await c.close();
});

await run('ctxloss', async () => {
  const c = await ctx(b, 'd'); const p = await c.newPage(); await guard(p, 'kz');
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready(p); await sleep(2500);
  const lost = await p.evaluate(() => { const cv = document.querySelector('canvas'); const gl = cv.getContext('webgl2') || cv.getContext('webgl'); const ext = gl && gl.getExtension('WEBGL_lose_context'); if (!ext) return 'no-ext'; ext.loseContext(); return 'lost'; });
  await sleep(400); const s1 = await p.evaluate(() => ({ scene: document.documentElement.dataset.scene, txt: [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /Restoring|stopped|Reload/i.test(e.textContent) && e.getBoundingClientRect().width > 0).map((e) => e.textContent.trim()) }));
  await shot(p, 'r2c-kz-d-24-contexto-perdido'); log('CTXLOSS', { lost, s1 });
  await sleep(9000); log('CTXLOSS after 9s', await p.evaluate(() => ({ scene: document.documentElement.dataset.scene, gpu: window.__kz.debug().gpu, tier: window.__kz.debug().tier })));
  await shot(p, 'r2c-kz-d-24b-recuperado'); await c.close();
});

await run('motion', async () => {
  const c = await ctx(b, 'd', { reducedMotion: 'reduce' }); const p = await c.newPage(); await guard(p, 'kz');
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready(p); await sleep(2500);
  const before = await p.evaluate(() => ({ btn: document.querySelector('#action-btn')?.innerText, dis: document.querySelector('#action-btn')?.disabled, title: document.querySelector('#action-btn')?.title }));
  await p.locator('#action-btn').click({ timeout: 5000 }).catch(() => {}); await sleep(3000);
  log('REDUCED MOTION', { before, after: await p.evaluate(() => ({ st: window.__kz.action.state, t: window.__kz.action.time, btn: document.querySelector('#action-btn')?.innerText, toast: document.querySelector('.toast-item')?.innerText, live: document.querySelector('#live')?.innerText })) });
  await shot(p, 'r2c-kz-d-25-mov-reducido'); await c.close();
});

await run('keyboard', async () => {
  const c = await ctx(b, 'd'); const p = await c.newPage(); await guard(p, 'kz');
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready(p); await sleep(2000);
  const seq = [];
  for (let i = 0; i < 26; i++) { await p.keyboard.press('Tab'); seq.push(await p.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); const lab = e.id && document.querySelector(`label[for="${e.id}"]`); const lcs = lab ? getComputedStyle(lab) : null; return (e.id || e.tagName) + '|' + (e.getAttribute('aria-label') || e.innerText || '').slice(0, 18).replace(/\n/g, ' ') + '|outline:' + cs.outlineStyle + ' ' + cs.outlineWidth + (lcs ? ' label:' + lcs.outlineStyle + ' ' + lcs.outlineWidth + ' ' + lcs.boxShadow.slice(0, 30) : '') + '|' + Math.round(r.width) + 'x' + Math.round(r.height); })); }
  log('TAB order', seq);
  await shot(p, 'r2c-kz-d-26-foco');
  // atajos de teclado como en semirremolques
  const pose0 = await p.evaluate(() => JSON.stringify(window.__kz.pose())); await p.locator('canvas').click({ position: { x: 600, y: 400 } }); await sleep(500);
  const res = {};
  for (const k of ['2', 'F', 'ArrowRight', 'a', 'h', 'r']) { await p.keyboard.press(k); await sleep(1500); res[k] = await p.evaluate(() => ({ pose: JSON.stringify(window.__kz.pose()), step: window.__kz.state().step, act: window.__kz.action.state, fs: !!document.fullscreenElement })); }
  log('SHORTCUTS', { pose0, res });
  await c.close();
});

await run('capture', async () => {
  const c = await ctx(b, 'd', { acceptDownloads: true }); const p = await c.newPage(); await guard(p, 'kz');
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready(p); await sleep(2500);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }).catch(() => null), p.locator('#capture-btn').click()]);
  if (dl) { const path = OUT + '/r2c-kz-descarga-' + dl.suggestedFilename(); await dl.saveAs(path); log('CAPTURE', { name: dl.suggestedFilename(), path }); } else log('CAPTURE', 'sin descarga');
  log('CAPTURE toast', await p.evaluate(() => document.querySelector('.toast-item')?.innerText));
  await p.locator('#fullscreen-btn').click(); await sleep(2500);
  log('FULLSCREEN', await p.evaluate(() => ({ fs: !!document.fullscreenElement, el: document.fullscreenElement?.id || document.fullscreenElement?.className, label: document.querySelector('#fullscreen-btn')?.getAttribute('aria-label'), card: !!document.querySelector('#price-total')?.offsetParent })));
  await shot(p, 'r2c-kz-d-18-pantalla-completa'); await p.keyboard.press('Escape'); await sleep(1000);
  // colapsar tarjeta de precio
  await p.locator('button[aria-label="Collapse price card"]').click(); await sleep(1200); await shot(p, 'r2c-kz-d-02b-tarjeta-plegada');
  await c.close();
});

await run('offline', async () => {
  const c = await ctx(b, 'd'); const p = await c.newPage(); await guard(p, 'kz');
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready(p); await sleep(12000);
  log('SW', await p.evaluate(async () => ({ ctrl: !!navigator.serviceWorker.controller, caches: await caches.keys(), n: (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).length))) })));
  await c.setOffline(true); const errs = [];
  p.on('requestfailed', (r) => errs.push(r.url().replace(/^https:\/\/[^/]+/, '')));
  try { await p.reload({ waitUntil: 'domcontentloaded', timeout: 30000 }); const s = await ready(p); await sleep(3000); log('OFFLINE second visit', { scene: s, price: await p.evaluate(() => document.querySelector('#price-total')?.innerText), failed: errs.slice(0, 8) }); await shot(p, 'r2c-kz-d-27-sin-red'); } catch (e) { log('OFFLINE', 'falló: ' + e.message.split('\n')[0]); }
  await c.close();
});
await b.close();
// (añadido ronda 2) el link manda sobre lo guardado; cabeceras de la sesión
const b2 = await launch();
if (only === 'all' || only === 'linkwins') { try {
  const c = await ctx(b2, 'd'); const p = await c.newPage(); await guard(p, 'kz');
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready(p); await sleep(2000);
  await p.locator('label[for="opt-model-TZP-46"]').click(); await sleep(1500);
  await p.goto(base + '&model=TZP-22&extensions=1', { waitUntil: 'domcontentloaded' }); await ready(p); await sleep(1500);
  log('LINKWINS', await p.evaluate(() => ({ s: window.__kz.state(), toast: [...document.querySelectorAll('.toast-item')].map((e) => e.innerText), ls: localStorage.getItem('kobzarenko-tzp:last-config') })));
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready(p); await sleep(1500);
  log('RESTORE2', await p.evaluate(() => ({ s: window.__kz.state(), toast: [...document.querySelectorAll('.toast-item')].map((e) => e.innerText.replace(/\n/g, ' | ')) })));
  await shot(p, 'r2c-kz-d-22-restaurada');
  await c.close();
} catch (e) { log('FAIL linkwins', String(e.message).split('\n')[0]); } }
await b2.close();
