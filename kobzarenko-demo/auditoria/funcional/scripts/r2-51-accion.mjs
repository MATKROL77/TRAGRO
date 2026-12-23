// Ronda 2 · «See it in action»: correr entero por equipo trasero (cartel por fase, 4 planos, camión receptor, franja esparcida), parar a mitad, cambiar de opción a mitad, Escape, cambio de paso; zoom máximo (F-020); captura PNG (F-017); tractor por modelo.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, CFG, urlFor, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('51-accion');
const data = {};
const browser = await launch();
const { ctx, page, log } = await newPage(browser, { acceptDownloads: true });
const snap = (light = false) => page.evaluate((light) => { const a = window.__kz.action; const hud = document.querySelector('#action-hud'); const btn = document.querySelector('#action-btn'); let dbg = null; if (!light) { try { dbg = window.__kz.debug(); } catch (e) { dbg = String(e); } } return { state: a.state, phase: a.phase, time: Math.round(a.time * 100) / 100, duration: a.duration, running: (typeof window.__kz.actionRunning === 'function' ? window.__kz.actionRunning() : window.__kz.actionRunning), hudHidden: hud.hidden, main: hud.querySelector('.ah-main')?.textContent.trim(), sub: hud.querySelector('.ah-sub')?.textContent.trim(), bar: [...hud.querySelectorAll('.ah-bar i')].map((i) => i.className + (i.getAttribute('style') || '')), btn: { state: btn.dataset.state, pressed: btn.getAttribute('aria-pressed'), text: btn.innerText.trim(), label: btn.getAttribute('aria-label') }, live: document.querySelector('#action-live').textContent.trim(), pose: window.__kz.pose(), col: light ? null : window.__kz.collisions(), dbg }; }, light);
const dist = (p) => Math.hypot(p[0] - p[3], p[1] - p[4], p[2] - p[5]);
try {
  await open(page, urlFor({ model: 'TZP-39' })); await settle(page, 600);
  const idle = await snap();
  data.idle = idle; data.debugKeys = idle.dbg && typeof idle.dbg === 'object' ? Object.keys(idle.dbg) : idle.dbg;
  console.log('DEBUG', JSON.stringify(idle.dbg).slice(0, 2500));
  console.log('PLAN', JSON.stringify(await page.evaluate(() => { try { return window.__kz.plan(); } catch (e) { return String(e); } })).slice(0, 2500));
  t.ok(idle.btn.state === 'idle' && idle.hudHidden, 'en reposo: botón «See it in action» y cartel oculto', idle.btn);
  const UNITS = ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp', 'beet_reloader'];
  const label = (u) => CFG.options.find((o) => o.id === 'rear_unit').values.find((v) => v.id === u).label;
  for (const u of UNITS) {
    const W = `[${u}]`;
    await page.goto('about:blank'); await open(page, urlFor({ model: 'TZP-39', rear_unit: u })); await settle(page, 600);
    await page.click('#action-btn');
    const t0 = Date.now(); const samples = []; let shots = 0; let lastPhase = null;
    for (;;) {
      let s = await snap(true); s.at = Date.now() - t0;
      if (s.phase !== lastPhase && s.state !== 'idle') { lastPhase = s.phase; await sleep(1500); const f = await snap(false); s.col = f.col; s.dbg = f.dbg; await page.screenshot({ path: path.join(CAP, `accion-${u}-${++shots}-${String(s.phase).replace(/\W/g, '')}.png`) }); }
      samples.push(s);
      if (samples.length > 3 && (s.state === 'idle' || s.state === 'done')) break;
      if (Date.now() - t0 > 240000) break;
      await sleep(700);
    }
    const run = samples.filter((s) => s.state !== 'idle' && s.state !== 'done');
    const phases = [...new Set(run.map((s) => s.phase))]; const mains = [...new Set(run.map((s) => s.main).filter(Boolean))]; const subs = [...new Set(run.map((s) => s.sub).filter(Boolean))];
    // planos: cortes de cámara = saltos grandes de pose entre muestras consecutivas
    let cuts = 0; const cutAt = [];
    for (let i = 1; i < run.length; i++) { const a = run[i - 1].pose, b = run[i].pose; const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (d > 4) { cuts++; cutAt.push([run[i].time, Math.round(d)]); } }
    const colRun = run.filter((s) => Array.isArray(s.col) && s.col.length).map((s) => ({ time: s.time, col: s.col.slice(0, 3) }));
    const dbgDiff = {}; if (idle.dbg && typeof idle.dbg === 'object') for (const s of run) if (s.dbg && typeof s.dbg === 'object') for (const k of Object.keys(s.dbg)) if (JSON.stringify(s.dbg[k]) !== JSON.stringify(idle.dbg[k])) (dbgDiff[k] = dbgDiff[k] || new Set()).add(JSON.stringify(s.dbg[k]).slice(0, 120));
    data[u] = { total: samples[samples.length - 1].at, duration: run[0]?.duration, phases, mains, subs, cuts, cutAt, lives: [...new Set(samples.map((s) => s.live).filter(Boolean))], colRun, btnRun: run[0]?.btn, dbgDiff: Object.fromEntries(Object.entries(dbgDiff).map(([k, v]) => [k, [...v].slice(0, 6)])), bar: [...new Set(run.map((s) => JSON.stringify(s.bar)))].slice(0, 8) };
    console.log(W, JSON.stringify(data[u]).slice(0, 2600));
    t.ok(run.length > 5 && ['idle','done'].includes(samples[samples.length - 1].state), `${W} la secuencia corre y termina sola`, { n: run.length, fin: samples[samples.length - 1].state });
    t.ok(Math.abs((run[0]?.duration || 0) - 21.3) < 0.2, `${W} duración declarada 21,3 s`, run[0]?.duration);
    t.ok(phases.length >= 3, `${W} pasa por varias fases`, phases);
    t.ok(mains.length >= 3, `${W} el cartel cambia con las fases`, mains);
    if (u !== 'tailgate') t.ok(!mains.some((m) => /opening the tailgate/i.test(m)), `${W} F-018: el cartel no dice «Opening the tailgate» con un equipo que reemplaza el portón`, mains);
    t.ok(subs.some((s) => /illustrative/i.test(s)), `${W} el cartel aclara que la secuencia es ilustrativa`, subs);
    t.ok(cuts >= 2, `${W} la cámara cambia de plano durante la secuencia (cortes detectados: ${cuts})`, cutAt);
    t.ok(colRun.length === 0, `${W} sin piezas cruzadas durante la secuencia`, colRun.slice(0, 3));
    t.ok(run[0]?.btn.pressed === 'true' && /stop/i.test(run[0]?.btn.label + run[0]?.btn.text), `${W} mientras corre el botón pasa a «Stop» y aria-pressed`, run[0]?.btn);
    t.ok(data[u].lives.length >= 1, `${W} la secuencia se anuncia en la región viva`, data[u].lives);
    const end = await snap();
    t.ok(end.btn.pressed === 'false' && ['idle','done'].includes(end.btn.state), `${W} al terminar: cartel oculto y botón en reposo`, end.btn);
    const back = Math.hypot(...[0, 1, 2].map((i) => end.pose[i] - samples[0].pose[i]));
    t.note(`${W} la cámara vuelve a la vista de partida (distancia al punto inicial, m)`, Math.round(back * 10) / 10);
    fs.writeFileSync(path.join(RES, '51-accion-datos.json'), JSON.stringify(data, null, 1)); t.save();
  }
  // parar a mitad
  await page.goto('about:blank'); await open(page, urlFor({ model: 'TZP-39', rear_unit: 'reloading_auger' })); await settle(page, 500);
  await page.click('#action-btn'); await sleep(8000);
  let s = await snap(); t.ok(s.state !== 'idle', 'a los 8 s sigue corriendo', s.state);
  await page.click('#action-btn'); await sleep(2500); s = await snap();
  t.ok(s.state === 'idle' && s.hudHidden && s.col.length === 0, 'parar a mitad: vuelve a reposo, cartel oculto, sin cruces', { state: s.state, hud: s.hudHidden });
  await page.screenshot({ path: path.join(CAP, 'accion-parada-a-mitad.png') });
  // cambiar de opción a mitad (clic real en otra tarjeta)
  await page.click('.step-btn[data-step="rear_unit"]'); await sleep(300);
  await page.click('#action-btn'); await sleep(7000);
  await page.click('label[for="opt-rear_unit-beet_reloader"]'); await sleep(3500); s = await snap();
  const sel = await page.evaluate(() => ({ ru: window.__kz.selection.rear_unit, total: window.__kz.total, scene: document.documentElement.dataset.scene }));
  data.cambioAMitad = { s: { state: s.state, hud: s.hudHidden, main: s.main }, sel };
  t.ok(sel.ru === 'beet_reloader' && sel.total === 76500 && sel.scene === 'ready', 'cambiar de equipo a mitad: la opción se aplica (€76.500)', sel);
  t.ok(s.col.length === 0, 'cambiar de equipo a mitad: sin cruces', s.col);
  t.note('cambiar de equipo a mitad: estado de la secuencia', data.cambioAMitad.s);
  await page.screenshot({ path: path.join(CAP, 'accion-cambio-a-mitad.png') });
  if (s.state !== 'idle') { await page.keyboard.press('Escape'); await sleep(2000); }
  // Escape
  await page.click('#action-btn'); await sleep(5000); await page.keyboard.press('Escape'); await sleep(2500); s = await snap();
  t.ok(s.state === 'idle' && s.hudHidden, 'Escape detiene la secuencia', s.state);
  // cambiar de modelo a mitad
  await page.click('.step-btn[data-step="model"]'); await sleep(300);
  await page.click('#action-btn'); await sleep(6000);
  await page.click('label[for="opt-model-TZP-22"]'); await sleep(4000); s = await snap();
  const sel2 = await page.evaluate(() => ({ m: window.__kz.selection.model, ru: window.__kz.selection.rear_unit, scene: document.documentElement.dataset.scene }));
  t.ok(sel2.m === 'TZP-22' && sel2.scene === 'ready' && s.col.length === 0, 'cambiar de modelo a mitad: se aplica, escena lista y sin cruces', { sel2, state: s.state });
  if (s.state !== 'idle') { await page.keyboard.press('Escape'); await sleep(2000); }
  await page.click('#toast .toast-x').catch(() => {});
  // abrir un diálogo a mitad
  await page.click('#action-btn'); await sleep(4000); await page.click('#summary-button'); await sleep(4000); s = await snap();
  t.note('abrir Summary con la secuencia corriendo', { state: s.state, hud: s.hudHidden });
  const sumImgs = await page.evaluate(() => [...document.querySelectorAll('#summary-modal .sum-view img')].map((i) => i.naturalWidth));
  t.ok(sumImgs.length === 3 && sumImgs.every((w) => w > 0), 'Summary abierto durante la secuencia: igual arma las tres vistas', sumImgs);
  await page.screenshot({ path: path.join(CAP, 'accion-summary-a-mitad.png') });
  await page.keyboard.press('Escape'); await sleep(500); await page.keyboard.press('Escape'); await sleep(2500);
  // con cotas y sin tractor
  await page.goto('about:blank'); await open(page, urlFor({ model: 'TZP-46', rear_unit: 'reloading_auger' })); await settle(page, 500);
  const tr = await page.evaluate(() => ({ dis: document.querySelector('[data-view=show_vehicle]').getAttribute('aria-disabled'), pressed: document.querySelector('[data-view=show_vehicle]').getAttribute('aria-pressed') }));
  await page.click('[data-view="show_vehicle"]'); await sleep(1500);
  const tr2 = await page.evaluate(() => ({ pressed: document.querySelector('[data-view=show_vehicle]').getAttribute('aria-pressed'), sel: window.__kz.selection.shaft_set, toasts: [...document.querySelectorAll('#toast .toast-item')].map((e) => e.textContent.trim()) }));
  await page.screenshot({ path: path.join(CAP, 'tractor-oculto-sinfin.png') });
  t.note('ocultar el tractor con un equipo a toma de fuerza', { tr, tr2 });
  await page.click('#action-btn'); await sleep(5000); s = await snap();
  await page.screenshot({ path: path.join(CAP, 'accion-sin-tractor.png') });
  t.note('«See it in action» con el tractor oculto', { state: s.state, main: s.main, tractor: await page.evaluate(() => document.querySelector('[data-view=show_vehicle]').getAttribute('aria-pressed')) });
  await page.keyboard.press('Escape'); await sleep(2500);
  // ---- F-020 zoom ----
  await page.goto('about:blank'); await open(page, urlFor({ model: 'TZP-39' })); await settle(page, 500);
  const sb = await page.evaluate(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  const p0 = await page.evaluate(() => window.__kz.pose());
  await page.mouse.move(sb[0], sb[1]);
  for (let i = 0; i < 90; i++) { await page.mouse.wheel(0, 600); await sleep(25); }
  await sleep(1800);
  const pOut = await page.evaluate(() => ({ pose: window.__kz.pose(), frame: window.__kz.frame() }));
  await page.screenshot({ path: path.join(CAP, 'r1-F020-zoom-fuera.png') });
  for (let i = 0; i < 140; i++) { await page.mouse.wheel(0, -600); await sleep(20); }
  await sleep(1800);
  const pIn = await page.evaluate(() => ({ pose: window.__kz.pose(), col: window.__kz.collisions().length }));
  await page.screenshot({ path: path.join(CAP, 'r1-F020-zoom-dentro.png') });
  data.zoom = { d0: dist(p0), dOut: dist(pOut.pose), dIn: dist(pIn.pose), frameOut: pOut.frame };
  const subj = pOut.frame.subject; const subjW = subj ? subj[2] - subj[0] : null;
  t.ok(dist(pOut.pose) <= 96.5 && dist(pOut.pose) <= dist(p0) * 1.7, `F-020: tope de zoom hacia afuera (${dist(pOut.pose).toFixed(1)} m; partida ${dist(p0).toFixed(1)} m)`, data.zoom);
  t.ok(subjW === null || subjW >= 250, `F-020: con el zoom al máximo hacia afuera el conjunto sigue ocupando ≥ 250 px de ancho (${subjW})`, pOut.frame);
  t.ok(dist(pIn.pose) >= 1 && pIn.col === 0, 'zoom hacia adentro con tope y sin cruces', { d: dist(pIn.pose) });
  // ---- F-017 captura PNG ----
  await page.goto('about:blank'); await open(page, urlFor({ model: 'TZP-46' })); await settle(page, 800);
  for (const pass of [1, 2]) {
    const dlp = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
    await page.click('#capture-btn'); const dl = await dlp; await sleep(700);
    const fb = await page.evaluate(() => ({ toasts: [...document.querySelectorAll('#toast .toast-item')].map((e) => e.textContent.trim()), live: document.querySelector('#live').textContent.trim() }));
    t.ok(!!dl, `[p${pass}] F-017: «Save image» descarga un archivo`, dl && dl.suggestedFilename());
    t.ok(/image|saved|download/i.test(JSON.stringify(fb)), `[p${pass}] F-017: confirma la descarga (aviso o región viva)`, fb);
    if (dl) {
      const fp = path.join(CAP, `descarga-p${pass}-${dl.suggestedFilename()}`); await dl.saveAs(fp);
      const b64 = fs.readFileSync(fp).toString('base64');
      const px = await page.evaluate(async (b) => { const im = new Image(); im.src = 'data:image/png;base64,' + b; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let semi = 0, minA = 255, mn = 255, mx = 0; const cols = new Set(); for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 255) semi++; minA = Math.min(minA, d[i + 3]); const l = (d[i] + d[i + 1] + d[i + 2]) / 3; mn = Math.min(mn, l); mx = Math.max(mx, l); if (i % 400 === 0) cols.add((d[i] >> 4) + '-' + (d[i + 1] >> 4) + '-' + (d[i + 2] >> 4)); } return { w: c.width, h: c.height, semi, pct: semi / (d.length / 4) * 100, minA, range: mx - mn, colors: cols.size }; }, b64);
      data[`png_p${pass}`] = { name: dl.suggestedFilename(), size: fs.statSync(fp).size, px };
      t.ok(/^kobzarenko.*TZP-46.*\.png$/i.test(dl.suggestedFilename()), `[p${pass}] F-017: nombre de archivo con marca y modelo`, dl.suggestedFilename());
      t.ok(px.semi === 0, `[p${pass}] F-017: PNG totalmente opaco (sin franja semitransparente)`, px);
      t.ok(px.w >= 900 && px.range > 80 && px.colors > 30, `[p${pass}] PNG con contenido (${px.w}×${px.h})`, px);
    }
    await page.click('#toast .toast-x').catch(() => {});
  }
  // ---- tractor en cuatro tamaños ----
  const hp = {};
  for (const m of CFG.models) {
    await page.evaluate((id) => window.__kz.set({ model: id, rear_unit: 'tailgate', shaft_set: false, tyres: '560_60_r22_5', extensions: false, cover: 'none', suspension: 'leaf', steering_axle: false }), m.id); await settle(page, 600);
    const pl = await page.evaluate(() => { try { return window.__kz.plan(); } catch (e) { return String(e); } });
    const dbg = await page.evaluate(() => { try { return window.__kz.debug(); } catch (e) { return String(e); } });
    hp[m.id] = { hp: m.tractor_hp, plan: JSON.stringify(pl).slice(0, 700), dbg: JSON.stringify(dbg).slice(0, 500), col: await page.evaluate(() => window.__kz.collisions().length) };
    t.ok(hp[m.id].col === 0, `[${m.id}] con tractor: sin cruces`, hp[m.id].col);
    await page.evaluate(() => window.__kz.camera('side')); await sleep(1800);
    await page.screenshot({ path: path.join(CAP, `tractor-${m.id}-side.png`) });
  }
  data.tractor = hp;
  const errs = log.console.filter((c) => c.type === 'error');
  t.ok(errs.length === 0 && log.pageerror.length === 0, 'consola sin errores', { errs: errs.slice(0, 5), pe: log.pageerror.slice(0, 5) });
  t.ok(log.bad.length === 0 && log.third.length === 0, 'red limpia', { bad: log.bad.slice(0, 5) });
} catch (e) { t.ok(false, 'EXCEPCIÓN del script', String(e.stack || e).slice(0, 700)); await page.screenshot({ path: path.join(CAP, 'accion-EXC.png') }).catch(() => {}); }
fs.writeFileSync(path.join(RES, '51-accion-datos.json'), JSON.stringify(data, null, 1));
await browser.close();
t.save();
