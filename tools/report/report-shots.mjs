#!/usr/bin/env node
/**
 * Capturas del reporte: las 5 máquinas en Estudio refinado (3/4 y un detalle cercano), la sembradora en Campo y
 * en Ruta, a 1920×1080 y a 390×844:
 *   node tools/report/report-shots.mjs --url http://localhost:4173 --out docs/capturas/reporte
 *   node tools/report/report-shots.mjs --url … --only tolva --sizes desktop
 * Espera a que el refinado progresivo llegue a sus muestras objetivo antes de cada captura de Estudio.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d);
const base = opt('url', 'http://localhost:4173');
const out = opt('out', 'docs/capturas/reporte');
const only = opt('only', 'sembradora,cabezal,pulverizadora,tolva,mixer').split(',');
const sizes = opt('sizes', 'desktop,mobile').split(',');
mkdirSync(out, { recursive: true });

// detalle cercano de cada máquina: ancla (hotspot) y desplazamiento de la cámara desde ella
const DETAIL = {
  sembradora: { anchor: 'hs-rowunit', off: [1.3, 0.55, 1.1] },
  cabezal: { anchor: null, off: [1.6, 0.8, 1.7] },
  pulverizadora: { anchor: null, off: [1.8, 0.9, 1.9] },
  tolva: { anchor: null, off: [2.2, 1.1, 2.2] },
  mixer: { anchor: null, off: [2.0, 1.0, 2.1] },
};

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];

async function open(slug, mobile) {
  const ctx = await b.newContext(
    mobile
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }
      : { viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' },
  );
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(`${slug}: ${e.message}`));
  await page.goto(`${base}/?maquina=${slug}&q=medium`);
  await page.bringToFront();
  await page.waitForFunction(() => {
    const sp = window.__sp;
    return sp?.store.getState().viewerReady && (sp.glb.getState().stages[sp.store.getState().config.family] === 'full' || sp.glb.getState().failed);
  }, null, { timeout: 300000 });
  return page;
}

/** Espera a que el modelo deje de reconstruirse y el refinado converja (o 120 s). */
async function settle(page, refined = true) {
  let v = -1;
  for (let k = 0; k < 30; k++) {
    await page.waitForTimeout(1200);
    const nv = await page.evaluate(() => window.__sp.runtime.modelVersion);
    if (nv === v) break;
    v = nv;
  }
  if (!refined) return page.waitForTimeout(3000);
  await page.mouse.move(2, 2);
  await page.waitForFunction(() => {
    const r = window.__sp.refine;
    return r && r.active && r.samples >= r.target;
  }, null, { timeout: 120000, polling: 500 }).catch(() => console.log('  (el refinado no llegó al objetivo en 120 s)'));
  await page.waitForTimeout(400);
}

async function shot(page, name) {
  await page.screenshot({ path: `${out}/${name}.png`, timeout: 240000 });
  console.log('✓', name);
}

for (const size of sizes) {
  const mobile = size === 'mobile';
  for (const slug of only) {
    const page = await open(slug, mobile);
    await page.evaluate(() => {
      const s = window.__sp.store.getState();
      s.setScene('studio');
      s.setPose('work');
      s.requestCam('front34', true);
    });
    await settle(page);
    await shot(page, `${slug}-estudio-34-${size}`);
    // detalle: cámara cerca de un hotspot de la máquina (el primero que no sea el enganche)
    const d = DETAIL[slug];
    await page.evaluate(({ anchor, off }) => {
      const sp = window.__sp;
      const m = sp.runtime.model;
      const names = Object.keys(m.anchors).filter((k) => k !== 'hitch');
      const a = m.anchors[anchor && m.anchors[anchor] ? anchor : names[0]];
      const p = new sp.THREE.Vector3();
      a.getWorldPosition(p);
      sp.cam.position.set(p.x + off[0], p.y + off[1], p.z + off[2]);
      sp.ctl.target.copy(p);
      sp.ctl.update();
      sp.runtime.invalidate?.();
    }, d);
    await settle(page);
    await shot(page, `${slug}-estudio-detalle-${size}`);
    if (slug === 'sembradora') {
      await page.evaluate(() => window.__sp.store.getState().setScene('field'));
      await page.waitForTimeout(14000);
      await shot(page, `${slug}-campo-${size}`);
      await page.evaluate(() => window.__sp.store.getState().setScene('road'));
      await page.waitForTimeout(14000);
      await shot(page, `${slug}-ruta-${size}`);
    }
    await page.context().close();
  }
}
if (errs.length) console.log('errores:\n' + [...new Set(errs)].slice(0, 12).join('\n'));
await b.close();
