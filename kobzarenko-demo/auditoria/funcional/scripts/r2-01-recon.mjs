// Reconocimiento: estructura del DOM publicado, cabeceras, estado inicial. No prueba nada; guarda material.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, RES, CAP, sleep } from './r2-lib.mjs';
const browser = await launch();
const { page, log } = await newPage(browser);
const t0 = Date.now();
const resp = await page.goto(BASE, { waitUntil: 'domcontentloaded' });
console.log('status', resp.status(), JSON.stringify(resp.headers(), null, 1));
await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout: 180000 });
console.log('ready en', Date.now() - t0, 'ms');
await sleep(2000);
const html = await page.evaluate(() => document.documentElement.outerHTML);
fs.writeFileSync(path.join(RES, 'recon-dom.html'), html);
const info = await page.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const ctrls = [...document.querySelectorAll('button, a[href], input, select, textarea, [role=button], [role=tab], [role=radio], [role=switch], summary, [tabindex]')].map((e) => ({
    tag: e.tagName.toLowerCase(), id: e.id || undefined, type: e.getAttribute('type') || undefined, role: e.getAttribute('role') || undefined,
    name: (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 70), vis: vis(e), dis: e.disabled || e.getAttribute('aria-disabled') || undefined,
    ds: Object.keys(e.dataset).length ? { ...e.dataset } : undefined,
  }));
  return { title: document.title, lang: document.documentElement.lang, htmlData: { ...document.documentElement.dataset }, kz: Object.keys(window.__kz), state: window.__kz.state(), sel: window.__kz.selection, total: window.__kz.total, ctrls,
    ls: Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k).slice(0, 200)])), cookies: document.cookie,
    meta: [...document.querySelectorAll('meta')].map((m) => m.outerHTML), links: [...document.querySelectorAll('link')].map((m) => m.outerHTML) };
});
fs.writeFileSync(path.join(RES, 'recon-info.json'), JSON.stringify(info, null, 1));
console.log(JSON.stringify({ ...info, ctrls: undefined }, null, 1));
console.log('controles', info.ctrls.length);
for (const c of info.ctrls) console.log(JSON.stringify(c));
await page.screenshot({ path: path.join(CAP, 'r2-recon-desktop.png') });
console.log('log', JSON.stringify(log, null, 1).slice(0, 3000));
await browser.close();
