/**
 * Los tipos originales se ven igual antes y después de un cambio.
 *   CAPTURAR=<dir> node tests/e2e/antesdespues.cjs   → guarda las capturas de referencia
 *   REFERENCIA=<dir> node tests/e2e/run.cjs antesdespues → compara contra ellas (diferencia media por píxel)
 * Se captura con __captura (cámara fija, sin auto-rotación) en estudio y en exterior.
 */
const fs = require('node:fs');
const path = require('node:path');
const { launch, openApp, setUi, sleep, settle, Report, SHOTS } = require('./lib.cjs');

const TIPOS = ['tolva', 'batea', 'plataforma', 'furgon'];
const PRESETS = ['tresCuartos', 'lateral', 'trasera'];

async function shots(page, dir) {
  await setUi(page, { autoFoco: false, hotspots: false });
  const files = [];
  for (const env of ['estudio', 'exterior']) {
    await setUi(page, { env, tractor: env === 'exterior' });
    await page.waitForFunction((e) => !window.__store.getState().ui.cargandoEntorno && window.__store.getState().ui.env === e, env, { timeout: 120000 });
    for (const tipo of TIPOS) {
      await page.evaluate((t) => { window.__store.getState().setTipo(t); window.__store.setState({ notices: [] }); }, tipo);
      await sleep(1500);
      await settle(page, 8000);
      for (const preset of PRESETS) {
        const url = await page.evaluate((p) => window.__captura({ preset: p, width: 640, height: 400, type: 'image/png' }), preset);
        const file = path.join(dir, `${env}-${tipo}-${preset}.png`);
        fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
        files.push(file);
      }
    }
  }
  return files;
}

async function diff(page, a, b) {
  const da = 'data:image/png;base64,' + fs.readFileSync(a).toString('base64');
  const db = 'data:image/png;base64,' + fs.readFileSync(b).toString('base64');
  return page.evaluate(async ([x, y]) => {
    const load = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = src; });
    const [ia, ib] = await Promise.all([load(x), load(y)]);
    const c = document.createElement('canvas');
    c.width = ia.width; c.height = ia.height;
    const g = c.getContext('2d');
    g.drawImage(ia, 0, 0);
    const pa = g.getImageData(0, 0, c.width, c.height).data;
    g.drawImage(ib, 0, 0);
    const pb = g.getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    let big = 0;
    for (let i = 0; i < pa.length; i += 4) {
      const d = (Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2])) / 3;
      sum += d;
      if (d > 40) big++;
    }
    const n = pa.length / 4;
    return { mean: sum / n, bigPct: (big / n) * 100 };
  }, [da, db]);
}

async function run() {
  const report = new Report('antesdespues');
  const browser = await launch();
  const { page, errors } = await openApp(browser, {});
  const capture = process.env.CAPTURAR;
  if (capture) {
    fs.mkdirSync(capture, { recursive: true });
    const files = await shots(page, capture);
    report.ok(`capturas de referencia (${files.length})`, files.length === TIPOS.length * PRESETS.length * 2);
  } else {
    const ref = process.env.REFERENCIA;
    if (!ref || !fs.existsSync(ref)) throw new Error('Falta REFERENCIA=<carpeta con las capturas de antes>');
    const dir = path.join(SHOTS, 'despues');
    fs.mkdirSync(dir, { recursive: true });
    const files = await shots(page, dir);
    for (const f of files) {
      const r = await diff(page, path.join(ref, path.basename(f)), f);
      // El ruido del muestreo (refinado progresivo, polvo) mueve algún píxel: se tolera una diferencia mínima.
      report.ok(`igual que antes: ${path.basename(f)}`, r.mean < 1.0 && r.bigPct < 0.5, `media ${r.mean.toFixed(3)} · píxeles distintos ${r.bigPct.toFixed(2)}%`);
    }
  }
  report.ok('sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  report.save();
  return report;
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.failed ? 1 : 0));
