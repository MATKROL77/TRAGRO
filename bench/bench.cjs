#!/usr/bin/env node
/**
 * Benchmark del visor 3D (Fase 0).
 *
 * Recorre el configurador como lo haría un comprador y mide, por cada acción:
 *   - fps promedio y "1 % más bajo" de los cuadros que dibuja el 3D,
 *   - el cuadro más largo del navegador (requestAnimationFrame: incluye trabas del hilo principal),
 *   - qué pasó en los cuadros de más de 50 ms (shaders compilados, reconstrucción del modelo,
 *     texturas subidas a la GPU, render lento u otro trabajo de JavaScript).
 *
 * Perfiles: escritorio (1920×1080) y celular (375×812, DPR 3, CPU 4× más lenta).
 *
 * Uso (con el build servido en http://localhost:4173 → `npm run build && npm run preview`):
 *   npm run bench                         # los dos perfiles, sin ventana, rasterizador por software
 *   npm run bench -- --gpu --headed       # con la GPU real de la máquina y ventana visible (lo correcto para medir fps)
 *   npm run bench -- --perfil=celular --rapido
 *   npm run bench -- --url=https://configurador-semirremolques.matiascolimodio.workers.dev
 *
 * Resultado: bench/results-<fecha>[-etiqueta].json (y un resumen en la consola).
 */
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { chromium, devices } = require('playwright');

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v === undefined ? true : v];
  }),
);
const BASE = (args.url || process.env.BASE_URL || 'http://localhost:4173').replace(/\/$/, '');
const USE_GPU = !!args.gpu;
const HEADED = !!args.headed;
const QUICK = !!args.rapido || !!args.quick;
const PROFILE = args.perfil || args.profile || 'ambos';
const LABEL = typeof args.etiqueta === 'string' ? args.etiqueta : typeof args.label === 'string' ? args.label : '';
const LONG_MS = 50;
/** Espera máxima de cada etapa del ciclo de la Ruta (con dibujo por software en escritorio, la simulación avanza ~0,1 s por cuadro). */
const ESPERA_RUTA = Number(args['espera-ruta'] || 120000);
/**
 * Modo "proxy" (sin GPU): dibuja a 1/4 de resolución para que el rasterizador por software
 * no tape todo. Sirve para ver los picos que vienen de la CPU (shaders, reconstrucciones,
 * texturas, JavaScript), que no dependen de la placa de video. Los fps NO son representativos.
 */
const PROXY = !!args.proxy;
/** Perfil de CPU por acción: tarea de JavaScript más larga sin contar el trabajo nativo (GL, compositor, rasterizador por software). */
const CPU = !!args.cpu;
const PAUSE_MS = PROXY ? 1500 : 250;

const SW_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const GPU_ARGS = ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-frame-rate-limit'];

const PROFILES = {
  escritorio: { name: 'escritorio', context: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }, cpu: 1 },
  celular: {
    name: 'celular',
    context: { ...devices['iPhone X'], viewport: { width: 375, height: 812 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    cpu: 4,
  },
};

const TIPOS = QUICK ? ['tolva', 'furgon'] : ['tolva', 'batea', 'plataforma', 'furgon', 'cisterna', 'termico', 'portacontenedor', 'equipo'];
const PASOS = ['tipo', 'dimensiones', 'rodado', 'especificos', 'accesorios', 'personalizacion'];
const OPCIONES_POR_PASO = QUICK ? 1 : 3;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------------- medición en la página */

function initScript() {
  window.__benchRec = true;
  window.__raf = [];
  let last = 0;
  const loop = (t) => {
    if (last) window.__raf.push([t, t - last]);
    last = t;
    if (window.__raf.length > 60000) window.__raf.splice(0, 20000);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  window.__lt = [];
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true });
  } catch {
    /* sin soporte de longtask */
  }
}

/** Marca el comienzo de una acción: descarta lo medido antes. */
let cdpSession = null;
/** Nombres de los métodos de WebGL2RenderingContext (se leen de la página al empezar). */
let GL_NAMES = new Set();
async function mark(page) {
  if (CPU && cdpSession) await cdpSession.send('Profiler.start').catch(() => undefined);
  return page.evaluate(() => {
    window.__frameStats?.take();
    window.__raf.length = 0;
    window.__lt.length = 0;
    return performance.now();
  });
}

/** Espera a que el 3D deje de dibujar (o a que pase el tiempo máximo). */
async function settle(page, { min = 400, max = 12000, quiet = 700 } = {}) {
  const t0 = Date.now();
  await sleep(min);
  let last = -1;
  let since = Date.now();
  while (Date.now() - t0 < max) {
    const s = await page.evaluate(() => ({ f: window.__viewer?.stats().frames ?? 0, loading: !!window.__store?.getState().ui.cargandoEntorno }));
    if (s.f !== last || s.loading) {
      last = s.f;
      since = Date.now();
    } else if (Date.now() - since >= quiet) return Date.now() - t0;
    await sleep(120);
  }
  return Date.now() - t0;
}

/** Junta lo medido desde `mark` y lo resume. */
async function collect(page, label, extra = {}) {
  const raw = await page.evaluate(() => ({ frames: window.__frameStats?.take() ?? [], raf: window.__raf.splice(0), lt: window.__lt.splice(0) }));
  if (CPU && cdpSession) {
    const res = await cdpSession.send('Profiler.stop').catch(() => null);
    if (res) extra = { ...extra, ...jsTasks(res.profile) };
  }
  return summarize(label, raw, extra);
}

/**
 * Tramos continuos de JavaScript (incluye recolección de basura) en el perfil de CPU. El trabajo
 * nativo ("(program)": llamadas GL, compositor, esperas del rasterizador por software) corta el tramo.
 * Devuelve el más largo y qué funciones pesaron en él.
 */
function jsTasks(profile) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  // Funciones del propio Playwright (serialización de lo que devuelven las consultas de la prueba):
  // no son del configurador y no cuentan.
  const HARNESS = new Set(['innerSerialize', 'serialize', 'serializeAsCallArgument', 'isTypedArray', 'isError', '_promiseAwareJsonValueNoThrow', 'jsonValue']);
  const kind = (id) => {
    const cf = byId.get(id).callFrame;
    const f = cf.functionName;
    if (f === '(idle)' || f === '(program)' || f === '(root)') return f;
    if (!cf.url && HARNESS.has(f)) return 'harness';
    // Llamadas WebGL: trabajo nativo (con dibujo por software esperan al rasterizador). No cuentan,
    // pero tampoco cortan el tramo de JavaScript que las rodea.
    return !cf.url && GL_NAMES.has(f) ? 'gl' : 'js';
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
  // Funciones con más tiempo propio dentro del tramo más largo (para encontrar la causa).
  const self = new Map();
  for (let i = best.from; i <= best.to && best.ms > 0; i++) {
    let q = profile.samples[i];
    if (kind(q) === 'gl') continue;
    // Sube hasta una función con nombre del código propio (no de three/react) si la hay.
    let label = null;
    for (let k = q; k != null && !label; k = parent.get(k)) {
      const cf = byId.get(k).callFrame;
      if (cf.functionName && /index-|Effects-|post-|Route-|Exterior-/.test(cf.url)) label = `${cf.functionName} ${cf.url.split('/').pop()}:${cf.lineNumber}`;
    }
    const cf = byId.get(q).callFrame;
    const key = label || `${cf.functionName || '(anon)'} ${cf.url.split('/').pop()}`;
    self.set(key, (self.get(key) || 0) + (profile.timeDeltas[i] || 0) / 1000);
  }
  return { tareaJsMaxMs: +best.ms.toFixed(1), tareaJsTop: [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${v.toFixed(1)} ms`) };
}

function percentile(arr, p) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}

function summarize(label, { frames, raf, lt }, extra) {
  const intervals = [];
  for (let i = 1; i < frames.length; i++) {
    const dt = frames[i].t - frames[i - 1].t;
    if (dt < PAUSE_MS) intervals.push(dt); // ráfaga continua (con render a demanda las pausas no cuentan)
  }
  const sum = intervals.reduce((a, b) => a + b, 0);
  const fpsAvg = intervals.length >= 3 ? (intervals.length * 1000) / sum : null;
  const p99 = percentile(intervals, 99);
  const fpsP1 = intervals.length >= 3 && p99 ? 1000 / p99 : null;
  const maxRaf = raf.reduce((m, [, dt]) => Math.max(m, dt), 0);
  const maxRender = frames.reduce((m, f) => Math.max(m, f.renderMs), 0);
  // CPU del cuadro: desde el primer useFrame hasta el final del último render (no incluye esperas de la GPU).
  const cpuFrames = frames.map((f) => f.end - f.t);
  const cpuMax = cpuFrames.reduce((m, v) => Math.max(m, v), 0);
  const cpuAvg = cpuFrames.length ? cpuFrames.reduce((a, b) => a + b, 0) / cpuFrames.length : null;
  const first = frames[0];
  const lastF = frames[frames.length - 1];
  const delta = first && lastF ? { programas: lastF.programs - first.programs, texturas: lastF.textures - first.textures, geometrias: lastF.geometries - first.geometries, reconstrucciones: lastF.builds - first.builds, reconstruccionMs: +(lastF.buildMs - first.buildMs).toFixed(1) } : null;

  // Causas de los cuadros largos.
  const largos = [];
  for (const [t, dt] of raf) {
    if (dt <= LONG_MS) continue;
    const start = t - dt;
    const inGap = frames.filter((f) => f.t >= start - 1 && f.t <= t + 1);
    const before = [...frames].reverse().find((f) => f.t < start - 1) || inGap[0];
    const after = inGap[inGap.length - 1] || before;
    const causas = [];
    if (before && after) {
      if (after.programs > before.programs) causas.push(`compilación de ${after.programs - before.programs} shader(s)`);
      if (after.builds > before.builds) causas.push(`reconstrucción del modelo (${(after.buildMs - before.buildMs).toFixed(0)} ms)`);
      if (after.textures > before.textures) causas.push(`subida de ${after.textures - before.textures} textura(s)`);
      if (after.geometries > before.geometries + 2 && after.builds === before.builds) causas.push(`creación de ${after.geometries - before.geometries} geometría(s)`);
    }
    const renderMs = inGap.reduce((m, f) => Math.max(m, f.renderMs), 0);
    if (renderMs > LONG_MS * 0.6) causas.push(`render lento (${renderMs.toFixed(0)} ms de CPU en renderer.render)`);
    const longTask = lt.filter(([s, d]) => s < t && s + d > start).reduce((m, [, d]) => Math.max(m, d), 0);
    if (!causas.length) causas.push(longTask > 0 ? `JavaScript del hilo principal (tarea larga de ${longTask.toFixed(0)} ms)` : 'espera de la GPU / compositor');
    largos.push({ ms: +dt.toFixed(1), causas });
  }
  const round = (v, d = 1) => (v === null || v === undefined ? null : +v.toFixed(d));
  return {
    accion: label,
    cuadros3d: frames.length,
    fpsPromedio: round(fpsAvg),
    fps1PorCiento: round(fpsP1),
    cuadroMaxMs: round(maxRaf),
    renderCpuMaxMs: round(maxRender),
    cpuCuadroMaxMs: round(cpuMax),
    cpuCuadroP99Ms: round(percentile(cpuFrames, 99)),
    cpuCuadroPromMs: round(cpuAvg),
    cuadrosMayores50: largos.length,
    largos: largos.slice(0, 12),
    tareasLargas: lt.length,
    tareaLargaMaxMs: round(lt.reduce((m, [, d]) => Math.max(m, d), 0)),
    drawCalls: lastF ? lastF.calls : null,
    triangulos: lastF ? lastF.triangles : null,
    delta,
    ...extra,
  };
}

/* ---------------------------------------------------------------- acciones */

async function step(page, results, label, fn, settleOpts) {
  await mark(page);
  const t0 = Date.now();
  try {
    await fn();
  } catch (e) {
    // Una acción que falla queda registrada y el recorrido sigue.
    const msg = String(e).split('\n')[0].slice(0, 200);
    if (/omitida: /.test(msg)) {
      results.push({ accion: label, omitida: msg.replace(/^.*omitida: /, '') });
      console.log(`  – ${label}: ${msg.replace(/^.*omitida: /, '')}`);
      return null;
    }
    results.push({ accion: label, error: msg });
    console.log(`  ✗ ${label}: ${String(e).split('\n')[0].slice(0, 120)}`);
    await settle(page, { min: 200, max: 4000 });
    return null;
  }
  const waited = await settle(page, settleOpts);
  const r = await collect(page, label, { duracionMs: Date.now() - t0, esperaMs: waited });
  results.push(r);
  const flag = r.cuadroMaxMs > LONG_MS ? '⚠' : ' ';
  console.log(`  ${flag} ${label.padEnd(44)} fps ${String(r.fpsPromedio ?? '–').padStart(5)} · 1% ${String(r.fps1PorCiento ?? '–').padStart(5)} · máx ${String(r.cuadroMaxMs).padStart(6)} ms · CPU/cuadro máx ${String(r.cpuCuadroMaxMs ?? '–').padStart(5)} ms${r.tareaJsMaxMs != null ? ` · JS máx ${r.tareaJsMaxMs} ms` : ''}${r.largos.length ? ' · ' + r.largos[0].causas.join(', ') : ''}`);
  return r;
}

/** Elige hasta `n` cambios distintos en el paso visible (opciones, interruptores, cantidades, sliders, colores). */
async function pickChanges(page, n) {
  return page.evaluate((n) => {
    const out = [];
    const used = new Set();
    const body = document.querySelector('.steps-body') || document;
    for (const el of body.querySelectorAll('input[type="range"]')) {
      if (out.length >= n) break;
      const id = el.getAttribute('aria-label') || 'slider';
      if (used.has(id)) continue;
      used.add(id);
      const up = Number(el.value) + Number(el.step) <= Number(el.max);
      out.push({ kind: 'range', label: `medida ${id} ${up ? '+' : '−'}`, index: [...body.querySelectorAll('input[type="range"]')].indexOf(el), key: up ? 'ArrowRight' : 'ArrowLeft' });
    }
    for (const el of body.querySelectorAll('button[data-opt*=":"]')) {
      if (out.length >= n) break;
      const [g, v] = el.getAttribute('data-opt').split(':');
      if (used.has(g) || el.getAttribute('aria-disabled') === 'true' || el.getAttribute('aria-checked') === 'true' || el.classList.contains('is-on')) continue;
      used.add(g);
      out.push({ kind: 'click', label: `${g}=${v}`, selector: `[data-opt="${g}:${v}"]` });
    }
    for (const row of body.querySelectorAll('.row-option[data-opt]')) {
      if (out.length >= n) break;
      const g = row.getAttribute('data-opt');
      if (used.has(g) || row.classList.contains('is-disabled')) continue;
      const btn = [...row.querySelectorAll('button[role="switch"], input[type="checkbox"], button')].find((b) => !b.disabled && b.getAttribute('aria-disabled') !== 'true');
      if (!btn) continue;
      used.add(g);
      const all = [...body.querySelectorAll('.row-option[data-opt]')];
      out.push({ kind: 'row', label: `${g} (interruptor/cantidad)`, index: all.indexOf(row) });
    }
    const rals = [...body.querySelectorAll('button[data-ral]:not(.is-on)')];
    for (let i = 0; out.length < n && i < rals.length; i += 7) out.push({ kind: 'click', label: `color ${rals[i].getAttribute('data-ral')}`, selector: `button[data-ral="${rals[i].getAttribute('data-ral')}"]:not(.is-on)` });
    return out.slice(0, n);
  }, n);
}

async function doChange(page, c) {
  if (c.kind === 'range') {
    const el = page.locator('.steps-body input[type="range"]').nth(c.index);
    await el.focus();
    await page.keyboard.press(c.key);
  } else if (c.kind === 'row') {
    const row = page.locator('.steps-body .row-option[data-opt]').nth(c.index);
    const sw = row.locator('button[role="switch"], input[type="checkbox"]');
    if (await sw.count()) await sw.first().click({ force: true });
    else {
      // Cantidad: el primer botón habilitado (sumar o restar).
      const btns = row.locator('button:not([disabled])');
      // Clic directo sobre el elemento: con dibujo por software los controles de Playwright
      // (visible, quieto, sin nada encima) pueden tardar más que el paso entero.
      if (await btns.count()) await btns.last().evaluate((el) => el.click());
    }
  } else {
    const el = page.locator(c.selector).first();
    // Un cambio anterior del mismo paso puede ocultar esta opción (p. ej. parantes al pasar a sider).
    if (!(await el.count())) throw new Error('omitida: la opción dejó de estar a la vista tras el cambio anterior');
    await el.evaluate((e) => e.click());
  }
}

async function orbit(page, ms = 3000) {
  const box = await page.locator('.viewer canvas[data-engine]').boundingBox();
  const cx = box.x + box.width * 0.5;
  const cy = box.y + box.height * 0.55;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  const t0 = Date.now();
  let i = 0;
  while (Date.now() - t0 < ms) {
    i++;
    await page.mouse.move(cx + Math.sin(i / 9) * box.width * 0.22, cy + Math.cos(i / 13) * 18, { steps: 2 });
    await sleep(16);
  }
  await page.mouse.up();
}

async function setScene(page, id) {
  const sel = `[data-testid="tb-${id}"]`;
  if (!(await page.locator(sel).count())) return false;
  await page.locator(sel).click();
  await page.waitForFunction((id) => window.__store.getState().ui.env === id && !window.__store.getState().ui.cargandoEntorno, id, { timeout: 120000 }).catch(() => undefined);
  return true;
}

async function verEnAccion(page, results, label) {
  await step(page, results, `${label}: Ver en acción`, async () => {
    await page.locator('[data-testid="tb-accion"]').click();
    await page.waitForFunction(() => (window.__store.getState().anim.accion ?? 0) > 0.5, null, { timeout: 30000 }).catch(() => undefined);
  }, { min: 1500, max: 20000 });
  await step(page, results, `${label}: volver a cerrar`, async () => {
    await page.locator('[data-testid="tb-accion"]').click();
  }, { min: 1500, max: 20000 });
}

/**
 * Opciones nuevas (plataforma elevadora y equipamiento): cada caso parte de un tipo, va al paso de
 * cada opción y la activa con su control (botón o interruptor); después "Ver en acción" si la opción
 * tiene secuencia propia.
 */
const NUEVAS = [
  { tipo: 'furgon', opciones: [['especificos', 'plataformaElevadora', 'rebatible']], accion: ['estudio', 'exterior'] },
  { tipo: 'furgon', previas: [['especificos', 'variante', 'sider']], opciones: [['especificos', 'plataformaElevadora', 'retractil']], accion: ['estudio'] },
  { tipo: 'plataforma', opciones: [['especificos', 'plataformaElevadora', 'rebatible']], accion: ['estudio'] },
  {
    tipo: 'tolva',
    opciones: [['rodado', 'bascula', true], ['rodado', 'presionNeumaticos', true], ['rodado', 'patas', 'dosVelocidades'], ['rodado', 'chasisGalvanizado', true], ['accesorios', 'gps', true], ['accesorios', 'camaraRetroceso', true], ['accesorios', 'protLaterales', 'aluminio'], ['especificos', 'sinfin', true]],
    accion: ['estudio', 'exterior'],
  },
  { tipo: 'plataforma', previas: [['especificos', 'plataformaElevadora', 'sin']], opciones: [['especificos', 'rampas', true], ['especificos', 'twistlocks', '2040'], ['especificos', 'guinche', true], ['especificos', 'kitAmarre', true]], accion: ['estudio', 'exterior'] },
  { tipo: 'furgon', previas: [['especificos', 'variante', 'furgon'], ['especificos', 'plataformaElevadora', 'sin']], opciones: [['especificos', 'puertaLateral', true], ['especificos', 'isotermica', true], ['accesorios', 'portapallets', true]], accion: ['estudio'] },
  { tipo: 'furgon', previas: [['especificos', 'variante', 'sider'], ['especificos', 'plataformaElevadora', 'sin']], opciones: [['especificos', 'kitAmarreSider', true]], accion: [] },
  { tipo: 'batea', opciones: [['especificos', 'portonNeumatico', true]], accion: ['estudio', 'exterior'] },
];

/** Activa una opción con su control en el panel (o, si no está a la vista, con el estado). */
async function clickOpt(page, key, value) {
  const how = await page.evaluate(([k, v]) => {
    const b = document.querySelector(`[data-opt="${k}:${v}"]`);
    if (b) {
      if (b.getAttribute('aria-checked') !== 'true' && !b.classList.contains('is-on')) b.click();
      return 'botón';
    }
    const row = document.querySelector(`.row-option[data-opt="${k}"]`);
    const sw = row && row.querySelector('button[role="switch"], input[type="checkbox"]');
    if (sw) {
      const on = sw.getAttribute('aria-checked') === 'true' || sw.checked === true;
      if (on !== (v === true)) sw.click();
      return 'interruptor';
    }
    return null;
  }, [key, value]);
  if (!how) await page.evaluate(([k, v]) => window.__store.getState().setOption(k, v), [key, value]);
  return how ?? 'estado';
}

async function goPaso(page, paso) {
  await page.locator(`[data-paso="${paso}"]`).first().evaluate((el) => el.click());
  await settle(page, { min: 300, max: 6000 });
}

async function opcionesNuevas(page, results) {
  for (const caso of NUEVAS) {
    await goPaso(page, 'tipo');
    await step(page, results, `nueva/${caso.tipo}: tipo → ${caso.tipo}`, async () => {
      const card = page.locator(`[data-tipo="${caso.tipo}"]`);
      if (await card.count()) await card.first().evaluate((el) => el.click());
      else await page.evaluate((t) => window.__store.getState().setTipo(t), caso.tipo);
    });
    for (const [paso, k, v] of caso.previas ?? []) {
      await goPaso(page, paso);
      await clickOpt(page, k, v);
      await settle(page);
    }
    for (const [paso, k, v] of caso.opciones) {
      await goPaso(page, paso);
      await step(page, results, `nueva/${caso.tipo}: ${k}=${v}`, () => clickOpt(page, k, v));
      const sel = await page.evaluate((k) => window.__store.getState().config.sel[k], k);
      if (sel !== v) results[results.length - 1].aviso = `quedó ${k}=${sel}`;
    }
    for (const env of caso.accion) {
      if (env === 'exterior' && !(await setScene(page, 'exterior'))) continue;
      await settle(page, { min: 800 });
      await verEnAccion(page, results, `nueva/${caso.tipo} ${env}`);
      if (env === 'exterior') {
        await setScene(page, 'estudio');
        await settle(page);
      }
    }
  }
}

/* ---------------------------------------------------------------- recorrido */

async function runProfile(browser, prof) {
  console.log(`\n▶ Perfil ${prof.name}${prof.cpu > 1 ? ` (CPU ${prof.cpu}× más lenta)` : ''}`);
  const context = await browser.newContext({ ...prof.context, ...(PROXY ? { deviceScaleFactor: prof.name === 'celular' ? 0.5 : 0.25 } : {}) });
  await context.addInitScript(initScript);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  cdpSession = null;
  if (prof.cpu > 1 || CPU) {
    const cdp = await context.newCDPSession(page);
    if (prof.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: prof.cpu });
    if (CPU) {
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
      cdpSession = cdp;
    }
  }
  const results = [];
  const t0 = Date.now();
  await page.goto(BASE + '/', { waitUntil: 'load' });
  GL_NAMES = new Set(await page.evaluate(() => [...Object.getOwnPropertyNames(WebGL2RenderingContext.prototype), ...Object.getOwnPropertyNames(WebGLRenderingContext.prototype)]));
  await page.waitForFunction(() => window.__store && window.__store.getState().ready, null, { timeout: 300000 });
  const carga = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const res = performance.getEntriesByType('resource');
    const bytes = res.reduce((s, r) => s + (r.transferSize || 0), 0) + (nav?.transferSize || 0);
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return {
      primerCuadroConModeloMs: Math.round(window.__readyAt ?? 0),
      domContentLoadedMs: Math.round(nav?.domContentLoadedEventEnd ?? 0),
      transferidoKB: Math.round(bytes / 1024),
      pedidos: res.length + 1,
      gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl ? gl.getParameter(gl.RENDERER) : 'sin WebGL2',
    };
  });
  console.log(`  carga: primer cuadro con el modelo a los ${carga.primerCuadroConModeloMs} ms · ${carga.transferidoKB} KB · GPU: ${carga.gpu}`);
  // La precarga en segundo plano (shaders, Exterior, Ruta) no es parte de ninguna acción: se espera a que termine.
  await page.waitForFunction(() => window.__precargaLista != null, null, { timeout: 240000 }).catch(() => undefined);
  carga.precargaMs = await page.evaluate(() => (window.__precargaLista != null ? Math.round(window.__precargaLista) : null));
  carga.transferidoConPrecargaKB = await page.evaluate(() => Math.round((performance.getEntriesByType('resource').reduce((s, r) => s + (r.transferSize || 0), 0) + (performance.getEntriesByType('navigation')[0]?.transferSize || 0)) / 1024));
  console.log(`  precarga en segundo plano terminada a los ${carga.precargaMs ?? '–'} ms · ${carga.transferidoConPrecargaKB} KB en total`);
  await settle(page, { min: 1500, max: 15000 });

  const SOLO_RUTA = args.solo === 'ruta';
  if (args.solo === 'nuevas') {
    await opcionesNuevas(page, results);
  } else {
  if (!SOLO_RUTA) await step(page, results, 'estudio: órbita de cámara 3 s', () => orbit(page));
  // Refinado: quieto 8 s (se activa y acumula muestras) y después se corta con una órbita.
  if (!SOLO_RUTA) {
  await step(page, results, 'estudio: refinado (quieto 8 s)', async () => {
    await sleep(8000);
  }, { min: 0, max: 1, quiet: 0 });
  results[results.length - 1].refinado = await page.evaluate(() => (window.__refine ? { ...window.__refine } : null)).catch(() => null);
  await step(page, results, 'estudio: corte del refinado (órbita 2 s)', () => orbit(page, 2000));

  for (const tipo of TIPOS) {
    await page.locator('[data-paso="tipo"]').click();
    await settle(page);
    await step(page, results, `tipo → ${tipo}`, async () => {
      const card = page.locator(`[data-tipo="${tipo}"]`);
      if (await card.count()) await card.first().evaluate((el) => el.click());
      else await page.evaluate((t) => window.__store.getState().setTipo(t), tipo);
    });
    if (tipo === 'furgon') {
      await page.locator('[data-paso="especificos"]').click();
      await settle(page);
      await step(page, results, 'furgon: variante sider', () => page.locator('[data-opt="variante:sider"]').click());
    }
    for (const paso of PASOS.slice(1)) {
      await step(page, results, `${tipo}: paso ${paso}`, () => page.locator(`[data-paso="${paso}"]`).click());
      const cambios = await pickChanges(page, OPCIONES_POR_PASO);
      for (const c of cambios) await step(page, results, `${tipo}/${paso}: ${c.label}`, () => doChange(page, c));
    }
    await verEnAccion(page, results, `${tipo} estudio`);
    if (await setScene(page, 'exterior')) {
      await settle(page, { min: 800 });
      await verEnAccion(page, results, `${tipo} exterior`);
      await setScene(page, 'estudio');
      await settle(page);
    }
  }

  // Opciones nuevas (plataforma elevadora y equipamiento), con su "Ver en acción".
  await opcionesNuevas(page, results);

  // Cambios de escena: Estudio → Exterior → Ruta → Estudio.
  for (const id of ['exterior', 'ruta', 'estudio']) {
    let ok = true;
    const n0 = await page.evaluate(() => (window.__cambiosEscena ?? []).length);
    await step(page, results, `escena → ${id}`, async () => {
      ok = await setScene(page, id);
    }, { min: 800, max: 30000 });
    const cambio = await page.evaluate((n) => (window.__cambiosEscena ?? []).slice(n).pop() ?? null, n0);
    if (cambio) results[results.length - 1].cambioEscena = cambio;
    if (!ok) results[results.length - 1].omitida = `la escena "${id}" todavía no existe`;
    else if (id !== 'estudio') await step(page, results, `${id}: órbita de cámara 3 s`, () => orbit(page));
  }
  }

  // Ruta: circular, frenar y abrir, cerrar y arrancar, seguir circulando. Desde un paso común: en
  // "Tu marca" el camión se estaciona a propósito (vista del lateral) y no circula.
  await page.locator('[data-paso="accesorios"]').first().evaluate((el) => el.click()).catch(() => undefined);
  await settle(page, { min: 400, max: 4000 });
  if (await setScene(page, 'ruta')) {
    await settle(page, { min: 800, max: 4000 });
    await step(page, results, 'ruta: 20 s circulando', () => sleep(20000), { min: 0, max: 1, quiet: 0 });
    await step(page, results, 'ruta: Ver en acción (frena + abre)', async () => {
      await page.locator('[data-testid="tb-accion"]').click();
      await page.waitForFunction(() => (window.__vehicle?.state ?? '') === 'ABIERTO', null, { timeout: ESPERA_RUTA, polling: 1000 }).catch(() => undefined);
    }, { min: 0, max: 1, quiet: 0 });
    results[results.length - 1].estadoCamion = await page.evaluate(() => ({ estado: window.__vehicle?.state }));
    await step(page, results, 'ruta: volver a cerrar (cierra + arranca)', async () => {
      await page.locator('[data-testid="tb-accion"]').click();
      await page.waitForFunction(() => (window.__vehicle?.state ?? '') === 'CIRCULANDO', null, { timeout: ESPERA_RUTA, polling: 1000 }).catch(() => undefined);
    }, { min: 0, max: 1, quiet: 0 });
    results[results.length - 1].estadoCamion = await page.evaluate(() => ({ estado: window.__vehicle?.state, historia: window.__vehicle?.history?.slice(-8) }));
    await step(page, results, 'ruta: 10 s circulando', () => sleep(10000), { min: 0, max: 1, quiet: 0 });
    results[results.length - 1].estadoCamion = await page.evaluate(() => ({ estado: window.__vehicle?.state, km: window.__vehicle?.speedKmh }));
    // Manejar: acelerar y doblar con el teclado (W + A, después W + D), y soltar.
    await step(page, results, 'ruta: Manejar 8 s (W/A/D)', async () => {
      const btn = page.locator('[data-testid="tb-manejar"]');
      if (await btn.count()) await btn.first().click();
      else await page.evaluate(() => window.__store.getState().setUi({ manejar: true }));
      await page.keyboard.down('w');
      await page.keyboard.down('a');
      await sleep(3000);
      await page.keyboard.up('a');
      await page.keyboard.down('d');
      await sleep(3000);
      await page.keyboard.up('d');
      await page.keyboard.up('w');
      await sleep(2000);
    }, { min: 0, max: 1, quiet: 0 });
    await step(page, results, 'ruta: Tu marca (apaga Manejar)', async () => {
      await page.locator('[data-paso="personalizacion"]').first().evaluate((el) => el.click());
      await sleep(3000);
    }, { min: 0, max: 1, quiet: 0 });
    results[results.length - 1].manejarDespues = await page.evaluate(() => window.__store.getState().ui.manejar);
    await page.evaluate(() => window.__store.getState().setUi({ manejar: false }));
    await setScene(page, 'estudio');
  } else {
    results.push({ accion: 'ruta: circular / frenar / abrir / cerrar / arrancar', omitida: 'la escena Ruta todavía no existe (Fase 3-4)' });
  }
  }

  const medidas = results.filter((r) => !r.omitida && !r.error);
  const resumen = {
    acciones: medidas.length,
    cuadroMaxMs: Math.max(...medidas.map((r) => r.cuadroMaxMs || 0)),
    accionesConCuadrosMayores50: medidas.filter((r) => r.cuadrosMayores50 > 0).length,
    cuadrosMayores50: medidas.reduce((s, r) => s + r.cuadrosMayores50, 0),
    fpsOrbitaEstudio: medidas.find((r) => r.accion.startsWith('estudio: órbita'))?.fpsPromedio ?? null,
    fpsOrbitaExterior: medidas.find((r) => r.accion.startsWith('exterior: órbita'))?.fpsPromedio ?? null,
    fpsOrbitaRuta: medidas.find((r) => r.accion.startsWith('ruta: órbita'))?.fpsPromedio ?? null,
    cambiosEscenaMs: Object.fromEntries(medidas.filter((r) => r.cambioEscena).map((r) => [r.cambioEscena.a, r.cambioEscena.ms])),
    causas: tally(medidas),
    cpuCuadroMaxMs: Math.max(...medidas.map((r) => r.cpuCuadroMaxMs || 0)),
    tareaJsMaxMs: CPU ? Math.max(...medidas.map((r) => r.tareaJsMaxMs || 0)) : null,
    accionesConJsMayor50: CPU ? medidas.filter((r) => (r.tareaJsMaxMs || 0) > 50).map((r) => `${r.accion}: ${r.tareaJsMaxMs} ms (${(r.tareaJsTop || []).join('; ')})`) : null,
    drawCallsMax: Math.max(...medidas.map((r) => r.drawCalls || 0)),
    triangulosMax: Math.max(...medidas.map((r) => r.triangulos || 0)),
    erroresConsola: errors.slice(0, 10),
    duracionS: Math.round((Date.now() - t0) / 1000),
  };
  await context.close();
  return { perfil: prof.name, cpu: prof.cpu, viewport: prof.context.viewport, dpr: prof.context.deviceScaleFactor, carga, resumen, acciones: results };
}

function tally(results) {
  const out = {};
  for (const r of results) for (const l of r.largos || []) for (const c of l.causas) {
    const k = c.replace(/\d+(\.\d+)?/g, 'N');
    out[k] = (out[k] || 0) + 1;
  }
  return out;
}

(async () => {
  const browser = await chromium.launch({ headless: !HEADED, args: USE_GPU ? GPU_ARGS : SW_ARGS });
  const meta = {
    fecha: new Date().toISOString(),
    url: BASE,
    modo: USE_GPU ? 'GPU real' : `rasterizador por software (SwiftShader)${PROXY ? ' a resolución reducida (proxy)' : ''}: sirve para detectar trabas de CPU, no para medir fps reales`,
    perfilCpu: CPU,
    ventana: HEADED ? 'visible' : 'sin ventana',
    rapido: QUICK,
    commit: (() => {
      try {
        return execSync('git rev-parse --short HEAD', { cwd: __dirname }).toString().trim();
      } catch {
        return null;
      }
    })(),
    navegador: browser.version(),
  };
  console.log(`Benchmark · ${BASE} · ${meta.modo}`);
  const perfiles = PROFILE === 'ambos' ? ['escritorio', 'celular'] : [PROFILE];
  const out = { meta, perfiles: {} };
  for (const p of perfiles) out.perfiles[p] = await runProfile(browser, PROFILES[p]);
  await browser.close();
  const day = meta.fecha.slice(0, 10);
  const file = path.join(__dirname, `results-${day}${LABEL ? '-' + LABEL : ''}.json`);
  fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
  console.log('\nResumen');
  for (const [k, v] of Object.entries(out.perfiles)) {
    console.log(`  ${k}: primer cuadro ${v.carga.primerCuadroConModeloMs} ms · cuadro máx ${v.resumen.cuadroMaxMs} ms · ${v.resumen.cuadrosMayores50} cuadros >50 ms en ${v.resumen.accionesConCuadrosMayores50}/${v.resumen.acciones} acciones · órbita estudio ${v.resumen.fpsOrbitaEstudio ?? '–'} fps`);
    for (const [c, n] of Object.entries(v.resumen.causas).sort((a, b) => b[1] - a[1]).slice(0, 6)) console.log(`      ${String(n).padStart(4)} × ${c}`);
  }
  console.log(`\nGuardado en ${path.relative(process.cwd(), file)}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
