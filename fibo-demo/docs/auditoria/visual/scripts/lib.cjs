// Arnés de auditoría visual: caja negra contra la URL pública con Playwright (Chromium, render por software).
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const URL = process.env.FIBO_URL || 'https://fibo-collect-demo.matiascolimodio.workers.dev/';
const HIDE = `#panel,.panel,#pricebox,.pricebox,#view-tools,.view-tools,#compare-fab,#help-pill,.help-pill,.toast,.rebuild-pill,header,.topbar,.action-hud,#overlay .hud{visibility:hidden!important}`;

async function open({ vw = 1600, vh = 900, device = null, hideUi = true, query = '' } = {}) {
  const browser = await chromium.launch();
  const opts = device ? { ...devices[device] } : { viewport: { width: vw, height: vh }, deviceScaleFactor: 1 };
  if (device && vw && vh && device.includes('landscape') === false && process.env.LAND) opts.viewport = { width: vw, height: vh };
  const ctx = await browser.newContext({ ...opts, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + String(e).slice(0, 300)));
  await page.goto(URL + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && document.documentElement.dataset.sceneApi === 'ready', null, { timeout: 240000 });
  if (hideUi) await page.addStyleTag({ content: HIDE });
  const build = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /assets\/.*\.js/.test(n)).map((n) => n.split('/').pop()));
  return { browser, page, errors, build };
}
async function settle(page, ms = 500) {
  await page.waitForTimeout(150);
  await page.waitForFunction(() => { const s = window.__fiboScene; return !s || !s.rebuilding; }, null, { timeout: 240000, polling: 200 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(ms);
}
async function setSel(page, sel, view) {
  if (view) await page.evaluate((v) => window.__fibo.view(v), view);
  if (sel) await page.evaluate((s) => window.__fibo.set(s), sel);
  await settle(page, 900);
}
async function plan(page) {
  return page.evaluate(() => {
    const s = window.__fiboScene, p = s.plan;
    const pick = (o) => JSON.parse(JSON.stringify(o));
    return { info: window.__fibo.plan(), plantBox: pick(p.plantBox), family: p.family, rimTop: p.rimTop, conveyor: pick(p.conveyor), silo: pick(p.silo), kiosk: pick(p.kiosk), tank: pick(p.tank), waterParts: pick(p.waterParts || []), bigBag: pick(p.bigBag), inliner: pick(p.inliner), stairs: pick(p.stairs), service: pick(p.service), vehicle: pick(p.vehicle), lane: pick(p.lane), all: Object.keys(p), sel: window.__fibo.selection, collisions: window.__fibo.collisions() };
  });
}
async function look(page, pos, tgt, ms = 450) {
  await page.evaluate(([a, b]) => window.__fibo.look(a, b), [pos, tgt]);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await page.waitForTimeout(ms);
}
async function shot(page, file, q = 72) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const el = await page.$('#stage canvas');
  if (el) await el.screenshot({ path: file, type: 'jpeg', quality: q }); else await page.screenshot({ path: file, type: 'jpeg', quality: q });
}
// Lámina de contacto: compone las capturas en una grilla con su etiqueta (nombre + look) usando una página en blanco.
async function sheet(browser, items, file, { cols = 3, tileW = 640, title = '' } = {}) {
  const p = await browser.newPage({ viewport: { width: cols * tileW, height: 800 } });
  const html = `<body style="margin:0;background:#111;font:12px monospace;color:#fff"><div style="padding:3px 6px;background:#333;white-space:nowrap;overflow:hidden;width:${cols * tileW - 12}px">${title}</div><div style="display:grid;grid-template-columns:repeat(${cols},${tileW}px)">` +
    items.map((it) => `<div style="position:relative"><img src="data:image/jpeg;base64,${fs.readFileSync(it.file).toString('base64')}" style="width:${tileW}px;display:block"><span style="position:absolute;left:0;top:0;background:rgba(0,0,0,.65);padding:1px 4px">${it.label}</span></div>`).join('') + '</div></body>';
  await p.setContent(html);
  await p.waitForTimeout(200);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await p.screenshot({ path: file, type: 'jpeg', quality: 78, fullPage: true });
  await p.close();
}
const r2 = (n) => Math.round(n * 100) / 100;
const fmtLook = (pos, tgt) => `look([${pos.map(r2)}],[${tgt.map(r2)}])`;
module.exports = { open, settle, setSel, plan, look, shot, sheet, fmtLook, r2, URL };
