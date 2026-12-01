#!/usr/bin/env node
/**
 * Verificación del punto 8 (ventana visible y con foco; con movimiento reducido para que la rotación lenta de
 * inactividad, que arranca a los 20 s, no corte el refinado del renderizador por software):
 *   - quieto en Estudio: a los ~1 s arranca el refinado y se ocultan hotspots y etiquetas;
 *   - al interactuar (mover el puntero, arrastrar) vuelven y el refinado se corta;
 *   - contraste de la luz de estudio: percentiles de luminancia de la máquina (sin el fondo).
 *   node tools/report/verify-idle.mjs --url http://localhost:4173 [--out docs/capturas/reporte/verificacion.json]
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d);
const base = opt('url', 'http://localhost:4173');
const outFile = opt('out', 'docs/capturas/reporte/verificacion.json');
const only = opt('only', 'sembradora,cabezal,pulverizadora,tolva,mixer').split(',');

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const res = {};
let ok = true;
for (const slug of only) {
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(`${base}/?maquina=${slug}&q=medium`);
  await page.bringToFront();
  await page.waitForFunction(() => {
    const sp = window.__sp;
    return sp?.store.getState().viewerReady && sp.glb.getState().stage === 'full' && sp.refine;
  }, null, { timeout: 300000 });
  const r = { slug };
  r.visible = await page.evaluate(() => document.visibilityState === 'visible' && document.hasFocus());
  // modelo estable (sin reconstrucciones pendientes)
  let v = -1;
  for (let k = 0; k < 30; k++) {
    await page.waitForTimeout(1000);
    const nv = await page.evaluate(() => window.__sp.runtime.modelVersion);
    if (nv === v) break;
    v = nv;
  }
  const box = await page.locator('.viewer canvas[data-engine]').boundingBox();
  const cx = box.x + box.width * 0.5;
  const cy = box.y + box.height * 0.5;
  // 1) interacción (arrastre corto) y después quieto. Con el renderizador por software cada cuadro tarda ~1 s, así
  // que además del tiempo de reloj se registra lo que mide la lógica: cuánto llevaba quieta la escena cuando entró
  // la primera muestra del refinado (stillAtRefine) y cuánto llevaba quieto el puntero al ocultarse las etiquetas
  await page.evaluate(() => {
    window.__lastPointer = performance.now();
    window.addEventListener('pointermove', () => (window.__lastPointer = performance.now()), true);
    window.addEventListener('pointerdown', () => (window.__lastPointer = performance.now()), true);
  });
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 40, cy + 6, { steps: 6 });
  await page.mouse.up();
  const t = await page.evaluate(
    () =>
      new Promise((done) => {
        const t0 = performance.now();
        const o = { refineAt: null, stillAtRefine: null, labelsOffAt: null, pointerQuietAtLabelsOff: null, hotspotsBefore: document.querySelectorAll('.hotspot').length };
        const id = setInterval(() => {
          const now = performance.now() - t0;
          const rf = window.__sp.refine;
          if (o.refineAt === null && rf.active && rf.samples > 0) {
            o.refineAt = Math.round(now);
            o.stillAtRefine = Math.round(rf.stillSince);
          }
          if (o.labelsOffAt === null && document.body.classList.contains('labels-off')) {
            o.labelsOffAt = Math.round(now);
            o.pointerQuietAtLabelsOff = Math.round(performance.now() - window.__lastPointer);
          }
          if ((o.refineAt !== null && o.labelsOffAt !== null) || now > 30000) {
            clearInterval(id);
            // la opacidad tiene transición: mirar después de que termine
            setTimeout(() => {
              const h = document.querySelector('.hotspot');
              o.hotspotHidden = h ? getComputedStyle(h).opacity === '0' : null;
              done(o);
            }, 700);
          }
        }, 50);
      }),
  );
  Object.assign(r, t);
  // costo de un cuadro en este renderizador: el refinado suma una muestra por cuadro
  const fr = await page.evaluate(
    () =>
      new Promise((done) => {
        const rf = window.__sp.refine;
        const s0 = rf.samples;
        const t0 = performance.now();
        const id = setInterval(() => {
          if (rf.samples >= rf.target || performance.now() - t0 > 120000) {
            clearInterval(id);
            done(Math.round((performance.now() - t0) / Math.max(1, rf.samples - s0)));
          }
        }, 100);
      }),
  );
  r.frameMs = fr;
  // quietud de la escena cuando entró la primera muestra (la registra el refinado; medido desde el inicio del cuadro)
  r.stillAtRefineLogic = await page.evaluate(() => window.__sp.refine.startedAfter);
  // contraste de la luz: luminancia de los píxeles que no son fondo (diferencia con una captura sin modelo no es
  // posible; se toma el recorte central y se descartan los tonos del fondo de estudio por su baja saturación y
  // posición: percentiles 5/50/95 de toda la máquina enmarcada)
  const png = await page.locator('.viewer canvas[data-engine]').screenshot();
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  const lum = [];
  const bg = [];
  for (let y = 0; y < info.height; y += 2) {
    for (let x = 0; x < info.width; x += 2) {
      const i = (y * info.width + x) * info.channels;
      const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      // borde de la imagen = fondo de estudio
      if (y < info.height * 0.06 || x < info.width * 0.03) bg.push(l);
      else lum.push(l);
    }
  }
  const pct = (a, p) => {
    const s = [...a].sort((m, n) => m - n);
    return Math.round(s[Math.floor((s.length - 1) * p)]);
  };
  r.luminance = { p5: pct(lum, 0.05), p50: pct(lum, 0.5), p95: pct(lum, 0.95), fondo: pct(bg, 0.5) };
  r.luminance.rango = r.luminance.p95 - r.luminance.p5;
  // 2) interacción: vuelven las etiquetas y se corta el refinado
  const back = await page.evaluate(
    () =>
      new Promise((done) => {
        const t0 = performance.now();
        window.dispatchEvent(new PointerEvent('pointermove', { clientX: 300, clientY: 300 }));
        const id = setInterval(() => {
          const now = performance.now() - t0;
          if (!document.body.classList.contains('labels-off') || now > 3000) {
            clearInterval(id);
            done({ labelsBackAt: Math.round(now), labelsBack: !document.body.classList.contains('labels-off') });
          }
        }, 20);
      }),
  );
  Object.assign(r, back);
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy, { steps: 4 });
  r.refineCutOnDrag = await page.evaluate(() => !window.__sp.refine.active || window.__sp.refine.samples <= 1);
  await page.mouse.up();
  // el refinado espera 800 ms; con el renderizador por software el navegador no arranca el cuadro siguiente hasta
  // terminar de dibujar los anteriores (hasta ~3 cuadros en cola), así que se tolera ese atraso
  r.esperaMaxMs = 800 + 3 * r.frameMs + 150;
  r.pass = r.visible && r.stillAtRefineLogic !== null && r.stillAtRefineLogic <= 800 + 3 * r.frameMs + 150 && r.pointerQuietAtLabelsOff !== null && r.pointerQuietAtLabelsOff >= 1000 && r.hotspotHidden !== false && r.labelsBack && r.refineCutOnDrag;
  ok &&= r.pass;
  res[slug] = r;
  console.log(JSON.stringify(r));
  await ctx.close();
}
writeFileSync(outFile, JSON.stringify(res, null, 1));
await b.close();
process.exit(ok ? 0 : 1);
