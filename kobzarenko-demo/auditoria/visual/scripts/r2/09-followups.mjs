// Ronda 2 — repeticiones y primeros planos de lo dudoso (segunda pasada de cada hallazgo).
import { launch, open, set, look, shot, sleep, hideUI, showUI, log, sheet, OUT } from './lib.mjs';
import { DEF } from './common.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const parts = process.argv[2] ? process.argv[2].split(',') : ['A', 'B', 'C', 'D', 'F', 'G', 'J', 'E', 'I'];
const D = '09-followups';
const r2 = (a) => a.map((p) => p.map((v) => +v.toFixed(2)));
const b = await launch();
const sec = async (name, fn) => { if (!parts.includes(name)) return; try { await fn(); console.log('done', name); } catch (e) { console.log('FAIL', name, e.message.slice(0, 300)); } };
try {
  const { page, logs } = await open(b);
  const plan = () => page.evaluate(() => window.__kz.plan());
  const veh = (T) => page.evaluate((T) => window.__kz.view({ show_vehicle: T }), T);
  const seek = async (t) => { await page.evaluate((t) => window.__kz.action.seek(t), t); await sleep(900); };
  const stop = () => page.evaluate(() => window.__kz.action.stop());
  const cap = async (name, p, t, extra = {}) => {
    [p, t] = r2([p, t]);
    await look(page, p, t, 900);
    const pose = await page.evaluate(() => window.__kz.pose && window.__kz.pose());
    const f = await shot(page, `${D}/${name}.jpg`, { clip: CLIP });
    log(`${D}/log.jsonl`, { name, look: [p, t], pose, ...extra });
    return f;
  };

  // A. Esparcidor: cajas de mando contra el paragolpes y las luces.
  await sec('A', async () => {
    await hideUI(page); await veh(false);
    const f = [];
    for (const [m, u] of [['TZP-27', 'manure_spreader'], ['TZP-39', 'manure_spreader'], ['TZP-27', 'manure_spreader_discs'], ['TZP-46', 'manure_spreader']]) {
      await set(page, { model: m, ...DEF, rear_unit: u }, 2200);
      const pl = await plan(); const rx = pl.rear[0], bx = pl.body[0];
      const id = `A-${m}-${u}`;
      f.push(await cap(`${id}__ladoBajo`, [rx + 0.6, 0.7, -4.2], [rx + 0.6, 0.8, 0]));
      f.push(await cap(`${id}__atrasBajo`, [rx - 5, 1.0, -0.3], [rx, 0.9, 0]));
      f.push(await cap(`${id}__q3izq`, [rx - 3.6, 1.5, -3.4], [rx + 0.3, 0.9, 0]));
      f.push(await cap(`${id}__q3der`, [rx - 3.6, 1.5, 3.4], [rx + 0.3, 0.9, 0]));
    }
    sheet(f, `${D}/_sheet-A-esparcidor-mandos.jpg`, { tile: '4x', geom: '486x400+3+3' });
  });

  // B. Franja esparcida al final: vista cenital para medir ancho y largo contra el ancho del remolque.
  await sec('B', async () => {
    await hideUI(page); await veh(true);
    const f = [];
    for (const [m, u] of [['TZP-39', 'manure_spreader'], ['TZP-39', 'manure_spreader_discs'], ['TZP-22', 'manure_spreader'], ['TZP-35', 'manure_spreader_discs']]) {
      await stop(); await set(page, { model: m, ...DEF, rear_unit: u }, 2200);
      const pl = await plan(); const rx = pl.rear[0];
      const id = `B-${m}-${u}`;
      for (const t of [12, 21.3]) {
        await seek(t);
        f.push(await cap(`${id}__cenital-t${t}`, [rx - 12, 44, 0.1], [rx - 12, 0, 0], { plan: t === 21.3 ? await plan() : undefined }));
        f.push(await cap(`${id}__atras-t${t}`, [rx - 34, 9, 0], [rx - 8, 0, 0]));
      }
    }
    await stop();
    sheet(f, `${D}/_sheet-B-franja.jpg`, { tile: '4x', geom: '486x400+3+3' });
  });

  // C. Terrones al principio de la descarga.
  await sec('C', async () => {
    await hideUI(page); await veh(false);
    const f = [];
    for (const [m, u] of [['TZP-39', 'manure_spreader'], ['TZP-27', 'manure_spreader'], ['TZP-39', 'manure_spreader_discs']]) {
      await stop(); await set(page, { model: m, ...DEF, rear_unit: u }, 2200);
      const pl = await plan(); const rx = pl.rear[0];
      const id = `C-${m}-${u}`;
      for (const t of [4.5, 9]) {
        await seek(t);
        f.push(await cap(`${id}__cerca-t${t}`, [rx - 4.5, 2.4, -5], [rx - 1, 1.2, 0]));
        f.push(await cap(`${id}__arriba-t${t}`, [rx - 1, 14, -0.2], [rx - 1, 0, 0]));
      }
    }
    await stop();
    sheet(f, `${D}/_sheet-C-terrones.jpg`, { tile: '4x', geom: '486x400+3+3' });
  });

  // D. Pila contra la cinta al final (clamp) y contra el portón.
  await sec('D', async () => {
    await hideUI(page); await veh(false);
    const f = [];
    for (const [m, u] of [['TZP-46', 'beet_clamp'], ['TZP-27', 'beet_clamp'], ['TZP-46', 'tailgate'], ['TZP-22', 'tailgate']]) {
      await stop(); await set(page, { model: m, ...DEF, rear_unit: u }, 2200);
      const pl = await plan(); const rx = pl.rear[0], bx = pl.body[0];
      const id = `D-${m}-${u}`;
      await seek(21.3);
      f.push(await cap(`${id}__lado`, [bx - 3, 1.2, -9], [bx - 3, 1.2, 0], { plan: await plan() }));
      f.push(await cap(`${id}__q3`, [bx - 7, 3, -7], [bx - 2, 1, 0]));
      await seek(13.5);
      f.push(await cap(`${id}__lado-t13.5`, [bx - 3, 1.2, -9], [bx - 3, 1.2, 0]));
      f.push(await cap(`${id}__cerca-t13.5`, [bx - 4, 2.5, -4.5], [bx - 0.5, 1.6, 0]));
    }
    await stop();
    sheet(f, `${D}/_sheet-D-pila.jpg`, { tile: '4x', geom: '486x400+3+3' });
  });

  // F/G. Eje direccional y suspensión en TZP-39: diferencia de píxeles con y sin.
  const diffPair = async (id, cfgA, cfgB, T, views) => {
    await hideUI(page); await veh(T);
    const out = [];
    for (const [k, p, t] of views) {
      const fa = `${OUT}/${D}/${id}__${k}__a.png`, fb = `${OUT}/${D}/${id}__${k}__b.png`, fd = `${OUT}/${D}/${id}__${k}__diff.png`;
      await set(page, cfgA, 1800); await look(page, p, t, 900); await page.screenshot({ path: fa, clip: CLIP });
      await set(page, cfgB, 1800); await look(page, p, t, 900); await page.screenshot({ path: fb, clip: CLIP });
      let ae = 0;
      try { execFileSync('compare', ['-metric', 'AE', '-fuzz', '8%', fa, fb, fd], { stdio: 'pipe' }); } catch (e) { ae = parseFloat(String(e.stderr)); }
      out.push({ k, ae }); log(`${D}/log.jsonl`, { name: `${id}__${k}`, ae, look: [p, t] });
      console.log(id, k, ae);
    }
    return out;
  };
  await sec('F', async () => {
    const base = { model: 'TZP-39', ...DEF };
    await set(page, base, 2000); const pl = await plan();
    const ax = pl.axles, a0 = ax[0], aN = ax[ax.length - 1], am = (a0 + aN) / 2, hx = pl.eye[0];
    const views = [
      ['ejesLado', [am, 1.0, -6], [am, 0.8, 0]], ['ejesAbajo', [a0 + 3.5, 0.5, -3.2], [am, 0.7, 0]], ['ejesAtras', [aN - 5, 0.6, -0.4], [am, 0.7, 0]],
      ['ejesArriba', [am, 9, -4], [am, 0.6, 0]], ['lanzaLado', [hx - 0.5, 1.6, -4.5], [hx - 1.5, 0.9, 0]], ['lanzaArriba', [hx - 1.5, 6, -0.6], [hx - 1.5, 0.5, 0]],
      ['lanzaDer', [hx - 0.5, 1.6, 4.5], [hx - 1.5, 0.9, 0]], ['general', [am + 9, 4, -12], [am + 2, 1.5, 0]],
    ];
    await diffPair('F-steer-39', { ...base, steering_axle: false }, { ...base, steering_axle: true }, false, views);
    await diffPair('F-steer-39-T', { ...base, steering_axle: false }, { ...base, steering_axle: true }, true, views.slice(4));
    // control: mismo par sin cambiar nada (ruido de fondo)
    await diffPair('F-control-39', { ...base, steering_axle: false }, { ...base, steering_axle: false }, false, views.slice(0, 2));
    // comparación: un modelo donde el eje direccional es propio del eje (TZP-35)
    const b35 = { model: 'TZP-35', ...DEF };
    await set(page, b35, 2000); const p35 = await plan(); const m35 = (p35.axles[0] + p35.axles[p35.axles.length - 1]) / 2;
    await diffPair('F-steer-35', { ...b35, steering_axle: false }, { ...b35, steering_axle: true }, false, [['ejesLado', [m35, 1.0, -6], [m35, 0.8, 0]], ['ejesArriba', [m35, 9, -4], [m35, 0.6, 0]]]);
  });
  await sec('G', async () => {
    const base = { model: 'TZP-39', ...DEF };
    await set(page, base, 2000); const pl = await plan();
    const ax = pl.axles, a0 = ax[0], aN = ax[ax.length - 1], am = (a0 + aN) / 2;
    const views = [
      ['ejesLado', [am, 1.0, -6], [am, 0.8, 0]], ['ejesAbajo', [a0 + 3.5, 0.5, -3.2], [am, 0.7, 0]], ['ejesQ', [am + 4, 1.4, -5], [am, 0.8, 0]],
      ['general', [am + 9, 4, -12], [am + 2, 1.5, 0]], ['persona', [am + 4, 1.7, -11], [am, 1.7, 0]],
    ];
    await diffPair('G-susp-39', { ...base, suspension: 'leaf' }, { ...base, suspension: 'hydraulic' }, false, views);
  });

  // H. Pie de apoyo de la lanza con el tractor enganchado.
  await sec('H', async () => {
    await hideUI(page);
    const f = [];
    for (const m of ['TZP-22', 'TZP-39', 'TZP-46']) {
      await set(page, { model: m, ...DEF }, 2000);
      const pl = await plan(); const hx = pl.eye[0];
      for (const T of [false, true]) {
        await veh(T); await sleep(1200);
        f.push(await cap(`H-${m}-${T ? 'con' : 'sin'}-tractor__lanzaIzq`, [hx - 0.2, 1.1, -3.6], [hx - 1.2, 0.7, 0]));
        f.push(await cap(`H-${m}-${T ? 'con' : 'sin'}-tractor__lanzaDer`, [hx - 0.2, 1.1, 3.6], [hx - 1.2, 0.7, 0]));
      }
    }
    sheet(f, `${D}/_sheet-H-pie-lanza.jpg`, { tile: '4x', geom: '486x400+3+3' });
  });

  // K. Texto del flanco de la cubierta según la opción de neumáticos (TZP-39).
  await sec('K', async () => {
    await hideUI(page); await veh(false);
    const f = [];
    const tyres = await page.evaluate(() => [...document.querySelectorAll('[data-option="tyres"] [data-value], [data-field="tyres"] [data-value]')].map((e) => e.dataset.value));
    log(`${D}/log.jsonl`, { name: 'K-tyres-dom', tyres });
    for (const [m, ts] of [['TZP-39', ['560_60_r22_5', '650_50_r22_5', '650_55_r26_5']], ['TZP-35', ['710_50_r26_5', '850_40_r26_5']], ['TZP-22', ['560_60_r22_5', '850_40_r26_5']]]) {
      for (const t of ts) {
        await set(page, { model: m, ...DEF, tyres: t }, 1800);
        const sel = await page.evaluate(() => window.__kz.selection);
        if (sel.tyres !== t) { log(`${D}/log.jsonl`, { name: `K-${m}-${t}`, rejected: sel.tyres }); continue; }
        const pl = await plan(); const a0 = pl.axles[0];
        f.push(await cap(`K-${m}-${t}__flanco`, [a0 + 0.1, 0.75, -2.6], [a0, 0.7, -1.2], { tyre: pl.tyre }));
      }
    }
    if (f.length) sheet(f, `${D}/_sheet-K-flancos.jpg`, { tile: '4x', geom: '486x400+3+3' });
  });


  // J. Cotas con equipos que sobresalen: textos de las etiquetas (segunda pasada de alturas/largos estimados).
  await sec('J', async () => {
    await showUI(page); await veh(true); await stop();
    const f = [];
    for (const [id, cfg] of [['39-clamp', { model: 'TZP-39', ...DEF, rear_unit: 'beet_clamp' }], ['35-clamp', { model: 'TZP-35', ...DEF, rear_unit: 'beet_clamp' }], ['27-reloader', { model: 'TZP-27', ...DEF, rear_unit: 'beet_reloader' }], ['39-auger', { model: 'TZP-39', ...DEF, rear_unit: 'reloading_auger' }], ['39-spreader', { model: 'TZP-39', ...DEF, rear_unit: 'manure_spreader' }], ['22-850', { model: 'TZP-22', ...DEF, tyres: '850_40_r26_5' }]]) {
      await set(page, cfg, 2200);
      await page.evaluate(() => window.__kz.view({ show_dimensions: true })); await sleep(600);
      await page.evaluate(() => window.__kz.camera('side')); await sleep(2200);
      const labels = await page.evaluate(() => [...document.querySelectorAll('.dim-label')].map((e) => e.innerText.trim()));
      const pl = await plan();
      log(`${D}/log.jsonl`, { name: `J-${id}`, labels, rear: pl.rear, dims: pl.dims, body: pl.body });
      console.log('J', id, labels.join(' | '), 'rearTop', pl.rear[1]);
      f.push(await shot(page, `${D}/J-cotas-${id}.jpg`));
    }
    await page.evaluate(() => window.__kz.view({ show_dimensions: false }));
    sheet(f, `${D}/_sheet-J-cotas.jpg`, { tile: '3x', geom: '720x450+3+3' });
  });

  // E. Resumen: las tres vistas del modal (clic real).
  await sec('E', async () => {
    await showUI(page); await veh(true);
    const f = [];
    for (const [id, cfg] of [['39-def', { model: 'TZP-39', ...DEF }], ['27-auger', { model: 'TZP-27', ...DEF, rear_unit: 'reloading_auger' }], ['46-clamp', { model: 'TZP-46', ...DEF, rear_unit: 'beet_clamp', extensions: true, cover: 'platform' }]]) {
      await stop(); await set(page, cfg, 2200);
      await page.evaluate(() => window.__kz.camera('overview')); await sleep(1500);
      await page.locator('#summary-button').click(); await sleep(6000);
      f.push(await shot(page, `${D}/E-resumen-${id}.jpg`));
      const info = await page.evaluate(() => [...document.querySelectorAll('.sum-view img, dialog img, [role=dialog] img')].map((i) => ({ w: i.naturalWidth, h: i.naturalHeight, cw: i.clientWidth, ch: i.clientHeight, alt: i.alt })));
      log(`${D}/log.jsonl`, { name: `E-${id}`, imgs: info });
      const n = await page.evaluate(() => { const im = [...document.querySelectorAll('.sum-view img')]; return im.map((i) => i.src.slice(0, 30)); });
      const srcs = await page.evaluate(() => [...document.querySelectorAll('.sum-view img')].map((i) => i.src));
      let k = 0; for (const s of srcs) { if (s.startsWith('data:image')) { const buf = Buffer.from(s.split(',')[1], 'base64'); const fn = `${OUT}/${D}/E-vista-${id}-${k}.${s.includes('png') ? 'png' : 'jpg'}`; fs.writeFileSync(fn, buf); f.push(fn); } k++; }
      await page.keyboard.press('Escape'); await sleep(800);
      const still = await page.evaluate(() => !!document.querySelector('dialog[open], [role=dialog]:not([hidden])'));
      if (still) { const c = page.locator('dialog[open] button[aria-label*="lose" i], [role=dialog] button[aria-label*="lose" i]').first(); if (await c.count()) await c.click(); await sleep(600); }
    }
    sheet(f, `${D}/_sheet-E-resumen.jpg`, { tile: '4x', geom: '486x400+3+3' });
  });

  // I. Qué queda después de la secuencia y al cortar con Stop (clic real).
  await sec('I', async () => {
    await showUI(page); await veh(true);
    const f = [];
    await stop(); await set(page, { model: 'TZP-39', ...DEF, rear_unit: 'reloading_auger' }, 2200);
    await page.evaluate(() => window.__kz.camera('overview')); await sleep(1500);
    await page.locator('#action-btn').click();
    const t0 = Date.now();
    while (Date.now() - t0 < 90000) { const t = await page.evaluate(() => window.__kz.action.time); if (t >= 9) break; await sleep(400); }
    f.push(await shot(page, `${D}/I-1-en-marcha.jpg`));
    await page.locator('#action-btn').click(); await sleep(2500);   // Stop real
    const st = await page.evaluate(() => ({ state: window.__kz.action.state, time: window.__kz.action.time, btn: document.querySelector('#action-btn')?.innerText, hud: document.querySelector('#action-hud')?.innerText }));
    log(`${D}/log.jsonl`, { name: 'I-stop', st });
    f.push(await shot(page, `${D}/I-2-despues-de-stop.jpg`));
    // secuencia entera y después cambiar una opción con clic real
    await page.locator('#action-btn').click();
    const t1 = Date.now();
    while (Date.now() - t1 < 150000) { const s = await page.evaluate(() => window.__kz.action.state); if (s !== 'playing' && s !== 'running' && Date.now() - t1 > 5000) { const t = await page.evaluate(() => window.__kz.action.time); if (t === 0 || t >= 21) break; } await sleep(500); }
    await sleep(3000);
    f.push(await shot(page, `${D}/I-3-fin.jpg`));
    await page.locator('[data-camera]').count();
    await page.locator('#cam-btn').click(); await sleep(500); await page.locator('[data-camera="side"]').click(); await sleep(2500);
    f.push(await shot(page, `${D}/I-4-fin-camara-lateral.jpg`));
    const st2 = await page.evaluate(() => ({ state: window.__kz.action.state, time: window.__kz.action.time, btn: document.querySelector('#action-btn')?.innerText, hud: document.querySelector('#action-hud')?.innerText, coll: window.__kz.collisions() }));
    log(`${D}/log.jsonl`, { name: 'I-fin', st2 });
    await set(page, { rear_unit: 'tailgate' }, 2500);
    f.push(await shot(page, `${D}/I-5-cambio-a-porton.jpg`));
    const st3 = await page.evaluate(() => ({ state: window.__kz.action.state, time: window.__kz.action.time, btn: document.querySelector('#action-btn')?.innerText, hud: document.querySelector('#action-hud')?.innerText }));
    log(`${D}/log.jsonl`, { name: 'I-cambio', st3 });
    sheet(f, `${D}/_sheet-I-fin-y-stop.jpg`, { tile: '3x', geom: '720x450+3+3' });
  });
  log(`${D}/log.jsonl`, { name: 'console', logs });
} finally { await b.close(); }
console.log('FIN9');
