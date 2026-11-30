/**
 * Tipos nuevos de punta a punta: URLs ?tipo=, casos borde en la interfaz, la ruta con la
 * perforadora, celular de 390 px y fallback sin WebGL. Deja capturas en docs/capturas/tipos-nuevos/.
 * Uso: con el build servido, `node tests/e2e/run.cjs tiposNuevos` (BASE_URL para otra dirección).
 */
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, launch, openApp, setUi, sleep, settle, Report } = require('./lib.cjs');

const NUEVOS = ['cisterna', 'termico', 'portacontenedor', 'equipo'];
const DOCS = path.join(ROOT, 'docs', 'capturas', 'tipos-nuevos');

const store = (page, fn, arg) => page.evaluate(fn, arg);
const goPaso = (page, paso) => setUi(page, { paso, pestana: 'config' });
const noticeText = (page) => page.evaluate(() => window.__store.getState().notices.map((n) => n.text.es).join(' | '));

async function run() {
  const report = new Report('tiposNuevos');
  fs.mkdirSync(DOCS, { recursive: true });
  const browser = await launch();

  // --- 1. Cada tipo por URL, con su captura ---------------------------------------------------
  for (const tipo of NUEVOS) {
    const { page, errors } = await openApp(browser, { url: `/?tipo=${tipo}` });
    const st = await store(page, () => ({ tipo: window.__store.getState().config.tipo, key: window.__viewer.stats().modelKey }));
    report.ok(`?tipo=${tipo} abre ese tipo`, st.tipo === tipo && st.key.startsWith(tipo), st.key.slice(0, 30));
    await setUi(page, { autoFoco: false, hotspots: false });
    await sleep(1500);
    await settle(page, 9000);
    await page.screenshot({ path: path.join(DOCS, `${tipo}-escritorio.png`) });
    const card = await page.evaluate((t) => document.querySelector(`.tipo-card[data-tipo="${t}"]`)?.getAttribute('aria-checked'), tipo);
    report.ok(`${tipo}: tarjeta de tipo marcada`, card === 'true');
    report.ok(`${tipo}: sin errores de consola`, errors.length === 0, errors.slice(0, 2).join(' | '));
    await page.context().close();
  }

  // --- 2. Casos borde en la interfaz ----------------------------------------------------------------
  const { page, errors } = await openApp(browser, { url: '/?tipo=cisterna' });
  await setUi(page, { autoFoco: false, hotspots: false });

  // Leche 45.000 L en 2 ejes.
  await goPaso(page, 'especificos');
  await page.locator('[data-opt="producto:leche"]').evaluate((el) => el.click());
  await sleep(300);
  const n1 = await noticeText(page);
  report.ok('leche: avisa que exige inoxidable y aislación', /leche exige/i.test(n1), n1.slice(0, 90));
  await store(page, () => { const s = window.__store.getState(); s.setOption('capacidad', 45000); s.setOption('ejes', 'dos'); });
  await setUi(page, { pestana: 'tecnico' });
  await sleep(400);
  const carga = await page.evaluate(() => document.querySelector('[data-check="carga"]')?.textContent ?? '');
  report.ok('leche 45.000 L en 2 ejes: "Con leche podés cargar hasta X litros"', /Con leche podés cargar hasta [\d.]+ litros/.test(carga), carga.slice(0, 110));
  const lvl = await page.evaluate(() => document.querySelector('[data-check="carga"]')?.getAttribute('data-level'));
  report.ok('leche 45.000 L en 2 ejes: carga en rojo', lvl === 'bad', lvl);

  // Químico en aluminio.
  await store(page, () => { const s = window.__store.getState(); s.setTipo('cisterna'); });
  await store(page, () => { const s = window.__store.getState(); s.setOption('producto', 'agua'); s.setOption('materialTanque', 'aluminio'); window.__store.setState({ notices: [] }); });
  await goPaso(page, 'especificos');
  await page.locator('[data-opt="producto:quimico"]').evaluate((el) => el.click());
  await sleep(300);
  const mat = await store(page, () => window.__store.getState().config.sel.materialTanque);
  const n2 = await noticeText(page);
  report.ok('químico en aluminio: se fuerza inoxidable con aviso', mat === 'inox' && /inoxidable/.test(n2), `${mat} · ${n2.slice(0, 70)}`);
  const aluDis = await page.evaluate(() => document.querySelector('[data-opt="materialTanque:aluminio"]')?.getAttribute('aria-disabled'));
  report.ok('químico: el aluminio queda bloqueado con motivo', aluDis === 'true');
  await page.screenshot({ path: path.join(DOCS, 'cisterna-quimico-inoxidable.png') });

  // Litros por compartimento.
  await store(page, () => { const s = window.__store.getState(); s.setOption('compartimentos', '4'); s.setOption('capacidad', 32000); });
  await sleep(300);
  const filas = await page.locator('[data-testid="reparto"] .reparto-row').count();
  report.ok('litros por compartimento: un deslizador por compartimento', filas === 4, String(filas));
  await page.locator('[data-testid="reparto"] .reparto-row').first().locator('input[type=range]').evaluate((el) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(el, '14000');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await sleep(300);
  const rep = await store(page, () => window.__store.getState().config.sel.reparto);
  const parts = String(rep).split(',').map(Number);
  report.ok('al mover un compartimento los demás se reacomodan (suman 1000 ‰)', parts.length === 4 && parts.reduce((a, b) => a + b, 0) === 1000 && parts[0] > 400, rep);
  await page.screenshot({ path: path.join(DOCS, 'cisterna-compartimentos.png') });

  // Vista de corte.
  await store(page, () => { const s = window.__store.getState(); s.setOption('producto', 'agua'); window.__store.setState({ notices: [] }); s.setAnim('accion', 1); });
  await sleep(2500);
  await settle(page, 8000);
  const corte = await page.evaluate(() => window.__captura({ preset: 'accion-cisterna', width: 1200, height: 750, type: 'image/png' }));
  fs.writeFileSync(path.join(DOCS, 'cisterna-corte.png'), Buffer.from(corte.split(',')[1], 'base64'));
  report.ok('cisterna: vista de corte capturada', !!corte);
  await store(page, () => window.__store.getState().setAnim('accion', 0));

  // Térmico congelado con 60 mm.
  await store(page, () => { const s = window.__store.getState(); s.setTipo('termico'); s.setOption('temperatura', 'congelado'); s.setOption('espesorPanel', '60'); window.__store.setState({ notices: [] }); });
  await setUi(page, { pestana: 'config', paso: 'especificos' });
  await sleep(500);
  const av = await page.evaluate(() => document.querySelector('[data-testid="aviso-panel"]')?.textContent ?? '');
  report.ok('térmico congelado con panel de 60 mm: aviso en el grupo', /60 mm.*100 mm/.test(av), av.slice(0, 90));
  const esp = await store(page, () => window.__store.getState().config.sel.espesorPanel);
  report.ok('térmico: el aviso no cambia la elección (60 mm se mantiene)', esp === '60');
  await page.screenshot({ path: path.join(DOCS, 'termico-aviso-panel.png') });

  // Mismos botones que los demás tipos: Resumen + PDF (con el aviso técnico), Comparar, Compartir y Consulta.
  await setUi(page, { modal: 'resumen' });
  await page.waitForSelector('[data-testid="sum-pdf"]', { timeout: 20000 });
  const resumen = await page.evaluate(() => document.querySelector('.modal')?.textContent ?? '');
  report.ok('Resumen del térmico: volumen útil, pallets y aviso del panel', /Volumen útil/.test(resumen) && /Pallets/.test(resumen) && /100 mm/.test(resumen));
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.click('[data-testid="sum-pdf"]')]);
  const pdfPath = path.join(DOCS, 'termico-cotizacion.pdf');
  await download.saveAs(pdfPath);
  const pdf = fs.readFileSync(pdfPath);
  report.ok('PDF de cotización del térmico', pdf.slice(0, 5).toString() === '%PDF-' && pdf.length > 40000, `${Math.round(pdf.length / 1024)} KB`);
  await setUi(page, { modal: null });
  for (const [btn, modal] of [['btn-comparar', 'comparar'], ['btn-compartir', 'compartir'], ['btn-cotizar', 'cotizar']]) {
    await page.locator(`[data-testid="${btn}"]`).first().evaluate((el) => el.click());
    await sleep(500);
    const open = await store(page, () => window.__store.getState().ui.modal);
    report.ok(`botón ${btn} abre ${modal}`, open === modal, String(open));
    await setUi(page, { modal: null });
  }

  // Portacontenedor 2 × 20 con contenedor rojo y acción.
  await store(page, () => { const s = window.__store.getState(); s.setTipo('portacontenedor'); s.setOption('configContenedor', '2x20'); s.setOption('colorContenedor', 'rojo'); s.setOption('pesoContenedor', 18); });
  await sleep(2000);
  await settle(page, 8000);
  await page.screenshot({ path: path.join(DOCS, 'portacontenedor-2x20.png') });

  // Perforadora: mástil arriba en el estudio; en la ruta no se puede.
  await store(page, () => { const s = window.__store.getState(); s.setTipo('equipo'); s.setOption('equipoTipo', 'perforadora'); window.__store.setState({ notices: [] }); });
  await sleep(2500);
  await settle(page, 6000);
  const antes = await page.evaluate(() => window.__viewer.screenBox());
  await page.locator('[data-testid="tb-accion"]').evaluate((el) => el.click());
  await sleep(4000);
  await settle(page, 9000);
  const arriba = await store(page, () => window.__store.getState().anim.accion);
  const despues = await page.evaluate(() => window.__viewer.screenBox());
  // Con el mástil arriba el equipo ocupa mucho más alto en pantalla.
  report.ok('perforadora: "Levantar mástil" en el estudio', arriba === 1 && despues.maxY - antes.maxY > 0.3, `alto en pantalla ${(antes.maxY - antes.minY).toFixed(2)} → ${(despues.maxY - despues.minY).toFixed(2)}`);
  await page.screenshot({ path: path.join(DOCS, 'perforadora-mastil-arriba.png') });
  await setUi(page, { env: 'ruta', tractor: true });
  await page.waitForFunction(() => !window.__store.getState().ui.cargandoEntorno && window.__store.getState().ui.env === 'ruta', null, { timeout: 120000 });
  // La escena de la ruta termina de armarse un instante después: hasta 15 s para bajar el mástil.
  await page.waitForFunction(() => window.__store.getState().anim.accion === 0, null, { timeout: 15000 }).catch(() => undefined);
  const ruta = await store(page, () => ({ accion: window.__store.getState().anim.accion, notices: window.__store.getState().notices.map((n) => n.id) }));
  report.ok('perforadora: al entrar a la ruta baja el mástil y avisa', ruta.accion === 0 && ruta.notices.includes('mastil-bajado'), JSON.stringify(ruta));
  const btn = await page.evaluate(() => { const b = document.querySelector('[data-testid="tb-accion"]'); return { disabled: b.disabled, title: b.title }; });
  report.ok('perforadora en la ruta: botón de acción deshabilitado con motivo', btn.disabled && /mástil/.test(btn.title), btn.title.slice(0, 60));
  await sleep(4000);
  await page.screenshot({ path: path.join(DOCS, 'perforadora-ruta.png') });

  // Hormigonera en la ruta: el tambor gira con el avance.
  await store(page, () => window.__store.getState().setOption('equipoTipo', 'hormigonera'));
  await sleep(3000);
  const enabled = await page.evaluate(() => !document.querySelector('[data-testid="tb-accion"]').disabled);
  report.ok('hormigonera en la ruta: la acción está permitida', enabled);
  await page.screenshot({ path: path.join(DOCS, 'hormigonera-ruta.png') });
  report.ok('sin errores de consola (casos borde)', errors.length === 0, errors.slice(0, 2).join(' | '));
  await page.context().close();

  // --- 3. Celular de 390 px ---------------------------------------------------------------------------
  for (const tipo of NUEVOS) {
    const m = await openApp(browser, { url: `/?tipo=${tipo}`, viewport: { width: 390, height: 844 } });
    await setUi(m.page, { autoFoco: false, hotspots: false, paso: 'especificos' });
    await sleep(1500);
    await settle(m.page, 8000);
    const over = await m.page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    report.ok(`390 px ${tipo}: sin desborde horizontal`, !over);
    await m.page.screenshot({ path: path.join(DOCS, `${tipo}-celular-390.png`) });
    report.ok(`390 px ${tipo}: sin errores de consola`, m.errors.length === 0, m.errors.slice(0, 2).join(' | '));
    await m.page.context().close();
  }

  // --- 4. Fallback sin WebGL ------------------------------------------------------------------------------
  const f = await openApp(browser, { url: '/?webgl=0' });
  await f.page.waitForSelector('.fallback', { timeout: 20000 });
  const imgs = await f.page.evaluate(() => Promise.all([...document.querySelectorAll('.fallback img')].map((i) => (i.complete ? { src: i.getAttribute('src'), w: i.naturalWidth } : new Promise((r) => { i.onload = () => r({ src: i.getAttribute('src'), w: i.naturalWidth }); i.onerror = () => r({ src: i.getAttribute('src'), w: 0 }); })))));
  for (const tipo of NUEVOS) {
    const im = imgs.find((x) => x.src === `/fallback/${tipo}.jpg`);
    report.ok(`fallback sin WebGL: imagen de ${tipo}`, im && im.w > 100, im ? `${im.w}px` : 'falta');
  }
  await f.page.screenshot({ path: path.join(DOCS, 'fallback-sin-webgl.png'), fullPage: true });
  await f.page.context().close();

  await browser.close();
  report.save();
  return report;
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.failed ? 1 : 0));
