// e2e con Playwright contra el Worker local (wrangler dev + D1 local).
// Verifica: cero errores de consola, cambio de cada opción, precios de la sección D,
// envío de cotización (guardado en D1) y capturas desktop/celular.
import { spawn, execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { actionSuite } from './action.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const shots = resolve(root, 'docs/capturas');
mkdirSync(shots, { recursive: true });
const PORT = 8799;
const BASE = `http://127.0.0.1:${PORT}`;
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' };
const failures = [];
const check = (ok, msg) => { if (ok) console.log(`  ✓ ${msg}`); else { console.log(`  ✗ ${msg}`); failures.push(msg); } };

console.log('D1 local: migraciones');
execSync('npx wrangler d1 migrations apply fibo-collect-demo-quotes --local', { cwd: root, env, stdio: 'ignore' });
execSync('node scripts/kv-assets.mjs --local', { cwd: root, env, stdio: 'inherit' });
console.log('Levantando wrangler dev…');
const dev = spawn('npx', ['wrangler', 'dev', '--local', '--port', String(PORT), '--ip', '127.0.0.1', '--show-interactive-dev-session=false'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
let devLog = '';
dev.stdout.on('data', (d) => { devLog += d; });
dev.stderr.on('data', (d) => { devLog += d; });
const stopDev = () => { try { dev.kill('SIGTERM'); } catch { /* */ } };
process.on('exit', stopDev);

async function waitServer() {
  for (let i = 0; i < 90; i++) {
    try { const r = await fetch(BASE + '/'); if (r.ok) return; } catch { /* */ }
    await new Promise((r) => setTimeout(r, 1000));
  }
  console.log(devLog.slice(-2000));
  throw new Error('wrangler dev no respondió');
}

const IGNORED = [/GL Driver Message/i, /KHR_parallel_shader_compile/i, /GPU stall due to ReadPixels/i];
function watch(page, errors) {
  page.on('console', (m) => {
    if (m.type() === 'error' && !IGNORED.some((r) => r.test(m.text()))) errors.push(m.text());
    if (/Texto faltante en ui/.test(m.text())) errors.push(m.text()); // en producción t() no lanza, pero el e2e lo trata como error
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
}

const LAUNCH = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] };
const total = (page) => page.locator('#price-total').getAttribute('data-total');
const step = (page, id) => page.locator(`[data-step=${id}]`).click();
const camera = async (page, name) => { await page.locator('#cam-btn').click(); await page.locator(`[data-camera=${name}]`).click(); };
const settle = (page, ms = 900) => page.waitForTimeout(ms);
/** Cada paso encuadra a su sujeto dentro del rectángulo libre del visor (sin tarjeta, barra ni Compare). */
async function framingPerStep(page, label) {
  const bad = [];
  for (let i = 0; i < 6; i++) {
    await page.evaluate((n) => window.__fibo.step(n), i);
    await settle(page, 1300);
    const f = await page.evaluate(() => window.__fibo.frame());
    const [fx0, fy0, fx1, fy1] = f.free, [sx0, sy0, sx1, sy1] = f.subject;
    if (sx0 < fx0 - 2 || sy0 < fy0 - 2 || sx1 > fx1 + 2 || sy1 > fy1 + 2) bad.push(`paso ${i + 1} (${f.preset}): sujeto ${f.subject} libre ${f.free}`);
  }
  await page.evaluate(() => window.__fibo.step(0));
  check(bad.length === 0, `${label}: el sujeto de cada paso entra en el rectángulo libre${bad.length ? ' — ' + bad.join(' | ') : ''}`);
}
const ready = (page) => page.waitForFunction(() => document.documentElement.dataset.sceneApi === 'ready' || document.documentElement.dataset.scene === 'fallback', null, { timeout: 90000 });

/**
 * Nunca un vehículo sustituto: desde el primer frame hasta scene=ready (y un rato después) el grupo del vehículo,
 * si existe, tiene mallas del GLB real. Con el GLB bloqueado: sin vehículo y botón Vehicle deshabilitado.
 * Con red lenta (4 s): el camión ya está en el primer frame. F, FS y FP; low y high.
 */
/**
 * Tildar la última opción de cada paso (clic y teclado) nunca desplaza el documento en escritorio:
 * scrollY 0, scrollHeight ≤ alto del viewport y encabezado en top 0 (1920×925 y 1366×768).
 */
async function noPageJump(browser) {
  const bad = [];
  for (const vp of [{ width: 1920, height: 925 }, { width: 1366, height: 768 }]) {
    const ctx = await browser.newContext({ viewport: vp });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/?model=FP2200&inliner_config=25x6&hopper_cover=automated&vibrators=1&moisture_probes=1&dust_filter=1&wattmeter=1&frequency_converter=1&noise_isolation=1`);
    await ready(page);
    if (vp.width === 1920) {
      const txt = await page.evaluate(() => ['#quote-button', '#details-quote'].map((q) => document.querySelector(q)?.textContent?.trim()));
      check(txt.every((x) => x === 'Order'), `escritorio: botones de pedido dicen "Order" (${txt.join(', ')})`);
    }
    for (let i = 0; i < 6; i++) for (const mode of ['click', 'key']) {
      await page.evaluate((k) => window.__fibo.step(k), i);
      await settle(page, 400);
      await page.evaluate(() => { window.scrollTo(0, 0); const s = document.querySelector('.pane-scroll'); if (s) s.scrollTop = s.scrollHeight; });
      const labels = page.locator('.pane-scroll label:visible:has(input.vh:not([disabled]))');
      const n = await labels.count();
      if (!n) continue;
      const last = labels.nth(n - 1);
      if (mode === 'click') await last.click(); else { await last.locator('input').focus(); await page.keyboard.press('Space'); }
      await settle(page, 300);
      const r = await page.evaluate(() => ({ sy: window.scrollY, sh: document.documentElement.scrollHeight, ih: innerHeight, top: document.querySelector('header')?.getBoundingClientRect().top ?? 0 }));
      if (r.sy !== 0 || r.sh > r.ih || Math.round(r.top) !== 0) bad.push(`${vp.width}×${vp.height} paso ${i + 1} ${mode}: scrollY ${r.sy}, alto ${r.sh}/${r.ih}`);
    }
    await ctx.close();
  }
  check(bad.length === 0, `tildar la última opción de cada paso no desplaza la página${bad.length ? ' — ' + bad.slice(0, 4).join(' | ') : ''}`);
}

/** Comparador: Save A → cambiar → Save B → cambiar → Compare con 3 columnas; Load A; recarga conserva; Remove; móvil. */
async function compareFlow(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`);
  await ready(page);
  await page.evaluate(() => window.__fibo.set({ model: 'F1200', dust_filter: true }));
  await page.click('#save-compare-btn');
  await page.waitForFunction(() => window.__fibo.compareCount() === 1, null, { timeout: 10000 });
  await page.evaluate(() => window.__fibo.set({ model: 'FP2200', inliner_config: '25x6', wattmeter: true }));
  await settle(page, 500);
  await page.click('#save-compare-btn');
  await page.waitForFunction(() => window.__fibo.compareCount() === 2, null, { timeout: 10000 });
  await page.evaluate(() => window.__fibo.set({ model: 'FS1800' }));
  await settle(page, 500);
  await page.click('#compare-fab');
  await page.waitForSelector('#compare[open] .cmpx-table');
  const cols = await page.$$eval('#compare .cmpx-table thead th[data-col]', (ths) => ths.map((t) => [t.dataset.col, t.querySelector('.cmpx-total')?.dataset.total ?? '']));
  const totals = await page.evaluate(() => ({ cur: document.getElementById('price-total').dataset.total }));
  const diff = await page.$$eval('#compare tr.is-diff-row', (r) => r.length);
  await page.screenshot({ path: `${shots}/compare-3col-desktop.png` });
  await page.click('[data-load=A]');
  await page.click('[data-load-anyway=A]');
  await settle(page, 600);
  const afterA = await page.evaluate(() => ({ model: window.__fibo.selection.model, dust: window.__fibo.selection.dust_filter, total: document.getElementById('price-total').dataset.total }));
  await page.reload();
  await ready(page);
  const kept = await page.evaluate(() => window.__fibo.compareCount());
  await page.click('#compare-fab');
  await page.waitForSelector('#compare[open] .cmpx-table');
  await page.click('[data-remove=B]');
  const removed = await page.evaluate(() => window.__fibo.compareCount());
  await ctx.close();
  check(cols.length === 3 && cols[0][1] === totals.cur && cols[1][1] === afterA.total && diff > 5 && afterA.model === 'F1200' && afterA.dust === true && kept === 2 && removed === 1,
    `comparador: 3 columnas (${cols.map((c) => c.join(' ')).join(' | ')}), ${diff} filas distintas, Load A → ${afterA.model} ${afterA.total}, recarga ${kept}, Remove → ${removed}`);
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const q = await m.newPage();
  await q.goto(`${BASE}/`);
  await ready(q);
  await q.click('#compare-fab');
  await q.waitForSelector('#compare[open]');
  const over = await q.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  await m.close();
  check(!over, 'comparador en celular: sin desborde horizontal de la página');
}

/** Versión nueva publicada con la pestaña abierta: el chunk perezoso da 404 → aviso "A new version…" con Reload. */
async function staleChunk(browser) {
  // sin service worker: es una pestaña de la versión anterior pidiendo un chunk que ya no existe
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`);
  await ready(page);
  await ctx.route(/\/assets\/compare-[^/]*\.js/, (r) => r.fulfill({ status: 404, body: 'Not found' }));
  await page.click('#compare-fab');
  const shown = await page.waitForSelector('.update-banner', { timeout: 8000 }).then(() => true).catch(() => false);
  const label = shown ? await page.textContent('.update-banner') : '';
  await ctx.close();
  check(shown && /new version/i.test(label ?? ''), `chunk perezoso con 404: aviso de versión nueva con Reload (${(label ?? '').trim()})`);
}

/** Pérdida del contexto WebGL: sin restore, con restore, GPU liberada con la pestaña oculta y 3 recreaciones fallidas. */
async function gpuRecovery(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 760 } });
  await ctx.addInitScript(() => localStorage.setItem('fibo-collect-quality', 'low'));
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`);
  await ready(page);
  await settle(page, 1000);
  const lose = (restore) => page.evaluate((r) => { const c = document.querySelector('#stage canvas'); const x = (c.getContext('webgl2') || c.getContext('webgl')).getExtension('WEBGL_lose_context'); x.loseContext(); if (r) setTimeout(() => x.restoreContext(), 300); }, restore);
  const alive = () => page.evaluate(() => { const c = document.querySelector('#stage canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl'); const px = window.__fibo.paintProbe(); return document.documentElement.dataset.scene === 'ready' && !gl.isContextLost() && document.querySelector('.gpu-panel').hidden && px.length === 3 && !(px[0] > 245 && px[1] > 245 && px[2] > 245); });
  const back = () => page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !window.__fibo.debug().gpu.includes('contextLost:true'), null, { timeout: 15000 }).then(() => true).catch(() => false);
  await lose(false);
  const r1 = (await back()) && (await alive());
  await lose(true);
  const r2 = (await back()) && (await alive());
  await page.evaluate(() => window.__fiboScene.releaseGpu());
  const poster = await page.evaluate(() => !document.querySelector('.gpu-poster').hidden);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const r4 = poster && (await back()) && (await alive());
  await page.evaluate(() => { window.__fiboFailRecreate = 3; });
  await lose(false);
  const fatal = await page.waitForSelector('#gpu-retry', { timeout: 20000 }).then(() => true).catch(() => false);
  await page.click('#gpu-retry').catch(() => {});
  const r3 = fatal && (await back()) && (await alive());
  await ctx.close();
  check(r1 && r2 && r3 && r4, `pérdida de contexto WebGL: sin restore ${r1}, con restore ${r2}, GPU liberada y vuelta ${r4}, 3 fallos → panel y reintento ${r3}`);
  // 8 pestañas del mismo origen: ninguna queda en blanco al traerla al frente
  const many = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  await many.addInitScript(() => localStorage.setItem('fibo-collect-quality', 'low'));
  const pages = [];
  for (let i = 0; i < 8; i++) { const p = await many.newPage(); await p.goto(`${BASE}/`); pages.push(p); }
  let okTabs = 0;
  for (const p of pages) {
    await ready(p);
    await p.bringToFront();
    const ok = await p.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 20000 }).then(() => p.evaluate(() => { const c = document.querySelector('#stage canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl'); return !gl.isContextLost() && document.querySelector('.gpu-panel').hidden; })).catch(() => false);
    if (ok) okTabs++;
  }
  await many.close();
  check(okTabs === 8, `8 pestañas abiertas: ${okTabs}/8 con el 3D vivo al traerlas al frente`);
}

/** Camión que llega tarde o utilería caída: los botones muestran "cargando" y el camión entra apenas llega. */
async function vehicleLate(browser) {
  const bad = [];
  for (const mode of ['prop-down', 'truck-late']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.route(/\/models\/barrel_/, (route) => route.abort());
    if (mode === 'truck-late') await ctx.route(/\/models\/truck_/, async (route) => { await new Promise((r) => setTimeout(r, 12000)); return route.continue(); });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${BASE}/?model=F1200`);
    await ready(page);
    const st = () => page.evaluate(() => { const b = document.querySelector('[data-view=show_vehicle]'); return { disabled: !!b?.disabled, loading: !!b?.classList.contains('is-loading'), busy: b?.getAttribute('aria-busy'), truck: !!window.__fiboScene?.vehicleMeshes?.() }; });
    const first = await st();
    if (mode === 'truck-late' && !(first.disabled && first.loading && first.busy === 'true')) bad.push(`${mode}: al arrancar sin camión los botones no muestran "cargando" (${JSON.stringify(first)})`);
    await page.waitForFunction(() => { const b = document.querySelector('[data-view=show_vehicle]'); return b && !b.disabled && !!window.__fiboScene?.vehicleMeshes?.(); }, null, { timeout: 45000 }).catch(() => {});
    const end = await st();
    if (!end.truck || end.disabled || end.loading) bad.push(`${mode}: el camión no quedó en escena con los botones activos (${JSON.stringify(end)})`);
    if (errors.length) bad.push(`${mode}: errores ${errors.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  check(bad.length === 0, `camión: con utilería caída sigue apareciendo; si llega tarde, "cargando" y entra solo${bad.length ? ' — ' + bad.join(' | ') : ''}`);
}

/** Video de la configuración: se arma solo, en orden de armado real, vuelve a la configuración elegida y sin errores. */
async function videoFlow(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${BASE}/?model=FS1200&hopper_extended_sides=1&vibrators=2&bulk_bag_splitters=2&hopper_cover=automated&conveyor_length=14&discharge_height=4&custom_color=ral_5010`);
  await ready(page);
  const menu = await page.locator('#video-btn').count();
  const before = await page.evaluate(() => window.__fibo.state());
  const r = await page.evaluate(() => window.__fibo.video({ fast: true }));
  const after = await page.evaluate(() => window.__fibo.state());
  const ids = r?.steps ?? [];
  const order = ids.indexOf('bulk_bag_splitters') < ids.indexOf('hopper_cover') && ids.indexOf('vibrators') < ids.indexOf('hopper_cover') && ids.indexOf('conveyor_length') < ids.indexOf('discharge_height') && ids[ids.length - 1] === 'custom_color';
  check(menu === 1 && r && r.size > 20000 && order && r.restored && after.query === before.query && after.total === before.total && errors.length === 0,
    `video de la configuración: ${r ? `${r.ext} ${Math.round(r.size / 1024)} KB, ${ids.length} pasos (${ids.join(' → ')}), vuelve a la configuración ${r.restored}` : 'sin resultado'}${errors.length ? ' — errores: ' + errors.slice(0, 2).join(' | ') : ''}`);
  await ctx.close();
}

async function noPlaceholderVehicle(browser) {
  const bad = [];
  const cases = [];
  for (const model of ['F1200', 'FS1200', 'FP1200']) for (const q of ['low', 'high']) cases.push([model, q, 'block']);
  cases.push(['F1200', 'low', 'slow'], ['F1200', 'high', 'slow']);
  for (const [model, q, mode] of cases) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript((qq) => {
      localStorage.setItem('fibo-collect-quality', qq);
      window.__vehLog = [];
      const f = () => { const s = window.__fiboScene; const v = s?.vehicleMeshes?.(); if (v) window.__vehLog.push(v.glb); requestAnimationFrame(f); };
      requestAnimationFrame(f);
    }, q);
    await ctx.route(/\/models\/truck_/, async (route) => {
      if (mode === 'block') return route.abort();
      await new Promise((r) => setTimeout(r, 4000));
      return route.continue();
    });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/?model=${model}`);
    await ready(page);
    await settle(page, 2500);
    const r = await page.evaluate(() => ({ log: window.__vehLog, now: window.__fiboScene.vehicleMeshes(), disabled: document.querySelector('[data-view=show_vehicle]')?.disabled }));
    const tag = `${model}/${q}/${mode}`;
    if (r.log.some((g) => g === 0)) bad.push(`${tag}: malla de vehículo que no es del GLB`);
    if (mode === 'block' && (r.now || !r.disabled)) bad.push(`${tag}: con el GLB bloqueado hay vehículo o el botón sigue activo`);
    if (mode === 'slow' && (!r.now || r.now.glb === 0 || !r.log.length)) bad.push(`${tag}: con red lenta el camión no está desde el primer frame`);
    await ctx.close();
  }
  check(bad.length === 0, `vehículo: nunca un sustituto (F/FS/FP × low/high, GLB bloqueado y red lenta)${bad.length ? ' — ' + bad.join(' | ') : ''}`);
}

async function desktop(browser) {
  console.log('\nDesktop 1440×900');
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  watch(page, errors);
  const t0 = Date.now();
  await page.goto(BASE + '/');
  await page.locator('#price-total').waitFor();
  check(await total(page) === '€275,000', `shell interactivo con precio por defecto en ${Date.now() - t0} ms`);
  await ready(page);
  check(await page.evaluate(() => document.documentElement.dataset.scene) === 'ready', `escena 3D lista en ${Date.now() - t0} ms`);
  check(await page.locator('#price-disclaimer').innerText() === 'Reference price in EUR, excl. VAT.', 'disclaimer exacto visible');
  check(!(await page.locator('#row-fs_application').isVisible()) && !(await page.locator('#row-inliner_config').isVisible()), 'F1200: "Application" e Inliner ocultos');
  check(await page.evaluate(() => JSON.stringify(window.__fibo.collisions())) === '[]', 'F1200 por defecto: ninguna pieza atraviesa otra');
  check((await page.locator('meta[name=robots]').getAttribute('content')).includes('noindex'), 'meta robots noindex');
  await settle(page, 1500);
  await page.screenshot({ path: `${shots}/desktop-1-inicial.png` });
  await framingPerStep(page, 'desktop');

  // Casos de precio de la sección D
  await page.locator('label[for="opt-model-FP1200"]').click();
  await page.locator('label[for="opt-inliner_config-15x3"]').click();
  check(await total(page) === '€278,500', 'FP1200 + 15x3 = €278,500');
  await settle(page, 1500);
  await page.screenshot({ path: `${shots}/desktop-2-fp-inliner.png` });

  await page.locator('label[for="opt-model-F1200"]').click();
  await step(page, 'aggregates');
  await page.locator('label[for="opt-hopper_extended_sides"]').click();
  check(await total(page) === '€282,200', 'F1200 + laterales extendidos = €282,200');
  await page.locator('label[for="opt-hopper_extended_sides"]').click();

  await step(page, 'cement');
  await page.locator('label[for="opt-conveyor_length-14"]').click();
  await page.locator('label[for="opt-conveyor_type-fixed_800"]').click();
  check(await page.locator('#opt-conveyor_length-12').isChecked(), 'fixed_800 con 14 m se ajusta a 12 m');
  check((await page.locator('#live').innerText()).includes('12 m'), 'aviso de ajuste en la región aria-live');
  check(await total(page) === '€266,500', 'fixed_800 + 12 m = 275.000 − 11.000 + 2.500');
  const lines = await page.locator('#price-lines li').allTextContents();
  check(lines.some((l) => /[−-]€11,000/.test(l)) && lines.some((l) => l.includes('€2,500')), 'desglose muestra −€11,000 y €2,500');
  check(await page.locator('#opt-minimix_kit').isDisabled(), 'mini mix deshabilitado sin cinta hidráulica');
  await page.locator('label[for="opt-conveyor_type-hydraulic_1000"]').click();

  // FS + silo 57
  await step(page, 'model');
  await page.locator('label[for="opt-model-FS1200"]').click();
  check(await page.locator('#row-fs_application').isVisible(), 'FS muestra las tarjetas de aplicación');
  await step(page, 'cement');
  await page.locator('label[for="opt-silo_size-57"]').click();
  await settle(page, 1500);
  await page.screenshot({ path: `${shots}/desktop-3-fs.png` });
  await camera(page, 'silo');
  await settle(page, 1800);
  await page.screenshot({ path: `${shots}/desktop-4-silo-57.png` });
  await camera(page, 'overview');
  await page.locator('[data-view=show_dimensions]').click();
  check(await page.locator('[data-view=show_dimensions]').getAttribute('aria-pressed') === 'true', 'botón de cotas presionado');
  await settle(page, 1800);
  await page.screenshot({ path: `${shots}/desktop-5-cotas.png` });
  await page.locator('[data-view=show_dimensions]').click();

  // Choques en la escena real con todos los opcionales de sitio
  const heavy = { telescopic_chute: true, generator: true, big_bag_silo: true, additive_pumps: 4, recycled_water_pump: true, ph_neutraliser: true, extra_water_storage: true, vibrators: 8 };
  const crashes = [];
  for (const model of ['FS1200', 'FS1800', 'F1200', 'F1800', 'F2200', 'FP1200', 'FP1800', 'FP2200']) {
    for (const chute of [false, true]) {
      const c = await page.evaluate((cfgIn) => { window.__fibo.set(cfgIn); return window.__fibo.collisions(); }, { ...heavy, model, telescopic_chute: chute });
      if (c.length) crashes.push(`${model}${chute ? '+canaleta' : ''}: ${c.join(', ')}`);
    }
  }
  check(crashes.length === 0, `8 modelos × canaleta, con generador, big bag, IBC y accesorios: sin choques${crashes.length ? ' — ' + crashes.slice(0, 3).join(' | ') : ''}`);
  await page.goto(BASE + '/');
  await ready(page);

  // Cambiar cada opción y comparar el total visible con computePrice
  console.log('  recorriendo todas las opciones…');
  const models = ['FS1200', 'F1800', 'FP1800'];
  let changes = 0, mismatches = 0;
  for (const m of models) {
    await step(page, 'model');
    await page.locator(`label[for="opt-model-${m}"]`).click();
    for (const sid of ['aggregates', 'mixing', 'cement', 'payment', 'finish']) {
      await step(page, sid);
      const sec = `#options [data-step-sec=${sid}]`;
      const radios = await page.locator(`${sec} .opt-card input`).evaluateAll((xs) => xs.map((x) => x.id));
      for (const rid of radios) {
        if (await page.locator(`#${rid}`).isDisabled()) continue;
        await page.locator(`label[for="${rid}"]`).click(); changes++;
      }
      const checks = await page.locator(`${sec} .check-card:not(.is-included) input`).evaluateAll((xs) => xs.map((x) => x.id));
      for (const cid of checks) {
        if (await page.locator(`#${cid}`).isDisabled()) continue;
        await page.locator(`label[for="${cid}"]`).click(); changes++;
      }
      for (const b of await page.locator(`${sec} .qty-btn.inc`).all()) {
        if (await b.isDisabled()) continue;
        await b.click(); changes++;
      }
      if (sid === 'cement' && !(await page.locator('#opt-discharge_height').isDisabled())) await page.locator('#opt-discharge_height').fill('3.4');
      for (const sw of await page.locator(`${sec} .swatch`).all()) { await sw.click(); changes++; }
    }
    const shown = await total(page);
    const expected = await page.evaluate(() => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(window.__fibo.total));
    if (shown !== expected) mismatches++;
  }
  await settle(page, 2500);
  check(changes > 60 && mismatches === 0, `${changes} cambios de opción; total visible = computePrice`);
  const dbg = await page.evaluate(() => window.__fibo.debug());
  check(dbg && dbg.plant.length > 5, `escena reconstruida tras los cambios (tier ${dbg?.tier?.[0]})`);

  // Cotización
  await page.goto(BASE + '/');
  await ready(page);
  await page.locator('label[for="opt-model-F1200"]').click();
  await step(page, 'aggregates');
  await page.locator('label[for="opt-hopper_extended_sides"]').click();
  await page.locator('#quote-button').click();
  const dlg = page.locator('dialog.quote');
  await dlg.waitFor();
  await page.locator('dialog.quote button[type=submit]').click();
  check(await page.locator('#q-name-err').isVisible() && await page.locator('#q-consent-err').isVisible(), 'validación del formulario');
  check(await page.evaluate(() => document.activeElement?.id) === 'q-name', 'foco en el primer campo inválido');
  await page.fill('#q-name', 'E2E Test');
  check(!(await page.locator('#q-name-err').isVisible()), 'el error de nombre se borra al completarlo');
  await page.fill('#q-email', 'no-es-un-email');
  check((await page.locator('#q-email-err').innerText()) === 'Enter a valid email address.', 'email inválido: mensaje de formato en vivo');
  await page.fill('#q-email', 'e2e@example.com');
  await page.locator('label[for="q-consent"]').click();
  check(!(await page.locator('#q-email-err').isVisible()) && !(await page.locator('#q-consent-err').isVisible()), 'errores de email y consentimiento se borran al corregir');
  await page.fill('#q-company', 'E2E Ltd');
  await page.fill('#q-country', 'Denmark');
  await page.fill('#q-message', 'Automated test');
  check(await page.locator('dialog.quote .field-error:visible').count() === 0, 'formulario completo: ningún error visible');
  await page.screenshot({ path: `${shots}/desktop-6-cotizacion.png` });
  await page.locator('dialog.quote button[type=submit]').click();
  await page.locator('.quote-status.ok').waitFor({ timeout: 15000 });
  const okText = await page.locator('.quote-status.ok').innerText();
  const id = (okText.match(/[0-9a-f-]{36}/) ?? [])[0];
  check(!!id, `cotización enviada (id ${id})`);
  if (id) {
    const out = execSync(`npx wrangler d1 execute fibo-collect-demo-quotes --local --json --command "SELECT server_total, client_total, totals_differ, status FROM quotes WHERE id = '${id}'"`, { cwd: root, env, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    const row = JSON.parse(out)[0].results[0];
    check(row && row.server_total === 282200 && row.client_total === 282200 && row.totals_differ === 0 && row.status === 'new', 'pedido guardado en D1 con total del servidor');
  }
  // El aviso sin destinatario y la ausencia de datos personales en el log se prueban en tests/worker.test.ts.
  check(!/e2e@example.com/.test(devLog), 'el log del Worker no contiene datos personales');
  await page.keyboard.press('Escape');
  check(await page.evaluate(() => document.activeElement?.id) === 'quote-button', 'Esc cierra y el foco vuelve al botón');
  await page.locator('#price-details-btn').click();
  await page.locator('#price-details').waitFor();
  await settle(page, 400);
  await page.screenshot({ path: `${shots}/desktop-7-precio.png` });
  await page.keyboard.press('Escape');

  // Comparar, resumen, compartir y datos técnicos
  await page.locator('#compare-fab').click();
  await page.locator('#compare').waitFor();
  // la tabla de los 8 modelos es la pestaña "Pre-built models" (la de por defecto es "My configurations")
  await page.locator('#cmpx-tab-models').click();
  await page.locator('#compare [data-select-model]').first().waitFor();
  check(await page.locator('#compare #cmpx-panel-models thead th').count() === 9, 'comparador: 8 modelos en columnas (Pre-built models)');
  const fpFrom = await page.evaluate(() => [...document.querySelectorAll('#compare tbody tr')].find((r) => r.querySelector('th')?.textContent === 'Base price')?.textContent ?? '');
  const cardFrom = await page.locator('label[for="opt-model-FP1200"] .from').innerText();
  check(fpFrom.includes('from €278,500incl. smallest Inliner (3 × 15 m³)') && !fpFrom.includes('+ Inliner') && cardFrom.startsWith('from €278,500 · incl. smallest Inliner'), 'FP: "from" incluye el Inliner más chico (comparador y tarjeta)');
  await settle(page, 400);
  await page.screenshot({ path: `${shots}/desktop-8-comparar.png` });
  await page.locator('[data-select-model=FP1800]').click();
  check(await page.evaluate(() => window.__fibo.selection.model) === 'FP1800', 'comparador: "Select this model" cambia el modelo');
  await page.locator('#summary-button').click();
  await page.locator('#summary-modal').waitFor();
  check((await page.locator('#summary-modal dd[data-key=model]').innerText()).startsWith('FP1800'), 'resumen modal con el modelo elegido');
  await settle(page, 400);
  await page.screenshot({ path: `${shots}/desktop-9-resumen.png` });
  await page.locator('#summary-share').click();
  await page.locator('#share-modal').waitFor();
  const shared = await page.locator('#share-url').inputValue();
  check(shared.includes('model=FP1800'), `enlace para compartir con la configuración (${shared.slice(shared.indexOf('?'))})`);
  await page.keyboard.press('Escape');
  const p2 = await ctx.newPage();
  await p2.goto(shared);
  await p2.locator('#price-total').waitFor();
  check(await p2.evaluate(() => window.__fibo.selection.model) === 'FP1800' && await total(p2) === await total(page), 'el enlace abre la misma configuración y precio');
  await p2.close();
  await page.locator('#tab-technical').click();
  check(await page.locator('#pane-technical tbody tr').count() >= 12 && await page.locator('#pane-technical .status').count() >= 12, 'datos técnicos con estado por fila');
  await page.screenshot({ path: `${shots}/desktop-10-datos-tecnicos.png` });
  await page.locator('#tab-configure').click();

  // API: origen ajeno y honeypot
  const r403 = await fetch(BASE + '/api/quote', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' }, body: '{}' });
  check(r403.status === 403, 'API rechaza otro origen (403)');
  const robots = await (await fetch(BASE + '/robots.txt')).text();
  const head = await fetch(BASE + '/');
  check(robots.includes('Disallow: /') && (head.headers.get('x-robots-tag') ?? '').includes('noindex'), 'robots.txt y X-Robots-Tag noindex');

  check(errors.length === 0, `cero errores de consola${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
  await ctx.close();
}

async function mobile(browser) {
  console.log('\nCelular 390 px');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  watch(page, errors);
  await page.goto(BASE + '/');
  await ready(page);
  await settle(page, 1500);
  await page.screenshot({ path: `${shots}/mobile-1-inicial.png` });
  await framingPerStep(page, 'celular');
  await page.waitForFunction(() => window.__fibo.debug()?.media?.[0] === 'true', null, { timeout: 60000 });
  await paintColors(page, 'celular low');
  const tier = await page.evaluate(() => window.__fibo.debug().tier);
  console.log(`    (celular: ${tier.join(' ')}, devicePixelRatio 2)`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check(!overflow, 'sin scroll horizontal a 390 px');
  await page.evaluate(() => window.__fibo.set({ model: 'FP1200', inliner_config: '15x3' }));
  await settle(page, 1800);
  await page.screenshot({ path: `${shots}/mobile-2-fp-inliner.png` });
  await page.evaluate(() => window.__fibo.set({ model: 'FS1200', silo_size: '57' }));
  await settle(page, 1800);
  await page.screenshot({ path: `${shots}/mobile-3-fs-silo-57.png` });
  await page.evaluate(() => window.__fibo.view({ show_dimensions: true }));
  await settle(page, 1500);
  await page.screenshot({ path: `${shots}/mobile-4-cotas.png` });
  check(await page.locator('#bar-disclaimer').isVisible(), 'celular: barra inferior con disclaimer');
  await page.locator('.bar-price').click();
  await page.locator('#price-details').waitFor();
  await settle(page, 400);
  await page.screenshot({ path: `${shots}/mobile-5-precio.png` });
  check(await page.locator('#details-summary').isVisible() && await page.locator('#details-quote').isVisible(), 'celular: la hoja de precio tiene Summary y Order');
  await page.locator('#details-quote').click();
  await page.locator('dialog.quote').waitFor();
  check(await page.locator('dialog.quote').isVisible(), 'celular: cotización desde la hoja de precio');
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__fibo.step(1));
  await settle(page, 1500);
  await page.screenshot({ path: `${shots}/mobile-7-paso-aridos.png`, fullPage: true });
  await page.evaluate(() => window.__fibo.step(5));
  await page.locator('#bar-primary').click();
  await page.locator('dialog.quote').waitFor();
  await page.screenshot({ path: `${shots}/mobile-6-cotizacion.png` });
  const small = await page.evaluate(() => [...document.querySelectorAll('button, .card-body, .swatch, .check-card, input[type=range]')]
    .filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden')
    .map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && (r.height < 43.5 || r.width < 43.5)).length);
  check(small === 0, `objetivos táctiles ≥ 44 px (${small} más chicos)`);
  check(errors.length === 0, `cero errores de consola${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
  await ctx.close();
}

async function resilience(browser) {
  console.log('\nRendimiento y resiliencia');
  // CLS y segunda visita sin red (service worker)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  watch(page, errors);
  await page.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto(BASE + '/');
  await ready(page);
  await page.waitForFunction(() => window.__fibo.debug()?.media?.[0] === 'true', null, { timeout: 30000 });
  await settle(page, 1000);
  const cls = await page.evaluate(() => window.__cls);
  check(cls < 0.05, `CLS ${cls.toFixed(3)} < 0,05`);
  const f0 = Number((await page.evaluate(() => window.__fibo.debug().frames))[0]);
  await settle(page, 1500);
  const f1 = Number((await page.evaluate(() => window.__fibo.debug().frames))[0]);
  check(f0 > 0 && f1 === f0, `render on demand: en reposo 0 frames (${f1 - f0} en 1,5 s)`);
  await page.evaluate(() => window.__fibo.set({ discharge_height: 3.4 }));
  await settle(page, 800);
  const f2 = Number((await page.evaluate(() => window.__fibo.debug().frames))[0]);
  check(f2 > f1, `un cambio de configuración dibuja frames (${f2 - f1})`);
  // Cola de render tras interactuar: 0 frames entre 1,5 s y 3,5 s después de soltar la cámara o apagar la rotación
  const frames = async () => Number((await page.evaluate(() => window.__fibo.debug().frames))[0]);
  const box = await page.locator('#stage canvas').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width / 2 + i * 25, box.y + box.height / 2 + i * 4);
  await page.mouse.up();
  await settle(page, 1500);
  const d0 = await frames();
  await settle(page, 2000);
  const d1 = await frames();
  check(d1 === d0, `tras arrastrar la cámara: 0 frames entre 1,5 y 3,5 s (${d1 - d0})`);
  await page.locator('#more-btn').click();
  await page.locator('[data-view=auto_rotate]').click();
  await settle(page, 1200);
  await page.locator('[data-view=auto_rotate]').click();
  await page.keyboard.press('Escape');
  await settle(page, 1500);
  const r0 = await frames();
  await settle(page, 2000);
  const r1 = await frames();
  check(r1 === r0, `tras apagar la rotación: 0 frames entre 1,5 y 3,5 s (${r1 - r0})`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await settle(page, 1500);
  await ctx.setOffline(true);
  await page.reload();
  await page.locator('#price-total').waitFor({ timeout: 15000 });
  await ready(page);
  const off = await page.evaluate(() => ({ scene: document.documentElement.dataset.scene, ctrl: !!navigator.serviceWorker.controller }));
  check(off.scene === 'ready' && off.ctrl, `segunda visita sin red: shell y 3D desde el service worker (${JSON.stringify(off)})`);
  await ctx.setOffline(false);
  check(errors.filter((e) => !/Failed to load resource|net::ERR_INTERNET_DISCONNECTED/.test(e)).length === 0, `cero errores de consola${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`);
  await ctx.close();

  // Movimiento reducido: sin auto-rotación
  const rm = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const p2 = await rm.newPage();
  await p2.goto(BASE + '/');
  await ready(p2);
  check(await p2.locator('[data-view=auto_rotate]').count() === 0, 'prefers-reduced-motion: sin control de auto-rotación');
  await rm.close();

  // Sin WebGL: mensaje y configurador funcional
  const nogl = await chromium.launch({ args: ['--disable-3d-apis', '--disable-webgl', '--disable-gpu'] });
  const p3 = await nogl.newPage({ viewport: { width: 1280, height: 800 } });
  const e3 = [];
  watch(p3, e3);
  await p3.goto(BASE + '/');
  await p3.waitForFunction(() => document.documentElement.dataset.scene === 'fallback', null, { timeout: 30000 });
  check((await p3.locator('.placeholder-text').innerText()).startsWith('Your browser cannot display the 3D view'), 'sin WebGL: ui.app.webgl_fallback');
  await p3.locator('label[for="opt-model-FP1200"]').click();
  check(await p3.locator('#price-total').getAttribute('data-total') === '€278,500', 'sin WebGL: el configurador sigue funcionando');
  check(e3.length === 0, 'sin WebGL: cero errores de consola');
  await nogl.close();
}

/** ΔE (CIE76) entre dos colores sRGB 0–255. */
function deltaE(a, b) {
  const lab = ([r, g, bb]) => {
    const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const [R, G, B] = [f(r), f(g), f(bb)];
    const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
    const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    return [116 * h(Y) - 16, 500 * (h(X) - h(Y)), 200 * (h(Y) - h(Z))];
  };
  const [L1, a1, b1] = lab(a), [L2, a2, b2] = lab(b);
  return Math.hypot(L1 - L2, a1 - a2, b1 - b2);
}

/** La pintura iluminada por el sol queda a ΔE < 10 de la muestra del paso 6, en Site y Studio, para los 6 colores. */
async function paintColors(page, label) {
  const swatch = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#row-custom_color label')].map((l) => [l.getAttribute('for').replace('opt-custom_color-', ''), getComputedStyle(l.querySelector('i')).backgroundColor.match(/\d+/g).map(Number)])));
  const bad = [], all = [];
  for (const env of ['site', 'studio']) {
    await page.evaluate((e) => window.__fibo.view({ environment: e }), env);
    for (const c of Object.keys(swatch)) {
      await page.evaluate((cc) => window.__fibo.set({ custom_color: cc }), c);
      await settle(page, 600);
      const got = await page.evaluate(() => window.__fibo.paintProbe());
      const d = deltaE(got, swatch[c]);
      all.push(`${env}/${c} ${d.toFixed(1)}`);
      if (!(d < 10)) bad.push(`${env}/${c} ΔE ${d.toFixed(1)} (${got})`);
    }
  }
  await page.evaluate(() => { window.__fibo.view({ environment: 'site' }); window.__fibo.set({ custom_color: 'fibo_yellow' }); });
  console.log(`    (${label}: ${all.join(', ')})`);
  check(bad.length === 0, `${label}: pintura al sol a ΔE < 10 de la muestra (6 colores × Site/Studio)${bad.length ? ' — ' + bad.join(' | ') : ''}`);
}

/**
 * Color tras cambios de tier (bug del cliente: elegir Low y después un color dejaba la planta amarilla).
 * Para low, medium y high: 6 colores a ΔE < 10. Además: color elegido antes de cambiar de tier (por la UI,
 * a un tier igual al actual y a uno distinto) y colores elegidos por la UI en el paso 6.
 */
async function paintAcrossTiers(page) {
  const swatch = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#row-custom_color label')].map((l) => [l.getAttribute('for').replace('opt-custom_color-', ''), getComputedStyle(l.querySelector('i')).backgroundColor.match(/\d+/g).map(Number)])));
  const bad = [];
  const probe = async (c, tag) => {
    await settle(page, 700);
    const got = await page.evaluate(() => window.__fibo.paintProbe());
    const d = got && got.length ? deltaE(got, swatch[c]) : 999;
    if (!(d < 10)) bad.push(`${tag} ${c} ΔE ${d.toFixed(1)}`);
  };
  for (const q of ['low', 'medium', 'high']) {
    await page.evaluate((qq) => window.__fibo.view({ quality: qq }), q);
    await page.waitForFunction(() => window.__fibo.debug()?.state?.[0] === 'busy:false', null, { timeout: 30000 });
    await settle(page, 1500);
    for (const c of Object.keys(swatch)) { await page.evaluate((cc) => window.__fibo.set({ custom_color: cc }), c); await probe(c, q); }
  }
  // color ya elegido y cambio de tier desde el menú (Low dos veces: igual y distinto)
  await page.evaluate(() => window.__fibo.set({ custom_color: 'ral_3020' }));
  for (const q of ['low', 'low', 'high', 'auto']) {
    await page.locator('#more-btn').click(); await page.locator(`[data-quality=${q}]`).click(); await page.keyboard.press('Escape');
    await settle(page, 2500);
    await probe('ral_3020', `tras ${q}`);
  }
  // por la UI, en el paso 6, después de elegir Low
  await page.locator('#more-btn').click(); await page.locator('[data-quality=low]').click(); await page.keyboard.press('Escape');
  await settle(page, 2000);
  await step(page, 'finish');
  for (const c of Object.keys(swatch)) { await page.locator(`label[for="opt-custom_color-${c}"]`).click(); await probe(c, 'UI low'); }
  await page.locator('#more-btn').click(); await page.locator('[data-quality=high]').click(); await page.keyboard.press('Escape');
  await page.locator('label[for="opt-custom_color-fibo_yellow"]').click();
  await step(page, 'model');
  check(bad.length === 0, `color tras cambios de tier (low/medium/high, mismo tier, UI): ΔE < 10${bad.length ? ' — ' + bad.slice(0, 4).join(' | ') : ''}`);
}

/** Capturas para el cliente en calidad alta (AO, sombras suaves): vistas de cámara y FP. */
async function captures(browser) {
  console.log('\nCapturas en calidad alta');
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem('fibo-collect-quality', 'high'));
  const page = await ctx.newPage();
  const errors = [];
  watch(page, errors);
  await page.goto(BASE + '/');
  await ready(page);
  await page.waitForFunction(() => window.__fibo.debug()?.media?.[0] === 'true', null, { timeout: 60000 });
  await settle(page, 3500);
  await page.screenshot({ path: `${shots}/desktop-1-inicial-high.png` });
  await paintColors(page, 'high');
  await paintAcrossTiers(page);
  for (const cam of ['plant', 'conveyor', 'kiosk']) {
    await camera(page, cam);
    await settle(page, 3500);
    await page.screenshot({ path: `${shots}/desktop-vista-${cam}.png` });
  }
  await page.evaluate(() => window.__fibo.camera('vehicle'));
  await settle(page, 3500);
  await page.screenshot({ path: `${shots}/desktop-pickup-lateral.png` });
  // "See it in action": el botón arranca el ciclo, el montón de hormigón crece en la caja y al terminar vuelve el reposo
  await page.click('#action-btn');
  await page.waitForTimeout(4500);
  const mid = await page.evaluate(() => ({ pressed: document.getElementById('action-btn').getAttribute('aria-pressed'), running: window.__fibo.actionRunning() }));
  await page.screenshot({ path: `${shots}/desktop-see-it-in-action.png` });
  await page.waitForFunction(() => !window.__fibo.actionRunning(), null, { timeout: 30000 }); // la secuencia dura 11,75–12,75 s
  await page.waitForTimeout(3000); // vuelta de la cámara y frame final
  const end = await page.evaluate(() => ({ pressed: document.getElementById('action-btn').getAttribute('aria-pressed'), running: window.__fibo.actionRunning(), heap: window.__fibo.heapScale() }));
  const fa = Number((await page.evaluate(() => window.__fibo.debug().frames))[0]);
  await page.waitForTimeout(1500);
  const fb = Number((await page.evaluate(() => window.__fibo.debug().frames))[0]);
  check(mid.pressed === 'true' && mid.running && end.pressed === 'false' && !end.running && end.heap > 0.2 && fb - fa <= 2,
    `See it in action: corre (${mid.running}), termina (${!end.running}), montón ${end.heap?.toFixed?.(2)} m, ${fb - fa} frames en reposo después`);
  // Overview activo y cambio a FP2200: el preset se vuelve a aplicar con el ángulo de FP
  await camera(page, 'overview');
  await settle(page, 1500);
  await page.locator('label[for="opt-model-FP2200"]').click();
  await settle(page, 5000);
  const az = await page.evaluate(() => { const p = window.__fibo.pose(); return Math.round(Math.atan2(p[2] - p[5], p[0] - p[3]) * 180 / Math.PI); });
  check(Math.abs(az - (-64)) <= 3, `FP2200 tras cambiar de modelo: overview con el azimut de FP (${az}°)`);
  await page.screenshot({ path: `${shots}/desktop-fp2200-overview.png` });
  check(errors.length === 0, `calidad alta: cero errores de consola${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`);
  await ctx.close();
}

/** F-006: en teléfonos (320/360/390/412 px, táctil) ningún paso desborda a lo ancho (scrollWidth ≤ innerWidth). */
async function noSideScroll(browser) {
  const bad = [], orders = [];
  for (const width of [320, 360, 390, 412]) {
    const ctx = await browser.newContext({ viewport: { width, height: 640 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/?model=FP2200&inliner_config=10x8&vibrators=8&generator=1`);
    await page.waitForSelector('.step-btn');
    for (let i = 0; i < 6; i++) {
      await page.locator('.step-btn').nth(i).click();
      await settle(page, 300);
      const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, vw: document.documentElement.clientWidth, right: Math.max(...[...document.querySelectorAll('.step-btn, .tb-btn')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect().right)) }));
      if (r.sw > r.iw || r.sw > width || r.right > width + 0.5) bad.push(`${width} px paso ${i + 1}: ancho ${r.sw}/${r.iw}, borde ${Math.round(r.right)}`);
    }
    // último paso: el botón principal de la barra dice "Order" y no crece (una línea, ≤ 52 px de alto)
    const ob = await page.evaluate(() => { const b = document.querySelector('.mbar .btn-primary'); const r = b?.getBoundingClientRect(); return { text: b?.textContent?.trim(), h: r ? Math.round(r.height) : 0, right: r ? r.right : 0 }; });
    if (ob.text !== 'Order' || ob.h > 52 || ob.right > width) orders.push(`${width} px: "${ob.text}" alto ${ob.h} borde ${Math.round(ob.right)}`);
    await ctx.close();
  }
  check(bad.length === 0, `celular 320/360/390/412 px: sin desborde horizontal en los 6 pasos${bad.length ? ' — ' + bad.slice(0, 4).join(' | ') : ''}`);
  check(orders.length === 0, `celular 320/360/390/412 px: el botón final dice "Order" en una línea${orders.length ? ' — ' + orders.join(' | ') : ''}`);
}

/** Última configuración: recargar sin parámetros la recupera; Start new vuelve al default; el enlace manda; sin storage no rompe. */
async function lastConfig(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, keepLast: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${BASE}/`);
  await ready(page);
  await page.evaluate(() => { window.__fibo.set({ model: 'FP2200', inliner_config: '25x6', wattmeter: true, dust_filter: true }); window.__fibo.step(3); });
  await settle(page, 900);
  const before = await page.evaluate(() => window.__fibo.state());
  await page.goto(`${BASE}/`);
  const note = await page.locator('#restore-note').waitFor({ timeout: 8000 }).then(() => true, () => false);
  const after = await page.evaluate(() => window.__fibo.state());
  const clicked = await page.evaluate(() => { const b = document.querySelector('#restore-start-new'); b?.click(); return !!b; });
  await ready(page);
  check(before.query !== '' && after.query === before.query && after.total === before.total && after.step === 3 && note, `recargar sin parámetros recupera la configuración, el total y el paso, con aviso (${after.query}, ${after.total})`);
  check(clicked, 'el aviso tiene "Start new"');
  await settle(page, 700);
  const fresh = await page.evaluate(() => window.__fibo.state());
  await page.goto(`${BASE}/`);
  await ready(page);
  await settle(page, 500);
  const fresh2 = await page.evaluate(() => window.__fibo.state());
  check(fresh.query === '' && fresh.step === 0 && fresh2.query === '' && !(await page.locator('#restore-note').count()), 'Start new: vuelve al default y sigue así al recargar');
  await page.evaluate(() => window.__fibo.set({ model: 'F1800', wattmeter: true }));
  await settle(page, 700);
  await page.goto(`${BASE}/?model=FS1200`);
  await ready(page);
  await settle(page, 500);
  const linked = await page.evaluate(() => window.__fibo.state());
  check(linked.query === '?model=FS1200' && !(await page.locator('#restore-note').count()), `el enlace compartido manda sobre lo guardado (${linked.query})`);
  const saved = await page.evaluate(() => localStorage.getItem('fibo-collect:last-config') ?? '');
  check(!/@|name|email|phone|company/i.test(saved), 'lo guardado no tiene datos personales');
  await ctx.close();
  // almacenamiento bloqueado (getItem/setItem lanzan): la app arranca sin errores
  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, keepLast: true });
  await ctx2.addInitScript(() => {
    const boom = () => { throw new DOMException('blocked', 'SecurityError'); };
    Object.defineProperty(window, 'localStorage', { get: boom, configurable: true });
  });
  const p2 = await ctx2.newPage();
  const errs2 = [];
  p2.on('pageerror', (e) => errs2.push(e.message));
  await p2.goto(`${BASE}/`);
  await ready(p2);
  await p2.evaluate(() => window.__fibo.set({ model: 'F2200' }));
  await settle(p2, 700);
  const st2 = await p2.evaluate(() => window.__fibo.state());
  check(errs2.length === 0 && st2.query === '?model=F2200', `sin almacenamiento: funciona y sin errores${errs2.length ? ': ' + errs2.slice(0, 2).join(' | ') : ''}`);
  await ctx2.close();
  // aviso en celular: no desborda ni tapa la barra inferior
  const bad = [];
  for (const width of [320, 360, 390]) {
    const c = await browser.newContext({ viewport: { width, height: 640 }, hasTouch: true, isMobile: true, keepLast: true });
    await c.addInitScript(() => { try { localStorage.setItem('fibo-collect:last-config', JSON.stringify({ v: 1, query: '?model=FP2200&inliner_config=10x8&vibrators=8&generator=1', step: 5 })); } catch {} });
    const p = await c.newPage();
    await p.goto(`${BASE}/`);
    await p.waitForSelector('#restore-note');
    await settle(p, 400);
    const r = await p.evaluate(() => { const n = document.querySelector('#restore-note').getBoundingClientRect(), b = document.querySelector('.mbar')?.getBoundingClientRect(); return { sw: document.documentElement.scrollWidth, n: [n.left, n.right, n.bottom], bar: b ? b.top : 1e9 }; });
    if (r.sw > width || r.n[0] < 0 || r.n[1] > width || r.n[2] > r.bar) bad.push(`${width}: ${JSON.stringify(r)}`);
    await c.close();
  }
  check(bad.length === 0, `aviso de configuración recuperada en 320/360/390 px: sin desborde y sin tapar la barra${bad.length ? ' — ' + bad.join(' | ') : ''}`);
  check(errors.length === 0, `última configuración: cero errores de consola${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`);
}

try {
  await waitServer();
  const browser = await chromium.launch(LAUNCH);
  // Visitante nuevo por defecto: cada página arranca sin "última configuración" guardada (las pruebas que la
  // usan crean su contexto con keepLast: true).
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (opts = {}) => {
    const { keepLast, ...rest } = opts;
    const ctx = await newContext(rest);
    if (!keepLast) await ctx.addInitScript(() => { try { localStorage.removeItem('fibo-collect:last-config'); } catch { /* bloqueado */ } });
    return ctx;
  };
  // E2E_ONLY=noSideScroll,noPageJump,mobile: corre solo esas partes (publicaciones de solo CSS)
  const only = (process.env.E2E_ONLY ?? '').split(',').filter(Boolean);
  if (only.length) {
    const parts = { videoFlow, vehicleLate, noPlaceholderVehicle, noSideScroll, noPageJump, mobile, compareFlow, desktop, resilience, gpuRecovery, lastConfig, actionSuite: (b) => actionSuite(b, { BASE, shots, check, watch, ready, settle }) };
    for (const k of only) await parts[k](browser);
  } else {
  await noSideScroll(browser);
  await lastConfig(browser);
  await noPageJump(browser);
  await compareFlow(browser);
  await staleChunk(browser);
  await gpuRecovery(browser);
  await noPlaceholderVehicle(browser);
  await vehicleLate(browser);
  await videoFlow(browser);
  await desktop(browser);
  await captures(browser);
  await actionSuite(browser, { BASE, shots, check, watch, ready, settle });
  await mobile(browser);
  await resilience(browser);
  }
  await browser.close();
} catch (e) {
  failures.push(String(e?.stack ?? e));
  console.error(e);
} finally {
  stopDev();
}
console.log(failures.length ? `\ne2e: FALLA (${failures.length})` : '\ne2e: OK');
process.exit(failures.length ? 1 : 0);
