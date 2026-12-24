// Ronda 6 · Cierre final. Secciones: p040, f401, f402, alrededor. Sin envíos reales.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally, MODELS, devices } from './r6-lib.mjs';
const only = process.argv[2] || 'all';
const t = new Tally('10-final' + (only === 'all' ? '' : '-' + only)); const data = {};
const save = () => fs.writeFileSync(path.join(RES, t.name + '-datos.json'), JSON.stringify(data, null, 1));
const browser = await launch();
const sec = async (name, fn) => { if (only !== 'all' && !only.split(',').includes(name)) return; console.log('--', name); try { await fn(); } catch (e) { t.ok(false, `${name}: el guion no pudo terminar`, String(e.stack || e).slice(0, 500)); } save(); };
const UA = devices['iPhone 13'].userAgent;
const cel = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
const DESK = { viewport: { width: 1440, height: 900 } };
const A = (page, k) => page.evaluate((k) => { const v = window.__kz.action[k]; return typeof v === 'function' ? v() : v; }, k);
const pose = (page) => page.evaluate(() => window.__kz.pose().map((x) => Math.round(x * 100) / 100));
const pressed = (page) => page.evaluate(() => [...document.querySelectorAll('#cam-pop [data-camera]')].filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.dataset.camera));
const dist = (a, b) => Math.round(Math.hypot(...a.map((x, i) => x - b[i])) * 100) / 100;
const clean = (log, W) => { const pe = log.pageerror.slice(0, 3); const ce = log.console.filter((c) => c.type === 'error').map((c) => c.text.slice(0, 160)).slice(0, 3); t.ok(pe.length === 0 && ce.length === 0, `${W} consola sin errores`, { pe, ce }); };
const waitTime = async (page, s) => { for (let i = 0; i < 150; i++) { if ((await A(page, 'time')) >= s || (await A(page, 'state')) !== 'playing') break; await sleep(200); } };
const waitPhase = async (page, ph) => { for (let i = 0; i < 300; i++) { if ((await A(page, 'phase')) === ph || (await A(page, 'state')) !== 'playing') break; await sleep(150); } };
const waitDone = async (page) => { for (let i = 0; i < 250; i++) { if ((await A(page, 'state')) === 'done') break; await sleep(400); } await sleep(1500); };
const blur = (page) => page.evaluate(() => document.activeElement && document.activeElement.blur());
const DIMBTN = '[data-view="show_dimensions"]';
const dims = (page) => page.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); const ls = [...document.querySelectorAll('.dim-label')].filter((e) => { const c = getComputedStyle(e); return e.getBoundingClientRect().width > 0 && c.opacity !== '0' && c.display !== 'none' && c.visibility !== 'hidden'; }).map((e) => { const b = e.getBoundingClientRect(); return { t: e.innerText.trim(), r: [b.left, b.top, b.right, b.bottom].map(Math.round) }; }); const pairs = []; for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) { const a = ls[i].r, b = ls[j].r; if (a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) pairs.push(ls[i].t + ' / ' + ls[j].t); } const hudc = document.querySelector('#action-hud .ah-chip')?.getBoundingClientRect(); const margin = ls.length ? Math.round(Math.min(...ls.map((l) => Math.min(l.r[0] - st.left, st.right - l.r[2], l.r[1] - st.top, st.bottom - l.r[3])))) : null; let dbg = null; try { dbg = window.__kz.debug().dims; } catch (x) {} return { ls, pairs, margin, onHud: hudc && hudc.width ? ls.filter((l) => l.r[0] < hudc.right && l.r[2] > hudc.left && l.r[1] < hudc.bottom && l.r[3] > hudc.top).map((l) => l.t) : [], pressed: document.querySelector('[data-view="show_dimensions"]').getAttribute('aria-pressed'), dbg }; });
const same = (a, b, tol = 3) => a.ls.length === b.ls.length && a.ls.every((l, i) => l.t === b.ls[i].t && Math.abs(l.r[0] - b.ls[i].r[0]) <= tol && Math.abs(l.r[1] - b.ls[i].r[1]) <= tol);
const cam = async (page, c) => { await page.click('#cam-btn'); await sleep(400); await page.click(`#cam-pop [data-camera="${c}"]`); await sleep(2500); if (await page.locator('#cam-pop').isVisible()) await page.click('#cam-btn'); await sleep(400); };
const shot = (page, name) => page.screenshot({ path: path.join(CAP, name + '.png') });
const stageShot = async (page, name) => { const b = await page.evaluate(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }); await page.screenshot({ path: path.join(CAP, name + '.png'), clip: b }); };

await sec('p040', async () => {
  data.p040 = {}; const TITLES = { front_wall: /front wall/i, floor: /floor/i, rear_unit: /rear unit/i, drawbar: /drawbar/i, running_gear: /running gear/i };
  const pts = (page) => page.evaluate(() => [...document.querySelectorAll('.hotspot')].map((e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { k: e.dataset.hotspot, r: [b.left, b.top, b.right, b.bottom].map(Math.round), cx: Math.round(b.x + b.width / 2), cy: Math.round(b.y + b.height / 2), shown: cs.opacity !== '0' && cs.visibility !== 'hidden' && !e.hidden && b.width > 0 }; }).filter((p) => p.shown));
  const card = (page) => page.evaluate(() => { const c = document.querySelector('#hotspot-card'); if (!c || c.hidden || c.getBoundingClientRect().width === 0) return null; const b = c.getBoundingClientRect(); const st = document.querySelector('#stage').getBoundingClientRect(); return { title: c.querySelector('#hotspot-title')?.innerText.trim(), text: c.innerText.trim().replace(/\s+/g, ' '), r: [b.left, b.top, b.right, b.bottom].map(Math.round), sh: c.scrollHeight, ch: c.clientHeight, inner: [...c.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)).length, inStage: b.left >= st.left && b.right <= st.right && b.top >= st.top && b.bottom <= st.bottom }; });
  const CFGS = [...MODELS.map((m) => [m, 'tailgate']), ['TZP-39', 'beet_reloader'], ['TZP-39', 'reloading_auger'], ['TZP-39', 'beet_clamp']];
  for (const [w, h] of [[360, 740], [390, 844]]) for (const pass of [1, 2]) {
    const name = `${w}x${h}`; const { ctx, page, log } = await newPage(browser, cel(w, h));
    try {
      await open(page, urlFor({ model: 'TZP-22' })); await sleep(1500);
      await page.locator('#more-btn').tap(); await sleep(300); await page.locator('#hotspots-switch').tap(); await sleep(300); if (await page.locator('#more-pop').isVisible()) await page.locator('#more-btn').tap(); await sleep(900);
      for (const [model, u] of CFGS) {
        await page.evaluate(([m, u]) => window.__kz.set({ ...window.__kz.selection, model: m, rear_unit: u }), [model, u]); await sleep(1700);
        const sel = await page.evaluate(() => [window.__kz.selection.model, window.__kz.selection.rear_unit]); const p0 = await pts(page); const res = {}; const W0 = `[P-040 ${name} ${model} ${u} p${pass}]`;
        t.ok(sel[0] === model && sel[1] === u && p0.length === 5, `${W0} configuración puesta y 5 puntos a la vista`, { sel, n: p0.length });
        for (const p of p0) {
          const W = `[P-040 ${name} ${model} ${u} «${p.k}» p${pass}]`;
          await page.touchscreen.tap(p.cx, p.cy); await sleep(650); const c = await card(page); const now = await pts(page);
          if (!c) { t.ok(false, `${W} tocar el punto abre su ficha`, null); continue; }
          const tap = now.filter((q) => q.r[0] < c.r[2] && q.r[2] > c.r[0] && q.r[1] < c.r[3] && q.r[3] > c.r[1]).map((q) => ({ k: q.k, px: q.r[3] - c.r[1] }));
          const gap = Math.min(...now.map((q) => c.r[1] - q.r[3])); res[p.k] = { r: c.r, h: c.r[3] - c.r[1], tap, gap, sh: c.sh, ch: c.ch, text: c.text };
          t.ok(TITLES[p.k].test(c.title || ''), `${W} abre su propia ficha («${c.title}»)`, c.title);
          t.ok(tap.length === 0 && now.length === 5, `${W} la ficha (${c.r[3] - c.r[1]} px) no tapa el área táctil de ningún punto (separación mínima ${gap} px)${tap.length ? ' — tapa: ' + tap.map((x) => `${x.k} ${x.px} px`).join(', ') : ''}`, { card: c.r, tap, n: now.length, pts: now.map((q) => [q.k, q.r]) });
          t.ok(c.sh <= c.ch + 1 && c.inner === 0, `${W} sin desplazamiento interno (${c.sh}/${c.ch})`, c);
          t.ok(c.inStage, `${W} entera dentro del visor`, c.r);
          if (pass === 1 && p.k === 'floor' && (u !== 'tailgate' || ['TZP-22', 'TZP-39', 'TZP-46'].includes(model))) await shot(page, `p040-${name}-${model}-${u}-floor`);
          await page.locator('#hotspot-card .hs-close').tap().catch(() => {}); await sleep(350);
        }
        data.p040[`${name}|${model}|${u}|${pass}`] = res;
      }
      clean(log, `[P-040 ${name} p${pass}]`);
    } catch (e) { t.ok(false, `[P-040 ${name} p${pass}] excepción`, String(e).slice(0, 300)); }
    await ctx.close(); save();
  }
});

await sec('f401', async () => {
  data.f401 = {};
  for (const u of ['beet_reloader', 'reloading_auger']) for (const pass of [1, 2]) {
    const { ctx, page, log } = await newPage(browser, DESK); const W = `[F-401 ${u} p${pass}]`; const r = {};
    const cut = async (how) => { if (how === 'Escape') await page.keyboard.press('Escape'); else await page.click('#action-btn'); await sleep(3500); };
    const start = async () => { await blur(page); await page.click('#action-btn'); await waitTime(page, 3); };
    try {
      await open(page, urlFor({ model: 'TZP-39', rear_unit: u })); await sleep(1500); r.pOff = await pose(page);
      await page.click(DIMBTN); await sleep(2200); r.pOn = await pose(page); r.base = await dims(page); await shot(page, `f401-${u}-reposo-con-cotas-p${pass}`);
      await page.click(DIMBTN); await sleep(1700); const back = await pose(page);
      t.ok(dist(r.pOn, r.pOff) > 1 && dist(back, r.pOff) < 0.05 && r.base.ls.length === 6, `${W} en reposo, Dimensions abre el encuadre (distancia ${dist(r.pOn, r.pOff)}) y al apagarlo vuelve; 6 cotas, margen mínimo al borde ${r.base.margin} px`, { pOff: r.pOff, pOn: r.pOn, back });
      // A) apagado → prender durante → cortar
      for (const how of ['Escape', 'Stop']) {
        await start(); await page.keyboard.press('d'); await sleep(2000); const still = await A(page, 'state'); await cut(how);
        const o = { still, s: await A(page, 'state'), p: await pose(page), d: await dims(page), act: await pressed(page) }; r['A-' + how] = o; await shot(page, `f401-${u}-prendido-durante-${how}-p${pass}`);
        t.ok(still === 'playing' && o.s === 'idle', `${W} prender con D a los 3 s no corta; ${how} corta`, { still, s: o.s });
        t.ok(dist(o.p, r.pOn) < 0.3 && o.act.join() === 'overview', `${W} ${how}: la vista vuelve con el encuadre de reposo con Dimensions prendido (diferencia ${dist(o.p, r.pOn)}; contra la vista sin cotas ${dist(o.p, r.pOff)})`, { p: o.p, pOn: r.pOn, pOff: r.pOff, act: o.act });
        t.ok(o.d.pressed === 'true' && same(o.d, r.base) && o.d.margin >= 8 && o.d.pairs.length === 0, `${W} ${how}: las 6 cotas quedan donde están en reposo y ninguna pegada al borde (margen mínimo ${o.d.margin} px)`, { d: o.d.ls, base: r.base.ls, margin: o.d.margin });
        await page.click(DIMBTN); await sleep(1700); const p = await pose(page); t.ok(dist(p, r.pOff) < 0.05, `${W} ${how}: apagar Dimensions después devuelve la vista de partida sin cotas`, { p, pOff: r.pOff });
      }
      // B) prendido antes → apagar durante → cortar
      for (const how of ['Escape', 'Stop']) {
        await page.click(DIMBTN); await sleep(2200); const pre = await pose(page);
        await start(); await page.keyboard.press('d'); await sleep(2000); const still = await A(page, 'state'); await cut(how);
        const o = { pre, still, s: await A(page, 'state'), p: await pose(page), d: await dims(page), act: await pressed(page) }; r['B-' + how] = o; await shot(page, `f401-${u}-apagado-durante-${how}-p${pass}`);
        t.ok(dist(pre, r.pOn) < 0.05 && still === 'playing' && o.s === 'idle', `${W} inverso: apagar con D durante la secuencia no corta; ${how} corta`, { pre, still, s: o.s });
        t.ok(dist(o.p, r.pOff) < 0.3 && o.act.join() === 'overview' && o.d.pressed === 'false' && o.d.ls.length === 0, `${W} inverso ${how}: la vista vuelve con el encuadre sin cotas (diferencia ${dist(o.p, r.pOff)}) y sin cotas a la vista`, { p: o.p, pOff: r.pOff, pOn: r.pOn, pressed: o.d.pressed, n: o.d.ls.length });
      }
      // C) sin tocar Dimensions: apagado y prendido
      for (const how of ['Escape', 'Stop']) { await start(); await sleep(1500); await cut(how); const o = { s: await A(page, 'state'), p: await pose(page), act: await pressed(page) }; r['C-off-' + how] = o; t.ok(o.s === 'idle' && dist(o.p, r.pOff) <= 0.02 && o.act.join() === 'overview', `${W} sin tocar Dimensions (apagado), ${how} devuelve exactamente la vista de partida (diferencia ${dist(o.p, r.pOff)})`, { p: o.p, pOff: r.pOff }); }
      await page.click(DIMBTN); await sleep(2200);
      for (const how of ['Escape', 'Stop']) { await start(); await sleep(1500); await cut(how); const o = { s: await A(page, 'state'), p: await pose(page), d: await dims(page) }; r['C-on-' + how] = o; t.ok(o.s === 'idle' && dist(o.p, r.pOn) <= 0.02 && same(o.d, r.base), `${W} sin tocar Dimensions (prendido), ${how} devuelve exactamente la vista de partida con cotas (diferencia ${dist(o.p, r.pOn)})`, { p: o.p, pOn: r.pOn, d: o.d.ls }); }
      clean(log, W);
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 400)); }
    data.f401[`${u}|${pass}`] = r; await ctx.close(); save();
  }
});

await sec('f402', async () => {
  data.f402 = {};
  for (const pass of [1, 2]) {
    const { ctx, page, log } = await newPage(browser, DESK); const W = `[F-402 sinfín p${pass}]`; const r = {}; const how = pass === 1 ? 'botón' : 'tecla D';
    const toggle = async () => { if (pass === 1) await page.click(DIMBTN); else await page.keyboard.press('d'); };
    try {
      await open(page, urlFor({ model: 'TZP-39', rear_unit: 'reloading_auger' })); await sleep(1500); r.pOff = await pose(page);
      await page.click(DIMBTN); await sleep(2200); r.pOn = await pose(page); r.base = await dims(page); r.side0 = Math.sign(r.pOn[2]);
      if (pass === 2) { await page.click(DIMBTN); await sleep(1700); }
      await blur(page); await page.click('#action-btn'); await waitTime(page, 3);
      if (pass === 2) { await toggle(); await sleep(1500); }
      r.e1 = { s: await A(page, 'state'), ph: await A(page, 'phase'), p: await pose(page), d: await dims(page) }; await shot(page, `f402-etapa1-p${pass}`);
      t.ok(r.e1.s === 'playing' && r.e1.d.pressed === 'true', `${W} con Dimensions prendido (${pass === 1 ? 'antes de arrancar' : 'con la tecla D a los 3 s'}) la secuencia sigue en marcha y el botón queda marcado`, { s: r.e1.s, pressed: r.e1.d.pressed });
      await waitPhase(page, 'stage2'); await sleep(1800);
      r.e2 = { s: await A(page, 'state'), ph: await A(page, 'phase'), p: await pose(page), d: await dims(page) }; await shot(page, `f402-etapa2-p${pass}`);
      t.ok(r.e2.s === 'playing' && r.e2.ph === 'stage2' && Math.sign(r.e2.p[2]) === r.side0, `${W} etapa 2: la cámara de la secuencia está del costado del camión`, { ph: r.e2.ph, p: r.e2.p });
      t.ok(r.e2.d.ls.length === 0 && r.e2.d.pressed === 'true', `${W} etapa 2: ninguna etiqueta de cota a la vista y el botón Dimensions sigue marcado`, { ls: r.e2.d.ls, dbg: r.e2.d.dbg });
      await toggle(); await sleep(1300); const off = { s: await A(page, 'state'), pr: (await dims(page)).pressed }; await toggle(); await sleep(1300); const on = { s: await A(page, 'state'), d: await dims(page) }; r.tog = { off, on: { s: on.s, pr: on.d.pressed, n: on.d.ls.length } };
      t.ok(off.s === 'playing' && off.pr === 'false' && on.s === 'playing' && on.d.pressed === 'true' && on.d.ls.length === 0, `${W} apagar y prender Dimensions con ${how} en la etapa 2 no corta la secuencia`, r.tog);
      await waitDone(page); r.fin = { s: await A(page, 'state'), p: await pose(page), d: await dims(page), act: await pressed(page) }; await shot(page, `f402-llegada-p${pass}`);
      t.ok(r.fin.s === 'done' && Math.sign(r.fin.p[2]) === -r.side0 && r.fin.act.length === 0, `${W} toma de llegada: cámara del costado libre`, { p: r.fin.p, act: r.fin.act });
      t.ok(r.fin.d.ls.length === 6 && r.fin.d.ls.map((l) => l.t).sort().join() === r.base.ls.map((l) => l.t).sort().join() && r.fin.d.margin >= 0 && r.fin.d.pairs.length === 0 && r.fin.d.onHud.length === 0, `${W} toma de llegada: se ven las 6 cotas, dentro del visor (margen mínimo ${r.fin.d.margin} px), sin encimarse entre sí ni con la leyenda`, r.fin.d);
      await cam(page, 'top'); r.top = { s: await A(page, 'state'), p: await pose(page), d: await dims(page), act: await pressed(page) }; await stageShot(page, `f402-top-terminada-con-p${pass}`);
      await page.keyboard.press('d'); await sleep(1000); await stageShot(page, `f402-top-terminada-sin-p${pass}`); const mid = await A(page, 'state'); await page.keyboard.press('d'); await sleep(1000); await stageShot(page, `f402-top-terminada-con2-p${pass}`);
      t.ok(r.top.s === 'done' && mid === 'done' && r.top.act.join() === 'top', `${W} elegir Top con la secuencia terminada y pulsar D no la cierra`, { s: r.top.s, mid, act: r.top.act });
      t.ok(r.top.d.ls.length === 0 && r.top.d.pressed === 'true', `${W} Top con la secuencia terminada: ninguna etiqueta de cota a la vista`, { ls: r.top.d.ls, dbg: r.top.d.dbg });
      await page.keyboard.press('Escape'); await sleep(3500); r.cut = { s: await A(page, 'state'), p: await pose(page), d: await dims(page), act: await pressed(page) }; await shot(page, `f402-tras-cortar-p${pass}`);
      t.ok(r.cut.s === 'idle' && r.cut.d.pressed === 'true' && r.cut.d.ls.length === 6, `${W} Escape corta y las 6 cotas vuelven (cámara ${r.cut.act.join() || 'libre'})`, { s: r.cut.s, n: r.cut.d.ls.length, act: r.cut.act, p: r.cut.p });
      for (const c of ['overview', 'top', 'rear', 'side']) { await cam(page, c); const d = await dims(page); const p = await pose(page); r['rest-' + c] = { d, p }; await shot(page, `f402-reposo-${c}-p${pass}`); t.ok(d.ls.length >= 3 && d.pressed === 'true', `${W} tras cortar, en la cámara ${c} se ven cotas (${d.ls.length} etiquetas)`, d.ls.map((l) => l.t)); if (c === 'overview') t.ok(dist(p, r.pOn) < 0.3 && same(d, r.base), `${W} tras cortar, Overview queda con el encuadre y las cotas de reposo (diferencia ${dist(p, r.pOn)})`, { p, pOn: r.pOn, d: d.ls, base: r.base.ls }); }
      clean(log, W);
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 400)); }
    data.f402[`p${pass}`] = r; await ctx.close(); save();
  }
});

await sec('alrededor', async () => {
  data.alrededor = {};
  // a) Escape y «Play again» con sinfín: pasada 1 sin cotas, pasada 2 con cotas prendidas
  for (const pass of [1, 2]) {
    const { ctx, page, log } = await newPage(browser, DESK); const W = `[sinfín ${pass === 1 ? 'sin cotas' : 'con cotas'}]`; const r = {};
    try {
      await open(page, urlFor({ model: 'TZP-39', rear_unit: 'reloading_auger' })); await sleep(1500);
      if (pass === 2) { await page.click(DIMBTN); await sleep(2200); }
      r.p0 = await pose(page); r.base = await dims(page); const btn = () => page.evaluate(() => document.querySelector('#action-btn').innerText.trim()); const hud = () => page.evaluate(() => !document.querySelector('#action-hud').hidden);
      await blur(page); await page.click('#action-btn'); await waitTime(page, 3); await waitDone(page); const d1 = { s: await A(page, 'state'), b: await btn(), p: await pose(page) };
      t.ok(d1.s === 'done' && /again/i.test(d1.b) && Math.sign(d1.p[2]) === -Math.sign(r.p0[2]), `${W} la secuencia termina en la toma de llegada y el botón dice «Play again»`, d1);
      await page.click('#action-btn'); await sleep(2500); const ag = { s: await A(page, 'state'), t: await A(page, 'time'), p: await pose(page) }; r.again = ag;
      t.ok(ag.s === 'playing' && ag.t < 9 && Math.sign(ag.p[2]) === Math.sign(r.p0[2]), `${W} «Play again» arranca desde el principio, del costado de partida (t=${Math.round(ag.t * 10) / 10} s)`, ag);
      await waitTime(page, 5); await page.keyboard.press('Escape'); await sleep(3500); const e1 = { s: await A(page, 'state'), p: await pose(page), act: await pressed(page), d: await dims(page) }; r.escPlay = e1;
      t.ok(e1.s === 'idle' && dist(e1.p, r.p0) <= 0.02 && e1.act.join() === 'overview' && same(e1.d, r.base), `${W} Escape en marcha corta y devuelve exactamente la vista de partida (diferencia ${dist(e1.p, r.p0)})`, { p: e1.p, p0: r.p0 });
      await blur(page); await page.click('#action-btn'); await waitTime(page, 3); await waitDone(page); const d2 = await A(page, 'state'); await page.keyboard.press('Escape'); await sleep(3500);
      const e2 = { d2, s: await A(page, 'state'), p: await pose(page), act: await pressed(page), d: await dims(page), b: await btn(), hud: await hud() }; r.escDone = e2; await shot(page, `alrededor-sinfin-escape-terminada-p${pass}`);
      t.ok(d2 === 'done' && e2.s === 'idle' && !e2.hud && /action/i.test(e2.b) && dist(e2.p, r.p0) <= 0.02 && e2.act.join() === 'overview' && same(e2.d, r.base), `${W} Escape con la secuencia terminada cierra el final y devuelve exactamente la vista de partida (diferencia ${dist(e2.p, r.p0)}${pass === 2 ? ', 6 cotas en su lugar' : ''})`, { p: e2.p, p0: r.p0, n: e2.d.ls.length });
      clean(log, W);
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 400)); }
    data.alrededor[`sinfin|${pass}`] = r; await ctx.close(); save();
  }
  // b) cambio de opción durante la secuencia con Dimensions prendido
  for (const [u, target] of [['reloading_auger', 'TZP-46'], ['beet_reloader', 'TZP-27']]) for (const variant of ['antes', 'durante']) {
    const { ctx, page, log } = await newPage(browser, DESK); const W = `[cambio de opción ${u} → ${target}, cotas prendidas ${variant}]`; const r = {};
    try {
      // referencia: el modelo de destino en reposo con cotas
      await open(page, urlFor({ model: target, rear_unit: u })); await sleep(1500); r.refOff = await pose(page); await page.click(DIMBTN); await sleep(2200); r.ref = { p: await pose(page), d: await dims(page) }; await page.click(DIMBTN); await sleep(1200);
      await page.evaluate(() => window.__kz.set({ ...window.__kz.selection, model: 'TZP-39' })); await sleep(2200); r.sel0 = await page.evaluate(() => [window.__kz.selection.model, window.__kz.selection.rear_unit]);
      if (variant === 'antes') { await page.click(DIMBTN); await sleep(2200); }
      await blur(page); await page.click('#action-btn'); await waitTime(page, 3);
      if (variant === 'durante') { await page.keyboard.press('d'); await sleep(1500); }
      const still = await A(page, 'state'); const tC = Date.now();
      await page.getByText(`ATLANT ${target}`, { exact: true }).first().click(); r.clickMs = Date.now() - tC; await sleep(4000);
      const o = { still, s: await A(page, 'state'), sel: await page.evaluate(() => [window.__kz.selection.model, window.__kz.selection.rear_unit]), p: await pose(page), d: await dims(page), act: await pressed(page), live: await page.evaluate(() => [...document.querySelectorAll('[aria-live]')].map((e) => e.textContent.trim()).filter(Boolean).join(' | ').slice(0, 160)), hud: await page.evaluate(() => !document.querySelector('#action-hud').hidden) }; r.o = o; await shot(page, `alrededor-cambio-${u}-${variant}`);
      t.ok(r.sel0.join() === `TZP-39,${u}` && still === 'playing' && o.s === 'idle' && !o.hud && o.sel.join() === `${target},${u}`, `${W} un clic real en la tarjeta del modelo corta la secuencia y cambia el modelo`, { sel0: r.sel0, still, s: o.s, sel: o.sel, live: o.live, clickMs: r.clickMs });
      t.ok(dist(o.p, r.ref.p) < 0.3 && o.act.join() === 'overview', `${W} la vista queda con el encuadre de reposo con cotas del modelo nuevo (diferencia ${dist(o.p, r.ref.p)}; contra el encuadre sin cotas ${dist(o.p, r.refOff)})`, { p: o.p, ref: r.ref.p, refOff: r.refOff, act: o.act });
      t.ok(o.d.pressed === 'true' && same(o.d, r.ref.d) && o.d.margin >= 8, `${W} las cotas del modelo nuevo quedan en su lugar y ninguna pegada al borde (margen mínimo ${o.d.margin} px)`, { d: o.d.ls, ref: r.ref.d.ls });
      clean(log, W);
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 400)); }
    data.alrededor[`cambio|${u}|${variant}`] = r; await ctx.close(); save();
  }
});

save(); t.save(); await browser.close();
