// Ronda 3 — secuencia «See it in action»: cámaras del sitio desde Overview, toma final en los 7 modelos, primeros planos con look().
import { launch, open, set, look, shot, sleep, hideUI, showUI, log, sheet, OUT } from './lib.mjs';
import { MODELS, UNITS, DEF, rearViews, genViews } from './common.mjs';
import fs from 'node:fs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const SECS = process.argv[2] ? process.argv[2].split(',') : ['A', 'B', 'C', 'D', 'E', 'R'];
const ex = (n) => fs.existsSync(`${OUT}/${n}`);
const st = (page) => page.evaluate(() => { const k = window.__kz; const d = k.debug(); return { hud: (document.querySelector('#action-hud')?.innerText || '').replace(/\n/g, ' | '), pose: k.pose(), frame: k.frame(), travel: d.travel, action: d.action, btn: document.querySelector('#action-btn')?.innerText.trim(), coll: k.collisions() }; });
const seek = async (page, t, w = 900) => { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(w); };
const b = await launch();
try {
  const { page, logs } = await open(b);
  const prep = async (cfg) => { await page.evaluate(() => { try { window.__kz.action.stop(); } catch {} }); await page.evaluate(() => window.__kz.view({ environment: 'field', show_vehicle: true, show_dimensions: false })); await set(page, { ...DEF, ...cfg }, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(1800); };
  // A: cámaras de la secuencia arrancando en Overview, con la interfaz a la vista
  if (SECS.includes('A')) {
    const TS = [0.5, 2, 3.5, 5, 6.5, 8, 9.5, 11, 12.5, 14, 15.5, 17, 18.5, 20, 21.3];
    const COMBOS = [['39-tailgate', { model: 'TZP-39' }], ['39-auger', { model: 'TZP-39', rear_unit: 'reloading_auger' }], ['39-spreader', { model: 'TZP-39', rear_unit: 'manure_spreader' }], ['39-discs', { model: 'TZP-39', rear_unit: 'manure_spreader_discs' }],
      ['39-clamp', { model: 'TZP-39', rear_unit: 'beet_clamp' }], ['39-reloader', { model: 'TZP-39', rear_unit: 'beet_reloader' }], ['22-auger', { model: 'TZP-22', rear_unit: 'reloading_auger' }], ['22-spreader', { model: 'TZP-22', rear_unit: 'manure_spreader' }],
      ['46-auger', { model: 'TZP-46', rear_unit: 'reloading_auger' }], ['27-reloader', { model: 'TZP-27', rear_unit: 'beet_reloader' }], ['35-discs', { model: 'TZP-35', rear_unit: 'manure_spreader_discs' }], ['46-clamp', { model: 'TZP-46', rear_unit: 'beet_clamp' }]];
    for (const [id, cfg] of COMBOS) {
      if (ex(`01-seq/_sheet-A-${id}.jpg`)) continue;
      await prep(cfg); const f = [];
      for (const t of TS) { await seek(page, t); const s = await st(page); log('01-seq/log.jsonl', { sec: 'A', id, t, ...s }); f.push(await shot(page, `01-seq/A-${id}__t${String(t).replace('.', '_')}.jpg`, { clip: CLIP })); }
      sheet(f, `01-seq/_sheet-A-${id}.jpg`, { tile: '5x', geom: '510x420+3+3' }); console.log('A', id);
    }
  }
  // B: toma final y toma media en los 7 modelos con sinfín y con cargador
  if (SECS.includes('B') && !ex('01-seq/_sheet-B-final.jpg')) {
    const f = [];
    for (const m of MODELS) for (const u of ['reloading_auger', 'beet_reloader']) {
      if (!UNITS[m].includes(u)) continue;
      const id = `${m}-${u === 'reloading_auger' ? 'auger' : 'reloader'}`;
      await prep({ model: m, rear_unit: u });
      for (const t of [13, 21.3]) { await seek(page, t, 1100); const s = await st(page); log('01-seq/log.jsonl', { sec: 'B', id, t, ...s }); f.push(await shot(page, `01-seq/B-${id}__t${String(t).replace('.', '_')}.jpg`, { clip: CLIP })); }
      // también arrancando desde la cámara del paso 2
      await page.evaluate(() => window.__kz.action.stop()); await page.evaluate(() => window.__kz.step(1)); await sleep(1800);
      await seek(page, 21.3, 1100); log('01-seq/log.jsonl', { sec: 'B', id, t: 21.3, start: 'step1', ...(await st(page)) }); f.push(await shot(page, `01-seq/B-${id}__paso2-t21_3.jpg`, { clip: CLIP }));
      console.log('B', id);
    }
    sheet(f, '01-seq/_sheet-B-final.jpg', { tile: '6x', geom: '420x346+3+3' });
  }
  // C: camión receptor de cerca (interfaz oculta)
  if (SECS.includes('C') && !ex('01-seq/_sheet-C-camion-39-auger.jpg')) {
    await hideUI(page);
    for (const [id, cfg] of [['39-auger', { model: 'TZP-39', rear_unit: 'reloading_auger' }], ['22-auger', { model: 'TZP-22', rear_unit: 'reloading_auger' }], ['39-reloader', { model: 'TZP-39', rear_unit: 'beet_reloader' }]]) {
      await prep(cfg); await seek(page, 14, 1200);
      const plan = await page.evaluate(() => window.__kz.plan()); const dbg = await page.evaluate(() => window.__kz.debug());
      log('01-seq/log.jsonl', { sec: 'C', id, plan, dbgKeys: Object.keys(dbg), action: dbg.action, travel: dbg.travel });
      const rx = plan.rear[0], f = [];
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, c = [rx - 1, 1.6, 0]; const p = [c[0] + 17 * Math.cos(a), 4.2, c[2] - 17 * Math.sin(a) + 0.02]; await look(page, p, c, 1000); log('01-seq/log.jsonl', { sec: 'C', id, v: `orb${i * 45}`, look: [p, c], pose: await page.evaluate(() => window.__kz.pose()) }); f.push(await shot(page, `01-seq/C-${id}__orb${i * 45}.jpg`, { clip: CLIP })); }
      for (const [k, p, c] of [['alto', [rx - 2, 26, -3], [rx - 2, 0, 0]], ['altoQ', [rx - 14, 12, -14], [rx - 2, 1, 0]], ['altoQ2', [rx - 14, 12, 14], [rx - 2, 1, 0]], ['fin', null, null]]) {
        if (k === 'fin') { await seek(page, 21.3, 1200); await look(page, [rx - 14, 12, -14], [rx - 2, 1, 0], 1000); } else await look(page, p, c, 1000);
        f.push(await shot(page, `01-seq/C-${id}__${k}.jpg`, { clip: CLIP }));
      }
      sheet(f, `01-seq/_sheet-C-camion-${id}.jpg`, { tile: '4x', geom: '510x420+3+3' }); console.log('C', id);
    }
    await showUI(page);
  }
  // D: esparcidores — partículas y franja (interfaz oculta)
  if (SECS.includes('D') && !ex('01-seq/_sheet-D-35-discs.jpg')) {
    await hideUI(page);
    for (const [id, cfg] of [['39-spreader', { model: 'TZP-39', rear_unit: 'manure_spreader' }], ['39-discs', { model: 'TZP-39', rear_unit: 'manure_spreader_discs' }], ['22-spreader', { model: 'TZP-22', rear_unit: 'manure_spreader' }], ['35-discs', { model: 'TZP-35', rear_unit: 'manure_spreader_discs' }]]) {
      await prep(cfg); const plan = await page.evaluate(() => window.__kz.plan()); const rx = plan.rear[0], f = [];
      for (const t of [6, 12, 17]) {
        await seek(page, t, 1100); const s = await st(page); const d = parseFloat(s.travel?.[0]) || 0; const x = rx + d;
        for (const [k, p, c] of [['cerca', [x - 3.5, 2.4, -5], [x, 1.2, 0]], ['atrasBajo', [x - 8, 1.6, 0.1], [x, 1.4, 0]], ['ladoBajo', [x - 1.5, 1.2, -9], [x - 1.5, 1.2, 0]], ['arriba', [x - 4, 14, -6], [x - 4, 0, 0]], ['lejos', [x - 22, 7, -16], [x - 2, 1, 0]]]) {
          await look(page, p, c, 1000); log('01-seq/log.jsonl', { sec: 'D', id, t, v: k, look: [p, c], travel: s.travel, pose: await page.evaluate(() => window.__kz.pose()) }); f.push(await shot(page, `01-seq/D-${id}__t${t}-${k}.jpg`, { clip: CLIP }));
        }
      }
      await seek(page, 21.3, 1200); const s = await st(page);
      for (const [k, p, c] of [['franjaAlta', [rx + 9, 70, 0.1], [rx + 9, 0, 0]], ['franjaAtras', [rx - 28, 12, 0.1], [rx + 12, 0, 0]], ['franjaLado', [rx + 9, 18, -45], [rx + 9, 0, 0]], ['franjaQ', [rx - 20, 16, -24], [rx + 8, 0, 0]], ['ruedas', [rx + 6, 1.0, -6], [rx + 20, 0.6, 0]]]) {
        await look(page, p, c, 1000); log('01-seq/log.jsonl', { sec: 'D', id, t: 21.3, v: k, look: [p, c], travel: s.travel, plan, pose: await page.evaluate(() => window.__kz.pose()) }); f.push(await shot(page, `01-seq/D-${id}__fin-${k}.png`, { clip: CLIP, type: 'png', quality: undefined }));
      }
      sheet(f, `01-seq/_sheet-D-${id}.jpg`, { tile: '5x', geom: '510x420+3+3' }); console.log('D', id);
    }
    await showUI(page);
  }
  // E: portón (talud, carga que se desmorona, empuje de cerca) y cintas (pila y material)
  if (SECS.includes('E') && !ex('01-seq/_sheet-E-46-clamp.jpg')) {
    await hideUI(page);
    for (const [id, cfg] of [['39-tailgate', { model: 'TZP-39' }], ['22-tailgate', { model: 'TZP-22' }], ['39-clamp', { model: 'TZP-39', rear_unit: 'beet_clamp' }], ['27-reloader', { model: 'TZP-27', rear_unit: 'beet_reloader' }], ['46-clamp', { model: 'TZP-46', rear_unit: 'beet_clamp' }]]) {
      await prep(cfg); const plan = await page.evaluate(() => window.__kz.plan()); const bx0 = plan.body[0], bx1 = plan.body[1], top = plan.body[3], rx = plan.rear[0], f = [];
      const cx = (bx0 + bx1) / 2;
      for (const t of [4, 7, 11, 14, 21.3]) {
        await seek(page, t, 1100);
        const V = [['atrasLado', [bx0 - 7, 2.6, -7], [bx0 - 1.5, 1.6, 0]], ['lado', [rx - 3, 2.0, -12], [rx - 3, 1.6, 0]], ['empuje', [cx + 1, top + 5, -5.5], [cx, 2.2, 0]], ['dentro', [bx0 - 0.5, top + 2.4, 0.3], [bx1 - 1, 1.9, 0]]];
        for (const [k, p, c] of V) { await look(page, p, c, 1000); log('01-seq/log.jsonl', { sec: 'E', id, t, v: k, look: [p, c] }); f.push(await shot(page, `01-seq/E-${id}__t${String(t).replace('.', '_')}-${k}.jpg`, { clip: CLIP })); }
      }
      sheet(f, `01-seq/_sheet-E-${id}.jpg`, { tile: '4x', geom: '510x420+3+3' }); console.log('E', id);
    }
    await showUI(page);
  }
  // R: clic real — reproducir, girar la vista, elegir cámara Inside, Escape
  if (SECS.includes('R') && !ex('01-seq/_sheet-R-real.jpg')) {
    await prep({ model: 'TZP-39', rear_unit: 'manure_spreader' }); const f = []; const R = {};
    await page.locator('#action-btn').click(); await sleep(4000);
    R.a = await st(page); f.push(await shot(page, '01-seq/R-1-en-marcha.jpg', { clip: CLIP }));
    await page.mouse.move(600, 450); await page.mouse.down(); await page.mouse.move(760, 430, { steps: 8 }); await page.mouse.up(); await sleep(1500);
    R.b = await st(page); R.bState = await page.evaluate(() => window.__kz.action.state); f.push(await shot(page, '01-seq/R-2-tras-girar.jpg', { clip: CLIP }));
    await page.mouse.move(600, 450); await page.mouse.wheel(0, -400); await sleep(1500);
    R.c = await st(page); R.cState = await page.evaluate(() => window.__kz.action.state); f.push(await shot(page, '01-seq/R-3-tras-zoom.jpg', { clip: CLIP }));
    try { await page.locator('#cam-btn').click({ timeout: 8000 }); await sleep(600); await page.locator('[data-camera=inside]').click({ timeout: 8000 }); await sleep(3000); R.dHow = 'click'; } catch (e) { R.dHow = 'fallo ' + String(e).slice(0, 80); }
    R.d = await st(page); R.dState = await page.evaluate(() => window.__kz.action.state); R.dTime = await page.evaluate(() => window.__kz.action.time); f.push(await shot(page, '01-seq/R-4-camara-inside.jpg', { clip: CLIP }));
    await page.keyboard.press('Escape'); await sleep(800); await page.keyboard.press('Escape'); await sleep(1500);
    R.e = await st(page); R.eState = await page.evaluate(() => window.__kz.action.state); f.push(await shot(page, '01-seq/R-5-tras-escape.jpg', { clip: CLIP }));
    log('01-seq/log.jsonl', { sec: 'R', ...R }); console.log('R', JSON.stringify({ b: R.bState, c: R.cState, d: R.dState, dHow: R.dHow, dTime: R.dTime, e: R.eState, hudA: R.a.hud, btnE: R.e.btn }));
    sheet(f, '01-seq/_sheet-R-real.jpg', { tile: '3x', geom: '680x560+3+3' });
  }
  console.log('console errors', logs.length, logs.slice(0, 5));
} finally { await b.close(); console.log('FIN01'); }
