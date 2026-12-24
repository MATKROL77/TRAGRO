// Ronda 5 — (A) V-030: punto «rear unit» con apilador y cargador visto de atrás y de adelante; (B) V-032: cotas con camión en escena.
import { launch, open, set, look, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const SECS = process.argv[2] ? process.argv[2].split(',') : ['A', 'B'];
const r1 = (a) => a.map((n) => Math.round(n * 10) / 10);
const LABELS = `.hotspot::after{content:attr(data-hotspot);position:absolute;left:105%;top:-2px;font:700 11px/1.2 sans-serif;background:#fff;color:#000;padding:1px 4px;border-radius:3px;white-space:nowrap;pointer-events:none}`;
const labelsOn = (page) => page.evaluate((css) => { document.getElementById('audit-lbl')?.remove(); const s = document.createElement('style'); s.id = 'audit-lbl'; s.textContent = css; document.head.appendChild(s); }, LABELS);
const hs = (page) => page.evaluate(() => [...document.querySelectorAll('.hotspot')].map((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { id: e.dataset.hotspot, x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), op: cs.opacity, disp: cs.display }; }));
const st = (page) => page.evaluate(() => { const a = window.__kz.action; const v = (x) => (typeof x === 'function' ? x() : x); return { state: v(a.state), time: Math.round(v(a.time) * 100) / 100, btn: document.getElementById('action-btn').innerText.trim(), pose: window.__kz.pose(), dims: [...document.querySelectorAll('.dim-label')].filter((e) => e.offsetParent !== null && getComputedStyle(e).opacity !== '0').map((e) => { const r = e.getBoundingClientRect(); return [e.innerText.trim(), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; }), dbgDims: (() => { try { return window.__kz.debug().dims; } catch { return null; } })() }; });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const sameDims = (a, b) => a.length === b.length && a.every((d, i) => d[0] === b[i][0] && Math.abs(d[1] - b[i][1]) <= 2 && Math.abs(d[2] - b[i][2]) <= 2);
const ts = (t) => String(t).replace('.', '_');
const camClick = async (page, c) => { await page.locator('#cam-btn').click({ timeout: 30000 }); await sleep(500); await page.locator(`[data-camera=${c}]`).click({ timeout: 30000 }); await sleep(2600); };
const b = await launch();
try {
  if (SECS.includes('A')) {
    const D = '01-puntos'; const { ctx, page, logs } = await open(b); const f = [], g = [];
    await page.locator('#hotspots-btn').click({ timeout: 30000 }); await sleep(1500);
    for (const [id, cfg, full] of [['27-clamp', { model: 'TZP-27', ...DEF, rear_unit: 'beet_clamp' }, 1], ['39-clamp', { model: 'TZP-39', ...DEF, rear_unit: 'beet_clamp' }, 1], ['46-clamp', { model: 'TZP-46', ...DEF, rear_unit: 'beet_clamp' }, 1], ['27-reloader', { model: 'TZP-27', ...DEF, rear_unit: 'beet_reloader' }, 1], ['39-reloader', { model: 'TZP-39', ...DEF, rear_unit: 'beet_reloader' }, 1], ['39-tailgate', { model: 'TZP-39', ...DEF }, 0], ['39-auger', { model: 'TZP-39', ...DEF, rear_unit: 'reloading_auger' }, 0], ['27-discs', { model: 'TZP-27', ...DEF, rear_unit: 'manure_spreader_discs' }, 0], ['35-spreader', { model: 'TZP-35', ...DEF, rear_unit: 'manure_spreader' }, 0]]) {
      await set(page, cfg, 2200); await page.evaluate(() => window.__kz.step(0)); const plan = await page.evaluate(() => window.__kz.plan()); const rx = plan.rear[0];
      for (const c of ['rear', 'overview']) { await camClick(page, c); await labelsOn(page); await sleep(300); const h = await hs(page); log(`${D}/log.jsonl`, { id, cam: c, hs: h, pose: r1(await page.evaluate(() => window.__kz.pose())) }); (full ? f : g).push(await shot(page, `${D}/${id}__${c}.jpg`, { clip: CLIP })); console.log('A', id, c, JSON.stringify(h.filter((x) => x.id === 'rear_unit')), 'visibles', h.filter((x) => x.op !== '0' && x.disp !== 'none').length); }
      if (full) {
        for (const [k, a, c] of [['atrasRecto', [rx - 12, 4.5, 0.1], [rx + 3, 2, 0]], ['atrasIzq', [rx - 8, 5, -10], [rx + 3, 2, 0]], ['atrasDer', [rx - 8, 5, 10], [rx + 3, 2, 0]], ['atrasAlto', [rx - 7, 13, -4], [rx + 3, 1.5, 0]]]) { await look(page, a, c, 1300); const h = await hs(page); log(`${D}/log.jsonl`, { id, cam: k, look: [a, c], hs: h }); f.push(await shot(page, `${D}/${id}__${k}.jpg`, { clip: CLIP })); }
        // arrastre real desde la cámara Rear
        await camClick(page, 'rear'); await page.mouse.move(600, 480); await page.mouse.down(); await page.mouse.move(690, 500, { steps: 8 }); await page.mouse.up(); await sleep(1700); f.push(await shot(page, `${D}/${id}__rear-arrastre.jpg`, { clip: CLIP }));
      }
    }
    // ficha desde atrás con clic real
    await set(page, { model: 'TZP-39', ...DEF, rear_unit: 'beet_clamp' }, 2200); await camClick(page, 'rear'); let how = 'click'; try { await page.locator('.hotspot[data-hotspot=rear_unit]').click({ timeout: 10000 }); } catch (e) { how = 'FALLO ' + String(e).split('\n')[0].slice(0, 90); } await sleep(2500); const card = await page.evaluate(() => { const c = document.getElementById('hotspot-card'); return c && !c.hidden ? c.innerText.replace(/\s+/g, ' ').trim() : null; }); console.log('A ficha', how, card); log(`${D}/log.jsonl`, { id: '39-clamp', card, how }); f.push(await shot(page, `${D}/39-clamp__rear-ficha.jpg`, { clip: CLIP })); await page.keyboard.press('Escape'); await sleep(500);
    sheet(f, `${D}/_sheet-cintas.jpg`, { tile: '7x', geom: '510x420+3+3' }); sheet(g, `${D}/_sheet-otras-unidades.jpg`, { tile: '4x', geom: '640x526+3+3' }); console.log('errores consola A', logs.length, logs.slice(0, 2)); await ctx.close();
  }
  if (SECS.includes('B')) {
    const D = '02-cotas'; const { ctx, page, logs } = await open(b); const f = [];
    await page.getByRole('button', { name: /Dimensions/i }).first().click({ timeout: 30000 }); await sleep(1500);
    for (const [id, cfg, kind] of [['22-auger', { model: 'TZP-22', ...DEF, rear_unit: 'reloading_auger' }, 'auger'], ['39-auger', { model: 'TZP-39', ...DEF, rear_unit: 'reloading_auger' }, 'auger'], ['46-auger', { model: 'TZP-46', ...DEF, rear_unit: 'reloading_auger' }, 'auger'], ['27-reloader', { model: 'TZP-27', ...DEF, rear_unit: 'beet_reloader' }, 'rel'], ['39-reloader', { model: 'TZP-39', ...DEF, rear_unit: 'beet_reloader' }, 'rel']]) {
      await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2600);
      const plan = await page.evaluate(() => window.__kz.plan()); const rx = plan.rear[0]; const s0 = await st(page); f.push(await shot(page, `${D}/${id}__0-reposo.jpg`, { clip: CLIP })); log(`${D}/log.jsonl`, { id, sec: 'reposo', dims: s0.dims, dbgDims: s0.dbgDims, plan });
      const cut = async (how, tag) => { if (how === 'Stop') await page.locator('#action-btn').click({ timeout: 30000 }); else await page.keyboard.press('Escape'); await sleep(3500); const s = await st(page); const ok = sameDims(s.dims, s0.dims); const d = dist(s.pose, s0.pose); f.push(await shot(page, `${D}/${id}__${tag}.jpg`, { clip: CLIP })); log(`${D}/log.jsonl`, { id, sec: tag, how, state: s.state, btn: s.btn, dims: s.dims, dimsIgual: ok, distPartida: d }); console.log('B', id, tag, how, '->', s.state, s.btn, 'cotas igual que en reposo', ok, 'dist a partida', d.toFixed(2)); };
      // pasada 1: cámara de la secuencia
      await page.locator('#action-btn').click({ timeout: 30000 }); await sleep(800);
      for (const t of [5, 13, 21.3]) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1800); const s = await st(page); f.push(await shot(page, `${D}/${id}__t${ts(t)}-toma.jpg`, { clip: CLIP })); log(`${D}/log.jsonl`, { id, sec: 'toma', t, state: s.state, dims: s.dims, dbgDims: s.dbgDims, pose: r1(s.pose) }); console.log('B', id, 't', t, s.state, JSON.stringify(s.dims).slice(0, 260)); }
      await sleep(1500); const sd = await st(page); console.log('B', id, 'estado al final', sd.state, sd.btn); await cut('Escape', 'corte1-escape-final');
      // pasada 2: etapa 2 vista desde arriba y del lado del camión; corte con Stop
      const views = kind === 'auger' ? [['arriba', [1, 42, -0.5], [1, 0, -3]], ['ladoCamion', [-6, 7, -24], [0, 1.5, -2]], ['atras', [rx - 16, 6, -6], [rx + 4, 1.5, -2]]] : [['arriba', [rx - 6, 42, 0.1], [rx - 6, 0, 0]], ['lado', [rx - 6, 6, -22], [rx - 5, 1.5, 0]], ['atras3q', [rx - 22, 8, -10], [rx - 2, 1.5, 0]]];
      await page.locator('#action-btn').click({ timeout: 30000 }); await sleep(800); await page.evaluate(() => window.__kz.action.seek(13)); await sleep(1500);
      for (const [k, a, c] of views) { await look(page, a, c, 1300); f.push(await shot(page, `${D}/${id}__t13-${k}.jpg`, { clip: CLIP })); }
      await cut('Stop', 'corte2-stop-t13');
      // pasada 3: toma de llegada vista desde arriba y del lado del camión; corte con Escape
      await page.locator('#action-btn').click({ timeout: 30000 }); await sleep(800); await page.evaluate(() => window.__kz.action.seek(21.3)); await sleep(1800);
      for (const [k, a, c] of views) { await look(page, a, c, 1300); f.push(await shot(page, `${D}/${id}__t21_3-${k}.jpg`, { clip: CLIP })); }
      await cut('Escape', 'corte3-escape-fin');
    }
    // control: otra unidad sin camión, cotas durante la secuencia
    await set(page, { model: 'TZP-35', ...DEF, rear_unit: 'manure_spreader' }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2500); f.push(await shot(page, `${D}/35-spreader__0-reposo.jpg`, { clip: CLIP })); await page.locator('#action-btn').click({ timeout: 30000 }); await sleep(800); for (const t of [13, 21.3]) { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(1700); f.push(await shot(page, `${D}/35-spreader__t${ts(t)}-toma.jpg`, { clip: CLIP })); } await page.keyboard.press('Escape'); await sleep(1000);
    sheet(f, `${D}/_sheet-cotas.jpg`, { tile: '7x', geom: '510x420+3+3' }); console.log('errores consola B', logs.length, logs.slice(0, 2)); await ctx.close();
  }
} finally { await b.close(); console.log('FIN01'); }
