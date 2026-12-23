// Exploración ronda 2: vuelca el HTML de las piezas nuevas para adaptar los guiones. No prueba nada.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, RES, CAP, sleep, urlFor } from './r2-lib.mjs';
const browser = await launch();
const { page, log } = await newPage(browser);
const out = {};
const clean = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, '<svg/>').replace(/src="data:[^"]{60,}"/g, 'src="data:…"');
const grab = async (name, sel) => { out[name] = clean(await page.evaluate((s) => document.querySelector(s)?.outerHTML || null, sel) || 'NULL'); };
await open(page, urlFor({ model: 'TZP-39', rear_unit: 'beet_reloader', extensions: 1, cover: 'platform', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: 1 }));
await sleep(1500);
out.state = await page.evaluate(() => ({ st: window.__kz.state(), sel: window.__kz.selection, number: window.__kz.number, views: typeof window.__kz.views, rowNotes: (() => { try { return window.__kz.rowNotes; } catch (e) { return String(e); } })(), pricesHidden: window.__kz.pricesHidden, href: location.href }));
await grab('price-details', '#price-details');
// paso 2: toast al elegir esparcidor
await page.click('.step-btn[data-step="rear_unit"]'); await sleep(500);
await page.click('label[for="opt-rear_unit-manure_spreader"]'); await sleep(700);
await grab('toast-shaft', '#toast'); out.live1 = await page.evaluate(() => document.querySelector('#live').textContent);
await page.screenshot({ path: path.join(CAP, 'r2-explora-toast-shaft.png') });
// cambio de modelo → toast largo
await page.click('.step-btn[data-step="model"]'); await sleep(400);
await page.click('label[for="opt-model-TZP-22"]'); await sleep(900);
await grab('toast-modelo', '#toast'); out.live2 = await page.evaluate(() => document.querySelector('#live').textContent);
await page.screenshot({ path: path.join(CAP, 'r2-explora-toast-modelo.png') });
await sleep(6000);
await grab('toast-modelo-6s', '#toast');
await grab('row-suspension-22', '#row-suspension'); await grab('row-steering-22', '#row-steering_axle');
// summary step
await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'beet_reloader', extensions: true, cover: 'platform', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true }));
await sleep(1500);
await page.click('.step-btn[data-step="finish"]'); await sleep(6000);
await grab('summary-step', '#summary');
await page.screenshot({ path: path.join(CAP, 'r2-explora-summary-step.png') });
// summary modal
await page.click('#summary-button'); await sleep(6000);
out.dialogs = await page.evaluate(() => [...document.querySelectorAll('dialog')].map((d) => ({ id: d.id, cls: d.className, open: d.open })));
await grab('summary-modal', '#summary-modal');
await page.screenshot({ path: path.join(CAP, 'r2-explora-summary-modal.png') });
await page.keyboard.press('Escape'); await sleep(400);
// menu
await page.click('#menu-button'); await sleep(400);
await page.screenshot({ path: path.join(CAP, 'r2-explora-menu.png') });
await page.click('#menu-shortcuts'); await sleep(500);
out.dialogs2 = await page.evaluate(() => [...document.querySelectorAll('dialog')].map((d) => ({ id: d.id, cls: d.className, open: d.open })));
out.shortcuts = clean(await page.evaluate(() => document.querySelector('dialog[open]')?.outerHTML || 'NULL'));
await page.screenshot({ path: path.join(CAP, 'r2-explora-shortcuts.png') });
await page.keyboard.press('Escape'); await sleep(300);
await page.click('#menu-button'); await sleep(300); await page.click('#menu-credits'); await sleep(500);
out.credits = clean(await page.evaluate(() => document.querySelector('dialog[open]')?.outerHTML || 'NULL'));
await page.keyboard.press('Escape'); await sleep(300);
await page.click('#menu-button'); await sleep(300); await page.click('#menu-privacy'); await sleep(500);
out.privacy = clean(await page.evaluate(() => document.querySelector('dialog[open]')?.outerHTML || 'NULL'));
await page.screenshot({ path: path.join(CAP, 'r2-explora-privacy.png') });
await page.keyboard.press('Escape'); await sleep(300);
// order
await page.click('#quote-button'); await sleep(600);
out.quote = clean(await page.evaluate(() => document.querySelector('dialog[open]')?.outerHTML || 'NULL'));
await page.screenshot({ path: path.join(CAP, 'r2-explora-order.png') });
await page.keyboard.press('Escape'); await sleep(300);
// share
await page.click('#share-button'); await sleep(600);
out.share = clean(await page.evaluate(() => document.querySelector('dialog[open]')?.outerHTML || 'NULL'));
await page.keyboard.press('Escape'); await sleep(300);
// compare
await page.click('#save-compare-btn'); await sleep(800);
await grab('toast-save', '#toast');
await page.click('#compare-fab'); await sleep(800);
out.compare = clean(await page.evaluate(() => document.querySelector('dialog[open]')?.outerHTML || 'NULL'));
await page.screenshot({ path: path.join(CAP, 'r2-explora-compare.png') });
await page.keyboard.press('Escape'); await sleep(300);
out.ls = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k).slice(0, 600)])));
out.ss = await page.evaluate(() => Object.fromEntries(Object.keys(sessionStorage).map((k) => [k, sessionStorage.getItem(k).slice(0, 300)])));
out.log = log;
fs.writeFileSync(path.join(RES, 'explora.json'), JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) console.log('=====', k, '\n', typeof v === 'string' ? v.slice(0, 6000) : JSON.stringify(v).slice(0, 2500));
await browser.close();
