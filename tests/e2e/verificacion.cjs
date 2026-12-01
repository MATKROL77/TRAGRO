/**
 * Verificación de la auditoría: cartel de carga, Manejar (se apaga solo), joystick, panel de debug y consola.
 *   node tests/e2e/run.cjs verificacion            (contra el build local)
 *   BASE_URL=https://… node tests/e2e/run.cjs verificacion   (contra la URL pública)
 * Capturas en docs/capturas/verificacion/ (o CAPTURAR=<dir>).
 */
const fs = require('node:fs');
const path = require('node:path');
const { BASE_URL, ROOT, launch, setUi, sleep, Report, devices } = require('./lib.cjs');

const DIR = process.env.CAPTURAR || path.join(ROOT, 'docs', 'capturas', 'verificacion');
fs.mkdirSync(DIR, { recursive: true });

/** Registra el progreso del cartel de carga, el momento en que se va y los bytes bajados hasta ver el semi. */
function loadProbe() {
  window.__carga = { pasos: [], fundido: null, fuera: null, cuadros: [] };
  const t0 = performance.now();
  const tick = () => {
    window.__carga.cuadros.push(Math.round(performance.now() - t0));
    const el = document.querySelector('.loading');
    const pct = el ? Number(el.getAttribute('aria-valuenow')) : null;
    const c = window.__carga;
    const last = c.pasos[c.pasos.length - 1];
    if (el && (!last || last[1] !== pct)) c.pasos.push([Math.round(performance.now() - t0), pct]);
    if (el && el.classList.contains('is-done') && c.fundido == null) c.fundido = Math.round(performance.now() - t0);
    if (!el && c.pasos.length && c.fuera == null) c.fuera = Math.round(performance.now() - t0);
    if (c.fuera == null) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const overlap = (a, b) => !!a && !!b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const rect = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width && r.height ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null;
}, sel);
const shot = (page, name) => page.screenshot({ path: path.join(DIR, `${name}.png`) });

async function waitEnv(page, env) {
  await page.waitForFunction((e) => window.__store.getState().ui.env === e && !window.__store.getState().ui.cargandoEntorno, env, { timeout: 180000 });
}

async function run() {
  const report = new Report('verificacion');
  const browser = await launch();
  const warnings = [];

  /* ------------------------------------------------ escritorio */
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(loadProbe);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300));
    if (m.type() === 'warning') warnings.push(m.text().slice(0, 300));
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 300)));
  await page.goto(BASE_URL + '/', { waitUntil: 'load' });
  // Captura del cartel mientras carga.
  await page.waitForSelector('.loading', { timeout: 30000 }).catch(() => undefined);
  await sleep(600);
  await shot(page, 'carga-1-cartel');
  await page.waitForFunction(() => window.__store && window.__store.getState().ready, null, { timeout: 240000 });
  const readyAt = await page.evaluate(() => Math.round(window.__readyAt ?? 0));
  const bytes = await page.evaluate((t) => {
    const nav = performance.getEntriesByType('navigation')[0];
    const res = performance.getEntriesByType('resource').filter((r) => r.responseEnd <= t + 50);
    return { transfer: res.reduce((s, r) => s + (r.transferSize || 0), 0) + (nav?.transferSize || 0), decoded: res.reduce((s, r) => s + (r.decodedBodySize || 0), 0) + (nav?.decodedBodySize || 0), pedidos: res.length + 1 };
  }, readyAt);
  await page.waitForFunction(() => window.__carga.fuera != null, null, { timeout: 15000 }).catch(() => undefined);
  const carga = await page.evaluate(() => window.__carga);
  await shot(page, 'carga-2-semi-visible');
  report.data.carga = { readyAt, pasos: carga.pasos, fundido: carga.fundido, fuera: carga.fuera, bytes };
  const pcts = carga.pasos.map((p) => p[1]);
  const before = carga.pasos.filter(([t]) => t < readyAt);
  // No se queda clavado: entre muestras del cartel nunca pasan más de 10 s sin que suba.
  let maxStall = 0;
  for (let i = 1; i < carga.pasos.length; i++) maxStall = Math.max(maxStall, carga.pasos[i][0] - carga.pasos[i - 1][0]);
  report.ok('carga: el porcentaje avanza (sin quedar fijo más de 10 s)', pcts.length >= 3 && maxStall < 10000, `${pcts.join(' → ')} % · mayor pausa ${maxStall} ms`);
  // "Apenas": a más tardar en el cuadro siguiente al que muestra el semi completo (con dibujo por
  // software un cuadro dura ~0,5 s; con GPU, 16 ms).
  const cuadrosHastaFundido = carga.cuadros.filter((t) => t > readyAt && t <= carga.fundido).length;
  report.data.carga.cuadrosHastaFundido = cuadrosHastaFundido;
  report.ok('carga: el cartel se funde apenas el semi está completo (≤ 2 cuadros)', carga.fundido != null && cuadrosHastaFundido <= 2, `semi listo ${readyAt} ms · fundido ${carga.fundido} ms (${cuadrosHastaFundido} cuadro/s después) · fuera ${carga.fuera} ms`);
  report.ok('carga: ≤ 6 MB hasta ver el semi en el Estudio', bytes.transfer <= 6 * 1024 * 1024, `${(bytes.transfer / 1048576).toFixed(2)} MB transferidos (${(bytes.decoded / 1048576).toFixed(2)} MB sin comprimir) en ${bytes.pedidos} pedidos`);
  void before;

  // Joystick / ayuda de teclado: ocultos fuera de Manejar.
  await setUi(page, { autoFoco: false, hotspots: false });
  report.ok('Estudio: sin ayuda de Manejar', (await page.locator('.joystick').count()) === 0);
  await page.locator('[data-testid="tb-ruta"]').click();
  await waitEnv(page, 'ruta');
  await sleep(1500);
  report.ok('Ruta sin Manejar: sin joystick ni ayuda de teclado', (await page.locator('.joystick').count()) === 0);
  await shot(page, 'manejar-1-ruta-sin-manejar');

  const manejarOn = async () => {
    await page.locator('[data-testid="tb-manejar"]').click();
    await page.waitForFunction(() => window.__store.getState().ui.manejar === true, null, { timeout: 5000 });
    await sleep(400);
  };
  const isOff = () => page.evaluate(() => window.__store.getState().ui.manejar === false && !document.querySelector('.joystick'));

  await manejarOn();
  report.ok('Manejar activo en la Ruta: aparece la ayuda de teclado', (await page.locator('.joystick p').isVisible()), await page.locator('.joystick p').textContent());
  await shot(page, 'manejar-2-activo-escritorio');

  // 1) Tu marca
  await page.locator('[data-paso="personalizacion"]').first().click();
  await sleep(600);
  report.ok('Manejar se apaga al entrar a Tu marca', await isOff());
  await shot(page, 'manejar-3-tu-marca');
  await page.locator('[data-paso="accesorios"]').first().click();
  await sleep(400);

  // 2) Resumen
  await manejarOn();
  await page.locator('[data-testid="btn-resumen"]').first().click();
  await sleep(600);
  report.ok('Manejar se apaga al abrir el Resumen', await isOff());
  await page.keyboard.press('Escape');
  await sleep(500);

  // 3) Cotización
  await manejarOn();
  await page.locator('[data-testid="btn-cotizar"]').first().click();
  await sleep(600);
  report.ok('Manejar se apaga al abrir la Cotización', await isOff());
  await page.keyboard.press('Escape');
  await sleep(500);

  // 4) Ver en acción: se apaga y el piloto automático frena y abre
  await manejarOn();
  await page.locator('[data-testid="tb-accion"]').click();
  await sleep(300);
  report.ok('Manejar se apaga con "Ver en acción"', await isOff());
  const st = await page.waitForFunction(() => ['FRENANDO', 'DETENIDO', 'ABRIENDO', 'ABIERTO'].includes(window.__vehicle?.state) && window.__vehicle.state, null, { timeout: 60000 }).then((h) => h.jsonValue()).catch(() => window.__vehicle?.state);
  report.ok('"Ver en acción" con Manejar: piloto automático → frenar → abrir', ['FRENANDO', 'DETENIDO', 'ABRIENDO', 'ABIERTO'].includes(st), st);
  await page.waitForFunction(() => window.__vehicle?.state === 'ABIERTO', null, { timeout: 90000 }).catch(() => undefined);
  await shot(page, 'manejar-4-ver-en-accion');
  await page.locator('[data-testid="tb-accion"]').click();
  await page.waitForFunction(() => window.__vehicle?.state === 'CIRCULANDO', null, { timeout: 90000 }).catch(() => undefined);

  // 5) Salir de la Ruta
  await manejarOn();
  await page.locator('[data-testid="tb-estudio"]').click();
  await waitEnv(page, 'estudio');
  await sleep(500);
  report.ok('Manejar se apaga al salir de la Ruta', await isOff());
  report.ok('escritorio: sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
  report.data.erroresEscritorio = errors.slice();
  await ctx.close();

  /* ------------------------------------------------ panel de debug */
  const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const dpage = await dctx.newPage();
  const derr = [];
  dpage.on('console', (m) => m.type() === 'error' && derr.push(m.text().slice(0, 300)));
  await dpage.goto(BASE_URL + '/?debug=1', { waitUntil: 'load' });
  await dpage.waitForFunction(() => window.__store && window.__store.getState().ready, null, { timeout: 240000 });
  await dpage.waitForSelector('[data-testid="debug-panel"]', { timeout: 30000 });
  await sleep(1500);
  const controles = ['[data-testid="tb-estudio"]', '[data-testid="tb-exterior"]', '[data-testid="tb-ruta"]', '[data-testid="tb-accion"]', '[data-testid="tb-camaras"]', '[data-testid="tb-mas"]', '.pcard', '.topbar', '.stepper', '.side'];
  const choques = async () => {
    const panel = await rect(dpage, '[data-testid="debug-panel"]');
    const out = [];
    for (const c of [...controles, '.joystick']) if (overlap(panel, await rect(dpage, c))) out.push(c);
    return { panel, out };
  };
  let ch = await choques();
  const stage = await rect(dpage, '.stage');
  report.ok('debug: el panel está arriba a la derecha del visor', ch.panel && stage && ch.panel.top - stage.top < 40 && Math.abs(stage.right - ch.panel.right) < 24, `panel ${JSON.stringify(ch.panel)} · visor ${JSON.stringify(stage)}`);
  report.ok('debug: el panel abierto no tapa controles (Estudio)', ch.out.length === 0, ch.out.join(', '));
  await dpage.screenshot({ path: path.join(DIR, 'debug-1-abierto-estudio.png') });
  await dpage.evaluate(() => window.__store.getState().setUi({ env: 'ruta', tractor: true }));
  await waitEnv(dpage, 'ruta');
  await dpage.locator('[data-testid="tb-manejar"]').click();
  await sleep(1500);
  ch = await choques();
  report.ok('debug: no tapa los botones de escena ni la ayuda de Manejar (Ruta)', ch.out.length === 0, ch.out.join(', '));
  await dpage.screenshot({ path: path.join(DIR, 'debug-2-abierto-ruta-manejar.png') });
  await dpage.locator('[data-testid="debug-toggle"]').click();
  await sleep(400);
  report.ok('debug: se pliega con su botón', !(await dpage.locator('[data-testid="debug-extra"]').isVisible()));
  await dpage.screenshot({ path: path.join(DIR, 'debug-3-plegado.png') });
  report.ok('debug: sin errores de consola', derr.length === 0, derr.slice(0, 2).join(' | '));
  await dctx.close();

  /* ------------------------------------------------ celular */
  const mctx = await browser.newContext({ ...devices['iPhone 13'] });
  const m = await mctx.newPage();
  const merr = [];
  m.on('console', (x) => {
    if (x.type() === 'error') merr.push(x.text().slice(0, 300));
    if (x.type() === 'warning') warnings.push(x.text().slice(0, 300));
  });
  await m.goto(BASE_URL + '/', { waitUntil: 'load' });
  await m.waitForFunction(() => window.__store && window.__store.getState().ready, null, { timeout: 240000 });
  await m.evaluate(() => window.__store.getState().setUi({ env: 'ruta', tractor: true, hotspots: false }));
  await waitEnv(m, 'ruta');
  await sleep(1500);
  report.ok('celular · Ruta sin Manejar: joystick oculto', (await m.locator('.joystick').count()) === 0);
  await m.screenshot({ path: path.join(DIR, 'joystick-1-celular-sin-manejar.png') });
  await m.evaluate(() => window.__store.getState().setUi({ manejar: true }));
  await sleep(1500);
  const joy = await rect(m, '.joystick-pad');
  const visor = await rect(m, '.stage');
  const barra = await rect(m, '.topbar');
  const opacity = await m.evaluate(() => Number(getComputedStyle(document.querySelector('.joystick')).opacity));
  report.ok('celular · Manejar: joystick abajo a la izquierda', joy && visor && joy.left - visor.left < 24 && joy.bottom > visor.top + (visor.bottom - visor.top) * 0.55, JSON.stringify(joy));
  report.ok('celular · joystick semitransparente', opacity < 1, `opacidad ${opacity}`);
  report.ok('celular · joystick por encima del borde inferior del visor', joy && visor && joy.bottom <= visor.bottom - 4, `joystick ${Math.round(joy?.bottom)} · visor ${Math.round(visor?.bottom)}`);
  report.ok('celular · joystick no tapa la barra del visor', !overlap(joy, barra), barra ? JSON.stringify(barra) : 'sin barra');
  // El camión circula: se mide en varios momentos.
  let tapa = 0;
  for (let i = 0; i < 6; i++) {
    const veh = await m.evaluate(() => window.__viewer.vehicleRect());
    if (overlap(joy, veh)) tapa++;
    await sleep(700);
  }
  report.ok('celular · joystick no tapa el camión', tapa === 0, `${tapa}/6 muestras con superposición`);
  await m.screenshot({ path: path.join(DIR, 'joystick-2-celular-manejar.png') });
  report.ok('celular: sin errores de consola', merr.length === 0, merr.slice(0, 2).join(' | '));
  await mctx.close();

  const own = warnings.filter((w) => !/GPU stall due to ReadPixels|GL_CLOSE_PATH|swiftshader|SwiftShader|WebGL: INVALID_ENUM|Automatic fallback to software WebGL/i.test(w));
  report.data.advertencias = warnings.slice(0, 20);
  report.ok('sin advertencias propias en la consola', own.length === 0, own.slice(0, 3).join(' | '));
  await browser.close();
  report.save();
  return report;
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.failed ? 1 : 0));
