/**
 * Cambio de escena: tiempo desde el clic hasta el primer cuadro de la escena nueva (Estudio,
 * Exterior, Ruta), en escritorio y en el perfil de celular (375×812, CPU 4×). Primero con las
 * escenas ya preparadas en segundo plano (lo normal) y también en frío (clic apenas carga).
 * Objetivo: ≤ 600 ms en escritorio y ≤ 1,5 s en celular; en frío, el velo de transición aparece
 * enseguida (nunca la escena vieja congelada). Deja capturas de la transición.
 */
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, launch, setUi, sleep, Report, BASE_URL } = require('./lib.cjs');

const DIR = path.join(ROOT, 'docs', 'capturas', 'escenas');
const LIMIT = { escritorio: 600, celular: 1500 };

async function open(browser, perfil) {
  const ctx = await browser.newContext(perfil === 'celular' ? { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
  if (perfil === 'celular') {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await page.goto(BASE_URL + '/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__store && window.__store.getState().ready, null, { timeout: 240000 });
  return { page, ctx, errors };
}

async function cambiar(page, env, shotFile) {
  const before = await page.evaluate(() => (window.__cambiosEscena ?? []).length);
  const btn = { estudio: 'tb-estudio', exterior: 'tb-exterior', ruta: 'tb-ruta' }[env];
  await page.locator(`[data-testid="${btn}"]`).evaluate((el) => el.click());
  if (shotFile) {
    await sleep(120);
    await page.screenshot({ path: shotFile });
  }
  await page.waitForFunction((n) => (window.__cambiosEscena ?? []).length > n, before, { timeout: 120000 });
  return page.evaluate(() => window.__cambiosEscena[window.__cambiosEscena.length - 1]);
}

async function run() {
  const report = new Report('escenas');
  fs.mkdirSync(DIR, { recursive: true });
  const browser = await launch();
  for (const perfil of ['escritorio', 'celular']) {
    // En frío: clic en Exterior apenas el semi está en pantalla.
    {
      const { page, ctx, errors } = await open(browser, perfil);
      const r = await cambiar(page, 'exterior', path.join(DIR, `${perfil}-frio-transicion.png`));
      report.data[`${perfil}-frio`] = r;
      report.ok(`${perfil} · en frío: Exterior con velo de transición (${r.ms} ms hasta la escena)`, r.velo || r.ms <= LIMIT[perfil], `velo ${r.velo}`);
      report.ok(`${perfil} · en frío: sin errores de consola`, errors.length === 0, errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    // Con la precarga hecha.
    const { page, ctx, errors } = await open(browser, perfil);
    await page.waitForFunction(() => !!window.__precargaLista, null, { timeout: 300000 });
    await sleep(1000);
    const tiempos = {};
    for (const env of ['exterior', 'ruta', 'estudio', 'ruta', 'exterior', 'estudio']) {
      const r = await cambiar(page, env, null);
      tiempos[env] = Math.max(tiempos[env] ?? 0, r.ms);
      console.log(`    ${perfil} → ${env}: ${r.ms} ms (app ${r.app} ms · dibujo del cuadro ${r.cuadro} ms · ${r.cuadros} cuadros hasta la escena nueva)`);
      await sleep(env === 'ruta' ? 2500 : 1500);
    }
    report.data[perfil] = tiempos;
    for (const [env, ms] of Object.entries(tiempos)) report.ok(`${perfil} · a ${env}: ${ms} ms (máx ${LIMIT[perfil]})`, ms <= LIMIT[perfil]);
    await page.screenshot({ path: path.join(DIR, `${perfil}-final.png`) });
    report.ok(`${perfil} · sin errores de consola`, errors.length === 0, errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await browser.close();
  report.save();
  return report;
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.failed ? 1 : 0));
