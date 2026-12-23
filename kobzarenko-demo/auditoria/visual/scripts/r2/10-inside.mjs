// Cámara "Inside" del sitio con lona cerrada / plataforma: se elige con clic real en Cameras -> Inside.
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const CASES = [
  ['39-none', { model: 'TZP-39', ...DEF }],
  ['39-guides', { model: 'TZP-39', ...DEF, cover: 'guides' }],
  ['39-platform', { model: 'TZP-39', ...DEF, cover: 'platform' }],
  ['46-guides', { model: 'TZP-46', ...DEF, cover: 'guides' }],
  ['22-guides-ext', { model: 'TZP-22', ...DEF, cover: 'guides', extensions: true }],
];
const b = await launch();
try {
  const { page } = await open(b);
  const f = [];
  for (const [id, cfg] of CASES) {
    await set(page, cfg, 2200);
    let how = 'click';
    try {
      await page.locator('#cam-btn').click({ timeout: 8000 }); await sleep(500);
      await page.locator('[data-camera=inside]').click({ timeout: 8000 });
    } catch (e) { how = 'hook'; await page.evaluate(() => window.__kz.camera('inside')); }
    await sleep(3500);
    await page.mouse.click(600, 500).catch(() => {});
    await sleep(600);
    const st = await page.evaluate(() => ({ sel: window.__kz.selection, pose: window.__kz.pose() }));
    log('10-inside/log.jsonl', { id, how, ...st });
    f.push(await shot(page, `10-inside/${id}.jpg`, { clip: CLIP }));
    console.log('ok', id, how);
  }
  sheet(f, '10-inside/_sheet-inside.jpg', { tile: '3x', geom: '600x494+3+3' });
} finally { await b.close(); console.log('FIN10'); }
