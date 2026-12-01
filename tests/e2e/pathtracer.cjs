/**
 * Path tracer: preparación sin trabas. Abre el Estudio con ?pt=1 (fuerza el path tracer aunque la
 * GPU no compile en paralelo, para poder medirlo en este servidor) y registra:
 *   - los mensajes del panel de debug ("path tracing: preparando 40 %"…),
 *   - cada tramo de trabajo en el hilo principal (lastBuild.steps) y el más largo,
 *   - las tareas largas del navegador antes, durante y después de la preparación.
 * El shader se compila con renderer.compileAsync (KHR_parallel_shader_compile): sin esa extensión
 * el configurador usa la opción B y no prepara el path tracer (ver Effects.tsx).
 */
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, launch, openApp, sleep, Report } = require('./lib.cjs');

async function run() {
  const report = new Report('pathtracer');
  const browser = await launch();
  const { page, errors } = await openApp(browser, { url: '/?pt=1&debug=1&calidad=alta', fast: false });
  await page.evaluate(() => {
    window.__lt2 = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt2.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask' });
    window.__ptLog = [];
    const tick = () => {
      const m = window.__refine?.pt ?? '';
      const last = window.__ptLog[window.__ptLog.length - 1];
      if (m && (!last || last[1] !== m)) window.__ptLog.push([Math.round(performance.now()), m]);
      requestAnimationFrame(tick);
    };
    tick();
  });
  const t0 = await page.evaluate(() => performance.now());
  // Primera interacción: la preparación arranca recién después (en tiempo ocioso).
  await page.mouse.move(600, 400);
  await page.keyboard.press('Shift');
  let listo = false;
  for (let i = 0; i < 120 && !listo; i++) {
    await sleep(2000);
    listo = await page.evaluate(() => /listo|muestras/.test(window.__refine?.pt ?? '') || (window.__pt?.pt?.samples ?? 0) > 0);
  }
  const t1 = await page.evaluate(() => performance.now());
  await sleep(4000);
  const data = await page.evaluate(() => ({ log: window.__ptLog, lt: window.__lt2, build: window.__pt?.lastBuild ?? null, compiled: window.__pt?.compiled?.() ?? null, panel: document.querySelector('[data-testid="debug-extra"]')?.textContent ?? '' }));
  report.data = { ...data, ventana: [Math.round(t0), Math.round(t1)] };
  const pasos = data.log.map(([, m]) => m);
  report.ok('el panel de debug muestra el avance ("preparando N %")', pasos.some((m) => /preparando \d+ %/.test(m)), pasos.slice(0, 8).join(' → '));
  report.ok('el path tracer queda listo', listo, pasos[pasos.length - 1] ?? '');
  const maxStep = data.build?.maxStepMs ?? null;
  report.ok('tramos de preparación en el hilo principal ≤ 8 ms', maxStep !== null && maxStep <= 8, `más largo: ${maxStep?.toFixed?.(1)} ms · ${data.build?.steps?.length ?? 0} tramos`);
  report.ok('sin errores de consola', errors.length === 0, errors.slice(0, 2).join(' | '));
  fs.writeFileSync(path.join(ROOT, 'docs', 'capturas', 'verificacion', 'pathtracer.json'), JSON.stringify(report.data, null, 2));
  await page.screenshot({ path: path.join(ROOT, 'docs', 'capturas', 'verificacion', 'pathtracer-debug.png') });
  await browser.close();
  report.save();
  return report;
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.failed ? 1 : 0));
