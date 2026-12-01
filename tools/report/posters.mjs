#!/usr/bin/env node
/**
 * Imágenes de carga y de respaldo (sin WebGL) de cada máquina, renderizadas desde el configurador con el LOD0
 * de la biblioteca de la marca y la configuración recomendada (la de fábrica):
 *   node tools/report/posters.mjs                     # levanta Vite (sirve public/) y genera las 5
 *   node tools/report/posters.mjs --url http://localhost:4173 --only cabezal
 * Escribe public/posters/<máquina>.jpg (820×800, JPEG ≤ 60 KB). Se corre al final de `npm run models:build`.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import sharp from 'sharp';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d);
const only = opt('only', 'sembradora,cabezal,pulverizadora,tolva,mixer').split(',').filter(Boolean);
const MAX = 60 * 1024;
const tmp = '/tmp/claude-0/gen/posters';
mkdirSync(tmp, { recursive: true });
mkdirSync('public/posters', { recursive: true });

let server = null;
let base = opt('url');
if (!base) {
  base = 'http://localhost:5198';
  server = spawn('npx', ['vite', '--port', '5198', '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  await new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('Vite no arrancó')), 60000);
    server.stdout.on('data', (d) => {
      if (/Local/.test(String(d).replace(/\x1b\[[0-9;]*m/g, ''))) {
        clearTimeout(t);
        res();
      }
    });
  });
}

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const slug of only) {
    // contexto nuevo: sin configuración guardada (sale la recomendada)
    const page = await (await b.newContext({ viewport: { width: 1300, height: 820 }, reducedMotion: 'reduce' })).newPage();
    await page.goto(`${base}/?maquina=${slug}&q=high&lod=0`);
    await page.waitForFunction(() => window.__sp?.store.getState().viewerReady && (window.__sp.glb.getState().stage === 'full' || window.__sp.glb.getState().failed), null, { timeout: 300000 });
    await page.addStyleTag({ content: '.price-float,.topbar,.compare-fab,.sim,.toast-zone,.hotspot,.loader,.load-marks{display:none!important}' });
    await page.evaluate(() => {
      const s = window.__sp.store.getState();
      if (s.showHotspots) s.toggle('showHotspots');
      s.requestCam('front34', true);
    });
    let v = -1;
    for (let k = 0; k < 40; k++) {
      await page.waitForTimeout(1500);
      const nv = await page.evaluate(() => window.__sp.runtime.modelVersion);
      if (nv === v) break;
      v = nv;
    }
    await page.waitForTimeout(6000);
    const png = `${tmp}/${slug}.png`;
    await page.locator('.viewer canvas[data-engine]').screenshot({ path: png, timeout: 240000 });
    const out = `public/posters/${slug}.jpg`;
    // recorte centrado 820×800; calidad descendente hasta entrar en 60 KB
    for (const q of [80, 72, 64, 56, 48, 40]) {
      await sharp(png).resize(820, 800, { fit: 'cover', position: 'centre' }).jpeg({ quality: q, mozjpeg: true, progressive: true }).toFile(out);
      if (statSync(out).size <= MAX) break;
    }
    console.log(`✓ ${out} · ${(statSync(out).size / 1024).toFixed(0)} KB`);
    await page.context().close();
  }
} finally {
  await b.close();
  if (server) try { process.kill(-server.pid); } catch { /* ya terminó */ }
}
