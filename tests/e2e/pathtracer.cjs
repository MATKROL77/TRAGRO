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

function jsSegments(profile, glNames) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const HARNESS = new Set(['innerSerialize', 'serialize', 'serializeAsCallArgument', 'isTypedArray', 'isError', '_promiseAwareJsonValueNoThrow', 'jsonValue']);
  const kind = (id) => {
    const cf = byId.get(id).callFrame;
    if (['(idle)', '(program)', '(root)'].includes(cf.functionName)) return 'x';
    if (!cf.url && HARNESS.has(cf.functionName)) return 'x';
    // Llamadas WebGL (compilación, subidas): nativas; con dibujo por software esperan al rasterizador.
    return !cf.url && glNames.has(cf.functionName) ? 'gl' : 'js';
  };
  let best = { ms: 0, from: 0, to: 0 };
  let cur = null;
  for (let i = 0; i < profile.samples.length; i++) {
    const dt = profile.timeDeltas[i] || 0;
    const k = kind(profile.samples[i]);
    if (k === 'js' || k === 'gl') {
      if (!cur) cur = { ms: 0, from: i, to: i };
      if (k === 'js') cur.ms += dt / 1000;
      cur.to = i;
      if (cur.ms > best.ms) best = { ...cur };
    } else cur = null;
  }
  const self = new Map();
  for (let i = best.from; i <= best.to && best.ms > 0; i++) {
    if (kind(profile.samples[i]) === 'gl') continue;
    // Primera función con nombre del código propio y las dos que la llaman (línea:columna, base 1).
    const chain = [];
    for (let k = profile.samples[i]; k != null && chain.length < 3; k = parent.get(k)) {
      const cf = byId.get(k).callFrame;
      if (cf.functionName && /index-|Effects-|post-|PathTrace|pathTrace/.test(cf.url)) chain.push(`${cf.functionName} ${cf.url.split('/').pop()}:${cf.lineNumber + 1}:${cf.columnNumber + 1}`);
    }
    const label = chain.length ? chain.join(' ← ') : null;
    const cf = byId.get(profile.samples[i]).callFrame;
    const key = label || `${cf.functionName || '(anon)'} ${cf.url.split('/').pop()}`;
    self.set(key, (self.get(key) || 0) + (profile.timeDeltas[i] || 0) / 1000);
  }
  return { max: +best.ms.toFixed(1), top: [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${v.toFixed(1)} ms`) };
}

// PT_PERFIL=cpu4: la misma pantalla de escritorio con la CPU 4× más lenta (el path tracer solo se
// usa en escritorio: en celulares el refinado es la opción B y no hay nada que preparar).
const LENTO = process.env.PT_PERFIL === 'cpu4';
const SUF = LENTO ? '-cpu4' : '';

async function run() {
  const report = new Report('pathtracer' + SUF);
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
  // Perfil de CPU durante la preparación: tramos de JavaScript (el trabajo nativo —llamadas GL que
  // esperan al rasterizador por software— corta el tramo).
  const cdp = await page.context().newCDPSession(page);
  if (LENTO) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
  await cdp.send('Profiler.start');
  const t0 = await page.evaluate(() => performance.now());
  // Primera interacción: la preparación arranca recién después (en tiempo ocioso).
  await page.mouse.move(600, 400);
  await page.keyboard.press('Shift');
  let listo = false;
  for (let i = 0; i < (LENTO ? 300 : 120) && !listo; i++) {
    await sleep(2000);
    listo = await page.evaluate(() => /listo|muestras/.test(window.__refine?.pt ?? '') || (window.__pt?.pt?.samples ?? 0) > 0);
  }
  const t1 = await page.evaluate(() => performance.now());
  const { profile } = await cdp.send('Profiler.stop');
  const glNames = new Set(await page.evaluate(() => [...Object.getOwnPropertyNames(WebGL2RenderingContext.prototype), ...Object.getOwnPropertyNames(WebGLRenderingContext.prototype)]));
  const js = jsSegments(profile, glNames);
  await sleep(4000);
  const data = await page.evaluate(() => ({ log: window.__ptLog, lt: window.__lt2, build: window.__pt?.lastBuild ?? null, compiled: window.__pt?.compiled?.() ?? null, panel: document.querySelector('[data-testid="debug-extra"]')?.textContent ?? '' }));
  report.data = { ...data, ventana: [Math.round(t0), Math.round(t1)], tramoJsMaxMs: js.max, tramoJsTop: js.top };
  const pasos = data.log.map(([, m]) => m);
  report.ok('el panel de debug muestra el avance ("preparando N %")', pasos.some((m) => /preparando \d+ %/.test(m)), pasos.slice(0, 8).join(' → '));
  report.ok('el path tracer queda listo', listo, pasos[pasos.length - 1] ?? '');
  const maxStep = data.build?.maxStepMs ?? null;
  report.ok('tramo máx de la preparación (panel de debug) ≤ 8 ms', maxStep !== null && maxStep <= 8, `${maxStep?.toFixed?.(1)} ms${data.build?.steps?.length ? ' · ' + data.build.steps.join(', ') : ''}`);
  // Con dibujo por software, cada llamada GL espera a que el rasterizador termine lo que tiene en cola
  // (los tramos con subidas de textura miden esa espera, no el trabajo del tramo). El JavaScript de cada
  // tramo sí se mide: ese es el presupuesto de 8 ms.
  // Criterio: ningún cuadro > 50 ms antes, durante ni después de activarlo (con compilación en paralelo).
  // Los tramos de ≤ 8 ms se piden solo sin compilación en paralelo, y en ese caso se usa la opción B.
  report.ok('tramos de JavaScript de la preparación y del arranque ≤ 50 ms', js.max <= 50, `más largo: ${js.max} ms (${js.top.join('; ')}) · con esperas GL de SwiftShader: ${maxStep?.toFixed?.(1)} ms`);
  report.ok('sin errores de consola', errors.length === 0, errors.slice(0, 2).join(' | '));
  fs.writeFileSync(path.join(ROOT, 'docs', 'capturas', 'verificacion', 'pathtracer' + SUF + '.json'), JSON.stringify(report.data, null, 2));
  await page.screenshot({ path: path.join(ROOT, "docs", "capturas", "verificacion", "pathtracer-debug" + SUF + ".png"), timeout: 120000 }).catch((e) => console.log("captura:", String(e).slice(0, 80)));
  await browser.close();
  report.save();
  return report;
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.failed ? 1 : 0));
