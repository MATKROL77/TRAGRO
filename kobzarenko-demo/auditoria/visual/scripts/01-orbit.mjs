// Órbita de 8 ángulos x 2 alturas + primeros planos por modelo, en configuración de serie.
// Uso: node 01-orbit.mjs TZP-39 [TZP-22 ...]
import { launch, open, hideUI, set, look, canvasShot, log, sleep, OUT } from './lib.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const models = process.argv.slice(2);
const b = await launch();
const { page, logs } = await open(b);
await hideUI(page);
for (const m of models) {
  const dir = `01-orbit/${m}`;
  fs.mkdirSync(`${OUT}/${dir}`, { recursive: true });
  await set(page, { model: m, rear_unit: 'tailgate', shaft_set: false, extensions: false, cover: 'none', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false }, 2500);
  await page.evaluate(() => window.__kz.view({ environment: 'site', show_vehicle: false, show_dimensions: false }));
  await sleep(2000);
  const plan = await page.evaluate(() => window.__kz.plan());
  const col = await page.evaluate(() => window.__kz.collisions());
  log('01-orbit/log.jsonl', { m, plan, col });
  const x0 = plan.rear[0], x1 = plan.eye[0];
  const cx = (x0 + x1) / 2, L = x1 - x0;
  const R = 1.3 * L + 2;
  const tiles = [];
  const snap = async (name, pos, tgt) => {
    await look(page, pos, tgt, 1100);
    const f = await canvasShot(page, `${dir}/${name}.jpg`);
    log('01-orbit/log.jsonl', { m, name, look: [pos.map((v) => +v.toFixed(2)), tgt.map((v) => +v.toFixed(2))] });
    tiles.push(f);
    return f;
  };
  // órbita: ángulo 0 = desde adelante (+x), 90 = desde el lado izquierdo (-z)
  for (const [hn, hy, ty] of [['lo', 1.9, 1.7], ['hi', 8.5, 1.5]]) {
    for (let a = 0; a < 360; a += 45) {
      const r = hn === 'hi' ? R * 0.92 : R;
      const rad = (a * Math.PI) / 180;
      await snap(`orb-${hn}-${String(a).padStart(3, '0')}`, [cx + r * Math.cos(rad), hy, -r * Math.sin(rad)], [cx, ty, 0]);
    }
  }
  const sheet = (name, files, tile = '4x2') => {
    execFileSync('montage', [...files, '-tile', tile, '-geometry', '510x420+2+2', '-background', '#222', `${OUT}/${dir}/_sheet-${name}.jpg`]);
  };
  sheet('orbit-lo', tiles.slice(0, 8));
  sheet('orbit-hi', tiles.slice(8, 16));
  // primeros planos
  const fl = plan.body[2], top = plan.body[3], bx0 = plan.body[0], bx1 = plan.body[1];
  const ax = plan.axles; const amid = (ax[0] + ax[ax.length - 1]) / 2;
  const cu = [];
  cu.push(await snap('cu-hitch-L', [x1 - 0.5, 1.9, -4.2], [x1 - 1.2, 0.8, 0]));
  cu.push(await snap('cu-hitch-R', [x1 + 0.8, 1.5, 3.8], [x1 - 1.2, 0.8, 0]));
  cu.push(await snap('cu-axles-L', [amid + 0.6, 1.0, -5.0], [amid, 0.75, 0]));
  cu.push(await snap('cu-axles-R-low', [amid - 2.5, 0.45, 4.6], [amid, 0.7, 0]));
  cu.push(await snap('cu-front', [bx1 + 5.5, 2.6, -1.8], [bx1, 2.2, 0]));
  cu.push(await snap('cu-rear', [x0 - 5.5, 2.4, -2.2], [x0, 2.0, 0]));
  cu.push(await snap('cu-rear-low', [x0 - 3.2, 0.7, 2.6], [x0 + 0.5, 1.2, 0]));
  cu.push(await snap('cu-inside-top', [cx - 1, top + 6.5, -3.5], [cx - 1, fl, 0]));
  cu.push(await snap('cu-inside-front', [bx0 + 1.2, top + 1.6, 0.4], [bx1 - 0.5, fl + 0.6, 0]));
  cu.push(await snap('cu-inside-rear', [bx1 - 1.2, top + 1.6, -0.4], [bx0 + 0.3, fl + 0.6, 0]));
  cu.push(await snap('cu-person', [cx + 3, 1.7, -9], [cx, 1.7, 0]));
  cu.push(await snap('cu-zenith', [cx, R * 1.25, 0.01], [cx, 0, 0]));
  cu.push(await snap('cu-under', [amid + 3.5, 0.35, -2.6], [amid - 1, 0.9, 0.2]));
  cu.push(await snap('cu-frontwall-out', [bx1 + 2.6, 2.3, 2.9], [bx1, 2.0, 0]));
  cu.push(await snap('cu-fender', [ax[0] + 2.4, 1.5, -2.9], [ax[0], 0.9, -1.0]));
  cu.push(await snap('cu-lights', [x0 - 2.4, 1.1, 0.3], [x0, 0.9, 0]));
  sheet('closeups-a', cu.slice(0, 8));
  sheet('closeups-b', cu.slice(8, 16));
  // con tractor, 4 ángulos
  await page.evaluate(() => window.__kz.view({ show_vehicle: true }));
  await sleep(2500);
  const tr = plan.tractor; const tcx = (x0 + tr[1]) / 2, TL = tr[1] - x0, TR = 1.15 * TL + 2;
  const tv = [];
  for (const a of [35, 125, 215, 305]) {
    const rad = (a * Math.PI) / 180;
    tv.push(await snap(`trac-${a}`, [tcx + TR * Math.cos(rad), 4.5, -TR * Math.sin(rad)], [tcx, 1.4, 0]));
  }
  tv.push(await snap('trac-coupling-L', [x1 + 0.6, 1.7, -3.8], [x1 + 0.2, 0.9, 0]));
  tv.push(await snap('trac-coupling-top', [x1 + 0.3, 4.2, -1.2], [x1 + 0.2, 0.6, 0]));
  tv.push(await snap('trac-front', [tr[1] + 6, 2.2, -3.5], [tr[1] - 1.5, 1.5, 0]));
  tv.push(await snap('trac-person-side', [tcx, 1.7, -TR * 0.95], [tcx, 1.7, 0]));
  sheet('tractor', tv);
  console.log(m, 'done', 'collisions', JSON.stringify(col));
}
console.log('LOGS', logs.filter((l) => !/ReadPixels/.test(l)).slice(0, 10));
await b.close();
