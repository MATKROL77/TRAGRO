/**
 * Video automático de la configuración: se crea, se descarga solo, se puede cancelar,
 * no cambia nada de lo elegido y la ventana entra en celulares y en los cuatro idiomas.
 * Los videos de prueba son chicos y de pocos cuadros (window.__videoPrueba) para que corra rápido.
 * PARTE=1|2|3 corre solo esa parte (sirve para repartir en paralelo).
 */
const fs = require('node:fs');
const path = require('node:path');
const { launch, openApp, OUT, Report } = require('./lib.cjs');

const LANGS = ['es', 'en', 'pt', 'ru'];
const TITULOS = Object.fromEntries(LANGS.map((l) => [l, require(`../../src/i18n/${l}.json`)['video.titulo']]));
const snapshot = (page) => page.evaluate(() => JSON.stringify([window.__store.getState().config, window.__store.getState().ui.preset, window.__viewer.camera(), location.hash], (k, v) => (typeof v === 'number' ? +v.toFixed(6) : v)));
const prueba = (page, o) => page.evaluate((v) => { window.__videoPrueba = v; }, { escala: 0.3, fps: 3, ...o });
const set = (page, sel) => page.evaluate((s) => { for (const [k, v] of Object.entries(s)) window.__store.getState().setOption(k, v); }, sel);

async function crear(page, file) {
  const dl = page.waitForEvent('download', { timeout: 170000 });
  await page.click('[data-testid=video-crear]');
  const d = await dl;
  const to = path.join(OUT, file);
  await d.saveAs(to);
  await page.waitForSelector('[data-testid=video][data-fase=listo]', { timeout: 20000 });
  const meta = await page.evaluate(async () => {
    const v = document.querySelector('[data-testid=video-final]');
    if (v.readyState < 1) await new Promise((r) => { v.onloadedmetadata = r; setTimeout(r, 8000); });
    return { w: v.videoWidth, h: v.videoHeight, s: v.duration };
  });
  return { name: d.suggestedFilename(), bytes: fs.statSync(to).size, ...meta };
}

/** Escritorio: creación completa y nada cambiado. Después, cancelar a mitad de camino. */
async function escritorio(report, browser) {
  const { page, errors } = await openApp(browser, { url: '/?tipo=tolva&calidad=media' });
  await set(page, { alto: 2.3, cajon: 1 });
  await page.click('[data-testid=tb-video]');
  await prueba(page);
  const antes = await snapshot(page);
  const r = await crear(page, 'video-h.mp4');
  report.ok('Se descarga solo, en MP4', /^semirremolque-[\w-]+\.mp4$/.test(r.name) && r.bytes > 50000, `${r.name}, ${Math.round(r.bytes / 1024)} KB`);
  report.ok('Horizontal 16:9 y con duración', r.w > r.h && r.s > 8, `${r.w}×${r.h}, ${r.s.toFixed(1)} s`);
  report.ok('La configuración, la cámara y el enlace quedan igual', (await snapshot(page)) === antes);
  await page.click('[data-testid=video-otro]');
  await page.click('[data-testid=video-crear]');
  await page.waitForFunction(() => Number(document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')) > 15, null, { timeout: 60000 });
  let bajo = false;
  page.on('download', () => { bajo = true; });
  await page.click('[data-testid=video-cancelar]');
  await page.waitForSelector('[data-testid=video][data-fase=elegir]', { timeout: 20000 });
  await page.waitForTimeout(500);
  report.ok('Cancelar vuelve a la elección, sin descargar nada', !bajo);
  report.ok('Después de cancelar todo queda igual', (await snapshot(page)) === antes);
  await page.keyboard.press('Escape');
  const f0 = await page.evaluate(() => window.__viewer.stats().frames);
  await page.evaluate(() => window.__store.getState().setPreset('trasera'));
  await page.waitForFunction((n) => window.__viewer.stats().frames > n + 1, f0, { timeout: 20000 }).catch(() => null);
  report.ok('El visor sigue andando', (await page.evaluate(() => window.__viewer.stats().frames)) > f0 + 1);
  report.ok('Sin errores de consola (escritorio)', errors.length === 0, errors[0] || '');
  await page.context().close();
}

/** Celular: vertical, y sin opciones cambiadas. */
async function celular(report, browser) {
  const { page, errors } = await openApp(browser, { url: '/?tipo=batea&calidad=baja', mobile: true });
  await page.evaluate(() => window.__store.getState().setUi({ modal: 'video' }));
  await prueba(page);
  await page.click('[data-testid=video-vertical]');
  const antes = await snapshot(page);
  const r = await crear(page, 'video-v.mp4');
  report.ok('Vertical 9:16 en el celular', r.h > r.w && /-vertical\.mp4$/.test(r.name) && r.s > 4, `${r.w}×${r.h}, ${r.s.toFixed(1)} s`);
  const luego = await snapshot(page);
  report.ok('En el celular también queda todo igual', luego === antes, luego === antes ? '' : `${antes.slice(-330)} → ${luego.slice(-330)}`);
  report.ok('Sin errores de consola (celular)', errors.length === 0, errors[0] || '');
  // Navegadores sin codificador directo: se graba en tiempo real.
  await page.click('[data-testid=video-otro]');
  await prueba(page, { tiempoReal: true, fps: 8, escala: 0.2 });
  const g = await crear(page, 'video-respaldo.bin');
  report.ok('Grabación de respaldo (sin codificador directo)', g.bytes > 20000 && g.w > 0, `${g.name}, ${Math.round(g.bytes / 1024)} KB`);
  await page.context().close();
}

/** La ventana en cuatro anchos y cuatro idiomas: nada se sale y todo se puede tocar. */
async function ventana(report, browser) {
  for (const w of [320, 360, 390, 412]) {
    const { page } = await openApp(browser, { url: '/?tipo=tolva&calidad=baja', viewport: { width: w, height: 760 } });
    await page.click('[data-testid=tb-mas]').catch(() => null);
    report.ok(`${w} px: el video está en el menú del visor`, await page.isVisible('[data-testid=tb-video-menu]'));
    await page.click('[data-testid=tb-video-menu]');
    const malos = [];
    for (const lang of LANGS) {
      await page.selectOption('[data-testid=sel-idioma]', lang, { force: true });
      const titulo = TITULOS[lang];
      const llego = await page.waitForFunction((x) => document.querySelector('[role=dialog]')?.textContent.includes(x), titulo, { timeout: 15000 }).then(() => true, () => false);
      if (!llego) malos.push(`${lang}: no cambió el idioma`);
      const m = await page.evaluate(() => {
        const box = document.querySelector('[role=dialog]');
        const r = [];
        if (document.documentElement.scrollWidth > innerWidth) r.push('página más ancha');
        for (const e of box.querySelectorAll('*')) {
          const b = e.getBoundingClientRect();
          if (b.width && (b.right > innerWidth + 0.5 || b.left < -0.5)) r.push('se sale ' + (e.className || e.tagName));
        }
        for (const e of box.querySelectorAll('button')) {
          const b = e.getBoundingClientRect();
          if (b.width && b.height && (b.height < 43.5 || b.width < 43.5)) r.push(`chico ${e.dataset.testid || e.getAttribute('aria-label')} ${Math.round(b.width)}×${Math.round(b.height)}`);
        }
        if (/video\.\w+/.test(box.textContent)) r.push('texto sin traducir');
        return r;
      });
      if (m.length) malos.push(`${lang}: ${m.slice(0, 3).join(', ')}`);
      if (w === 320 || w === 390) await page.screenshot({ path: path.join(OUT, `video-${w}-${lang}.png`) });
    }
    report.ok(`${w} px: entra y se puede tocar en los cuatro idiomas`, !malos.length, malos.join(' | '));
    await page.context().close();
  }
}

async function run() {
  const parte = process.env.PARTE;
  const report = new Report('video' + (parte ? `-${parte}` : ''));
  const browser = await launch();
  for (const [i, f] of [escritorio, celular, ventana].entries()) if (!parte || parte === String(i + 1)) await f(report, browser);
  await browser.close();
  report.save();
  return report;
}

module.exports = { run };
