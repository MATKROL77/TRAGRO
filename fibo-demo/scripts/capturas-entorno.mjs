// Capturas de revisión del entorno (docs/capturas/entorno-*.jpg): vista inicial en escritorio y celular, planilla
// de 36 vistas (12 azimuts × elevaciones 2°, 28° y 55° a distancia máxima) en high y en low, vista del conductor
// y 6 primeros planos a la altura de los ojos mirando hacia afuera. Levanta `vite` y usa el gancho `__fibo`.
// Uso: node scripts/capturas-entorno.mjs [inicial|planillas|cerca|arboles] [elevaciones, p. ej. 8]   (sin argumentos: todo)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'docs/capturas');
mkdirSync(out, { recursive: true });
const PORT = 5187, BASE = `http://127.0.0.1:${PORT}/`;
const only = process.argv[2];

const dev = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
process.on('exit', () => { try { dev.kill('SIGTERM'); } catch { /* */ } });
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* */ } await new Promise((r) => setTimeout(r, 500)); }

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(quality, w, h, mobile = false) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.addInitScript((q) => { try { localStorage.setItem('fibo-collect-quality', q); } catch { /* */ } }, quality);
  await page.goto(BASE);
  await page.waitForFunction(() => document.documentElement.dataset.sceneApi === 'ready', null, { timeout: 240000 });
  await page.waitForFunction(() => window.__fibo.debug()?.media?.[0] === 'true', null, { timeout: 240000 });
  await page.waitForTimeout(3000);
  console.log(quality, w, JSON.stringify(await page.evaluate(() => window.__fibo.debug().tier)));
  return page;
}
const hideUi = (page) => page.evaluate(() => { const c = document.querySelector('canvas'); for (const el of document.querySelectorAll('body *')) if (!el.contains(c) && !c.contains(el)) el.style.visibility = 'hidden'; });
const look = async (page, p, t) => { await page.evaluate(([a, b]) => window.__fibo.look(a, b), [p, t]); await page.waitForTimeout(900); };
const canvasShot = async (page) => page.screenshot({ type: 'png', clip: await page.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }) });
const jpg = (buf, name) => sharp(buf).jpeg({ quality: 86, mozjpeg: true }).toFile(join(out, name));

if (!only || only === 'inicial') {
  let page = await open('high', 1440, 900);
  await jpg(await page.screenshot({ type: 'png' }), 'entorno-inicial-escritorio.jpg');
  await page.context().close();
  page = await open('auto', 390, 844, true);
  await jpg(await page.screenshot({ type: 'png' }), 'entorno-inicial-celular.jpg');
  await page.context().close();
}

if (!only || only === 'planillas') {
  for (const q of ['high', 'low']) {
    const page = await open(q, 1440, 900);
    await hideUi(page);
    const yard = (await page.evaluate(() => window.__fibo.plan())).yard;
    const cx = (yard[0] + yard[1]) / 2, cz = (yard[2] + yard[3]) / 2;
    const cells = [], W = 340, H = 280, ELEVS = process.argv[3] ? process.argv[3].split(',').map(Number) : [2, 28, 55];
    for (const [row, el] of ELEVS.entries()) for (let i = 0; i < 12; i++) {
      const a = (i * 30 * Math.PI) / 180, e = (el * Math.PI) / 180, d = 48;
      await look(page, [cx + Math.cos(e) * Math.cos(a) * d, 2 + Math.sin(e) * d, cz + Math.cos(e) * Math.sin(a) * d], [cx, 2, cz]);
      cells.push({ input: await sharp(await canvasShot(page)).resize(W, H, { fit: 'cover' }).toBuffer(), left: i * W, top: row * H });
    }
    await sharp({ create: { width: W * 12, height: H * ELEVS.length, channels: 3, background: '#000' } }).composite(cells).jpeg({ quality: 84, mozjpeg: true }).toFile(join(out, `entorno-planilla-${q}.jpg`));
    await page.context().close();
  }
}

if (!only || only === 'cerca') {
  const page = await open('high', 1440, 900);
  await hideUi(page);
  const P = await page.evaluate(() => window.__fibo.plan());
  const [vx, vz] = P.vehicle, [, kz] = P.kiosk, iz = P.inlet[2];
  const dir = iz >= kz ? 1 : -1;
  // conductor: en el carril, llegando al kiosco, a la altura de los ojos en la cabina
  await look(page, [vx - 0.4, 1.9, kz - dir * 9], [vx, 1.5, iz + dir * 40]);
  await jpg(await canvasShot(page), 'entorno-conductor.jpg');
  const [x0, x1, z0, z1] = P.yard;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, eye = 1.7;
  const shots = [
    ['1-norte', [cx + 3, eye, z1 - 3], [cx - 10, 3.5, z1 + 70]],
    ['2-este', [x1 - 2, eye, cz - 4], [x1 + 70, 3.5, cz + 14]],
    ['3-sur', [cx - 2, eye, z0 + 2.5], [cx + 16, 3.5, z0 - 70]],
    ['4-oeste-boxes', [x0 + 1.6, eye, cz + 6], [x0 - 60, 2.5, cz - 8]],
    ['5-salida-calle', [vx + 1.2, eye, dir > 0 ? z1 - 1 : z0 + 1], [vx - 6, 1.5, dir > 0 ? z1 + 60 : z0 - 60]],
    ['6-esquina-noreste', [x1 - 3, eye, z1 - 3], [x1 + 50, 3, z1 + 50]],
  ];
  for (const [name, p, t] of shots) { await look(page, p, t); await jpg(await canvasShot(page), `entorno-cerca-${name}.jpg`); }
  await page.context().close();
}
if (!only || only === 'arboles') {
  // árboles de alineación frente a los galpones, con la cámara baja, en high y en low
  for (const q of ['high', 'low']) {
    const page = await open(q, 1440, 900);
    await hideUi(page);
    const [x0, x1, z0, z1] = (await page.evaluate(() => window.__fibo.plan())).yard;
    for (const [name, p, t] of [['norte', [x1 - 4, 1.6, z0 + 13], [x1 - 8, 5, z1 + 3.5]], ['este', [x0 + 15, 1.6, z0 + 17], [x1 + 3.5, 5, z0 + 13]]]) {
      await look(page, p, t);
      await jpg(await canvasShot(page), `entorno-arboles-${name}-${q}.jpg`);
    }
    await page.context().close();
  }
}
await browser.close();
dev.kill('SIGTERM');
process.exit(0);
