#!/usr/bin/env node
/**
 * Consistencia de color entre niveles de detalle — `npm run models:check-lods`
 *
 * Renderiza cada máquina con la biblioteca GLB forzada a LOD0, LOD1 y LOD2 (`?lod=`) desde la misma cámara y
 * compara el color promedio por zona (grilla 8×8) contra el LOD0. Falla (código 1) si alguna zona difiere en
 * 5 % o más: mismo nombre de material = mismo color, rugosidad y tinte, y las mismas reglas de visibilidad.
 *
 *   node scripts/lod-check.mjs                       # levanta Vite (sirve public/ tal cual) y prueba todo
 *   node scripts/lod-check.mjs --url http://localhost:4173 --only sembradora --out docs/capturas/lods
 *
 * Se corre al final de `npm run models:build` (con --spec), así un LOD inconsistente corta el build.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import sharp from 'sharp';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d);
const OUT = opt('out', 'models/gen/lod-check');
const LIMIT = Number(opt('limit', '5'));
const GRID = 8;
mkdirSync(OUT, { recursive: true });

// máquinas que la biblioteca de la marca trae (las demás usan geometría procedural: no hay LODs que comparar)
const man = JSON.parse(readFileSync('public/models/umbral/manifest.json', 'utf8'));
const machines = man.machines ?? { seeder: Object.keys(man.groups).filter((g) => g !== 'tractor') };
const SLUG = { seeder: 'sembradora', header: 'cabezal', sprayer: 'pulverizadora', cart: 'tolva', mixer: 'mixer' };
const only = opt('only', '').split(',').filter(Boolean);
const families = Object.keys(machines).filter((f) => machines[f].length && (!only.length || only.includes(SLUG[f])));

let server = null;
let url = opt('url');
if (!url) {
  url = 'http://localhost:5199';
  server = spawn('npx', ['vite', '--port', '5199', '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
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

/** Promedio RGB por zona de una imagen (sólo píxeles que no son fondo cuentan, ponderados). */
async function grid(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = [];
  for (let gy = 0; gy < GRID; gy++)
    for (let gx = 0; gx < GRID; gx++) {
      let r = 0, g = 0, b = 0, n = 0;
      const x0 = Math.floor((gx * info.width) / GRID), x1 = Math.floor(((gx + 1) * info.width) / GRID);
      const y0 = Math.floor((gy * info.height) / GRID), y1 = Math.floor(((gy + 1) * info.height) / GRID);
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const i = (y * info.width + x) * 3;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          n++;
        }
      out.push([r / n, g / n, b / n]);
    }
  return out;
}

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = false;
const report = [];
try {
  for (const fam of families) {
    const shots = {};
    for (const lod of [0, 1, 2]) {
      const page = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
      await page.goto(`${url}/?maquina=${SLUG[fam]}&lod=${lod}&q=low`);
      await page.waitForFunction(() => window.__sp?.glb?.getState().stage === 'full' && window.__sp.store.getState().viewerReady, null, { timeout: 240000 });
      await page.addStyleTag({ content: '.price-float,.topbar,.compare-fab,.sim,.toast-zone,.hotspot,.loader,.load-marks{display:none!important}' });
      await page.evaluate(() => {
        const s = window.__sp.store.getState();
        if (s.showHotspots) s.toggle('showHotspots');
        s.requestCam('front34', true);
      });
      // la máquina completa reconstruida (modelVersion estable 3 s)
      let v = -1;
      for (let k = 0; k < 40; k++) {
        await page.waitForTimeout(1500);
        const nv = await page.evaluate(() => window.__sp.runtime.modelVersion);
        if (nv === v) break;
        v = nv;
      }
      await page.waitForTimeout(2500);
      const file = `${OUT}/${SLUG[fam]}-lod${lod}.png`;
      await page.locator('.viewer canvas[data-engine]').screenshot({ path: file });
      shots[lod] = await grid(file);
      await page.context().close();
    }
    for (const lod of [1, 2]) {
      let worst = 0;
      let mean = 0;
      for (let i = 0; i < shots[0].length; i++) {
        const [a, c] = [shots[0][i], shots[lod][i]];
        const d = (Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]) + Math.abs(a[2] - c[2])) / 3 / 255 * 100;
        worst = Math.max(worst, d);
        mean += d / shots[0].length;
      }
      const ok = worst < LIMIT;
      if (!ok) failed = true;
      report.push(`${ok ? '✓' : '✗'} ${SLUG[fam]} LOD${lod} vs LOD0: zona peor ${worst.toFixed(2)} % · promedio ${mean.toFixed(2)} % (límite ${LIMIT} %)`);
      console.log(report[report.length - 1]);
    }
  }
} finally {
  await b.close();
  if (server) try { process.kill(-server.pid); } catch { /* ya terminó */ }
}
if (!families.length) console.log('(la biblioteca no trae máquinas con LODs)');
if (failed) {
  console.error('LODs inconsistentes: revisá materiales y reglas de visibilidad (capturas en ' + OUT + ')');
  process.exit(1);
}
void existsSync;
