// Ronda 3 — producto en reposo: dirección forzada, cardán en soporte, rejilla, cubiertas en Studio, cintas, interior, cotas, vista inicial y cielo.
import { launch, open, set, look, shot, sleep, hideUI, showUI, log, sheet, OUT } from './lib.mjs';
import { DEF, rearViews, genViews } from './common.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const SECS = process.argv[2] ? process.argv[2].split(',') : ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'];
const ex = (n) => fs.existsSync(`${OUT}/${n}`);
const D = '02-product';
const ae = (a, bb) => { try { execFileSync('compare', ['-metric', 'AE', '-fuzz', '8%', a, bb, 'null:'], { stdio: ['ignore', 'pipe', 'pipe'] }); return 0; } catch (e) { return parseInt(String(e.stderr || '0').trim(), 10) || 0; } };
const b = await launch();
try {
  const { page, logs } = await open(b);
  const view = (v) => page.evaluate((v) => window.__kz.view(v), v);
  const plan = () => page.evaluate(() => window.__kz.plan());
  const coll = () => page.evaluate(() => window.__kz.collisions());
  const cap = async (pref, views, keys, o = {}) => { const f = []; for (const k of keys) { const [p, c] = views[k]; await look(page, p, c, 950); log(`${D}/log.jsonl`, { name: `${pref}__${k}`, look: [p, c], pose: await page.evaluate(() => window.__kz.pose()) }); f.push(await shot(page, `${D}/${pref}__${k}.${o.png ? 'png' : 'jpg'}`, o.png ? { clip: CLIP, type: 'png', quality: undefined } : { clip: CLIP })); } return f; };
  await hideUI(page);
  if (SECS.includes('P1') && !ex(`${D}/_sheet-P1-direccion-39.jpg`)) {
    await view({ environment: 'field', show_vehicle: false, show_dimensions: false });
    const f = []; const res = {};
    const mk = (pl) => { const ax = pl.axles, a0 = ax[0], aN = ax[ax.length - 1], am = (a0 + aN) / 2, hx = pl.eye[0]; return {
      ejesLado: [[am, 1.0, -6], [am, 0.8, 0]], ejesAbajo: [[a0 + 3.5, 0.5, -3.2], [am, 0.7, 0]], ejesAtras: [[aN - 5, 0.6, -0.4], [am, 0.7, 0]], ejesArriba: [[am, 9, -4], [am, 0.6, 0]],
      eje1Cerca: [[a0 + 1.6, 0.6, -2.6], [a0, 0.7, -0.6]], eje3Cerca: [[aN - 1.6, 0.6, -2.6], [aN, 0.7, -0.6]], bajoCentro: [[am, 0.35, -2.2], [am, 0.8, 0.3]], eje1Der: [[a0 + 1.6, 0.6, 2.6], [a0, 0.7, 0.6]],
      bajoAtras: [[aN - 2.6, 0.4, 0.05], [am, 0.75, 0]], lanzaLado: [[hx - 0.5, 1.6, -4.5], [hx - 1.5, 0.9, 0]] }; };
    const KEYS = ['ejesLado', 'ejesAbajo', 'ejesAtras', 'ejesArriba', 'eje1Cerca', 'eje3Cerca', 'bajoCentro', 'eje1Der', 'bajoAtras', 'lanzaLado'];
    for (const [tag, cfg] of [['off', { model: 'TZP-39', ...DEF }], ['on', { model: 'TZP-39', ...DEF, steering_axle: true }]]) {
      await set(page, cfg, 2200); const pl = await plan(); res[tag] = { coll: await coll(), sel: await page.evaluate(() => window.__kz.selection) };
      f.push(...await cap(`P1-39-${tag}`, mk(pl), KEYS, { png: true }));
      await page.evaluate(() => window.__kz.camera('axles')); await sleep(1800); f.push(await shot(page, `${D}/P1-39-${tag}__camAxles.png`, { clip: CLIP, type: 'png', quality: undefined }));
    }
    for (const k of [...KEYS, 'camAxles']) res['ae_' + k] = ae(`${OUT}/${D}/P1-39-off__${k}.png`, `${OUT}/${D}/P1-39-on__${k}.png`);
    for (const [tag, cfg] of [['on-hidr', { model: 'TZP-39', ...DEF, steering_axle: true, suspension: 'hydraulic' }], ['on-650', { model: 'TZP-39', ...DEF, steering_axle: true, tyres: '650_55_r26_5' }]]) {
      await set(page, cfg, 2200); const pl = await plan(); res[tag] = { coll: await coll(), sel: await page.evaluate(() => window.__kz.selection) };
      f.push(...await cap(`P1-39-${tag}`, mk(pl), ['ejesLado', 'ejesAbajo', 'eje1Cerca', 'eje3Cerca', 'bajoAtras']));
    }
    log(`${D}/log.jsonl`, { sec: 'P1', res }); console.log('P1', JSON.stringify(res));
    sheet(f, `${D}/_sheet-P1-direccion-39.jpg`, { tile: '6x', geom: '420x346+3+3' });
  }
  if (SECS.includes('P2') && !ex(`${D}/_sheet-P2-cardan.jpg`)) {
    await view({ environment: 'field', show_vehicle: false, show_dimensions: false }); const f = [];
    for (const [id, cfg] of [['39-on', { model: 'TZP-39', ...DEF, shaft_set: true }], ['39-off', { model: 'TZP-39', ...DEF }], ['22-on', { model: 'TZP-22', ...DEF, shaft_set: true }], ['46-on', { model: 'TZP-46', ...DEF, shaft_set: true }], ['27-auger', { model: 'TZP-27', ...DEF, rear_unit: 'reloading_auger', shaft_set: true }]]) {
      await set(page, cfg, 2200); const pl = await plan(); const e = pl.eye[0]; const V = genViews(pl, false);
      V.cerca = [[e + 1.8, 1.3, -2.4], [e - 0.8, 0.9, 0]]; V.cercaDer = [[e + 1.2, 1.5, 2.6], [e - 0.8, 0.9, 0]]; V.frente = [[e + 4.5, 1.5, -0.3], [e - 1, 0.9, 0]];
      log(`${D}/log.jsonl`, { sec: 'P2', id, coll: await coll(), sel: await page.evaluate(() => window.__kz.selection), shaftDbg: (await page.evaluate(() => window.__kz.debug())).shaft });
      f.push(...await cap(`P2-${id}`, V, id === '39-off' ? ['hitchL', 'cerca'] : ['hitchL', 'hitchTop', 'cerca', 'cercaDer', 'frente']));
    }
    await view({ show_vehicle: true }); await set(page, { model: 'TZP-39', ...DEF, shaft_set: true }, 2200); const V = genViews(await plan(), true);
    f.push(...await cap('P2-39-con-tractor', V, ['couplingL', 'couplingTop']));
    sheet(f, `${D}/_sheet-P2-cardan.jpg`, { tile: '5x', geom: '510x420+3+3' }); console.log('P2');
  }
  if (SECS.includes('P3') && !ex(`${D}/_sheet-P3-rejilla.jpg`)) {
    await view({ environment: 'field', show_vehicle: false, show_dimensions: false }); const f = [];
    for (const [id, cfg] of [['22', { model: 'TZP-22', ...DEF, cover: 'platform' }], ['35', { model: 'TZP-35', ...DEF, cover: 'platform' }], ['46-ext', { model: 'TZP-46', ...DEF, cover: 'platform', extensions: true }]]) {
      await set(page, cfg, 2200); const pl = await plan(); const bx1 = pl.body[1], top = pl.body[4] || pl.body[3]; const V = genViews(pl, false);
      V.platTop = [[bx1 + 1.0, top + 3.5, -0.3], [bx1 + 0.6, top - 0.3, 0]]; V.platLow = [[bx1 + 2.5, 1.2, -2.2], [bx1 + 0.6, top - 0.2, 0]]; V.platClose = [[bx1 + 1.8, top + 0.9, -1.4], [bx1 + 0.5, top - 0.3, 0]]; V.platLado = [[bx1 + 0.5, top + 0.4, -3.2], [bx1 + 0.5, top - 0.2, 0]];
      f.push(...await cap(`P3-${id}`, V, ['frontTopL', 'frontTopR', 'platTop', 'platLow', 'platClose', 'platLado']));
    }
    sheet(f, `${D}/_sheet-P3-rejilla.jpg`, { tile: '6x', geom: '420x346+3+3' }); console.log('P3');
  }
  if (SECS.includes('P4') && !ex(`${D}/_sheet-P4-cubiertas-studio.jpg`)) {
    const f = [];
    for (const [id, cfg] of [['27', { model: 'TZP-27', ...DEF }], ['39', { model: 'TZP-39', ...DEF }], ['22-850', { model: 'TZP-22', ...DEF, tyres: '850_40_r26_5' }]]) {
      await set(page, cfg, 2200); const V = genViews(await plan(), true);
      await view({ environment: 'studio', show_vehicle: true }); await sleep(1500); f.push(...await cap(`P4-${id}-studio`, V, ['wheel1', 'axlesL', 'lo45', 'tractorL']));
      await view({ environment: 'field' }); await sleep(1500); f.push(...await cap(`P4-${id}-field`, V, ['wheel1', 'axlesL']));
    }
    sheet(f, `${D}/_sheet-P4-cubiertas-studio.jpg`, { tile: '6x', geom: '420x346+3+3' }); console.log('P4');
  }
  if (SECS.includes('P5') && !ex(`${D}/_sheet-P5-cintas.jpg`)) {
    await view({ environment: 'field', show_vehicle: false, show_dimensions: false }); const f = [];
    for (const [id, cfg] of [['39-clamp', { model: 'TZP-39', ...DEF, rear_unit: 'beet_clamp' }], ['39-reloader', { model: 'TZP-39', ...DEF, rear_unit: 'beet_reloader' }], ['46-clamp', { model: 'TZP-46', ...DEF, rear_unit: 'beet_clamp' }], ['27-reloader', { model: 'TZP-27', ...DEF, rear_unit: 'beet_reloader' }]]) {
      await set(page, cfg, 2200); const pl = await plan(); const V = rearViews(pl); const bx0 = pl.body[0], rx = pl.rear[0], rtop = pl.rear[1], c = (bx0 + rx) / 2;
      V.bajoBanda = [[rx + 1.2, 0.5, -1.3], [c, 2.0, 0]]; V.bandaArriba = [[c - 1, rtop + 2.5, -1.6], [c, rtop - 1.2, 0]]; V.bajoAtras = [[rx - 2.5, 0.6, 0.3], [c, 2.0, 0]]; V.rodillos = [[c, 1.0, -2.2], [c - 0.3, 2.2, 0]];
      log(`${D}/log.jsonl`, { sec: 'P5', id, coll: await coll(), rear: pl.rear, dims: pl.dims });
      f.push(...await cap(`P5-${id}`, V, ['sideL', 'q3L', 'back', 'closeL', 'tip', 'bajoBanda', 'bajoAtras', 'bandaArriba', 'rodillos']));
    }
    sheet(f, `${D}/_sheet-P5-cintas.jpg`, { tile: '9x', geom: '330x272+2+2' }); console.log('P5');
  }
  if (SECS.includes('P6') && !ex(`${D}/_sheet-P6-interior.jpg`)) {
    await view({ environment: 'field', show_vehicle: true, show_dimensions: false }); const f = [];
    for (const [id, cfg] of [['39-none', { model: 'TZP-39', ...DEF }], ['39-guides', { model: 'TZP-39', ...DEF, cover: 'guides' }], ['39-platform', { model: 'TZP-39', ...DEF, cover: 'platform' }], ['46-guides-ext', { model: 'TZP-46', ...DEF, cover: 'guides', extensions: true }], ['22-guides', { model: 'TZP-22', ...DEF, cover: 'guides' }], ['27-3-platform', { model: 'TZP-27-3', ...DEF, cover: 'platform' }]]) {
      await set(page, cfg, 2200); const pl = await plan(); const bx0 = pl.body[0], bx1 = pl.body[1], fl = pl.body[2], top = pl.body[4] || pl.body[3], cx = (bx0 + bx1) / 2;
      await showUI(page); let how = 'click';
      try { await page.locator('#cam-btn').click({ timeout: 8000 }); await sleep(600); await page.locator('[data-camera=inside]').click({ timeout: 8000 }); } catch (e) { how = 'hook'; await page.evaluate(() => window.__kz.camera('inside')); }
      await sleep(3200); await page.keyboard.press('Escape').catch(() => {}); await sleep(500);
      log(`${D}/log.jsonl`, { sec: 'P6', id, how, pose: await page.evaluate(() => window.__kz.pose()), coll: await coll() });
      f.push(await shot(page, `${D}/P6-${id}__camInside-ui.jpg`, { clip: CLIP })); await hideUI(page);
      const V = { adelante: [[bx0 + 1.0, fl + 1.5, 0.2], [bx1, fl + 0.9, 0]], atras: [[bx1 - 1.6, fl + 1.5, -0.2], [bx0, fl + 0.9, 0]], arcos: [[cx - 1.2, fl + 0.5, 0.1], [cx + 1.5, top + 0.3, 0]], arcosLado: [[cx - 2, fl + 0.9, -0.8], [cx + 2, top, 0.7]], esquina: [[bx1 - 2.6, fl + 1.6, -0.7], [bx1 - 0.2, fl + 0.5, 0.9]], paredCerca: [[bx1 - 2.2, fl + 1.3, 0.1], [bx1, fl + 1.1, 0]], lonaArriba: [[cx, top + 4.5, -3.5], [cx, top, 0]], insideTop: [[cx, top + 7, 0.3], [cx, fl, 0]] };
      f.push(...await cap(`P6-${id}`, V, ['adelante', 'atras', 'arcos', 'arcosLado', 'esquina', 'paredCerca', 'lonaArriba']));
    }
    sheet(f, `${D}/_sheet-P6-interior.jpg`, { tile: '8x', geom: '360x296+2+2' }); console.log('P6');
  }
  if (SECS.includes('P7') && !ex(`${D}/_sheet-P7-cotas.jpg`)) {
    await showUI(page); const f = [];
    for (const [id, cfg] of [['35-clamp', { model: 'TZP-35', ...DEF, rear_unit: 'beet_clamp' }], ['39-clamp', { model: 'TZP-39', ...DEF, rear_unit: 'beet_clamp' }], ['46-clamp', { model: 'TZP-46', ...DEF, rear_unit: 'beet_clamp' }], ['27-reloader', { model: 'TZP-27', ...DEF, rear_unit: 'beet_reloader' }], ['39-auger', { model: 'TZP-39', ...DEF, rear_unit: 'reloading_auger' }], ['39-def', { model: 'TZP-39', ...DEF }], ['22-850', { model: 'TZP-22', ...DEF, tyres: '850_40_r26_5' }], ['46-ext', { model: 'TZP-46', ...DEF, extensions: true }]]) {
      await set(page, cfg, 2000); await view({ environment: 'field', show_vehicle: true, show_dimensions: true }); await page.evaluate(() => window.__kz.camera('side')); await sleep(2200);
      const labels = await page.evaluate(() => [...document.querySelectorAll('.dim-label')].map((e) => e.innerText.trim()));
      const pl = await plan(); console.log('P7', id, labels.join(' | '), 'rearTop', pl.rear[1], 'dims', pl.dims.join(','));
      log(`${D}/log.jsonl`, { sec: 'P7', id, labels, rear: pl.rear, dims: pl.dims, body: pl.body });
      f.push(await shot(page, `${D}/P7-${id}__lado.jpg`, { clip: CLIP }));
      if (id === '39-clamp' || id === '27-reloader') { await page.evaluate(() => window.__kz.camera('rear')); await sleep(2000); f.push(await shot(page, `${D}/P7-${id}__atras.jpg`, { clip: CLIP })); }
    }
    await view({ show_dimensions: false }); await hideUI(page);
    sheet(f, `${D}/_sheet-P7-cotas.jpg`, { tile: '5x', geom: '510x420+3+3' });
  }
  if (SECS.includes('P8') && !ex(`${D}/_sheet-P8-inicial-cielo.jpg`)) {
    const f = [];
    for (const m of ['TZP-39', 'TZP-22', 'TZP-46']) {
      await set(page, { model: m, ...DEF }, 2200); await view({ environment: 'field', show_vehicle: true, show_dimensions: false }); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2500);
      const d = await page.evaluate(() => window.__kz.debug()); log(`${D}/log.jsonl`, { sec: 'P8', m, shadowInfo: d.shadowInfo, tier: d.tier, contact: d.contact, pose: await page.evaluate(() => window.__kz.pose()) });
      f.push(await shot(page, `${D}/P8-${m}__inicial-field.png`, { clip: CLIP, type: 'png', quality: undefined }));
      await view({ environment: 'studio' }); await sleep(2000); f.push(await shot(page, `${D}/P8-${m}__inicial-studio.jpg`, { clip: CLIP })); await view({ environment: 'field' }); await sleep(1500);
    }
    await set(page, { model: 'TZP-39', ...DEF }, 2000); const pl = await plan(); const V = genViews(pl, true); const cx = 2;
    Object.assign(V, { cieloN: [[cx, 2.0, -16], [cx, 6, 0]], cieloS: [[cx, 2.0, 16], [cx, 6, 0]], cieloE: [[cx - 18, 2.0, -3], [cx, 6, 0]], cieloO: [[cx + 22, 2.0, -3], [cx, 6, 0]], sombraAlta: [[cx + 6, 16, -16], [cx, 0, 0]], sombraLado: [[cx, 3, -20], [cx, 1, 0]] });
    f.push(...await cap('P8-39', V, ['cieloN', 'cieloS', 'cieloE', 'cieloO', 'sombraAlta', 'sombraLado', 'tractorL', 'tractorFront', 'tractorRearR', 'lo45', 'lo225']));
    sheet(f, `${D}/_sheet-P8-inicial-cielo.jpg`, { tile: '6x', geom: '420x346+3+3' }); console.log('P8');
  }
  console.log('console errors', logs.length, logs.slice(0, 5));
} finally { await b.close(); console.log('FIN02'); }
