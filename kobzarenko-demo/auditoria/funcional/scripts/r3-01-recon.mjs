// Ronda 3 · Reconocimiento de la versión nueva: qué hay en el DOM y en __kz.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, urlFor, sleep, Tally } from './r3-lib.mjs';
import { settle } from './r3-verify.mjs';
const t = new Tally('01-recon'); const out = {};
const browser = await launch();
const { ctx, page, log } = await newPage(browser, { viewport: { width: 1366, height: 800 } });
try {
  const t0 = Date.now(); await open(page, urlFor({ model: 'TZP-39', rear_unit: 'beet_clamp' })); out.readyMs = Date.now() - t0; await settle(page, 800);
  out.kz = await page.evaluate(() => Object.keys(window.__kz));
  out.action = await page.evaluate(() => Object.keys(window.__kz.action || {}));
  out.state = await page.evaluate(() => window.__kz.state());
  out.toolbar = await page.evaluate(() => [...document.querySelectorAll('#viewer button, #viewer [role=button]')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => ({ id: e.id, cls: e.className.toString().slice(0, 30), text: (e.innerText || '').trim().slice(0, 30), aria: e.getAttribute('aria-label'), dv: e.dataset.view || e.dataset.camera || null, r: (() => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; })() })));
  out.tabs = await page.evaluate(() => [...document.querySelectorAll('[role=tab]')].map((e) => ({ id: e.id, text: e.innerText.trim(), sel: e.getAttribute('aria-selected') })));
  await page.click('[data-view="show_dimensions"]').catch(() => {}); await sleep(1200);
  out.dims = await page.evaluate(() => [...document.querySelectorAll('.dim-label')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.innerText.trim()));
  await page.screenshot({ path: path.join(CAP, 'recon-escritorio-cotas.png') });
  out.hotspotsFn = await page.evaluate(() => { try { return JSON.stringify(window.__kz.hotspots()).slice(0, 600); } catch (e) { return String(e); } });
  await page.click('#hotspots-btn').catch((e) => { out.hsErr = String(e).slice(0, 100); }); await sleep(1500);
  out.hotspots = await page.evaluate(() => [...document.querySelectorAll('.hotspot')].map((e) => ({ k: e.dataset.hotspot, tag: e.tagName, aria: e.getAttribute('aria-label'), text: e.innerText.trim().slice(0, 30), r: (() => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; })(), vis: getComputedStyle(e).visibility + '/' + getComputedStyle(e).display })));
  await page.screenshot({ path: path.join(CAP, 'recon-hotspots.png') });
  await page.click('#hotspots-btn').catch(() => {}); await sleep(400);
  // pestaña Productivity
  await page.click('#tab-productivity').catch((e) => { out.prodErr = String(e).slice(0, 100); }); await sleep(600);
  out.productivity = await page.evaluate(() => { const p = document.querySelector('#pane-productivity') || document.querySelector('[role=tabpanel]:not([hidden])'); return p ? { id: p.id, text: p.innerText.trim().slice(0, 1500), inputs: [...p.querySelectorAll('input,select,button')].map((e) => ({ tag: e.tagName, id: e.id, type: e.type, name: e.name, val: e.value, min: e.min, max: e.max, step: e.step, label: (e.labels && e.labels[0] ? e.labels[0].innerText.trim() : e.getAttribute('aria-label') || e.innerText || '').slice(0, 40) })) } : null; });
  await page.screenshot({ path: path.join(CAP, 'recon-productivity.png') });
  await page.click('#tab-configure').catch(() => {}); await sleep(300);
  // pedido
  await page.click('#quote-button'); await sleep(800);
  out.quote = await page.evaluate(() => { const d = document.querySelector('dialog.quote'); return { review: d.querySelector('.quote-review')?.innerText.trim().slice(0, 900), fields: [...d.querySelectorAll('input,textarea,select')].map((e) => ({ id: e.id, type: e.type, req: e.required, ariaReq: e.getAttribute('aria-required'), label: e.labels && e.labels[0] ? e.labels[0].innerText.trim().slice(0, 50) : null, max: e.maxLength })), buttons: [...d.querySelectorAll('button')].map((b) => b.innerText.trim() || b.getAttribute('aria-label')), head: d.querySelector('h2')?.innerText }; });
  await page.screenshot({ path: path.join(CAP, 'recon-pedido.png') });
  await page.keyboard.press('Escape'); await sleep(300);
  // menú y privacy
  await page.click('#menu-button'); await sleep(300); out.menu = await page.evaluate(() => [...document.querySelectorAll('#menu-pop [role=menuitem], #menu-pop button')].map((e) => ({ id: e.id, text: e.innerText.trim() })));
  await page.click('#menu-privacy'); await sleep(400); out.privacy = await page.evaluate(() => document.querySelector('#privacy-modal').innerText.trim()); await page.keyboard.press('Escape');
  await page.click('#menu-button'); await sleep(300); await page.click('#menu-shortcuts'); await sleep(400); out.shortcuts = await page.evaluate(() => document.querySelector('#shortcuts-modal').innerText.replace(/\n+/g, ' | ').slice(0, 900)); await page.keyboard.press('Escape');
  // summary
  await page.click('#summary-button'); await sleep(2500);
  out.summary = await page.evaluate(() => { const d = document.querySelector('#summary-modal'); const b = d.querySelector('.modal-body'); return { kv: Object.fromEntries([...d.querySelectorAll('[data-key]')].map((e) => [e.dataset.key, e.innerText.trim().slice(0, 60)])), bodyTab: b?.getAttribute('tabindex'), bodyRole: b?.getAttribute('role'), bodyLabel: b?.getAttribute('aria-label') || b?.getAttribute('aria-labelledby'), focus: (document.activeElement.id || document.activeElement.className).toString().slice(0, 40), btns: [...d.querySelectorAll('button')].map((x) => x.id || x.innerText.trim()) }; });
  await page.screenshot({ path: path.join(CAP, 'recon-summary.png') });
  await page.keyboard.press('Escape');
  out.ls = await page.evaluate(() => Object.keys(localStorage));
  out.console = log.console?.slice?.(0, 6); out.bad = log.bad?.slice?.(0, 6); out.third = log.third?.slice?.(0, 6);
} catch (e) { out.err = String(e.stack || e).slice(0, 500); }
fs.writeFileSync(path.join(RES, '01-recon.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1).slice(0, 9000));
await ctx.close(); await browser.close();
