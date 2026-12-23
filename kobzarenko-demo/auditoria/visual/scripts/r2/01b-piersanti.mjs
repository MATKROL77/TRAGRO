// Referencia de calidad (solo mirar): Piersanti. No se envía ni se guarda nada.
import { launch, shot, sleep } from './lib.mjs';
const URL = 'https://piersanti-configurador.matiascolimodio.workers.dev';
const b = await launch();
try {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => !!window.__sp && !!document.querySelector('canvas'), null, { timeout: 90000 });
  await sleep(10000);
  const pose = () => page.evaluate(() => { const c = window.__sp.cam, t = window.__sp.ctl?.target; return [c.position.x, c.position.y, c.position.z, t?.x, t?.y, t?.z].map((v) => +(+v).toFixed(2)); });
  const lookAt = async (p, t, w = 3000) => { await page.evaluate(([p, t]) => { const s = window.__sp; s.cam.position.set(...p); s.ctl.target.set(...t); s.ctl.update(); }, [p, t]); await sleep(w); };
  const hide = () => page.evaluate(() => { const st = document.createElement('style'); st.id = 'audit-hide'; st.textContent = '* { visibility: hidden !important; } canvas { visibility: visible !important; }'; document.head.appendChild(st); });
  const show = () => page.evaluate(() => document.getElementById('audit-hide')?.remove());
  // Campo
  await page.mouse.click(262, 859); await sleep(6000);
  await shot(page, '01-piersanti/p-escena-Campo.jpg');
  console.log('pose campo', JSON.stringify(await pose()));
  await page.mouse.click(88, 859); await sleep(1000);
  await shot(page, '01-piersanti/p-camaras-menu.jpg');
  await page.keyboard.press('Escape'); await sleep(300);
  await hide();
  const P = await pose();
  const tx = P[3], ty = P[4], tz = P[5];
  const V = {
    q3a: [[13.8, 6, 18], [tx, ty, tz]], q3b: [[-14, 6, 16], [tx, ty, tz]], q3c: [[-14, 5, -16], [tx, ty, tz]], q3d: [[14, 5, -16], [tx, ty, tz]],
    low: [[9, 1.6, 12], [tx, 1.5, tz]], top: [[tx, 24, tz + 0.1], [tx, 0, tz]],
    close1: [[5, 2.6, 6], [0, 1.6, 0]], close2: [[-5, 2.2, 5], [-1, 1.4, 0]], close3: [[3, 1.6, -5], [0, 1.2, -1]], close4: [[-2, 3.5, 3.5], [-2, 2.2, 0]],
    wheel: [[2.5, 1.0, 3.2], [0.5, 0.9, 1]], cab: [[-0.5, 4, 5], [-2, 3, 0]],
  };
  for (const [k, [p, t]] of Object.entries(V)) { await lookAt(p, t); await shot(page, `01-piersanti/p-campo-${k}.jpg`, { clip: { x: 0, y: 58, width: 922, height: 842 } }); }
  await show();
  // Estudio
  await page.mouse.click(190, 859); await sleep(5000);
  await hide();
  for (const k of ['q3a', 'close1', 'close2', 'wheel']) { const [p, t] = V[k]; await lookAt(p, t); await shot(page, `01-piersanti/p-estudio-${k}.jpg`, { clip: { x: 0, y: 58, width: 922, height: 842 } }); }
  await show();
  // Ver cosechando (secuencia), 6 cuadros con la cámara del sitio
  await page.mouse.click(262, 859); await sleep(4000);
  await page.mouse.click(443, 859); 
  for (let i = 0; i < 8; i++) { await sleep(2500); await shot(page, `01-piersanti/p-accion-${i}.jpg`); }
} finally { await b.close(); }
