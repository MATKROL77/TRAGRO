#!/usr/bin/env node
/**
 * Capturas de una máquina en distintos estados:
 *   node tools/report/machine-shot.mjs --url "http://localhost:4173/?maquina=cabezal" --out docs/capturas/cabezal --steps "estudio,campo,ruta"
 * Pasos: estudio (3/4), plegado (Estudio en transporte), campo (reproduciendo), ruta (andando), arriba (vista superior),
 * panel (página entera), movil (390 px, página entera). Opcional --set 'grupo=opcion,…' y --rows N --spacing cm.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d);
const url = opt('url', 'http://localhost:4173/?maquina=cabezal');
const out = opt('out', '/tmp/claude-0/gen/shot');
const steps = opt('steps', 'estudio').split(',');
const set = opt('set', '');
const rows = opt('rows');
const spacing = opt('spacing');
const scale = Number(opt('scale', '1'));
const model = opt('model');
const stepIndex = Number(opt('step', '1'));
const tab = opt('tab', 'config');
const scrollTo = opt('scrollTo');
mkdirSync(out, { recursive: true });

const b = await chromium.launch();
const errs = [];
async function open(mobile) {
  const ctx = await b.newContext(mobile ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: scale, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: scale });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'q=medium');
  await page.waitForFunction(() => window.__sp?.store.getState().viewerReady === true, null, { timeout: 300000 });
  await page.evaluate(({ set, rows, spacing, model }) => {
    const s = window.__sp.store.getState();
    if (s.showHotspots) s.toggle('showHotspots');
    if (model) s.setModel(model);
    if (rows) s.setRows(Number(rows));
    if (spacing) s.setSpacing(Number(spacing));
    for (const kv of set.split(',').filter(Boolean)) {
      const [g, o] = kv.split('=');
      window.__sp.store.getState().select(g, o);
    }
    window.__sp.runtime.timeScale = 3;
  }, { set, rows, spacing, model });
  await page.waitForTimeout(4000);
  return page;
}
const st = (page, fn, a) => page.evaluate(fn, a);
const shot = async (page, name, full = false) => {
  await page.waitForTimeout(500);
  if (full) await page.screenshot({ path: `${out}/${name}.png`, timeout: 240000 });
  else await page.locator('.viewer').screenshot({ path: `${out}/${name}.png`, timeout: 240000 });
  console.log('✓', name);
};

let page = await open(false);
for (const s of steps) {
  if (s === 'estudio') {
    await st(page, () => { const x = window.__sp.store.getState(); x.setScene('studio'); x.setPose('work'); x.requestCam('front34'); });
    await page.waitForTimeout(6000);
    await shot(page, 'estudio');
  } else if (s === 'plegado') {
    await st(page, () => { const x = window.__sp.store.getState(); x.setScene('studio'); x.setPose('transport'); x.requestCam('front34'); });
    await page.waitForTimeout(9000);
    await shot(page, 'plegado');
  } else if (s === 'arriba') {
    await st(page, () => { const x = window.__sp.store.getState(); x.setScene('studio'); x.setPose('work'); x.requestCam('top'); });
    await page.waitForTimeout(6000);
    await shot(page, 'arriba');
  } else if (s === 'lateral') {
    await st(page, () => { const x = window.__sp.store.getState(); x.setScene('studio'); x.setPose('work'); x.requestCam('side'); });
    await page.waitForTimeout(6000);
    await shot(page, 'lateral');
  } else if (s === 'campo') {
    await st(page, () => window.__sp.store.getState().setSowing(true));
    await page.waitForTimeout(14000);
    await shot(page, 'campo');
  } else if (s === 'ruta') {
    await st(page, () => window.__sp.store.getState().setScene('road'));
    await page.waitForTimeout(14000);
    await shot(page, 'ruta');
  } else if (s === 'panel') {
    await st(page, ({ stepIndex, tab }) => { const x = window.__sp.store.getState(); x.setScene('studio'); x.setPose('work'); x.setStep(stepIndex); x.setPanelTab(tab); }, { stepIndex, tab });
    await page.waitForTimeout(3000);
    if (scrollTo) await page.evaluate((txt) => [...document.querySelectorAll('.group-title')].find((l) => l.textContent?.trim() === txt)?.scrollIntoView({ block: 'start' }), scrollTo);
    await page.waitForTimeout(2000);
    await shot(page, 'panel', true);
  } else if (s === 'movil') {
    const m = await open(true);
    await m.evaluate(({ stepIndex }) => window.__sp.store.getState().setStep(stepIndex), { stepIndex });
    await m.waitForTimeout(5000);
    await shot(m, 'movil', true);
    await m.context().close();
  }
}
if (errs.length) console.log('errores:\n' + [...new Set(errs)].slice(0, 12).join('\n'));
await b.close();
