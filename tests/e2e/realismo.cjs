/**
 * Realismo en tiempo real (sin refinado): mismo encuadre antes y después de un cambio.
 *   CAPTURAR=<dir> node tests/e2e/realismo.cjs → guarda Estudio 3/4, detalle de ruedas y de lona (tolva y sider)
 * Las capturas salen de __captura (render en tiempo real del visor, sin acumulación ni path tracing).
 */
const fs = require('node:fs');
const path = require('node:path');
const { launch, openApp, setUi, sleep, settle, Report } = require('./lib.cjs');

const VISTAS = [
  ['tolva-3-4', 'tolva', {}, 'tresCuartos'],
  ['tolva-ruedas', 'tolva', {}, 'ruedas'],
  ['tolva-lona', 'tolva', {}, 'lona'],
  ['sider-3-4', 'furgon', { variante: 'sider' }, 'tresCuartos'],
  ['sider-lona', 'furgon', { variante: 'sider' }, 'lateral'],
  ['cisterna-3-4', 'cisterna', {}, 'tresCuartos'],
];

async function run() {
  const report = new Report('realismo');
  const dir = process.env.CAPTURAR || path.join(__dirname, 'out', 'realismo');
  fs.mkdirSync(dir, { recursive: true });
  const browser = await launch();
  const { page, errors } = await openApp(browser, { url: '/?calidad=alta' });
  await setUi(page, { autoFoco: false, hotspots: false });
  for (const [name, tipo, opts, preset] of VISTAS) {
    await page.evaluate(([t, o]) => { const s = window.__store.getState(); s.setTipo(t); for (const [k, v] of Object.entries(o)) s.setOption(k, v); window.__store.setState({ notices: [] }); }, [tipo, opts]);
    await sleep(2000);
    await settle(page, 8000);
    // Que llegue la oclusión ambiental por vértice (forma parte del tiempo real).
    await sleep(2500);
    const url = await page.evaluate((p) => window.__captura({ preset: p, width: 1280, height: 800, type: 'image/png' }), preset);
    fs.writeFileSync(path.join(dir, `${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
    report.ok(`captura ${name}`, !!url);
  }
  const s = await page.evaluate(() => window.__viewer.stats());
  report.data.triangulos = s.triangles;
  report.ok('sin errores de consola', errors.length === 0, errors.slice(0, 2).join(' | '));
  await browser.close();
  report.save();
  return report;
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.failed ? 1 : 0));
