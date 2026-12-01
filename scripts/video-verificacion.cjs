/**
 * Video de verificación, cuadro a cuadro (determinístico, sirve también con dibujo por software):
 *   Ruta circulando → frenar → abrir → cerrar → arrancar → Manejar → Tu marca.
 * Uso: node scripts/video-verificacion.cjs <url> <carpeta-de-cuadros>
 *      ffmpeg -framerate 30 -i <carpeta>/f%04d.jpg -c:v libx264 -pix_fmt yuv420p video.mp4
 * Arriba a la izquierda del visor queda escrito el estado del camión en cada cuadro.
 */
const fs = require('node:fs');
const { chromium } = require('playwright');

const [base = 'http://localhost:4173', dir = 'video-cuadros'] = process.argv.slice(2);
const FPS = 30;

(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ args: process.env.E2E_GPU === '1' ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await context.addInitScript(() => {
    window.__benchRec = true;
  });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`${m.type()}: ${m.text().slice(0, 200)}`));
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 200)));
  await page.goto(`${base}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__store && window.__store.getState().ready, null, { timeout: 240000 });
  await page.evaluate(() => {
    const s = window.__store.getState();
    s.setUi({ autoFoco: false, hotspots: false });
    s.setTipo('furgon');
    s.setOption('variante', 'sider');
    window.__store.setState({ notices: [] });
  });
  await page.waitForTimeout(6000);
  await page.locator('[data-testid="tb-ruta"]').click();
  await page.waitForFunction(() => window.__store.getState().ui.env === 'ruta' && !window.__store.getState().ui.cargandoEntorno, null, { timeout: 240000 });
  await page.evaluate(() => window.__store.getState().setUi({ tractor: true, rutaCam: 'seguimiento' }));
  await page.waitForTimeout(8000);
  // Rótulo con el estado (fuera del canvas: no cambia el render).
  await page.evaluate(() => {
    const el = document.createElement('div');
    el.id = 'rotulo-video';
    Object.assign(el.style, { position: 'absolute', left: '14px', top: '12px', zIndex: '50', padding: '4px 10px', borderRadius: '8px', background: 'rgba(16,20,28,0.78)', color: '#fff', font: '600 13px/1.4 system-ui, sans-serif', pointerEvents: 'none' });
    document.querySelector('.stage').appendChild(el);
  });
  await page.evaluate(() => {
    window.__vehicleClock.manualFrames = true;
    window.__frameloop('never');
  });

  let frame = 0;
  let label = '';
  const step = async () => {
    const st = await page.evaluate(() => ({ v: window.__vehicle?.state ?? '', m: window.__store.getState().ui.manejar, paso: window.__store.getState().ui.paso }));
    const texto = `${label} · ${st.v}${st.m ? ' · Manejar' : ''}`;
    await page.evaluate(([d, t]) => {
      document.getElementById('rotulo-video').textContent = t;
      window.__advance(d);
    }, [1 / FPS, texto]);
    await page.screenshot({ path: `${dir}/f${String(frame).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 86 });
    frame++;
    return st;
  };
  const until = async (cond, max) => {
    for (let i = 0; i < max; i++) {
      const st = await step();
      if (cond(st)) return st;
    }
    return null;
  };
  const hold = async (n) => {
    for (let i = 0; i < n; i++) await step();
  };

  await page.evaluate(() => window.__advance(1 / 30));
  label = '1 · Circulando';
  await hold(36);
  label = '2 · Ver en acción: frena y abre';
  await page.locator('[data-testid="tb-accion"]').click({ force: true });
  await until((s) => s.v === 'ABIERTO', 400);
  await hold(12);
  label = '3 · Cierra y arranca';
  await page.locator('[data-testid="tb-accion"]').click({ force: true });
  await until((s) => s.v === 'CIRCULANDO', 400);
  await hold(10);
  label = '4 · Manejar (W + A)';
  await page.locator('[data-testid="tb-manejar"]').click({ force: true });
  await page.keyboard.down('w');
  await page.keyboard.down('a');
  await hold(36);
  await page.keyboard.up('a');
  await page.keyboard.up('w');
  label = '5 · Tu marca (Manejar se apaga)';
  await page.locator('[data-paso="personalizacion"]').first().click({ force: true });
  await hold(40);
  console.log(JSON.stringify({ cuadros: frame, segundos: +(frame / FPS).toFixed(1), errores: errors }));
  await browser.close();
})();
