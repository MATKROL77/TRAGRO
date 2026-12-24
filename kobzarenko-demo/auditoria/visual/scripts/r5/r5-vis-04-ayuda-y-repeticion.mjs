// Ronda 5 — (G) ayuda de gestos en celular apaisado, capturada apenas aparece; (H) segunda pasada de las cotas con sinfín vistas por la cámara propia de la secuencia.
import { launch, open, set, shot, sleep, log, sheet, BASE } from './lib.mjs';
import { DEF } from './common.mjs';
const SECS = process.argv[2] ? process.argv[2].split(',') : ['G', 'H'];
const b = await launch();
try {
  if (SECS.includes('G')) { const D = '04-ayuda'; const f = [];
    for (const [w, h, rep] of [[568, 320, 1], [844, 390, 1], [568, 320, 2], [844, 390, 2], [390, 844, 1]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
      await ctx.addInitScript(() => { try { localStorage.setItem('kobzarenko-tzp-quality', 'high'); } catch {} });
      const page = await ctx.newPage(); const logs = []; page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); }); page.on('pageerror', (e) => logs.push(e.message));
      const t0 = Date.now(); await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 120000 });
      const probe = () => page.evaluate(() => { const rect = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(Math.round); }; const p = document.getElementById('help-pill') || document.querySelector('.help-pill'); const cs = p ? getComputedStyle(p) : null; return { scene: document.documentElement.dataset.scene || '', pill: p ? { rect: rect(p), op: cs.opacity, vis: cs.visibility, disp: cs.display, hidden: p.hidden, cls: p.className, text: p.innerText.trim(), font: cs.fontSize, lines: Math.round(p.getBoundingClientRect().height / parseFloat(cs.lineHeight || '16')) } : null, action: rect(document.getElementById('action-btn')), compare: rect(document.getElementById('compare-fab')), canvas: rect(document.querySelector('canvas')), frame: window.__kz && window.__kz.frame ? window.__kz.frame() : null }; });
      const tl = []; let shots = 0; let firstVis = null; let lastVis = null;
      while (Date.now() - t0 < 60000) { const p = await probe(); const t = Date.now() - t0; const vis = !!(p.pill && p.pill.disp !== 'none' && p.pill.vis !== 'hidden' && !p.pill.hidden && Number(p.pill.op) > 0.5 && p.pill.rect[2] > p.pill.rect[0]); tl.push([t, p.scene, vis ? 1 : 0, p.pill ? p.pill.op : null]);
        if (vis) { lastVis = t; if (firstVis === null) firstVis = t; if (p.scene === 'ready' && shots < 2) { const name = `${D}/ayuda2-${w}x${h}-${rep}-${shots}.jpg`; f.push(await shot(page, name)); shots++; log(`${D}/log2.jsonl`, { w, h, rep, t, ...p }); console.log('G', w + 'x' + h, rep, 't', t, 'ayuda', JSON.stringify(p.pill), 'secuencia', JSON.stringify(p.action), 'compare', JSON.stringify(p.compare), 'visor', JSON.stringify(p.canvas), 'equipo', JSON.stringify(p.frame && p.frame.subject)); } }
        if (p.scene === 'ready' && firstVis !== null && !vis && t - lastVis > 3000) break; if (p.scene === 'ready' && firstVis === null && t > 45000) break; await sleep(150); }
      console.log('G', w + 'x' + h, rep, 'ayuda visible desde', firstVis, 'hasta', lastVis, 'ms | capturas', shots, '| errores consola', logs.length, '| línea de tiempo', JSON.stringify(tl.filter((x, i) => i === 0 || x[2] !== tl[i - 1][2] || x[1] !== tl[i - 1][1])));
      await ctx.close(); }
    sheet(f.filter((x) => x.includes('568x320')), `${D}/_sheet-ayuda2-568.jpg`, { tile: '2x', geom: '568x320+3+3' }); sheet(f.filter((x) => x.includes('844x390')), `${D}/_sheet-ayuda2-844.jpg`, { tile: '2x', geom: '844x390+3+3' }); sheet(f.filter((x) => x.includes('390x844')), `${D}/_sheet-ayuda2-390.jpg`, { tile: '2x', geom: '390x844+3+3' });
  }
  if (SECS.includes('H')) { const D = '02-cotas'; const CLIP = { x: 0, y: 61, width: 1020, height: 839 }; const { ctx, page, logs } = await open(b); const f = [];
    await page.getByRole('button', { name: /Dimensions/i }).first().click({ timeout: 30000 }); await sleep(1200);
    for (const [id, cfg] of [['22-auger', { model: 'TZP-22', ...DEF, rear_unit: 'reloading_auger' }], ['39-auger', { model: 'TZP-39', ...DEF, rear_unit: 'reloading_auger' }], ['35-auger', { model: 'TZP-35', ...DEF, rear_unit: 'reloading_auger' }]]) {
      await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2500); await page.locator('#action-btn').click({ timeout: 30000 }); await sleep(600);
      for (const t of [5, 9, 13]) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(2200); const d = await page.evaluate(() => ({ pose: window.__kz.pose().map((n) => Math.round(n * 10) / 10), dims: [...document.querySelectorAll('.dim-label')].filter((e) => getComputedStyle(e).display !== 'none' && getComputedStyle(e).opacity !== '0').map((e) => { const r = e.getBoundingClientRect(); return [e.innerText.trim(), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; }) })); f.push(await shot(page, `${D}/rep2-${id}__t${t}-toma.jpg`, { clip: CLIP })); log(`${D}/log.jsonl`, { sec: 'rep2', id, t, ...d }); console.log('H', id, t, JSON.stringify(d.pose.slice(0, 3)), JSON.stringify(d.dims)); }
      await page.keyboard.press('Escape'); await sleep(2500); }
    sheet(f, `${D}/_sheet-cotas-rep2.jpg`, { tile: '3x', geom: '1020x839+3+3' }); console.log('errores consola H', logs.length); await ctx.close(); }
} finally { await b.close(); console.log('FIN04'); }
