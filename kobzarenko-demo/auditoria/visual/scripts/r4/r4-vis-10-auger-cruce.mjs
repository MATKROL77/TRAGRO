// Ronda 4 — V-019: barrido fino del recorrido de la cámara entre t=16 y t=18.2 (paso a la toma de llegada), con capturas.
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 }; const D = '10-auger-cruce';
const r2 = (a) => a.map((n) => Math.round(n * 100) / 100);
const b = await launch();
try {
  const { ctx, page, logs } = await open(b); const f = [];
  for (const m of ['TZP-22', 'TZP-39', 'TZP-46']) {
    await set(page, { model: m, ...DEF, rear_unit: 'reloading_auger' }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2500);
    const plan = await page.evaluate(() => window.__kz.plan()); await page.locator('#action-btn').click({ timeout: 30000 }); await sleep(500); const path = [];
    for (let i = 0; i <= 22; i++) { const t = Math.round((16 + i * 0.1) * 100) / 100; await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(450); const p = await page.evaluate(() => window.__kz.pose()); path.push([t, r2(p)]); if (i % 2 === 0 && t >= 16.2 && t <= 18) f.push(await shot(page, `${D}/${m}__t${String(t).replace('.', '_')}.jpg`, { clip: CLIP })); }
    const near = path.filter((p) => Math.abs(p[1][2]) < 4); const dT = path.map((p) => Math.hypot(p[1][0] - p[1][3], p[1][1] - p[1][4], p[1][2] - p[1][5]));
    log(`${D}/log.jsonl`, { m, plan, path }); console.log(m, 'minY', Math.min(...path.map((p) => p[1][1])), '| sobre el equipo (|z|<4):', JSON.stringify(near.map((p) => [p[0], p[1].slice(0, 3)])), '| dist. mínima cámara-mira', Math.min(...dT).toFixed(1), '| cuerpo', JSON.stringify(plan.body.slice(0, 4)), 'tractor', JSON.stringify(plan.tractor).slice(0, 120));
    await page.keyboard.press('Escape'); await sleep(1500);
  }
  sheet(f, `${D}/_sheet-auger-cruce.jpg`, { tile: '10x', geom: '306x252+2+2' }); console.log('errores consola', logs.length); await ctx.close();
} finally { await b.close(); console.log('FIN10'); }
