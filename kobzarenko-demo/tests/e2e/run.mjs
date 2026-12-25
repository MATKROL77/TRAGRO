// e2e con Playwright contra el Worker local (wrangler dev + D1 local).
// Verifica: cero errores de consola, precio de cada opción contra un oráculo independiente, reglas con aviso,
// disponibilidad por modelo, pedido guardado en D1, comparador, resumen, compartir, última configuración,
// See it in action, cámaras, escenas, cotas, tractor, calidad, render a demanda, celular (320/360/390/412),
// sin WebGL y recuperación de la GPU. Deja capturas en auditoria/capturas.
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const shots = resolve(root, 'auditoria/capturas');
mkdirSync(shots, { recursive: true });
// E2E_PORT: para correr partes a la vez en copias separadas de la carpeta
const PORT = Number(process.env.E2E_PORT) || 8799;
const BASE = `http://127.0.0.1:${PORT}`;
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' };
const failures = [];
const check = (ok, msg) => { if (ok) console.log(`  ✓ ${msg}`); else { console.log(`  ✗ ${msg}`); failures.push(msg); } };
const CFG = JSON.parse(readFileSync(resolve(root, 'src/config/kobzarenko-config.json'), 'utf8'));
const QUALITY_KEY = 'kobzarenko-tzp-quality';
const fmt = (n) => new Intl.NumberFormat(CFG.pricing.locale, { style: 'currency', currency: CFG.pricing.currency, maximumFractionDigits: 0 }).format(n);

/** Oráculo de precio independiente del código de la app: suma a mano desde el JSON. */
function oracle(sel) {
  const model = String(sel.model);
  const m = CFG.models.find((x) => x.id === model);
  const P = CFG.pricing.options;
  const allows = (id) => { const o = CFG.options.find((x) => x.id === id); return !o.applies_to || o.applies_to.includes(model); };
  let total = CFG.pricing.models[model].base;
  total += P.rear_unit.values[sel.rear_unit];
  if (sel.shaft_set === true) total += P.shaft_set.price;
  if (sel.extensions === true) total += P.extensions.by_model[model];
  total += P.cover.values_by_model[model][sel.cover];
  total += P.tyres.values[sel.tyres] * m.axles * 2;
  if (allows('suspension')) total += P.suspension.values[sel.suspension];
  if (allows('steering_axle') && sel.steering_axle === true) total += P.steering_axle.price;
  return total;
}

console.log('D1 local: migraciones');
execSync('npx wrangler d1 migrations apply kobzarenko-tzp-demo-orders --local', { cwd: root, env, stdio: 'ignore' });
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
    if (/Texto faltante en ui/.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
}

const LAUNCH = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] };
const total = (page) => page.locator('#price-total').getAttribute('data-total');
const step = (page, id) => page.locator(`[data-step=${id}]`).click();
const settle = (page, ms = 900) => page.waitForTimeout(ms);
const ready = (page, ms = 120000) => page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: ms });
const idle = (page) => page.waitForFunction(() => !window.__kz.debug || window.__kz.debug()?.state?.[0] !== 'busy:true', null, { timeout: 60000 }).catch(() => {});
const sel = (page) => page.evaluate(() => ({ ...window.__kz.selection }));
const frames = async (page) => Number((await page.evaluate(() => window.__kz.debug()?.frames))?.[0] ?? NaN);
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
async function newPage(browser, viewport, quality = 'low', extra = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, ...extra });
  await ctx.addInitScript(([k, q]) => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, q); } catch { /* */ } }, [QUALITY_KEY, quality]);
  const page = await ctx.newPage();
  const errors = [];
  watch(page, errors);
  return { ctx, page, errors };
}

// ---------------------------------------------------------------- Escritorio
async function desktop(browser) {
  console.log('\nEscritorio 1440×900');
  const { ctx, page, errors } = await newPage(browser, { width: 1440, height: 900 });
  const t0 = Date.now();
  await page.goto(BASE + '/');
  await page.locator('#price-total').waitFor();
  check(await total(page) === fmt(CFG.pricing.models['TZP-39'].base), `shell interactivo con el precio por defecto (${await total(page)}) en ${Date.now() - t0} ms`);
  check(await page.locator('#price-disclaimer').innerText() === 'Indicative price, excl. VAT', 'línea bajo el precio exacta');
  check(await page.locator('#quote-button').innerText() === 'Order', 'botón principal "Order"');
  check((await page.locator('meta[name=robots]').getAttribute('content')).includes('noindex'), 'meta noindex');
  await ready(page);
  check(true, `escena 3D lista en ${Date.now() - t0} ms`);
  await settle(page, 1500);
  await page.screenshot({ path: `${shots}/desktop-1-inicio.jpg`, quality: 82 });
  check(JSON.stringify(await page.evaluate(() => window.__kz.collisions())) === '[]', 'TZP-39 por defecto: ninguna pieza atraviesa otra');

  // KPIs y pasos
  const kpis = await page.locator('.pcard-kpis b').allInnerTexts();
  check(kpis.join('|') === '30 t|40 m³|250–300 hp', `KPIs del TZP-39 (${kpis.join(' | ')})`);
  check(await page.locator('.step-btn').count() === 5, 'cinco pasos');

  // Precios de control del archivo de datos, por la interfaz de pruebas
  for (const c of CFG.pricing.checks) {
    await page.evaluate((cfgIn) => { window.__kz.set({ model: 'TZP-39', rear_unit: 'tailgate', shaft_set: false, extensions: false, cover: 'none', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false }); window.__kz.set(cfgIn); }, c.config);
    check(await total(page) === fmt(c.total), `precio de control "${c.name}" = ${fmt(c.total)}`);
  }
  await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'tailgate', shaft_set: false, extensions: false, cover: 'none', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false }));

  // Cada opción por clic real, en cada modelo, contra el oráculo
  let clicks = 0, bad = [];
  for (const m of CFG.models) {
    await step(page, 'model');
    await page.locator(`label[for="opt-model-${m.id}"]`).click();
    for (const st of CFG.steps.filter((s) => s.groups.length && s.id !== 'model')) {
      await step(page, st.id);
      for (const o of CFG.options.filter((x) => st.groups.includes(x.group))) {
        const row = page.locator(`#row-${o.id}`);
        if (!(await row.isVisible())) continue;
        if (o.type === 'boolean') {
          const input = page.locator(`#opt-${o.id}`);
          if (await input.isDisabled()) continue;
          for (let k = 0; k < 2; k++) {
            await page.locator(`label[for="opt-${o.id}"]`).click();
            clicks++;
            const s = await sel(page);
            if (await total(page) !== fmt(oracle(s))) bad.push(`${m.id} ${o.id}=${s[o.id]}: ${await total(page)} ≠ ${fmt(oracle(s))}`);
          }
        } else {
          for (const v of o.values) {
            const input = page.locator(`#opt-${o.id}-${v.id}`);
            const allowed = (!o.applies_to || o.applies_to.includes(m.id) || v.id === CFG.defaults[o.id]) && (!o.value_applies_to?.[v.id] || o.value_applies_to[v.id].includes(m.id));
            if (await input.isDisabled() !== !allowed) bad.push(`${m.id} ${o.id}=${v.id}: habilitado=${!(await input.isDisabled())}, esperado=${allowed}`);
            if (!allowed) continue;
            await page.locator(`label[for="opt-${o.id}-${v.id}"]`).click();
            clicks++;
            const s = await sel(page);
            if (s[o.id] !== v.id) bad.push(`${m.id} ${o.id}=${v.id}: no quedó elegido`);
            if (await total(page) !== fmt(oracle(s))) bad.push(`${m.id} ${o.id}=${v.id}: ${await total(page)} ≠ ${fmt(oracle(s))}`);
          }
          await page.locator(`label[for="opt-${o.id}-${CFG.defaults[o.id]}"]`).click();
        }
      }
    }
    // Vuelve a la base del modelo antes del siguiente
    await page.evaluate(() => window.__kz.set({ rear_unit: 'tailgate', shaft_set: false, extensions: false, cover: 'none', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false }));
  }
  check(bad.length === 0 && clicks > 100, `${clicks} clics de opción en los 7 modelos: precio = oráculo y disponibilidad por modelo${bad.length ? ' — ' + bad.slice(0, 6).join(' | ') : ''}`);
  await idle(page);
  check(JSON.stringify(await page.evaluate(() => window.__kz.collisions())) === '[]', 'tras todos los cambios: sin piezas cruzadas');

  // Regla: unidades a toma de fuerza agregan el juego de cardanes, con aviso
  await step(page, 'model');
  await page.locator('label[for="opt-model-TZP-39"]').click();
  await step(page, 'rear_unit');
  await page.locator('label[for="opt-rear_unit-manure_spreader"]').click();
  const msg = CFG.ui.messages.shaft_set_added;
  check(await page.locator('#opt-shaft_set').isChecked() && await page.locator('#opt-shaft_set').isDisabled(), 'esparcidor: juego de cardanes marcado y fijo');
  check((await page.locator('#toast').innerText()).includes(msg) && (await page.locator('#live').innerText()).includes(msg), 'la regla avisa (aviso visible y región viva)');
  check(await total(page) === fmt(70700), 'TZP-39 + esparcidor + cardanes = €70,700');
  await settle(page, 1200);
  await page.screenshot({ path: `${shots}/desktop-2-esparcidor.jpg`, quality: 82 });
  await page.locator('label[for="opt-rear_unit-tailgate"]').click();
  check(!(await page.locator('#opt-shaft_set').isChecked()) && !(await page.locator('#opt-shaft_set').isDisabled()) && (await page.locator('#toast').innerText()).includes(CFG.ui.messages.shaft_set_removed), 'de vuelta al portón: los cardanes se quitan con aviso y quedan libres');
  check(await total(page) === fmt(55500), 'sin cardanes vuelve a €55,500');

  // Cambio de modelo: lo que no existe vuelve al estándar, con aviso
  await page.evaluate(() => window.__kz.set({ rear_unit: 'beet_reloader', tyres: '650_55_r26_5', suspension: 'hydraulic' }));
  await step(page, 'model');
  await page.locator('label[for="opt-model-TZP-46"]').click();
  const after = await sel(page);
  check(after.rear_unit === 'tailgate' && after.tyres === '560_60_r22_5' && after.suspension === 'leaf' && (await page.locator('#toast').innerText()).includes('TZP-46'), 'TZP-46: cargador, 650/55 e hidráulica vuelven al estándar y se avisa');
  check(await total(page) === fmt(66000), 'TZP-46 base = €66,000');
  await step(page, 'running_gear');
  check(!(await page.locator('#row-suspension').isVisible()) || await page.locator('#opt-suspension-hydraulic').isDisabled(), 'TZP-46: suspensión hidráulica no disponible');
  await settle(page, 1200);
  await page.screenshot({ path: `${shots}/desktop-3-tzp46-tren.jpg`, quality: 82 });

  // Capturas por paso con un modelo cargado
  await page.evaluate(() => window.__kz.set({ model: 'TZP-27', rear_unit: 'reloading_auger', extensions: true, cover: 'guides', tyres: '710_50_r26_5' }));
  for (const [i, st] of CFG.steps.entries()) {
    await step(page, st.id);
    await idle(page);
    await settle(page, 1300);
    const f = await page.evaluate(() => window.__kz.frame?.());
    check(!f || f.ok !== false, `paso ${st.id}: el remolque queda encuadrado en la zona libre del visor`);
    await page.screenshot({ path: `${shots}/desktop-4-paso-${i + 1}-${st.id}.jpg`, quality: 82 });
  }

  // Pedido: validación, envío y registro en D1
  await page.evaluate(() => window.__kz.set({ model: 'TZP-27', rear_unit: 'reloading_auger', extensions: false, cover: 'none', tyres: '560_60_r22_5' }));
  await page.locator('#quote-button').click();
  await page.locator('dialog.quote').waitFor();
  await page.locator('dialog.quote button[type=submit]').click();
  check(await page.locator('#q-name-err').isVisible() && await page.locator('#q-consent-err').isVisible(), 'pedido: validación del formulario');
  check(await page.evaluate(() => document.activeElement?.id) === 'q-name', 'pedido: foco en el primer campo inválido');
  await page.fill('#q-name', 'E2E Test');
  await page.fill('#q-email', 'no-es-un-email');
  check((await page.locator('#q-email-err').innerText()).length > 5, 'pedido: email inválido avisa en vivo');
  await page.fill('#q-email', 'e2e@example.com');
  await page.locator('label[for="q-consent"]').click();
  await page.fill('#q-company', 'AUDIT TEST');
  await page.fill('#q-country', 'Ukraine');
  await page.fill('#q-message', 'Automated test');
  check(await page.locator('dialog.quote .field-error:visible').count() === 0, 'pedido: formulario completo sin errores');
  await page.screenshot({ path: `${shots}/desktop-5-pedido.jpg`, quality: 82 });
  await page.locator('dialog.quote button[type=submit]').click();
  await page.locator('.quote-status.ok').waitFor({ timeout: 15000 });
  const id = ((await page.locator('.quote-status.ok').innerText()).match(/[0-9a-f-]{36}/) ?? [])[0];
  check(!!id, `pedido enviado (id ${id})`);
  const refTotal = await page.locator('.quote-ref-total').innerText().catch(() => '');
  check(refTotal.includes(fmt(49700)), `la confirmación del pedido muestra el total enviado (${refTotal.replace(/\s+/g, ' ')})`);
  if (id) {
    const out = execSync(`npx wrangler d1 execute kobzarenko-tzp-demo-orders --local --json --command "SELECT server_total, client_total, totals_differ, status, config_json FROM quotes WHERE id = '${id}'"`, { cwd: root, env, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    const row = JSON.parse(out)[0].results[0];
    const saved = row ? JSON.parse(row.config_json) : {};
    check(row && row.server_total === 49700 && row.client_total === 49700 && row.totals_differ === 0 && row.status === 'new' && saved.model === 'TZP-27' && saved.rear_unit === 'reloading_auger' && saved.shaft_set === true,
      'pedido guardado en D1 con la configuración completa y el total del servidor (€49,700)');
  }
  check(!/e2e@example\.com/.test(devLog), 'el log del Worker no contiene datos personales');
  await page.keyboard.press('Escape');
  check(await page.evaluate(() => document.activeElement?.id) === 'quote-button', 'Esc cierra el pedido y el foco vuelve al botón');

  // Detalle de precio
  await page.locator('#price-details-btn').click();
  await page.locator('#price-details').waitFor();
  const lines = await page.locator('#price-details [data-line]').allInnerTexts();
  check(lines.some((l) => l.includes('€39,000')) && lines.some((l) => l.includes('€9,500')) && lines.some((l) => l.includes('€1,200')), 'detalle de precio: base, sinfín y cardanes');
  await settle(page, 300);
  await page.screenshot({ path: `${shots}/desktop-6-detalle-precio.jpg`, quality: 82 });
  await page.keyboard.press('Escape');

  // Comparador: guardar A y B, modelos y "Select this model"
  await page.locator('#save-compare-btn').click();
  await page.waitForFunction(() => window.__kz.compareCount() === 1, null, { timeout: 10000 });
  await page.evaluate(() => window.__kz.set({ model: 'TZP-46', rear_unit: 'beet_clamp', extensions: true }));
  await page.locator('#save-compare-btn').click();
  await page.waitForFunction(() => window.__kz.compareCount() === 2, null, { timeout: 10000 });
  await page.evaluate(() => window.__kz.set({ model: 'TZP-22', rear_unit: 'tailgate', extensions: false }));
  await page.locator('#compare-fab').click();
  await page.locator('#compare').waitFor();
  const cols = await page.locator('#compare .cmpx-total').evaluateAll((els) => els.map((e) => e.dataset.total));
  check(cols.length === 3 && cols[0] === fmt(32000) && cols[1] === fmt(49700) && cols[2] === fmt(66000 + 16000 + 2500), `comparador: actual, A y B con sus totales (${cols.join(' · ')})`);
  await settle(page, 300);
  await page.screenshot({ path: `${shots}/desktop-7-comparador.jpg`, quality: 82 });
  await page.locator('#cmpx-tab-models').click();
  check(await page.locator('[data-select-model]').count() === 7, 'comparador: tabla con los siete modelos');
  await page.screenshot({ path: `${shots}/desktop-8-modelos.jpg`, quality: 82 });
  await page.locator('[data-select-model=TZP-35-3]').click();
  check((await sel(page)).model === 'TZP-35-3' && await total(page) === fmt(52500), 'comparador: "Select this model" cambia el modelo');

  // Resumen, compartir y enlace
  await page.evaluate(() => window.__kz.set({ rear_unit: 'manure_spreader_discs', cover: 'platform', steering_axle: true }));
  await page.locator('#summary-button').click();
  await page.locator('#summary-modal').waitFor();
  check((await page.locator('#summary-modal dd[data-key=model]').innerText()).includes('TZP-35-3'), 'resumen con el modelo elegido');
  const kzNo = await page.locator('#summary-modal dd[data-key=number]').innerText();
  check(/^KZ-[A-Z0-9]{7}$/.test(kzNo), `resumen con número de configuración (${kzNo})`);
  await page.locator('#summary-modal .sum-view img').nth(2).waitFor({ timeout: 30000 }).catch(() => {});
  check(await page.locator('#summary-modal .sum-view img').count() === 3, 'resumen con tres vistas del equipo');
  await settle(page, 300);
  await page.screenshot({ path: `${shots}/desktop-9-resumen.jpg`, quality: 82 });
  const [pdf] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.locator('#summary-pdf').click()]);
  check(pdf.suggestedFilename().toLowerCase() === `kobzarenko-atlant-tzp-35-3-${kzNo}.pdf`.toLowerCase(), `PDF descargado con el mismo número (${pdf.suggestedFilename()})`);
  const pdfHead = readFileSync(await pdf.path()).subarray(0, 5).toString('latin1');
  check(pdfHead === '%PDF-', 'el archivo descargado es un PDF');
  await page.locator('#summary-share').click();
  const shared = await page.locator('#share-url').inputValue();
  check(shared.includes('model=TZP-35-3') && shared.includes('rear_unit=manure_spreader_discs') && !/[?&](name|email)=/.test(shared), `enlace con la configuración (${shared.slice(shared.indexOf('?'))})`);
  const expected = await total(page);
  const p2 = await ctx.newPage();
  await p2.goto(BASE + '/' + shared.slice(shared.indexOf('?')));
  await p2.locator('#price-total').waitFor();
  check((await p2.evaluate(() => window.__kz.selection.model)) === 'TZP-35-3' && await total(p2) === expected, 'el enlace abre la misma configuración y precio');
  await p2.close();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  // Datos técnicos
  await page.locator('#tab-technical').click();
  const tech = await page.locator('#pane-technical [data-row]').count();
  check(tech >= 15 && (await page.locator('#pane-technical [data-row=payload] td').first().innerText()).includes('29,200'), `datos técnicos: ${tech} filas con el estado de cada dato`);
  await page.screenshot({ path: `${shots}/desktop-10-datos-tecnicos.jpg`, quality: 82 });
  await page.locator('#tab-configure').click();

  // Última configuración: al volver sin parámetros se restaura
  const before = await page.evaluate(() => window.__kz.state());
  await page.goto(BASE + '/');
  await page.locator('#price-total').waitFor();
  const back = await page.evaluate(() => window.__kz.state());
  check(back.query === before.query && back.total === before.total && await page.locator('.restore-note').isVisible(), 'última configuración restaurada, con aviso y "Start new"');
  await page.locator('.restore-note button').first().click();
  check(await total(page) === fmt(55500), '"Start new" vuelve al TZP-39 base');
  await ready(page);

  // Barra del visor: cámaras, escena, cotas, tractor
  for (const cam of CFG.cameras) {
    await page.locator('#cam-btn').click();
    await page.locator(`[data-camera=${cam}]`).click();
    await settle(page, 1300);
    await page.screenshot({ path: `${shots}/desktop-11-camara-${cam}.jpg`, quality: 82 });
  }
  check(CFG.cameras.length === 7 && CFG.cameras.includes('top') && CFG.cameras.includes('inside'), `siete cámaras, con Top e Inside (${CFG.cameras.join(', ')})`);
  for (const cam of ['top', 'inside']) {
    await page.evaluate((c) => window.__kz.camera(c), cam);
    await settle(page, 1200);
    check((await page.evaluate(() => window.__kz.frame()))?.preset === cam, `cámara ${cam} activa`);
  }
  // Con foco en el 3D las flechas giran la cámara y no cambian de paso
  const stepBefore = await page.evaluate(() => window.__kz.state().step);
  await page.locator('#viewer canvas').first().focus();
  await page.keyboard.press('ArrowRight');
  await settle(page, 300);
  check(await page.evaluate(() => window.__kz.state().step) === stepBefore, 'flechas con foco en el 3D: no cambian de paso');
  await page.evaluate(() => window.__kz.camera('overview'));
  await page.locator('[data-view=show_dimensions]').click();
  await settle(page, 1000);
  const labels = await page.locator('.dim-label').allInnerTexts();
  check(labels.some((l) => l.includes('11.6') || l.includes('11,6') || l.includes('11600')), `cotas visibles (${labels.join(' · ')})`);
  await page.screenshot({ path: `${shots}/desktop-12-cotas.jpg`, quality: 82 });
  await page.evaluate(() => window.__kz.set({ rear_unit: 'beet_clamp' }));
  await idle(page);
  await settle(page, 900);
  const labelsClamp = await page.locator('.dim-label').allInnerTexts();
  const topClamp = Number((await page.evaluate(() => window.__kz.plan().rear))?.[1]);
  check(labelsClamp.some((l) => /^H /.test(l) && l.includes(topClamp.toFixed(2))), `cotas con cinta: el alto toma el punto más alto real (${labelsClamp.join(' · ')})`);
  await page.evaluate(() => window.__kz.set({ rear_unit: 'tailgate' }));
  await idle(page);
  await page.locator('[data-view=show_dimensions]').click();
  await page.locator('[data-view=show_vehicle]').click();
  await settle(page, 900);
  await page.screenshot({ path: `${shots}/desktop-13-sin-tractor.jpg`, quality: 82 });
  await page.locator('[data-view=show_vehicle]').click();
  await page.locator('[data-env=studio]').click();
  await idle(page);
  await settle(page, 1500);
  await page.screenshot({ path: `${shots}/desktop-14-studio.jpg`, quality: 82 });
  await page.locator('[data-env=site]').click();
  await idle(page);
  await settle(page, 1500);

  // Render a demanda: en reposo no se dibujan cuadros
  const f0 = await frames(page);
  await settle(page, 1500);
  const f1 = await frames(page);
  check(Number.isFinite(f0) && f1 - f0 <= 2, `render a demanda: ${f1 - f0} cuadros en 1,5 s de reposo`);

  // See it in action
  await page.locator('#action-btn').click();
  await settle(page, 1500);
  const mid = await page.evaluate(() => ({ pressed: document.getElementById('action-btn').getAttribute('aria-pressed'), state: window.__kz.action.state, hud: !document.getElementById('action-hud').hidden }));
  await page.screenshot({ path: `${shots}/desktop-15-accion.jpg`, quality: 82 });
  await page.waitForFunction(() => window.__kz.action.state !== 'playing', null, { timeout: 60000 });
  const end = await page.evaluate(() => ({ state: window.__kz.action.state, live: document.getElementById('action-live').textContent }));
  check(mid.pressed === 'true' && mid.state === 'playing' && mid.hud && end.state === 'done' && end.live === CFG.ui.action.live_done, `See it in action: corre, muestra el aviso y termina (${end.state})`);
  const dur = await page.evaluate(() => window.__kz.action.duration);
  for (const [k, name] of [[0.12, 'apertura'], [0.4, 'etapa1'], [0.7, 'etapa2'], [0.93, 'retorno']]) {
    await page.evaluate((s) => { window.__kz.action.play(); window.__kz.action.seek(s); }, dur * k);
    await settle(page, 700);
    await page.screenshot({ path: `${shots}/desktop-16-accion-${name}.jpg`, quality: 82 });
  }
  await page.evaluate(() => window.__kz.action.stop());
  // Final de la secuencia con cada forma de descarga: termina, lo anuncia y todo (con lo descargado) queda dentro del área libre
  for (const unit of ['tailgate', 'reloading_auger', 'manure_spreader']) {
    await page.evaluate((u) => window.__kz.set({ rear_unit: u }), unit);
    await idle(page);
    await page.evaluate(() => { window.__kz.camera('overview'); window.__kz.action.play(); window.__kz.action.seek(999); });
    await settle(page, 2500);
    const fin = await page.evaluate(() => ({ state: window.__kz.action.state, hud: document.querySelector('#action-hud .ah-main')?.textContent ?? '', f: window.__kz.frame(), col: window.__kz.collisions() }));
    const inside = fin.f && fin.f.subject[0] >= fin.f.free[0] - 2 && fin.f.subject[1] >= fin.f.free[1] - 2 && fin.f.subject[2] <= fin.f.free[2] + 2 && fin.f.subject[3] <= fin.f.free[3] + 2;
    check(fin.state === 'done' && fin.hud.includes(CFG.ui.action.units?.[unit]?.done ?? CFG.ui.action.phase_done) && fin.f?.preset === (unit === 'reloading_auger' ? null : 'overview') && inside && JSON.stringify(fin.col) === '[]', `fin de la secuencia con ${unit}: terminada, vista de llegada (con sinfín, desde el costado libre) y todo dentro del área libre${inside ? '' : ' — ' + JSON.stringify(fin.f)}`);
    if (unit === 'tailgate') await page.screenshot({ path: `${shots}/desktop-17-accion-fin.jpg`, quality: 82 });
    await page.evaluate(() => window.__kz.action.stop());
  }
  await page.evaluate(() => window.__kz.set({ rear_unit: 'tailgate', shaft_set: false }));
  await idle(page);
  await page.locator('#action-btn').click();
  await settle(page, 600);
  await page.keyboard.press('Escape');
  check(await page.evaluate(() => window.__kz.action.state) === 'idle', 'Escape corta la secuencia');

  // La secuencia se puede mirar con libertad: arrastrar o elegir cámara no la corta ni la adelanta
  await page.evaluate(() => window.__kz.action.play());
  await settle(page, 2500);
  const tA = await page.evaluate(() => window.__kz.action.time);
  const cv = await page.locator('#viewer canvas').first().boundingBox();
  await page.mouse.move(cv.x + cv.width * 0.5, cv.y + cv.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(cv.x + cv.width * 0.62, cv.y + cv.height * 0.62, { steps: 6 });
  await page.mouse.up();
  const drag = await page.evaluate(() => ({ state: window.__kz.action.state, time: window.__kz.action.time, dur: window.__kz.action.duration }));
  check(drag.state === 'playing' && drag.time < drag.dur - 2 && drag.time - tA < 12, `arrastrar durante la secuencia no la corta ni la adelanta (${Number(tA).toFixed(1)} → ${Number(drag.time).toFixed(1)} s de ${drag.dur})`);
  await page.evaluate(() => { window.__kz.action.stop(); window.__kz.action.play(); window.__kz.action.seek(2); });
  await page.locator('#cam-btn').click();
  await page.locator('[data-camera=inside]').click();
  await settle(page, 800);
  const camMid = await page.evaluate(() => ({ state: window.__kz.action.state, time: window.__kz.action.time }));
  check(camMid.state === 'playing' && camMid.time > 0, `elegir la cámara Inside no corta la secuencia (${camMid.state}, ${Number(camMid.time).toFixed(1)} s)`);
  await page.screenshot({ path: `${shots}/desktop-18-accion-inside.jpg`, quality: 82 });
  await page.keyboard.press('Escape');
  // Cotas y giro automático no cortan la secuencia; ocultar el tractor sí (cambia lo que se muestra)
  await page.evaluate(() => { window.__kz.action.stop(); window.__kz.action.play(); window.__kz.action.seek(3); });
  await page.locator('[data-view=show_dimensions]').click();
  await settle(page, 500);
  const afterDims = await page.evaluate(() => window.__kz.action.state);
  await page.locator('[data-view=show_dimensions]').click();
  await page.locator('#more-btn').click();
  await page.locator('[data-view=auto_rotate]').click();
  await settle(page, 400);
  const afterRot = await page.evaluate(() => window.__kz.action.state);
  await page.locator('[data-view=auto_rotate]').click();
  await page.keyboard.press('Escape');
  check(afterDims === 'playing' && afterRot === 'playing', `prender cotas o el giro automático no corta la secuencia (${afterDims}, ${afterRot})`);
  await page.locator('[data-view=show_vehicle]').click();
  await settle(page, 500);
  check(await page.evaluate(() => window.__kz.action.state) === 'idle', 'ocultar el tractor corta la secuencia');
  await page.locator('[data-view=show_vehicle]').click();
  await idle(page);
  await page.evaluate(() => { window.__kz.action.stop(); window.__kz.camera('overview'); });
  await idle(page);

  // Sinfín: en la llegada el acoplado queda adelante del camión (la cámara pasa al otro costado) y al cortar vuelve
  await page.evaluate(() => window.__kz.set({ model: 'TZP-22', rear_unit: 'reloading_auger' }));
  await idle(page);
  await settle(page, 1200);
  const z0 = (await page.evaluate(() => window.__kz.pose()))[2];
  await page.evaluate(() => { window.__kz.action.play(); window.__kz.action.seek(999); });
  await settle(page, 3500);
  const z1 = (await page.evaluate(() => window.__kz.pose()))[2];
  await page.screenshot({ path: `${shots}/desktop-22-sinfin-llegada.jpg`, quality: 82 });
  check(z0 * z1 < 0 && JSON.stringify(await page.evaluate(() => window.__kz.collisions())) === '[]', `sinfín: la llegada se ve desde el costado libre (z ${Number(z0).toFixed(1)} → ${Number(z1).toFixed(1)})`);
  // arranque sin cruce: en el primer tramo la cámara sigue del costado de partida
  await page.evaluate(() => { window.__kz.action.stop(); });
  await settle(page, 3000);
  await page.evaluate(() => { window.__kz.action.play(); window.__kz.action.seek(1.5); });
  await settle(page, 2500);
  const zA = (await page.evaluate(() => window.__kz.pose()))[2];
  check(z0 * zA > 0, `sinfín: al arrancar la cámara no cruza de costado (z ${Number(zA).toFixed(1)})`);
  // con cotas prendidas y el camión en escena, las cotas pasan al costado libre
  await page.evaluate(() => window.__kz.action.seek(999));
  await page.keyboard.press('d');
  await settle(page, 3500);
  const dimZ = await page.evaluate(() => window.__kz.debug()?.dimsLayout);
  check(Array.isArray(dimZ) && dimZ[0] === '-1' && dimZ[2] === 'v', `sinfín: con el camión en escena las cotas van del costado libre (${JSON.stringify(dimZ)})`);
  await page.screenshot({ path: `${shots}/desktop-23-sinfin-cotas.jpg`, quality: 82 });
  // Escape con la secuencia terminada cierra el final y devuelve la vista de partida
  await page.evaluate(() => document.getElementById('stage')?.focus());
  await page.keyboard.press('Escape');
  await settle(page, 3000);
  const z2 = (await page.evaluate(() => window.__kz.pose()))[2];
  const dimZ2 = await page.evaluate(() => window.__kz.debug()?.dimsLayout);
  check(z0 * z2 > 0 && await page.evaluate(() => window.__kz.action.state) === 'idle' && dimZ2?.[0] === '1', `sinfín: Escape en el final vuelve a la vista de partida y las cotas a su lugar (z ${Number(z2).toFixed(1)})`);
  // las cotas se prendieron durante la secuencia: al cortar, la vista de partida se recalcula con lugar para ellas
  const pCut = await page.evaluate(() => window.__kz.pose());
  await page.evaluate(() => window.__kz.camera('overview'));
  await settle(page, 2500);
  const pRef = await page.evaluate(() => window.__kz.pose());
  check(pCut.every((v, i) => Math.abs(v - pRef[i]) < 0.3), `sinfín: al cortar con cotas prendidas durante la secuencia, el encuadre es el de la vista con cotas (${pCut.map((v) => Number(v).toFixed(1)).join(' ')})`);
  // cotas prendidas con la secuencia en marcha: la toma de llegada les deja lugar
  await page.keyboard.press('d');
  await settle(page, 1500);
  await page.evaluate(() => { window.__kz.action.play(); window.__kz.action.seek(3); });
  await settle(page, 1200);
  await page.keyboard.press('d');
  await settle(page, 2500);
  await page.evaluate(() => window.__kz.action.seek(999));
  await settle(page, 4000);
  const edge = await page.evaluate(() => { const v = document.getElementById('viewer').getBoundingClientRect(); const r = [...document.querySelectorAll('.dim-label')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()); return r.length ? Math.round(Math.min(...r.map((q) => Math.min(q.left - v.left, v.right - q.right)))) : -1; });
  check(edge >= 20, `sinfín: con cotas prendidas durante la secuencia, la llegada les deja lugar (etiqueta más cercana al borde a ${edge} px)`);
  await page.evaluate(() => window.__kz.action.stop());
  await settle(page, 2500);
  // desde el costado del camión las cotas no se muestran (se verían pintadas encima)
  await page.evaluate(() => { window.__kz.action.play(); window.__kz.action.seek(13); });
  await settle(page, 3000);
  const dimSide = await page.evaluate(() => [window.__kz.pose()[2], window.__kz.debug()?.dimsLayout?.[2]]);
  check(dimSide[1] === 'h', `sinfín: desde el costado del camión las cotas no se muestran (z ${Number(dimSide[0]).toFixed(1)}, ${dimSide[1]})`);
  await page.evaluate(() => window.__kz.action.stop());
  await settle(page, 2500);
  await page.keyboard.press('d');
  await settle(page, 1200);
  await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'tailgate', shaft_set: false }));
  await idle(page);

  // Esparcidor: el conjunto avanza mientras esparce y vuelve al cortar
  await page.evaluate(() => window.__kz.set({ rear_unit: 'manure_spreader_discs' }));
  await idle(page);
  const durS = await page.evaluate(() => { window.__kz.action.play(); return window.__kz.action.duration; });
  await page.evaluate((s) => window.__kz.action.seek(s), durS * 0.8);
  await settle(page, 900);
  const trav = Number((await page.evaluate(() => window.__kz.debug()?.travel))?.[0]);
  await page.screenshot({ path: `${shots}/desktop-19-esparcidor-avance.jpg`, quality: 82 });
  check(trav > 5, `esparcidor: el conjunto avanza mientras esparce (${trav} m)`);
  await page.evaluate(() => window.__kz.action.stop());
  await settle(page, 1800);
  const trav0 = Number((await page.evaluate(() => window.__kz.debug()?.travel))?.[0]);
  check(trav0 === 0 && JSON.stringify(await page.evaluate(() => window.__kz.collisions())) === '[]', `esparcidor: al cortar el conjunto vuelve a su lugar (${trav0} m)`);
  await page.evaluate(() => window.__kz.set({ rear_unit: 'tailgate', shaft_set: false }));
  await idle(page);

  // Puntos de interés
  await page.locator('#hotspots-btn').click();
  await settle(page, 900);
  const hs = await page.evaluate(() => window.__kz.hotspots());
  check(await page.locator('#hotspots .hotspot').count() === 5 && hs.length === 5 && hs.filter((q) => !q.hidden).length === 5, `puntos de interés: cinco puntos, ${hs.filter((q) => !q.hidden).length} a la vista`);
  const firstHs = hs.find((q) => !q.hidden)?.id;
  await page.locator(`.hotspot[data-hotspot=${firstHs}]`).click();
  await settle(page, 500);
  const hsTitle = await page.locator('#hotspot-title').innerText();
  check(await page.locator('#hotspot-card').isVisible() && hsTitle === CFG.ui.hotspots[firstHs].title, `punto de interés abre su ficha (${hsTitle})`);
  await page.screenshot({ path: `${shots}/desktop-20-puntos.jpg`, quality: 82 });
  await page.keyboard.press('Escape');
  await settle(page, 300);
  check(!(await page.locator('#hotspot-card').isVisible()), 'Esc cierra la ficha del punto');
  await page.locator('#hotspots-btn').click();
  await settle(page, 400);
  check(await page.locator('#hotspots .hotspot:visible').count() === 0, 'puntos de interés apagados');

  // Pestaña Productivity
  await page.locator('#tab-productivity').click();
  await settle(page, 400);
  const kpi = async (k) => (await page.locator(`[data-kpi=${k}]`).innerText()).replace(/\s+/g, ' ');
  check((await kpi('trips_hour')).includes('2.2') && /\d/.test(await kpi('t_day')), `Productivity: viajes por hora y toneladas por día (${await kpi('trips_hour')} · ${await kpi('t_day')})`);
  await page.locator('[data-material=wheat]').click();
  await settle(page, 300);
  const lim = await page.locator('[data-row=limit]').getAttribute('data-limit');
  check(lim === 'payload', `Productivity: con trigo el viaje se limita a la carga útil publicada (${lim})`);
  await page.screenshot({ path: `${shots}/desktop-21-productivity.jpg`, quality: 82 });
  await page.locator('#tab-configure').click();
  await settle(page, 300);

  // La tecla R solo reinicia con el foco en el documento o el visor
  await page.evaluate(() => window.__kz.set({ model: 'TZP-27' }));
  await idle(page);
  await page.locator('#opt-model-TZP-27').focus();
  await page.keyboard.press('r');
  await settle(page, 400);
  check((await sel(page)).model === 'TZP-27', 'tecla R con el foco en una opción: no reinicia');
  await page.evaluate(() => window.__kz.set({ model: 'TZP-39' }));
  await idle(page);

  // PNG
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.locator('#capture-btn').click()]);
  check(/^kobzarenko-tzp-TZP-39\.png$/.test(download.suggestedFilename()), `PNG descargado (${download.suggestedFilename()})`);

  // Menú general: ocultar precios, atajos, reinicio
  await page.locator('#menu-button').click();
  check(await page.locator('#menu-pop').isVisible() && await page.locator('#menu-pop button').count() >= 5, 'menú general con sus cinco acciones');
  await page.locator('#menu-prices').click();
  await settle(page, 400);
  const hiddenTxt = await page.evaluate(() => [document.getElementById('pricebox')?.innerText ?? '', document.getElementById('pane-configure')?.innerText ?? ''].join(' '));
  check(!hiddenTxt.includes('€'), 'precios ocultos: ningún importe en la tarjeta ni en las opciones');
  await page.locator('#menu-button').click();
  await page.locator('#menu-prices').click();
  await settle(page, 400);
  check((await page.locator('#pricebox').innerText()).includes('€'), 'precios visibles otra vez');
  await page.keyboard.press('Escape');
  await page.locator('body').click({ position: { x: 700, y: 30 } });
  await page.keyboard.press('?');
  await settle(page, 400);
  check(await page.locator('dialog[open]').count() === 1, 'atajo "?" abre la ayuda de teclado');
  await page.keyboard.press('Escape');

  // Cabeceras de seguridad y rutas desconocidas
  const home = await page.request.get(BASE + '/');
  const hh = home.headers();
  check(/default-src/.test(hh['content-security-policy'] ?? '') && hh['x-frame-options'] === 'DENY' && /noindex/.test(hh['x-robots-tag'] ?? ''), 'cabeceras: CSP, X-Frame-Options y X-Robots-Tag noindex');
  const nf = await page.request.get(BASE + '/no-existe');
  check(nf.status() === 404 && (await nf.text()).includes('<svg'), 'ruta desconocida responde 404 con la marca');
  check(/max-age=\d+/.test(hh['strict-transport-security'] ?? ''), 'cabecera Strict-Transport-Security');
  check((await page.request.get(BASE + '/tex/loading-tzp-39.webp')).status() === 200, 'imagen de la pantalla de carga disponible');

  check(errors.length === 0, `escritorio: cero errores de consola${errors.length ? ' — ' + errors.slice(0, 4).join(' | ') : ''}`);
  await ctx.close();
}

// ---------------------------------------------------------------- Todos los modelos × equipos (calidad alta)
/** Espera a que la cámara y las etiquetas queden quietas y mide las cotas a la vista contra el borde del visor y la leyenda. */
async function arrival(page) {
  let prev = '';
  for (let i = 0, same = 0; i < 60 && same < 2; i++) {
    await settle(page, 300);
    const now = await page.evaluate(() => window.__kz.pose().map((x) => x.toFixed(2)).join() + [...document.querySelectorAll('.dim-label')].map((e) => e.style.transform).join());
    same = now === prev ? same + 1 : 0;
    prev = now;
  }
  return page.evaluate(() => {
    const v = document.getElementById('stage').getBoundingClientRect(), c = document.querySelector('.ah-chip').getBoundingClientRect(), f = window.__kz.frame();
    const q = [...document.querySelectorAll('.dim-label')].filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0).map((e) => e.getBoundingClientRect());
    return {
      n: q.length, margin: Math.round(Math.min(...q.map((r) => Math.min(r.left - v.left, v.right - r.right, r.top - v.top, v.bottom - r.bottom)))),
      onChip: q.filter((r) => r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top).length,
      inside: f.subject[0] >= f.free[0] - 2 && f.subject[2] <= f.free[2] + 2 && f.subject[1] >= f.free[1] - 2 && f.subject[3] <= f.free[3] + 2,
    };
  });
}

async function laptop(browser) {
  console.log('\nNotebook 1280×800 y 1366×768');
  for (const [w, hgt] of [[1280, 800], [1366, 768], [1024, 768]]) {
    const { ctx, page, errors } = await newPage(browser, { width: w, height: hgt });
    await page.goto(BASE + '/');
    await ready(page);
    await settle(page, 900);
    const bar = await page.evaluate(() => {
      const v = document.getElementById('viewer').getBoundingClientRect();
      const items = [...document.querySelectorAll('.tb > *')].filter((e) => e.offsetParent && e.getBoundingClientRect().width > 0).map((e) => e.getBoundingClientRect());
      let overlap = 0;
      for (let i = 1; i < items.length; i++) if (items[i].left < items[i - 1].right - 1) overlap++;
      const tb = document.querySelector('.tb').getBoundingClientRect();
      const cut = [...document.querySelectorAll('.pcard-kpis b')].filter((e) => e.scrollWidth > e.clientWidth + 1).length;
      return { overlap, inside: tb.left >= v.left - 1 && tb.right <= v.right + 1, cut };
    });
    if (w === 1280) await page.screenshot({ path: `${shots}/notebook-1280.jpg`, quality: 82 });
    check(bar.overlap === 0 && bar.inside, `${w}×${hgt}: la barra del visor entra sin botones encimados (${JSON.stringify(bar)})`);
    check(bar.cut === 0, `${w}×${hgt}: los datos de la tarjeta de precio se leen enteros`);
    check(errors.length === 0, `${w}×${hgt}: cero errores de consola`);
    await ctx.close();
  }
  // F-601: llegada del sinfín con cotas en los modelos largos: ninguna etiqueta pegada al borde y la cámara donde se calculó
  for (const [model, cam] of [['TZP-46', 'overview'], ['TZP-39', 'overview'], ['TZP-46', 'side']]) {
    const { ctx, page, errors } = await newPage(browser, { width: 1280, height: 800 });
    await page.goto(`${BASE}/?model=${model}&rear_unit=reloading_auger`);
    await ready(page);
    await page.evaluate((c) => document.querySelector(`[data-camera="${c}"]`)?.click(), cam);
    await page.evaluate(() => document.querySelector('[data-view="show_dimensions"]')?.click());
    await settle(page, 1500);
    await page.evaluate(() => { window.__kz.action.play(); window.__kz.action.seek(999); });
    const r = await arrival(page);
    if (model === 'TZP-46' && cam === 'overview') await page.screenshot({ path: `${shots}/notebook-1280-tzp46-llegada.jpg`, quality: 82 });
    check(r.n === 6 && r.margin >= 24 && r.inside, `1280×800 ${model} sinfín desde ${cam}: las 6 cotas de la llegada con aire al borde (${JSON.stringify(r)})`);
    check(errors.length === 0, `1280×800 ${model} llegada: cero errores de consola`);
    await ctx.close();
  }
  // Celular de 360 px: ninguna ficha tapa el área táctil de un punto a la vista
  {
    const { ctx, page, errors } = await newPage(browser, { width: 360, height: 740 });
    await page.goto(BASE + '/?model=TZP-22&rear_unit=reloading_auger');
    await ready(page);
    await settle(page, 900);
    await page.evaluate(() => { if (!window.__kz.hotspotsOn) document.querySelector('.pop-hot')?.click(); });
    await settle(page, 1200);
    let worst = 99, scroll = 0, shown = 5;
    for (const id of ['front_wall', 'floor', 'rear_unit', 'drawbar', 'running_gear']) {
      await page.evaluate((i) => document.querySelector(`[data-hotspot=${i}]`)?.click(), id);
      await settle(page, 350);
      const r = await page.evaluate(() => {
        const c = document.getElementById('hotspot-card'), q = c.getBoundingClientRect(), v = document.getElementById('viewer').getBoundingClientRect();
        const vis = window.__kz.hotspots().filter((p) => !p.hidden);
        return [Math.min(...vis.map((p) => q.top - (p.y + v.top + 22))), c.scrollHeight > c.clientHeight + 1 ? 1 : 0, vis.length];
      });
      worst = Math.min(worst, r[0]); scroll += r[1]; shown = Math.min(shown, r[2]);
    }
    await page.screenshot({ path: `${shots}/celular-360-ficha.jpg`, quality: 82 });
    check(worst >= 0 && scroll === 0 && shown === 5, `360×740: las fichas no tapan el área táctil de ningún punto (margen mínimo ${Math.round(worst)} px, ${shown} puntos a la vista)`);
    check(errors.length === 0, '360×740: cero errores de consola');
    await ctx.close();
  }
  // Celular apaisado: la ayuda de gestos queda arriba, sin pisar botones ni el equipo
  {
    const { ctx, page, errors } = await newPage(browser, { width: 568, height: 320 });
    await page.goto(BASE + '/');
    await ready(page);
    await settle(page, 600);
    const pill = await page.evaluate(() => {
      const p = document.querySelector('.help-pill'), r = p.getBoundingClientRect(), v = document.getElementById('viewer').getBoundingClientRect();
      const hit = [...document.querySelectorAll('.tb-action, .compare-fab, .tb')].filter((e) => e.offsetParent).some((e) => { const q = e.getBoundingClientRect(); return q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; });
      return { h: Math.round(r.height), bottom: Math.round(r.bottom - v.top), top: window.__kz.frame().subject[1], hit, shown: !p.classList.contains('is-gone') };
    });
    await page.screenshot({ path: `${shots}/apaisado-568.jpg`, quality: 82 });
    check(pill.shown && pill.h <= 60 && !pill.hit && pill.bottom <= pill.top + 2, `568×320: la ayuda de gestos queda arriba del equipo y no pisa botones (${JSON.stringify(pill)})`);
    // la leyenda final no tapa los puntos ni las cotas
    await page.evaluate(() => { if (!window.__kz.hotspotsOn) document.querySelector('.pop-hot')?.click(); });
    for (const [model, unit] of [['TZP-35', 'tailgate'], ['TZP-27', 'beet_reloader'], ['TZP-22', 'reloading_auger']]) {
      await page.evaluate(([m, u]) => window.__kz.set({ ...window.__kz.selection, model: m, rear_unit: u }), [model, unit]);
      await idle(page);
      await settle(page, 900);
      await page.evaluate(() => { window.__kz.action.play(); window.__kz.action.seek(999); });
      await arrival(page);
      const dots = await page.evaluate(() => {
        const c = document.querySelector('.ah-chip').getBoundingClientRect(), v = document.getElementById('viewer').getBoundingClientRect();
        const vis = window.__kz.hotspots().filter((p) => !p.hidden);
        return { n: vis.length, hit: vis.filter((p) => p.x + v.left + 12 > c.left && p.x + v.left - 12 < c.right && p.y + v.top - 12 < c.bottom).length };
      });
      await page.evaluate(() => document.querySelector('[data-view="show_dimensions"]')?.click());
      const lab = await arrival(page);
      await page.evaluate(() => document.querySelector('[data-view="show_dimensions"]')?.click());
      check(dots.n === 5 && dots.hit === 0 && lab.n > 0 && lab.onChip === 0, `568×320 ${model} ${unit}: la leyenda final no tapa puntos ni cotas (${JSON.stringify({ ...dots, cotas: lab.n, encima: lab.onChip })})`);
    }
    check(errors.length === 0, '568×320: cero errores de consola');
    await ctx.close();
  }
}

async function gallery(browser) {
  console.log('\nGalería: modelos × equipos traseros');
  const { ctx, page, errors } = await newPage(browser, { width: 1440, height: 900 }, 'high');
  await page.goto(BASE + '/');
  await ready(page);
  const rear = CFG.options.find((o) => o.id === 'rear_unit');
  const bad = [];
  for (const m of CFG.models) {
    for (const v of rear.values) {
      if (rear.value_applies_to?.[v.id] && !rear.value_applies_to[v.id].includes(m.id)) continue;
      await page.evaluate((c) => window.__kz.set(c), { model: m.id, rear_unit: v.id, extensions: v.id === 'tailgate', cover: v.id === 'tailgate' ? 'platform' : 'none' });
      await idle(page);
      await settle(page, 700);
      const col = await page.evaluate(() => window.__kz.collisions());
      if (JSON.stringify(col) !== '[]') bad.push(`${m.id}/${v.id}: ${JSON.stringify(col).slice(0, 120)}`);
      if (v.id === 'tailgate' || m.id === 'TZP-39' || m.id === 'TZP-27') {
        await page.evaluate((cam) => window.__kz.camera(cam), v.id === 'tailgate' ? 'overview' : 'rear');
        await settle(page, 1200);
        await page.screenshot({ path: `${shots}/galeria-${m.id}-${v.id}.jpg`, quality: 82 });
      }
    }
  }
  check(bad.length === 0, `ninguna combinación de modelo y equipo trasero tiene piezas cruzadas${bad.length ? ' — ' + bad.slice(0, 5).join(' | ') : ''}`);
  // Calidad: low / medium / high siguen dibujando y no cambian el precio
  for (const q of ['low', 'high', 'auto']) {
    await page.locator('#more-btn').click();
    await page.locator(`[data-quality=${q}]`).click();
    await page.keyboard.press('Escape');
    await idle(page);
    await settle(page, 1200);
    const px = await page.evaluate(() => window.__kz.paintProbe?.());
    check(await page.evaluate(() => document.documentElement.dataset.scene) === 'ready' && px !== null, `calidad ${q}: la escena sigue dibujando`);
  }
  const dbg = await page.evaluate(() => window.__kz.debug());
  console.log(`  · escena: ${JSON.stringify(dbg).slice(0, 400)}`);
  check(errors.length === 0, `galería: cero errores de consola${errors.length ? ' — ' + errors.slice(0, 4).join(' | ') : ''}`);
  await ctx.close();
}

// ---------------------------------------------------------------- Celular
async function mobile(browser) {
  console.log('\nCelular');
  for (const w of [320, 360, 390, 412]) {
    const { ctx, page, errors } = await newPage(browser, { width: w, height: w === 320 ? 568 : 844 }, 'low', { isMobile: true, hasTouch: true });
    await page.goto(BASE + '/');
    await page.locator('#bar-total').waitFor();
    await ready(page);
    await settle(page, 1200);
    const barOk = await page.evaluate(() => { const r = document.getElementById('mbar').getBoundingClientRect(); return r.bottom <= window.innerHeight + 1 && r.height > 40; });
    check(await noOverflow(page) && barOk, `${w} px: sin desborde horizontal y barra inferior visible`);
    if (w === 390) await page.screenshot({ path: `${shots}/celular-1-inicio.jpg`, quality: 82 });
    const over = [];
    for (const st of CFG.steps) {
      await page.evaluate((i) => window.__kz.step(i), CFG.steps.indexOf(st));
      await settle(page, 500);
      if (!(await noOverflow(page))) over.push(st.id);
      const cut = await page.evaluate(() => [...document.querySelectorAll('#options .card-body, #options .check-card')].filter((e) => e.offsetParent && (e.getBoundingClientRect().right > window.innerWidth + 1 || e.scrollWidth > e.clientWidth + 1)).length);
      if (cut) over.push(`${st.id}: ${cut} tarjetas cortadas`);
      if (w === 390 || w === 320) await page.screenshot({ path: `${shots}/celular-${w}-paso-${st.id}.jpg`, quality: 82 });
    }
    check(over.length === 0, `${w} px: ningún paso desborda${over.length ? ' — ' + over.join(' | ') : ''}`);
    if (w === 390) {
      await page.locator('#cam-btn').click();
      await settle(page, 400);
      const camsIn = await page.evaluate(() => { const v = document.getElementById('viewer').getBoundingClientRect(); return [...document.querySelectorAll('#cam-pop [data-camera]')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 20 && r.top >= v.top - 1 && r.bottom <= v.bottom + 1 && r.left >= -1 && r.right <= window.innerWidth + 1; }).length; });
      await page.screenshot({ path: `${shots}/celular-7-camaras.jpg`, quality: 82 });
      check(camsIn === 7, `celular: las siete cámaras entran en la lista (${camsIn})`);
      await page.keyboard.press('Escape');
      await page.locator('#cam-btn').click().catch(() => {});
      if (await page.locator('#cam-pop').isVisible()) await page.locator('#cam-btn').click();
      await page.evaluate(() => { window.__kz.step(0); window.__kz.set({ model: 'TZP-46', rear_unit: 'manure_spreader' }); });
      await idle(page);
      await settle(page, 1200);
      await page.screenshot({ path: `${shots}/celular-2-tzp46-esparcidor.jpg`, quality: 82 });
      check(await page.locator('#bar-total').getAttribute('data-total') === fmt(66000 + 14000 + 1200), 'celular: la barra muestra el total');
      await page.locator('.bar-price').click();
      await page.locator('#price-details').waitFor();
      await settle(page, 400);
      await page.screenshot({ path: `${shots}/celular-3-detalle.jpg`, quality: 82 });
      await page.keyboard.press('Escape');
      await page.evaluate(() => window.__kz.step(4));
      await page.locator('#bar-primary').click();
      await page.locator('dialog.quote').waitFor();
      await settle(page, 400);
      check(await noOverflow(page), 'celular: el pedido no desborda');
      await page.screenshot({ path: `${shots}/celular-4-pedido.jpg`, quality: 82 });
      await page.keyboard.press('Escape');
      await page.locator('#compare-fab').click();
      await page.locator('#compare').waitFor();
      await settle(page, 400);
      await page.screenshot({ path: `${shots}/celular-5-comparador.jpg`, quality: 82 });
      await page.keyboard.press('Escape');
      await page.locator('#action-btn').click();
      await settle(page, 2500);
      await page.screenshot({ path: `${shots}/celular-6-accion.jpg`, quality: 82 });
      const hudFacts = await page.evaluate(() => { const e = document.querySelector('#action-hud .ah-facts'); return e && e.getBoundingClientRect().height > 0 ? e.textContent : ''; });
      check(/\d/.test(hudFacts), `celular: la leyenda de la secuencia muestra las cifras (${hudFacts})`);
      await page.evaluate(() => window.__kz.action.stop());
      await idle(page);
      // Puntos de interés en celular: la ficha va al pie del visor y deja la máquina a la vista
      await page.evaluate(() => window.__kz.camera('overview'));
      await settle(page, 1500);
      await page.locator('#more-btn').click();
      await page.locator('.pop-hot').click();
      await page.keyboard.press('Escape');
      await settle(page, 900);
      const hm = await page.evaluate(() => { const v = window.__kz.hotspots().filter((q) => !q.hidden); let m = 1e9; for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) m = Math.min(m, Math.hypot(v[i].x - v[j].x, v[i].y - v[j].y)); return [v.length, Math.round(m)]; });
      check(hm[0] === 5 && hm[1] >= 44, `celular: los cinco puntos a la vista y sin encimarse (${hm[0]} puntos, ${hm[1]} px entre los más cercanos)`);
      await page.locator('.hotspot[data-hotspot=front_wall]').click();
      await settle(page, 500);
      const hc = await page.evaluate(() => { const c = document.getElementById('hotspot-card'), q = c.getBoundingClientRect(), v = document.getElementById('viewer').getBoundingClientRect(), f = window.__kz.frame().subject; return { top: q.top - v.top, inside: q.bottom <= v.bottom + 1 && q.left >= v.left && q.right <= v.right, scroll: c.scrollHeight > c.clientHeight + 1, mid: (f[1] + f[3]) / 2 }; });
      await page.screenshot({ path: `${shots}/celular-8-punto.jpg`, quality: 82 });
      check(hc.inside && !hc.scroll && hc.top > hc.mid, `celular: la ficha del punto queda al pie del visor, entera, y no tapa la máquina (${JSON.stringify(hc)})`);
      await page.keyboard.press('Escape');
      await page.locator('#more-btn').click();
      await page.locator('.pop-hot').click();
      await page.keyboard.press('Escape');
    }
    check(errors.length === 0, `${w} px: cero errores de consola${errors.length ? ' — ' + errors.slice(0, 3).join(' | ') : ''}`);
    await ctx.close();
  }
}

// ---------------------------------------------------------------- Sin WebGL, movimiento reducido y GPU
async function resilience() {
  console.log('\nSin WebGL, movimiento reducido y pérdida de la GPU');
  const nogl = await chromium.launch({ args: ['--disable-3d-apis'] });
  const { ctx, page, errors } = await newPage(nogl, { width: 1280, height: 800 });
  await page.goto(BASE + '/');
  await page.waitForFunction(() => document.documentElement.dataset.scene === 'fallback', null, { timeout: 30000 });
  check((await page.locator('.placeholder-text').innerText()) === CFG.ui.app.webgl_fallback, 'sin WebGL: mensaje claro');
  await page.locator('label[for="opt-model-TZP-27"]').click();
  check(await total(page) === fmt(39000), 'sin WebGL: el configurador sigue funcionando');
  await page.screenshot({ path: `${shots}/sin-webgl.jpg`, quality: 82 });
  check(errors.filter((e) => !/WebGL/i.test(e)).length === 0, 'sin WebGL: cero errores de consola');
  await ctx.close();
  await nogl.close();

  // El módulo 3D no llega: reintenta y, si no se recupera, avisa con un botón Retry (nunca una carga infinita)
  {
    const b2 = await chromium.launch(LAUNCH);
    const g2 = await newPage(b2, { width: 1280, height: 800 }, 'low', { serviceWorkers: 'block' });
    await g2.page.route(/\/assets\/scene-entry-[^/]+\.js/, (r) => r.fulfill({ status: 404, body: 'not found' }));
    await g2.page.goto(BASE + '/');
    const retry = await g2.page.locator('#load-retry').waitFor({ timeout: 40000 }).then(() => true, () => false);
    await g2.page.screenshot({ path: `${shots}/carga-fallida.jpg`, quality: 82 });
    check(retry && await g2.page.evaluate(() => document.documentElement.dataset.scene) === 'fallback', 'módulo 3D que no carga: mensaje claro con botón Retry');
    await g2.page.locator('label[for="opt-model-TZP-27"]').click();
    check(await total(g2.page) === fmt(39000), 'módulo 3D que no carga: el configurador sigue funcionando');
    await g2.ctx.close();
    await b2.close();
  }

  const browser = await chromium.launch(LAUNCH);
  const r = await newPage(browser, { width: 1280, height: 800 }, 'low', { reducedMotion: 'reduce' });
  await r.page.goto(BASE + '/');
  await ready(r.page);
  await r.page.locator('#action-btn').click();
  await settle(r.page, 800);
  const red = await r.page.evaluate(() => ({ state: window.__kz.action.state, live: document.getElementById('action-live').textContent }));
  check(red.state === 'done' && red.live === CFG.ui.action.live_reduced, 'movimiento reducido: la secuencia salta al estado final y lo anuncia');
  await r.ctx.close();

  const g = await newPage(browser, { width: 1280, height: 800 });
  await g.page.goto(BASE + '/');
  await ready(g.page);
  const lost = await g.page.evaluate(() => {
    const c = document.querySelector('#stage canvas');
    const ext = (c.getContext('webgl2') || c.getContext('webgl'))?.getExtension('WEBGL_lose_context');
    if (!ext) return false;
    ext.loseContext();
    setTimeout(() => ext.restoreContext(), 400);
    return true;
  });
  if (lost) {
    await g.page.waitForFunction(() => document.documentElement.dataset.scene !== 'ready', null, { timeout: 8000 }).catch(() => {});
    const ok = await ready(g.page, 30000).then(() => true).catch(() => false);
    await g.page.locator('label[for="opt-model-TZP-22"]').click();
    check(ok && await total(g.page) === fmt(32000), 'pérdida de la GPU: el visor se recupera y la configuración sigue');
  } else check(true, 'pérdida de la GPU: el navegador de prueba no permite simularla');
  await g.ctx.close();
  await browser.close();
}

// ---------------------------------------------------------------- Servidor
async function server() {
  console.log('\nServidor');
  const home = await fetch(BASE + '/');
  check(home.headers.get('x-robots-tag')?.includes('noindex'), 'cabecera X-Robots-Tag: noindex');
  const robots = await (await fetch(BASE + '/robots.txt')).text();
  check(/Disallow:\s*\/\s*$/m.test(robots), 'robots.txt bloquea todo');
  const html = await home.text();
  check(!/fibo|collect/i.test(html), 'la portada no menciona otra marca');
  const bot = await fetch(BASE + '/api/quote', { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ config: {}, clientTotal: 1, contact: { name: 'x', company: 'x', email: 'x@example.com', country: 'x', consent: true, website: 'spam' } }) });
  check(bot.status < 500, `honeypot: el servidor responde sin romperse (${bot.status})`);
  const bad = await fetch(BASE + '/api/quote', { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: '{' });
  check(bad.status === 400, 'cuerpo inválido: 400');
  check((await fetch(BASE + '/api/nope')).status === 404, 'ruta /api desconocida: 404');
}

// ---------- Video de la configuración ----------
async function video(browser) {
  console.log('\nVideo de la configuración');
  const open = async (viewport, extra) => {
    const { ctx, page, errors } = await newPage(browser, viewport, 'low', { acceptDownloads: true, ...extra });
    // sin placa de video cada cuadro tarda: 2 por segundo alcanzan para probar el recorrido entero
    await page.addInitScript(() => { window.__kzVideoFps = 2; });
    await page.goto(BASE); await ready(page);
    return { ctx, page, errors };
  };
  const make = async (page, tall) => {
    await page.locator(tall ? '#video-tall' : '#video-wide').check();
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 240000 }), page.locator('#video-start').click()]);
    const v = page.locator('#video-result');
    await v.waitFor();
    const meta = await v.evaluate((el) => new Promise((ok) => { const f = () => ok({ w: el.videoWidth, h: el.videoHeight, d: el.duration }); if (el.readyState >= 1) f(); else { el.onloadedmetadata = f; el.onerror = () => ok({ error: el.error?.message }); } }));
    return { name: file.suggestedFilename(), bytes: readFileSync(await file.path()), meta };
  };

  const a = await open({ width: 1280, height: 800 });
  await a.page.evaluate(() => window.__kz.set({ model: 'TZP-27', extensions: true, cover: 'guides' }));
  await settle(a.page, 1500); await idle(a.page);
  const state = () => a.page.evaluate(() => JSON.stringify([window.__kz.pose(), window.__kz.selection]));
  const before = await state();
  await a.page.locator('#video-btn').click();
  const items = await a.page.locator('.video-steps li').allTextContents();
  check(items.length === 3 && /TZP-27/.test(items[0]) && /extension/i.test(items[1]) && /awning/i.test(items[2]), `lista en orden de armado (${items.join(' | ')})`);
  await a.page.locator('#video-start').click();
  await a.page.locator('.video-stage').waitFor(); await settle(a.page, 1500);
  await a.page.locator('#video-cancel').click();
  await a.page.locator('#video-start').waitFor({ timeout: 20000 });
  check(true, 'cancelar vuelve al inicio del diálogo');
  const wide = await make(a.page, false);
  check(/^kobzarenko-TZP-27-KZ-.+-horizontal\.mp4$/.test(wide.name), `descarga automática (${wide.name})`);
  check(wide.bytes.subarray(4, 8).toString() === 'ftyp', 'el archivo es un MP4');
  check(wide.meta.w === 1280 && wide.meta.h === 720 && wide.meta.d > 14 && wide.meta.d < 40, `horizontal, se reproduce en la página (${JSON.stringify(wide.meta)})`);
  await a.page.keyboard.press('Escape'); await settle(a.page, 900);
  check(await state() === before, 'al cerrar, la vista y la configuración quedan como estaban');
  const f0 = await frames(a.page);
  await step(a.page, 'rear_unit'); await settle(a.page, 1500);
  check(await frames(a.page) > f0, 'el 3D sigue vivo después del video');
  // cerrar a mitad de camino también libera la escena
  await a.page.locator('#video-btn').click(); await a.page.locator('#video-start').click();
  await settle(a.page, 1500); await a.page.keyboard.press('Escape'); await settle(a.page, 1500);
  const f1 = await frames(a.page);
  await step(a.page, 'model'); await settle(a.page, 1500);
  check(await frames(a.page) > f1, 'cerrar a mitad de camino devuelve el 3D');
  check(!a.errors.length, `sin errores de consola (${a.errors.join('; ')})`);
  await a.ctx.close();

  const m = await open({ width: 390, height: 844 }, { hasTouch: true, isMobile: true });
  await m.page.locator('#more-btn').click(); await m.page.locator('#video-item').click();
  check(await m.page.locator('#video-tall').isChecked(), 'en celular arranca en vertical');
  check(await noOverflow(m.page), 'diálogo sin desborde en celular');
  const tall = await make(m.page, true);
  check(tall.meta.w === 720 && tall.meta.h === 1280 && /-vertical\.mp4$/.test(tall.name), `vertical (${tall.name}, ${JSON.stringify(tall.meta)})`);
  check(!m.errors.length, `celular sin errores de consola (${m.errors.join('; ')})`);
  await m.ctx.close();
}

await waitServer();
try {
  await server();
  const browser = await chromium.launch(LAUNCH);
  // E2E_ONLY=laptop,resilience corre solo esas partes (para iterar); sin la variable corre todo.
  const only = (process.env.E2E_ONLY ?? '').split(',').filter(Boolean);
  const want = (k) => !only.length || only.includes(k);
  if (want('desktop')) await desktop(browser);
  if (want('laptop')) await laptop(browser);
  if (want('gallery')) await gallery(browser);
  if (want('mobile')) await mobile(browser);
  if (want('video')) await video(browser);
  await browser.close();
  if (want('resilience')) await resilience();
} catch (e) {
  failures.push(`excepción: ${e.message}`);
  console.error(e);
} finally {
  stopDev();
}
console.log(failures.length ? `\n✗ ${failures.length} fallas:\n- ${failures.join('\n- ')}` : '\n✓ e2e completo sin fallas');
process.exit(failures.length ? 1 : 0);
