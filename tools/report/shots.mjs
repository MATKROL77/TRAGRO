#!/usr/bin/env node
/**
 * Capturas del reporte de realismo (Parte E):
 *   node tools/report/shots.mjs --url <url> --out reports/realism-<fecha>/<antes|despues>
 * 1920×1080 y 390×844: Estudio 3/4 refinado sin hotspots, cuerpo de siembra de cerca, tolva central con calcos,
 * Campo sembrando con el tractor, Ruta plegada y el Resumen.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args[i + 1]; };
const URL_ = opt('url', 'http://localhost:4173');
const OUT = opt('out', 'reports/realism/actual');
const only = opt('only', 'desktop,mobile').split(',');
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch();
const hideUi = '.price-float,.topbar,.compare-fab,.toast-zone,.sim,.hs-card,.pose-badge,.capture-progress{visibility:hidden!important}';
const profiles = [['desktop', { width: 1920, height: 1080 }, 1], ['mobile', { width: 390, height: 844 }, 2]].filter((p) => only.includes(p[0]));
for (const [label, vp, dsf] of profiles) {
  const page = await (await b.newContext({ viewport: vp, deviceScaleFactor: dsf })).newPage();
  const sep = URL_.includes('?') ? '&' : '?';
  await page.goto(`${URL_}${sep}q=high`);
  await page.waitForFunction(() => window.__sp?.store.getState().viewerReady === true, null, { timeout: 300000 });
  await page.waitForFunction(() => window.__sp?.runtime?.warmup != null || performance.now() > 90000, null, { timeout: 300000, polling: 1000 });
  // biblioteca GLB de la marca completa (si la versión desplegada la tiene) y el tractor generado
  await page.waitForFunction(() => !window.__sp.glb || window.__sp.glb.getState().failed || (window.__sp.glb.getState().stage === 'full' && window.__sp.glb.getState().version >= 4), null, { timeout: 240000, polling: 1000 }).catch(() => {});
  await page.evaluate(() => { const s = window.__sp.store.getState(); if (s.showHotspots) s.toggle('showHotspots'); window.__sp.runtime.timeScale = 4; });
  const ui = await page.addStyleTag({ content: hideUi });
  const still = async (n = 6) => {
    await page.evaluate(() => { window.__sp.runtime.lastInteraction = performance.now() + 1e9; });
    await page.waitForFunction((n) => !window.__sp.refine || window.__sp.refine.samples >= n || window.__sp.store.getState().scene !== 'studio', n, { timeout: 300000, polling: 500 }).catch(() => {});
  };
  const shot = (n) => page.locator('.viewer').screenshot({ path: `${OUT}/${label}-${n}.png`, timeout: 240000 });
  const cam = (p) => page.evaluate((p) => window.__sp.store.getState().requestCam(p), p);
  // 1 Estudio 3/4 refinado
  await cam('front34'); await page.waitForTimeout(4000); await still(); await shot('1-estudio-34');
  // 2 cuerpo de siembra de cerca (en la máquina)
  await cam('rowUnit'); await page.waitForTimeout(4000); await still(); await shot('2-cuerpo-de-cerca');
  // 3 tolva central con calcos (asegurar tolva central)
  await page.evaluate(() => window.__sp.store.getState().select('seedHopper', 'central'));
  await page.waitForTimeout(3000);
  await cam('hoppers'); await page.waitForTimeout(4000); await still(); await shot('3-tolva-central');
  await page.evaluate(() => window.__sp.store.getState().reset());
  await page.waitForTimeout(3000);
  // 4 Campo sembrando con el tractor
  await page.evaluate(() => window.__sp.store.getState().setScene('field'));
  await page.waitForFunction(() => window.__sp.runtime.distance > 12, null, { timeout: 300000, polling: 500 });
  await cam('front34'); await page.waitForTimeout(5000); await shot('4-campo-tractor');
  // 5 Ruta plegada
  await page.evaluate(() => window.__sp.store.getState().setScene('road'));
  await page.waitForFunction(() => window.__sp.runtime.model?.state.poseT > 0.99, null, { timeout: 120000 });
  await page.waitForTimeout(6000); await shot('5-ruta-plegada');
  // 6 Resumen (modal, sin ocultar la UI del modal)
  await page.evaluate(() => window.__sp.store.getState().setScene('studio'));
  await page.waitForTimeout(3000);
  await ui.evaluate((el) => el.remove());
  await page.evaluate(() => window.__sp.store.getState().openModal('summary'));
  await page.waitForFunction(() => document.querySelectorAll('.sum-render img').length === 3, null, { timeout: 300000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${label}-6-resumen.png` });
  await page.close();
  console.log('ok', label);
}
await b.close();
