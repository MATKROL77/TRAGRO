#!/usr/bin/env node
/**
 * Prueba de punta a punta del importador CAD: STEP → GLB + manifest → visible en el configurador.
 *   node tools/report/cad-e2e.mjs --url http://localhost:4173 [--import] [--out docs/capturas/cad]
 * --import corre antes `npm run cad:import` con el STEP de prueba (tools/cad-import/test/sembradora-4s.step).
 * Verifica que la página con ?brand=cliente-demo pida los GLB de /models/cliente-demo/, que la biblioteca termine
 * de cargar sin fallar y que haya mallas del GLB en la escena; deja capturas a 1920×1080 y 390×844.
 */
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d);
const base = opt('url', 'http://localhost:4173');
const out = opt('out', 'docs/capturas/cad');
mkdirSync(out, { recursive: true });
const brand = 'cliente-demo';

const res = { brand };
if (args.includes('--import')) {
  const t0 = Date.now();
  const r = spawnSync('npm', ['run', 'cad:import', '--', '--in', 'tools/cad-import/test/sembradora-4s.step', '--spec', `specs/${brand}.json`], { stdio: 'inherit' });
  res.importSeconds = Math.round((Date.now() - t0) / 1000);
  if (r.status !== 0) {
    console.error('✗ cad:import falló');
    process.exit(1);
  }
}
const man = JSON.parse(readFileSync(`public/models/${brand}/manifest.json`, 'utf8'));
res.manifest = { generator: man.generator, groups: Object.fromEntries(Object.entries(man.groups).map(([g, i]) => [g, i.lods.map((l) => `LOD${l.lod} ${l.triangles} tri`)])) };
const rep = JSON.parse(readFileSync(`models/gen/${brand}/cad-report.json`, 'utf8'));
res.cadReport = Object.fromEntries(Object.entries(rep).filter(([, v]) => typeof v !== 'object' || Array.isArray(v) === false).slice(0, 12));

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let ok = true;
for (const [size, vp] of [['desktop', { viewport: { width: 1920, height: 1080 } }], ['mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
  const page = await (await b.newContext({ ...vp, reducedMotion: 'reduce' })).newPage();
  const glbs = [];
  page.on('response', (r) => {
    if (r.url().includes(`/models/${brand}/`) && /\.(glb|ktx2|webp)$/.test(r.url())) glbs.push(`${r.status()} ${r.url().split('/').pop()}`);
  });
  await page.goto(`${base}/?brand=${brand}&maquina=sembradora&q=medium`);
  await page.waitForFunction(() => window.__sp?.store.getState().viewerReady && (window.__sp.glb.getState().stage === 'full' || window.__sp.glb.getState().failed), null, { timeout: 300000 });
  const st = await page.evaluate(() => {
    const sp = window.__sp;
    // piezas del GLB: su material lleva la máscara horneada (AO/desgaste/tierra) en el segundo juego de UV
    let glbMeshes = 0;
    sp.scene.traverse((o) => {
      const ms = o.isMesh ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      if (o.visible && ms.some((m) => m?.aoMap && m.aoMap.channel === 1)) glbMeshes++;
    });
    return { stage: sp.glb.getState().stage, failed: sp.glb.getState().failed, glbMeshes };
  });
  await page.evaluate(() => {
    const s = window.__sp.store.getState();
    if (s.showHotspots) s.toggle('showHotspots');
    s.requestCam('front34', true);
  });
  await page.waitForTimeout(8000);
  await page.mouse.move(2, 2);
  await page.waitForFunction(() => window.__sp.refine.active && window.__sp.refine.samples >= window.__sp.refine.target, null, { timeout: 120000, polling: 500 }).catch(() => {});
  await page.screenshot({ path: `${out}/cad-${size}.png` });
  if (size === 'desktop') {
    await page.evaluate(() => window.__sp.store.getState().requestCam('rowUnit', true));
    await page.waitForTimeout(6000);
    await page.mouse.move(4, 4);
    await page.waitForFunction(() => window.__sp.refine.active && window.__sp.refine.samples >= window.__sp.refine.target, null, { timeout: 120000, polling: 500 }).catch(() => {});
    await page.screenshot({ path: `${out}/cad-detalle-${size}.png` });
  }
  res[size] = { ...st, glbRequests: glbs };
  ok &&= !st.failed && st.stage === 'full' && st.glbMeshes > 0 && glbs.some((g) => g.endsWith('.glb')) && glbs.every((g) => g.startsWith('200'));
  console.log(size, JSON.stringify(res[size]));
  await page.context().close();
}
await b.close();
res.pass = ok;
writeFileSync(`${out}/cad-e2e.json`, JSON.stringify(res, null, 1));
console.log(ok ? '✓ STEP → GLB → visible' : '✗ la prueba CAD falló');
process.exit(ok ? 0 : 1);
