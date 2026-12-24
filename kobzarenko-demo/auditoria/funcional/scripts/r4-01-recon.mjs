// Ronda 4 · Reconocimiento: qué expone la versión nueva (solo lectura).
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, devices } from './r4-lib.mjs';
const browser = await launch(); const out = {};
const snap = (page) => page.evaluate(() => {
  const vis = (e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0'; };
  const R = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
  const st = document.querySelector('#stage') || document.querySelector('canvas').parentElement;
  return {
    kz: Object.keys(window.__kz), stage: R(st), canvas: R(document.querySelector('canvas')),
    hot: [...document.querySelectorAll('.hotspot')].map((e) => ({ id: e.dataset.hotspot, r: R(e), op: getComputedStyle(e).opacity, vis: vis(e), al: e.getAttribute('aria-label'), tab: e.tabIndex, hid: e.hidden, ah: e.getAttribute('aria-hidden') })),
    kzhot: window.__kz.hotspots ? window.__kz.hotspots() : null,
    pill: [...document.querySelectorAll('.help-pill, #help-pill, [class*=hint]')].map((e) => ({ cls: e.className.toString(), id: e.id, vis: vis(e), text: (e.innerText || '').trim().slice(0, 60), r: R(e) })),
    hud: (() => { const h = document.querySelector('#action-hud'); return h ? { vis: vis(h), html: h.outerHTML.slice(0, 900), r: R(h) } : null; })(),
    cams: [...document.querySelectorAll('#cam-pop [data-camera]')].map((e) => ({ c: e.dataset.camera, cls: e.className, ap: e.getAttribute('aria-pressed'), ac: e.getAttribute('aria-checked'), cur: e.getAttribute('aria-current') })),
    card: (() => { const c = document.querySelector('#hotspot-card'); return c ? { vis: vis(c), r: R(c), html: c.outerHTML.slice(0, 500) } : null; })(),
    more: (() => { const p = document.querySelector('#more-pop'); return p ? p.outerHTML.slice(0, 1500) : null; })(),
    frame: window.__kz.frame ? window.__kz.frame() : null, state: (() => { try { const x = window.__kz.state; return typeof x === 'function' ? x() : x; } catch (e) { return String(e); } })(), debug: window.__kz.debug ? window.__kz.debug() : null, look: typeof window.__kz.look === 'function' ? null : window.__kz.look,
  };
});
const save = () => fs.writeFileSync(path.join(RES, '01-recon.json'), JSON.stringify(out, null, 1));
for (const [name, opts] of [['desk', { viewport: { width: 1440, height: 900 } }], ['cel', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent }]]) {
  const { ctx, page } = await newPage(browser, opts); try {
  await open(page, urlFor({ model: 'TZP-22', rear_unit: 'reloading_auger' })); await sleep(2500);
  out[name + '-0'] = await snap(page);
  if (name === 'desk') await page.click('#hotspots-btn'); else { await page.tap('#more-btn'); await sleep(400); out[name + '-more'] = await page.evaluate(() => document.querySelector('#more-pop').innerText); await page.screenshot({ path: path.join(CAP, `recon-${name}-more.png`) }); await page.tap('#more-pop #hotspots-btn'); await sleep(300); }
  save(); await sleep(1200); out[name + '-hot'] = await snap(page); await page.screenshot({ path: path.join(CAP, `recon-${name}-puntos.png`) });
  const h0 = page.locator('.hotspot[data-hotspot="floor"]'); if (name === 'desk') await h0.click(); else await h0.tap(); await sleep(800);
  out[name + '-card'] = (await snap(page)).card; await page.screenshot({ path: path.join(CAP, `recon-${name}-ficha.png`) }); await page.keyboard.press('Escape'); await sleep(300);
  if (name === 'desk') await page.click('#action-btn'); else await page.tap('#action-btn'); await sleep(5000);
  const s = await snap(page); out[name + '-play'] = { hud: s.hud, frame: s.frame, state: s.state, cams: s.cams, debug: s.debug }; await page.screenshot({ path: path.join(CAP, `recon-${name}-marcha.png`) });
  for (let i = 0; i < 80; i++) { const stt = await page.evaluate(() => (typeof window.__kz.action.state === "function" ? window.__kz.action.state() : window.__kz.action.state)); if (stt === 'done') break; await sleep(500); }
  await sleep(1500); const e = await snap(page); out[name + '-done'] = { hud: e.hud, frame: e.frame, state: e.state, cams: e.cams, debug: e.debug, state: await page.evaluate(() => (typeof window.__kz.action.state === "function" ? window.__kz.action.state() : window.__kz.action.state)) }; await page.screenshot({ path: path.join(CAP, `recon-${name}-fin.png`) });
  } catch (e) { out[name + '-error'] = String(e).slice(0, 600); console.log(name, String(e).slice(0, 600)); } save();
  await ctx.close();
}
fs.writeFileSync(path.join(RES, '01-recon.json'), JSON.stringify(out, null, 1)); await browser.close(); console.log('ok');
