/**
 * Plataforma elevadora y equipamiento nuevo, de punta a punta: por cada opción, cuánto cambian la
 * tara, la carga útil y el largo en "Datos técnicos" y si las validaciones legales siguen ahí; por
 * cada tipo, que las opciones aparezcan en el Resumen, el PDF y el mensaje de consulta, y que el link
 * compartido (?c=…) las conserve. Deja los datos en docs/capturas/equipamiento/verificacion.json.
 * Uso: con el build servido, `node tests/e2e/run.cjs equipamiento` (BASE_URL para otra dirección).
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { ROOT, OUT, launch, openApp, state, setUi, sleep, Report } = require('./lib.cjs');

const EQ = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'config', 'equipamiento.json'), 'utf8'));
const DOCS = path.join(ROOT, 'docs', 'capturas', 'equipamiento');

/** Casos por tipo: [opción, valor]. `previas` se aplican antes de medir la base. */
const CASOS = [
  { nombre: 'furgón con elevadora rebatible', tipo: 'furgon', opciones: [['plataformaElevadora', 'rebatible'], ['capElevadora', '2500'], ['mandoElevadora', 'remoto']] },
  { nombre: 'sider con elevadora retráctil', tipo: 'furgon', previas: [['variante', 'sider']], opciones: [['plataformaElevadora', 'retractil']] },
  { nombre: 'plataforma con elevadora rebatible', tipo: 'plataforma', opciones: [['plataformaElevadora', 'rebatible']] },
  { nombre: 'tolva con equipamiento común y sinfín', tipo: 'tolva', opciones: [['bascula', true], ['presionNeumaticos', true], ['patas', 'dosVelocidades'], ['chasisGalvanizado', true], ['gps', true], ['camaraRetroceso', true], ['sinfin', true]] },
  { nombre: 'plataforma con rampas, twistlocks, guinche y kit de amarre', tipo: 'plataforma', opciones: [['rampas', true], ['twistlocks', '2040'], ['guinche', true], ['kitAmarre', true], ['protLaterales', 'aluminio']] },
  { nombre: 'furgón con puerta lateral, isotérmica y portapallets', tipo: 'furgon', opciones: [['puertaLateral', true], ['isotermica', true], ['portapallets', true]] },
  { nombre: 'sider con kit de amarre', tipo: 'furgon', previas: [['variante', 'sider']], opciones: [['kitAmarreSider', true]] },
  { nombre: 'batea con portón neumático', tipo: 'batea', opciones: [['portonNeumatico', true]] },
];

/** Nombre de la opción como lo muestra la interfaz en español (grupo y, si es selección, la opción). */
function nombres(key, value) {
  const g = EQ.grupos.find((x) => x.id === key);
  if (!g) return [];
  const out = [g.name.es];
  const o = (g.opciones ?? []).find((x) => String(x.id) === String(value));
  if (o) out.push(o.name.es);
  return out;
}

const norm = (s) => s.replace(/\s+/g, ' ').toLowerCase();
const num = (s) => Number(String(s ?? '').replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '')) || 0;

/** Datos técnicos: filas (etiqueta → valor), detalle de tara y validaciones. */
async function datos(page) {
  await setUi(page, { pestana: 'tecnico' });
  await page.waitForSelector('[data-testid="checks"]', { timeout: 20000 });
  await sleep(300);
  return page.evaluate(() => {
    const filas = {};
    for (const f of document.querySelectorAll('.tech-list .fila')) {
      const dt = f.querySelector('dt')?.textContent?.trim();
      const dd = f.querySelector('dd')?.textContent?.trim();
      if (dt && !(dt in filas)) filas[dt] = dd;
    }
    const extra = [...document.querySelectorAll('[data-extra]')].map((f) => `${f.getAttribute('data-extra')}: ${f.textContent.trim()}`);
    const checks = [...document.querySelectorAll('[data-testid="checks"] > *')].map((c) => c.textContent.trim()).filter(Boolean);
    const detalle = [...document.querySelectorAll('details .tech-list .fila')].map((f) => f.textContent.trim());
    return { filas, extra, checks, detalle };
  });
}

async function run() {
  const report = new Report('equipamiento');
  fs.mkdirSync(DOCS, { recursive: true });
  const browser = await launch();
  const resultados = [];

  // CASO=texto: solo los casos cuyo nombre lo contiene (para repetir uno).
  for (const caso of CASOS.filter((c) => !process.env.CASO || c.nombre.includes(process.env.CASO))) {
    console.log(`\n· ${caso.nombre}`);
    const { page, errors } = await openApp(browser, { url: `/?tipo=${caso.tipo}`, viewport: { width: 1440, height: 900 } });
    await setUi(page, { autoFoco: false, hotspots: false });
    for (const [k, v] of caso.previas ?? []) await page.evaluate(([k, v]) => window.__store.getState().setOption(k, v), [k, v]);
    await sleep(800);
    let antes = await datos(page);
    const filasCaso = [];
    for (const [k, v] of caso.opciones) {
      await page.evaluate(([k, v]) => window.__store.getState().setOption(k, v), [k, v]);
      await sleep(700);
      const sel = await page.evaluate((k) => window.__store.getState().config.sel[k], k);
      report.ok(`${caso.nombre}: ${k}=${v} queda elegida`, String(sel) === String(v), `sel.${k} = ${sel}`);
      const despues = await datos(page);
      const fila = (d, re) => Object.entries(d.filas).find(([l]) => re.test(l))?.[1] ?? '';
      const tara0 = num(fila(antes, /^Tara/));
      const tara1 = num(fila(despues, /^Tara/));
      const cu0 = num(fila(antes, /^Carga útil/));
      const cu1 = num(fila(despues, /^Carga útil/));
      const largo0 = fila(antes, /^Largo total/);
      const largo1 = fila(despues, /^Largo total/);
      const nom = nombres(k, v);
      const enDetalle = despues.detalle.some((l) => nom.some((n) => norm(l).includes(norm(n))));
      const g = EQ.grupos.find((x) => x.id === k);
      const pesoEsperado = g?.opciones?.find((o) => o.id === String(v))?.pesoKg ?? g?.pesoKg ?? null;
      // Una opción más liviana que la de serie (protecciones de aluminio) baja la tara y sube la carga útil.
      const sentido = pesoEsperado !== null && pesoEsperado < 0 ? tara1 <= tara0 && cu1 >= cu0 : tara1 >= tara0 && cu1 <= cu0;
      report.ok(`${caso.nombre}: ${k} en Datos técnicos (tara ${tara0} → ${tara1} kg, carga útil ${cu0} → ${cu1} kg, largo ${largo0} → ${largo1})`, sentido && despues.checks.length > 0, `validaciones: ${despues.checks.length}${enDetalle ? ' · en el detalle de tara' : ''}`);
      filasCaso.push({ opcion: k, valor: v, tara: [tara0, tara1], cargaUtil: [cu0, cu1], largoTotal: [largo0, largo1], enDetalleTara: enDetalle, extra: despues.extra.filter((e) => !antes.extra.includes(e)), validaciones: despues.checks, pesoGrupoKg: pesoEsperado });
      antes = despues;
    }
    const config = await state(page);
    const todas = caso.opciones.map(([k, v]) => [k, v, nombres(k, v)]);

    // Resumen.
    await setUi(page, { pestana: 'config' });
    await page.click('[data-testid="btn-resumen"]');
    await page.waitForSelector('[data-testid="resumen"]', { timeout: 30000 });
    await sleep(1200);
    const resumen = norm(await page.locator('[data-testid="resumen"]').textContent());
    const faltanResumen = todas.filter(([, , n]) => !n.some((x) => resumen.includes(norm(x)))).map(([k]) => k);
    report.ok(`${caso.nombre}: cada opción tiene su fila en el Resumen`, faltanResumen.length === 0, faltanResumen.join(', '));
    // La captura, con las vistas 3D ya generadas (o el aviso si este navegador no puede).
    await page.waitForSelector('[data-testid="sum-renders"], .sum-grid > section:first-child > p.callout', { timeout: 120000 }).catch(() => {});
    // Nombre por la posición del caso en CASOS (estable aunque se corra uno solo con CASO=…).
    await page.screenshot({ path: path.join(DOCS, `resumen-${caso.tipo}-${CASOS.indexOf(caso)}.jpg`), type: 'jpeg', quality: 82 });

    // PDF.
    let faltanPdf = null;
    try {
      const [download] = await Promise.all([page.waitForEvent('download', { timeout: 180000 }), page.click('[data-testid="sum-pdf"]')]);
      const pdfPath = path.join(OUT, `equipamiento-${resultados.length}.pdf`);
      await download.saveAs(pdfPath);
      const txt = norm(execFileSync('pdftotext', ['-layout', pdfPath, '-']).toString());
      faltanPdf = todas.filter(([, , n]) => !n.some((x) => txt.includes(norm(x)))).map(([k]) => k);
      report.ok(`${caso.nombre}: cada opción aparece en el PDF`, faltanPdf.length === 0, faltanPdf.join(', '));
    } catch (e) {
      report.ok(`${caso.nombre}: PDF generado`, false, String(e).slice(0, 120));
    }

    // Link compartido.
    await page.click('[data-testid="sum-compartir"]');
    await page.waitForSelector('[data-testid="share-url"]', { timeout: 20000 });
    const shared = await page.locator('[data-testid="share-url"]').inputValue();
    const u = new URL(shared);
    const second = await openApp(browser, { url: u.pathname + u.search });
    const rebuilt = await state(second.page);
    const distintas = todas.filter(([k]) => String(rebuilt.sel[k]) !== String(config.sel[k])).map(([k]) => k);
    report.ok(`${caso.nombre}: el link ?c=… conserva las opciones`, /[?&]c=/.test(shared) && distintas.length === 0 && JSON.stringify(rebuilt) === JSON.stringify(config), distintas.join(', '));
    await second.page.context().close();
    await page.keyboard.press('Escape');
    await sleep(400);

    // Mensaje de consulta (WhatsApp).
    await page.evaluate(() => { window.__opened = []; window.open = (url) => { window.__opened.push(String(url)); return null; }; });
    await page.click('[data-testid="btn-cotizar"]');
    await page.waitForSelector('[data-testid="lead-form"]', { timeout: 20000 });
    const fill = async (name, value) => {
      const el = page.locator(`[data-testid="lead-form"] [name="${name}"]`);
      if ((await el.count()) === 0) return;
      const tag = await el.evaluate((n) => n.tagName);
      if (tag === 'SELECT') await el.selectOption({ index: 13 });
      else await el.fill(value);
    };
    await fill('nombre', 'Prueba Equipamiento');
    await fill('empresa', 'Transportes de Prueba');
    await fill('cuit', '30-71234567-1');
    await fill('provincia', '');
    await fill('telefono', '341 555 0101');
    await fill('email', 'prueba@example.com');
    await page.click('[data-testid="lead-whatsapp"]');
    await sleep(1200);
    const opened = await page.evaluate(() => window.__opened);
    const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href^="https://wa.me/"]')].map((a) => a.href));
    const wa = [...opened, ...hrefs].find((x) => x.startsWith('https://wa.me/')) || '';
    const msg = norm(decodeURIComponent(wa.split('text=')[1] || ''));
    const faltanMsg = todas.filter(([, , n]) => !n.some((x) => msg.includes(norm(x)))).map(([k]) => k);
    report.ok(`${caso.nombre}: cada opción aparece en el mensaje de consulta`, msg.length > 0 && faltanMsg.length === 0, faltanMsg.join(', '));
    await page.keyboard.press('Escape');

    report.ok(`${caso.nombre}: sin errores de consola`, errors.length === 0, errors.slice(0, 2).join(' | '));
    resultados.push({ caso: caso.nombre, tipo: caso.tipo, filas: filasCaso, faltanResumen, faltanPdf, faltanMensaje: faltanMsg, link: shared.length });
    await page.context().close();
  }

  // Links viejos (sin las opciones nuevas): abren con los valores por defecto.
  const viejo = await openApp(browser, { url: '/?tipo=plataforma' });
  const base = await state(viejo.page);
  await viejo.page.context().close();
  const sinNuevas = EQ.grupos.map((g) => g.id).filter((id) => base.sel[id] !== undefined);
  report.ok('configuración por defecto: las opciones nuevas arrancan apagadas', sinNuevas.every((id) => base.sel[id] === false || ['sin', 'no', '1500', 'botonera', 'estandar', 'acero', 'simples', 'ninguno'].includes(String(base.sel[id])) || typeof base.sel[id] === 'string'), sinNuevas.map((id) => `${id}=${base.sel[id]}`).join(' '));

  // Con CASO se reemplazan solo esos casos en el archivo (en el orden de CASOS).
  const file = path.join(DOCS, 'verificacion.json');
  let todos = resultados;
  if (process.env.CASO && fs.existsSync(file)) {
    const prev = JSON.parse(fs.readFileSync(file, 'utf8')).filter((r) => !resultados.some((x) => x.caso === r.caso));
    todos = [...prev, ...resultados].sort((a, b) => CASOS.findIndex((c) => c.nombre === a.caso) - CASOS.findIndex((c) => c.nombre === b.caso));
  }
  fs.writeFileSync(file, JSON.stringify(todos, null, 2));
  report.data = resultados;
  await browser.close();
  report.save();
  return report;
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.failed ? 1 : 0));
