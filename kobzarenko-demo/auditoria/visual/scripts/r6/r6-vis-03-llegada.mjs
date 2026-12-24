// Ronda 6 — toma de llegada del sinfín: lugar para las cotas según cuándo se prendieron (antes de lanzar, durante, o con la secuencia terminada).
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const D = '05-llegada'; const r1 = (a) => a.map((n) => Math.round(n * 10) / 10);
const st = (page) => page.evaluate(() => { const a = window.__kz.action; const v = (x) => (typeof x === 'function' ? x() : x); const rect = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(Math.round); }; const vis = [...document.querySelectorAll('.dim-label')].filter((e) => { const cs = getComputedStyle(e); return e.offsetParent !== null && cs.opacity !== '0' && cs.visibility !== 'hidden' && cs.display !== 'none'; }); const c = rect(document.querySelector('canvas')); const rs = vis.map(rect); return { state: v(a.state), pose: window.__kz.pose(), n: vis.length, canvas: c, labels: vis.map((e, i) => [e.innerText.trim(), ...rs[i]]), izq: rs.length ? Math.min(...rs.map((r) => r[0] - c[0])) : null, der: rs.length ? Math.min(...rs.map((r) => c[2] - r[2])) : null, fuera: vis.filter((e, i) => rs[i][0] < c[0] || rs[i][2] > c[2]).map((e) => e.innerText.trim()) }; });
const dimClick = async (page) => { await page.getByRole('button', { name: /Dimensions/i }).first().click({ timeout: 30000 }); await sleep(1500); };
const seek = async (page, t, w = 1800) => { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(w); };
const b = await launch();
try { for (const [w, h] of [[1440, 900], [1280, 800]]) { const { ctx, page, logs } = await open(b, { w, h }); const f = [];
  for (const [id, cfg] of [['39-auger', { model: 'TZP-39', ...DEF, rear_unit: 'reloading_auger' }], ['22-auger', { model: 'TZP-22', ...DEF, rear_unit: 'reloading_auger' }], ['46-auger', { model: 'TZP-46', ...DEF, rear_unit: 'reloading_auger' }]]) { if (w === 1280 && id === '46-auger') continue;
    await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2500);
    for (const [tag, when] of [['a-antes', 'antes'], ['b-durante-t9', 9], ['c-ya-en-llegada-t19', 19], ['d-terminada', 'fin'], ['e-durante-t9-rep', 9]]) {
      let s = await st(page); if ((s.n > 0) !== (when === 'antes')) { await dimClick(page); await sleep(2000); }
      await page.locator('#action-btn').click({ timeout: 30000 }); await sleep(800);
      if (typeof when === 'number') { await seek(page, when, 1500); await dimClick(page); }
      await seek(page, 21.3, 2800); if (when === 'fin') { await dimClick(page); await sleep(1500); }
      s = await st(page); const c = s.canvas; f.push(await shot(page, `${D}/${w}-${id}__${tag}.jpg`, { clip: { x: c[0], y: c[1], width: c[2] - c[0], height: c[3] - c[1] } })); log(`${D}/log.jsonl`, { w, id, tag, ...s, pose: r1(s.pose) });
      console.log('L', w, id, tag, s.state, 'pose', JSON.stringify(r1(s.pose)), '| etiquetas', s.n, '| margen izq', s.izq, 'der', s.der, '| fuera del visor', JSON.stringify(s.fuera), '| más a la izquierda', JSON.stringify(s.labels.sort((a, b) => a[1] - b[1])[0]));
      await page.keyboard.press('Escape'); await sleep(3000); } }
  sheet(f, `${D}/_sheet-llegada-${w}.jpg`, { tile: '5x', geom: '510x420+3+3' }); console.log('errores consola L', w, logs.length); await ctx.close(); }
} finally { await b.close(); console.log('FIN03'); }
