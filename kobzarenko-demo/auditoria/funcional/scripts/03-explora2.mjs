// Exploración 2: comparador, barra del visor, validación del formulario (interceptado), móvil. Vuelca DOM para diseñar las pruebas.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, urlFor, CAP, RES, sleep, devices } from './lib.mjs';
const browser = await launch();
const { ctx, page, log } = await newPage(browser, { acceptDownloads: true });
await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
const out = {};
const html = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((d) => d.outerHTML.replace(/<svg.*?<\/svg>/gs, '<svg/>')).join('\n'), sel);
const toast = () => page.evaluate(() => ({ toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), live: document.querySelector('#live').textContent.trim() }));
await open(page);
// --- comparador
await page.click('#save-compare-btn'); await sleep(900); out.saveA = await toast();
out.saveBtnAfterA = await html('#save-compare-btn'); out.fabAfterA = await html('#compare-fab');
await page.evaluate(() => window.__kz.set({ model: 'TZP-46', rear_unit: 'beet_clamp', extensions: true })); await sleep(2500);
await page.click('#save-compare-btn'); await sleep(900); out.saveB = await toast();
await page.evaluate(() => window.__kz.set({ model: 'TZP-27', rear_unit: 'manure_spreader_discs', tyres: '710_50_r26_5' })); await sleep(2500);
await page.click('#save-compare-btn'); await sleep(1200); out.save3 = await toast();
out.after3 = await html('dialog[open], [role=dialog], .popover:not([hidden]), [role=menu]');
await page.screenshot({ path: path.join(CAP, 'explora-compare-save3.png') });
out.ls = await page.evaluate(() => localStorage.getItem('kobzarenko-tzp:compare:v1'));
await page.keyboard.press('Escape'); await sleep(400);
await page.click('#compare-fab'); await sleep(1200);
out.compare = await html('#compare');
await page.screenshot({ path: path.join(CAP, 'explora-compare-lleno.png') });
await page.click('#cmpx-tab-models'); await sleep(800);
out.compareModels = await html('#cmpx-panel-models');
await page.screenshot({ path: path.join(CAP, 'explora-compare-modelos.png') });
await page.keyboard.press('Escape'); await sleep(400);
// --- barra del visor
await page.click('#cam-btn'); await sleep(500); out.camPop = await html('#cam-pop'); await page.keyboard.press('Escape'); await sleep(300);
out.poseOverview = await page.evaluate(() => window.__kz.pose());
await page.click('[data-view=show_dimensions]'); await sleep(2000);
out.dims = await page.evaluate(() => ({ labels: [...document.querySelectorAll('.labels *')].map((e) => e.textContent.trim()).filter(Boolean), html: document.querySelector('.labels').outerHTML.slice(0, 3000), plan: window.__kz.plan(), debug: window.__kz.debug() }));
await page.screenshot({ path: path.join(CAP, 'explora-dims.png') });
await page.click('#more-btn'); await sleep(500); await page.screenshot({ path: path.join(CAP, 'explora-more.png') }); await page.keyboard.press('Escape');
out.action0 = await page.evaluate(() => ({ state: window.__kz.action.state, phase: window.__kz.action.phase, time: window.__kz.action.time, duration: window.__kz.action.duration, running: typeof window.__kz.actionRunning === 'function' ? window.__kz.actionRunning() : window.__kz.actionRunning }));
await page.click('#action-btn'); await sleep(3000);
out.action1 = await page.evaluate(() => ({ state: window.__kz.action.state, phase: window.__kz.action.phase, time: window.__kz.action.time, duration: window.__kz.action.duration, btn: document.querySelector('#action-btn').outerHTML.replace(/<svg.*?<\/svg>/gs, '<svg/>'), hud: document.querySelector('#action-hud').outerHTML, live: document.querySelector('#action-live').textContent, dis: [...document.querySelectorAll('[aria-disabled=true], button:disabled')].map((b) => b.id || b.textContent.trim().slice(0, 30)) }));
await page.screenshot({ path: path.join(CAP, 'explora-action.png') });
await page.click('#action-btn'); await sleep(1500);
out.action2 = await page.evaluate(() => ({ state: window.__kz.action.state, phase: window.__kz.action.phase, time: window.__kz.action.time, btn: document.querySelector('#action-btn').outerHTML.replace(/<svg.*?<\/svg>/gs, '<svg/>') }));
// captura PNG
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }).catch(() => null), page.click('#capture-btn')]);
if (dl) { const p = path.join(CAP, 'descarga-' + dl.suggestedFilename()); await dl.saveAs(p); out.download = { name: dl.suggestedFilename(), size: fs.statSync(p).size }; } else out.download = null;
await sleep(500); out.captureToast = await toast();
// --- formulario interceptado
let hits = 0; let lastBody = null;
await page.route('**/api/quote', async (route) => { hits++; lastBody = route.request().postData(); await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id: 'TEST-1' }) }); });
await page.click('#quote-button'); await sleep(800);
await page.click('dialog.quote button[type=submit]'); await sleep(800);
out.formEmpty = await page.evaluate(() => ({ errs: [...document.querySelectorAll('dialog.quote .field-error')].filter((e) => !e.hidden).map((e) => e.id + ': ' + e.textContent.trim()), status: document.querySelector('dialog.quote .quote-status').textContent.trim(), active: document.activeElement.id, invalid: [...document.querySelectorAll('dialog.quote [aria-invalid=true]')].map((e) => e.id) }));
await page.screenshot({ path: path.join(CAP, 'explora-form-vacio.png') });
await page.fill('#q-name', 'Audit Tester'); await page.fill('#q-company', 'AUDIT TEST'); await page.fill('#q-email', 'audit@example.com'); await page.fill('#q-country', 'Argentina'); await page.check('#q-consent');
await page.click('dialog.quote button[type=submit]'); await sleep(1500);
out.formOk = await page.evaluate(() => ({ html: [...document.querySelectorAll('dialog')].filter((d) => d.open).map((d) => d.outerHTML.replace(/<svg.*?<\/svg>/gs, '<svg/>')).join('\n').slice(0, 5000), status: document.querySelector('dialog.quote .quote-status')?.textContent.trim() }));
out.formBody = lastBody; out.formHits = hits;
await page.screenshot({ path: path.join(CAP, 'explora-form-ok-interceptado.png') });
out.logDesktop = { ...log, console: log.console.filter((c) => !/GPU stall/.test(c.text)) };
await ctx.close();
// --- móvil
const m = await newPage(browser, { ...devices['iPhone 13'] });
await open(m.page);
await sleep(1000);
await m.page.screenshot({ path: path.join(CAP, 'explora-movil-inicio.png') });
out.mobile = await m.page.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  return { vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
    ctrls: [...document.querySelectorAll('button, a[href], input, [role=tab], summary')].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return { id: e.id || undefined, name: (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }) };
});
await m.page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await sleep(500);
await m.page.screenshot({ path: path.join(CAP, 'explora-movil-abajo.png') });
await m.page.screenshot({ path: path.join(CAP, 'explora-movil-full.png'), fullPage: true });
await browser.close();
fs.writeFileSync(path.join(RES, 'explora2.json'), JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) console.log('=====', k, '\n', (typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 7000));
