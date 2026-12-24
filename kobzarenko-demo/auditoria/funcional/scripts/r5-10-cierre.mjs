// Ronda 5 · Cierre. Secciones: leyenda (F-301), escape, sinfin, p040, ayuda, cotas. Sin envíos reales.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally, devices } from './r5-lib.mjs';
const only = process.argv[2] || 'all';
const t = new Tally('10-cierre' + (only === 'all' ? '' : '-' + only)); const data = {};
const save = () => fs.writeFileSync(path.join(RES, t.name + '-datos.json'), JSON.stringify(data, null, 1));
const browser = await launch();
const sec = async (name, fn) => { if (only !== 'all' && !only.split(',').includes(name)) return; console.log('--', name); try { await fn(); } catch (e) { t.ok(false, `${name}: el guion no pudo terminar`, String(e.stack || e).slice(0, 500)); } save(); };
const UA = devices['iPhone 13'].userAgent;
const cel = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
const A = (page, k) => page.evaluate((k) => { const v = window.__kz.action[k]; return typeof v === 'function' ? v() : v; }, k);
const pose = (page) => page.evaluate(() => window.__kz.pose().map((x) => Math.round(x * 100) / 100));
const pressed = (page) => page.evaluate(() => [...document.querySelectorAll('#cam-pop [data-camera]')].filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.dataset.camera));
const dist = (a, b) => Math.round(Math.hypot(...a.map((x, i) => x - b[i])) * 100) / 100;
const setSel = (page, o) => page.evaluate((o) => window.__kz.set({ ...window.__kz.selection, ...o }), o);
const errs = (log) => ({ pe: log.pageerror.slice(0, 3), ce: log.console.filter((c) => c.type === 'error').map((c) => c.text.slice(0, 160)).slice(0, 3) });
const clean = (log, W) => { const e = errs(log); t.ok(e.pe.length === 0 && e.ce.length === 0, `${W} consola sin errores`, e); };
const waitTime = async (page, s) => { for (let i = 0; i < 120; i++) { if ((await A(page, 'time')) >= s || (await A(page, 'state')) !== 'playing') break; await sleep(200); } };
const waitDone = async (page) => { for (let i = 0; i < 200; i++) { if ((await A(page, 'state')) === 'done') break; await sleep(400); } await sleep(1500); };
const hud = (page) => page.evaluate(() => {
  const st = document.querySelector('#stage').getBoundingClientRect(); const c = document.querySelector('#action-hud .ah-chip'); const cb = c.getBoundingClientRect(); const R = (b) => [b.left, b.top, b.right, b.bottom].map((x) => Math.round(x * 10) / 10);
  const parts = ['.ah-main', '.ah-facts', '.ah-sub', '.ah-bar'].map((s) => { const e = c.querySelector(s); if (!e || e.hidden || getComputedStyle(e).display === 'none') return { s, hidden: true }; const rg = document.createRange(); rg.selectNodeContents(e); const rs = [...rg.getClientRects()].filter((r) => r.width > 0); const kids = s === '.ah-bar' ? [...e.children].map((k) => k.getBoundingClientRect()) : rs; const box = kids.length ? { left: Math.min(...kids.map((r) => r.left)), top: Math.min(...kids.map((r) => r.top)), right: Math.max(...kids.map((r) => r.right)), bottom: Math.max(...kids.map((r) => r.bottom)) } : e.getBoundingClientRect(); return { s, text: e.innerText.trim(), r: R(box), lines: new Set(rs.map((r) => Math.round(r.top))).size, clipW: e.scrollWidth - e.clientWidth, clipH: e.scrollHeight - e.clientHeight }; });
  const btn = document.querySelector('#action-btn').getBoundingClientRect(); const hit = (a, r) => a.left < r.right - 1 && a.right > r.left + 1 && a.top < r.bottom - 1 && a.bottom > r.top + 1;
  return { vis: !document.querySelector('#action-hud').hidden && cb.width > 0, chip: R(cb), stage: R(st), parts, onBtn: hit(cb, btn), chipClip: [c.scrollWidth - c.clientWidth, c.scrollHeight - c.clientHeight], state: typeof window.__kz.action.state === 'function' ? window.__kz.action.state() : window.__kz.action.state };
});
const hot = (page) => page.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); return { stage: [st.x, st.y, st.right, st.bottom].map(Math.round), pts: [...document.querySelectorAll('.hotspot')].map((e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { k: e.dataset.hotspot, r: [b.left, b.top, b.right, b.bottom].map(Math.round), cx: Math.round(b.x + b.width / 2), cy: Math.round(b.y + b.height / 2), shown: cs.opacity !== '0' && cs.visibility !== 'hidden' && !e.hidden && b.width > 0 }; }), subject: window.__kz.frame().subject }; });
const card = (page) => page.evaluate(() => { const c = document.querySelector('#hotspot-card'); if (!c || c.hidden || c.getBoundingClientRect().width === 0) return null; const b = c.getBoundingClientRect(); return { title: c.querySelector('#hotspot-title')?.innerText.trim(), text: c.innerText.trim().replace(/\s+/g, ' ').slice(0, 300), r: [b.left, b.top, b.right, b.bottom].map(Math.round), sh: c.scrollHeight, ch: c.clientHeight, inner: [...c.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)).length, oy: getComputedStyle(c).overflowY }; });
const TITLES = { front_wall: /front wall/i, floor: /floor/i, rear_unit: /rear unit/i, drawbar: /drawbar/i, running_gear: /running gear/i };
const dims = (page) => page.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); const ls = [...document.querySelectorAll('.dim-label')].filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).opacity !== '0' && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden').map((e) => { const b = e.getBoundingClientRect(); return { t: e.innerText.trim(), r: [b.left, b.top, b.right, b.bottom].map(Math.round) }; }); const pairs = []; for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) { const a = ls[i].r, b = ls[j].r; if (a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) pairs.push(ls[i].t + ' / ' + ls[j].t); } const hudc = document.querySelector('#action-hud .ah-chip')?.getBoundingClientRect(); return { ls, pairs, out: ls.filter((l) => l.r[0] < st.left || l.r[2] > st.right || l.r[1] < st.top || l.r[3] > st.bottom).map((l) => l.t), onHud: hudc && hudc.width ? ls.filter((l) => l.r[0] < hudc.right && l.r[2] > hudc.left && l.r[1] < hudc.bottom && l.r[3] > hudc.top).map((l) => l.t) : [], pressed: document.querySelector('[data-view="show_dimensions"]').getAttribute('aria-pressed') }; });

await sec('leyenda', async () => {
  data.leyenda = {};
  for (const [w, h] of [[568, 320], [320, 568], [360, 740], [390, 844]]) {
    const name = `${w}x${h}`; const { ctx, page, log } = await newPage(browser, cel(w, h));
    try {
      await open(page, urlFor({ model: 'TZP-39' })); await sleep(1500);
      for (const u of ['tailgate', 'reloading_auger', 'beet_reloader', 'manure_spreader']) for (const rep of (name === '568x320' ? [1, 2] : [1])) {
        await setSel(page, { rear_unit: u }); await sleep(1200);
        await page.locator('#action-btn').tap(); await waitTime(page, 2.5);
        for (const est of ['en marcha', 'terminada']) {
          if (est === 'terminada') await waitDone(page, true);
          const W = `[leyenda ${name} ${u} ${est} p${rep}]`; const m = await hud(page); data.leyenda[`${name}|${u}|${est}|${rep}`] = m;
          if (rep === 1) await page.screenshot({ path: path.join(CAP, `f301-leyenda-${name}-${u}-${est.replace(' ', '-')}.png`) });
          const vis = m.parts.filter((p) => !p.hidden); const over = vis.filter((p) => p.r[0] < m.chip[0] - 0.5 || p.r[2] > m.chip[2] + 0.5 || p.r[1] < m.chip[1] - 0.5 || p.r[3] > m.chip[3] + 0.5);
          const margin = Math.round(Math.min(...vis.map((p) => m.chip[2] - p.r[2])) * 10) / 10;
          t.ok(m.vis && m.state === (est === 'en marcha' ? 'playing' : 'done') && vis.length === 4, `${W} la leyenda está a la vista con título, cifras, subtítulo y guiones`, { state: m.state, parts: vis.map((p) => p.s) });
          t.ok(over.length === 0 && m.chipClip[0] <= 0 && m.chipClip[1] <= 0, `${W} todo el contenido entra en el recuadro (margen derecho mínimo ${margin} px)`, { over, chip: m.chip, clip: m.chipClip });
          t.ok(vis.every((p) => p.clipW <= 1 && p.clipH <= 1), `${W} ningún renglón cortado`, vis.map((p) => [p.s, p.clipW, p.clipH]));
          t.ok(m.chip[0] >= m.stage[0] && m.chip[2] <= m.stage[2] && m.chip[1] >= m.stage[1] && m.chip[3] <= m.stage[3] && !m.onBtn, `${W} el recuadro queda dentro del visor y no pisa el botón de la secuencia`, { chip: m.chip, stage: m.stage, onBtn: m.onBtn });
        }
        await page.keyboard.press('Escape'); await sleep(1200); if ((await A(page, 'state')) !== 'idle') { await page.evaluate(() => window.__kz.action.stop()); await sleep(600); }
      }
      clean(log, `[leyenda ${name}]`);
    } catch (e) { t.ok(false, `[leyenda ${name}] excepción`, String(e).slice(0, 300)); }
    await ctx.close(); save();
  }
});

await sec('escape', async () => {
  data.escape = {};
  for (const [dev, opts] of [['escritorio', { viewport: { width: 1440, height: 900 } }], ['celular', cel(390, 844)]]) for (const u of ['tailgate', 'reloading_auger', 'manure_spreader']) {
    const tapc = dev === 'celular'; const W = `[Escape ${u} ${dev}]`; const { ctx, page, log } = await newPage(browser, opts); const r = {};
    const press = async (sel) => { if (tapc) await page.locator(sel).tap(); else await page.click(sel); };
    const st = async () => ({ s: await A(page, 'state'), p: await pose(page), act: await pressed(page), btn: await page.evaluate(() => (document.querySelector('#action-btn').innerText.trim() || document.querySelector('#action-btn').getAttribute('aria-label'))), hud: await page.evaluate(() => !document.querySelector('#action-hud').hidden), dbg: await page.evaluate(() => { const d = window.__kz.debug(); const o = {}; for (const k of Object.keys(d)) if (!/^(frames|gpu|tier|contact|media|dims)$/i.test(k)) o[k] = d[k]; return o; }), live: await page.evaluate(() => [...document.querySelectorAll('[aria-live]')].map((e) => e.textContent.trim()).filter(Boolean).join(' | ').slice(0, 120)) });
    try {
      await open(page, urlFor({ model: 'TZP-39', rear_unit: u })); await sleep(1500); r.s0 = await st(); r.dbgKeys = await page.evaluate(() => Object.keys(window.__kz.debug()));
      // puntos de interés encendidos para probar la ficha
      if (tapc) { await press('#more-btn'); await sleep(300); await press('#hotspots-switch'); await sleep(300); if (await page.locator('#more-pop').isVisible()) await press('#more-btn'); } else await page.click('#hotspots-btn');
      await sleep(600);
      // --- pasada 1: terminar, y con cosas abiertas Escape cierra eso primero
      await page.evaluate(() => document.activeElement && document.activeElement.blur()); await press('#action-btn'); await waitTime(page, 3); await waitDone(page, u !== 'reloading_auger'); r.done1 = await st();
      await page.screenshot({ path: path.join(CAP, `escape-${u}-${dev}-terminada.png`) });
      t.ok(r.done1.s === 'done' && /again/i.test(r.done1.btn), `${W} la secuencia termina y el botón dice «Play again»`, r.done1);
      // ficha de un punto
      const h = await page.evaluate(() => [...document.querySelectorAll('.hotspot')].filter((e) => getComputedStyle(e).opacity !== '0' && e.getBoundingClientRect().width > 0).map((e) => { const b = e.getBoundingClientRect(); const cx = b.x + b.width / 2, cy = b.y + b.height / 2; const top = document.elementFromPoint(cx, cy); return { k: e.dataset.hotspot, cx, cy, hit: !!top && (e.contains(top) || top.contains(e)) }; }).filter((p) => p.hit));
      if (h.length) { if (tapc) await page.touchscreen.tap(h[0].cx, h[0].cy); else await page.mouse.click(h[0].cx, h[0].cy); await sleep(700); const c1 = await card(page); await page.keyboard.press('Escape'); await sleep(900); const c2 = await card(page); const s = await st(); r.ficha = { k: h[0].k, c1: !!c1, c2: !!c2, s: s.s };
        t.ok(!!c1 && !c2 && s.s === 'done', `${W} con una ficha de punto abierta («${h[0].k}»), Escape cierra la ficha y la secuencia terminada sigue`, r.ficha); }
      else t.ok(false, `${W} no hubo ningún punto tocable con la secuencia terminada`, h);
      // menú ···
      await press('#more-btn'); await sleep(500); const m1 = await page.locator('#more-pop').isVisible(); await page.keyboard.press('Escape'); await sleep(900); const m2 = await page.locator('#more-pop').isVisible(); let s = await st(); r.menu = { m1, m2, s: s.s };
      t.ok(m1 && !m2 && s.s === 'done', `${W} con el menú ··· abierto, Escape cierra el menú y la secuencia terminada sigue`, r.menu);
      // menú Cameras
      await press('#cam-btn'); await sleep(500); const k1 = await page.locator('#cam-pop').isVisible(); await page.keyboard.press('Escape'); await sleep(900); const k2 = await page.locator('#cam-pop').isVisible(); s = await st(); r.cams = { k1, k2, s: s.s };
      t.ok(k1 && !k2 && s.s === 'done', `${W} con el menú Cameras abierto, Escape cierra el menú y la secuencia terminada sigue`, r.cams);
      // diálogo (Summary en escritorio; menú principal → Shortcuts/Privacy en celular si no hay botón Summary a la vista)
      const dlgSel = (await page.locator('#summary-button').isVisible()) ? '#summary-button' : null;
      if (dlgSel) { await press(dlgSel); await sleep(1200); } else { await press('#menu-button'); await sleep(500); await press('#menu-privacy'); await sleep(1000); }
      const d1 = await page.evaluate(() => [...document.querySelectorAll('dialog[open], .modal:not([hidden])')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.id || e.className.toString().slice(0, 20))); await page.keyboard.press('Escape'); await sleep(1200); const d2 = await page.evaluate(() => [...document.querySelectorAll('dialog[open], .modal:not([hidden])')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.id || e.className.toString().slice(0, 20))); s = await st(); r.dlg = { d1, d2, s: s.s };
      t.ok(d1.length >= 1 && d2.length === 0 && s.s === 'done', `${W} con un diálogo abierto (${d1.join(',')}), Escape cierra el diálogo y la secuencia terminada sigue`, r.dlg);
      // ahora sí: Escape cierra el final
      await page.keyboard.press('Escape'); await sleep(3200); r.esc1 = await st(); await page.screenshot({ path: path.join(CAP, `escape-${u}-${dev}-tras-escape.png`) });
      t.ok(r.esc1.s === 'idle' && !r.esc1.hud && /action/i.test(r.esc1.btn), `${W} (1) Escape con la secuencia terminada cierra el final (estado ${r.esc1.s}, botón «${r.esc1.btn}»)`, r.esc1);
      t.ok(dist(r.esc1.p, r.s0.p) < 0.3 && r.esc1.act.join() === r.s0.act.join(), `${W} (1) y devuelve la vista de partida (cámara ${r.esc1.act.join()})`, { p0: r.s0.p, p: r.esc1.p, act: r.esc1.act });
      t.ok(JSON.stringify(r.esc1.dbg) === JSON.stringify(r.s0.dbg), `${W} (1) lo descargado y el camión ya no están (escena igual que al inicio)`, { antes: r.s0.dbg, done: r.done1.dbg, ahora: r.esc1.dbg });
      // --- pasada 2: terminar, Play again, Stop en marcha; terminar otra vez y Escape
      await page.evaluate(() => document.activeElement && document.activeElement.blur()); await press('#action-btn'); await waitTime(page, 3); await waitDone(page, true); r.done2 = await st();
      await press('#action-btn'); await sleep(2500); const ag = { s: await A(page, 'state'), t: await A(page, 'time') }; r.again = ag;
      t.ok(r.done2.s === 'done' && ag.s === 'playing' && ag.t < 9, `${W} «Play again» arranca de nuevo desde el principio`, { done: r.done2.s, ag });
      await press('#action-btn'); await sleep(3000); r.stop = await st();
      t.ok(r.stop.s === 'idle' && dist(r.stop.p, r.s0.p) < 0.3, `${W} Stop en marcha corta y vuelve a la vista de partida`, r.stop);
      await page.evaluate(() => document.activeElement && document.activeElement.blur()); await press('#action-btn'); await waitTime(page, 3); await page.keyboard.press('Escape'); await sleep(3000); r.escPlay = await st();
      t.ok(r.escPlay.s === 'idle' && dist(r.escPlay.p, r.s0.p) < 0.3, `${W} Escape en marcha corta y vuelve a la vista de partida`, r.escPlay);
      if (dev === 'escritorio') {
      await page.evaluate(() => document.activeElement && document.activeElement.blur()); await press('#action-btn'); await waitTime(page, 3); await waitDone(page, true); const dn = await st(); await page.keyboard.press('Escape'); await sleep(3200); r.esc2 = await st();
      t.ok(dn.s === 'done' && r.esc2.s === 'idle' && !r.esc2.hud && dist(r.esc2.p, r.s0.p) < 0.3 && r.esc2.act.join() === r.s0.act.join() && JSON.stringify(r.esc2.dbg) === JSON.stringify(r.s0.dbg), `${W} (2) Escape con la secuencia terminada cierra el final y devuelve la vista de partida`, { dn: dn.s, esc2: r.esc2, p0: r.s0.p });
      }
      clean(log, W);
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 400)); }
    data.escape[`${u}|${dev}`] = r; save(); await ctx.close();
  }
});

await sec('sinfin', async () => {
  data.sinfin = {};
  for (const [dev, opts] of [['escritorio', { viewport: { width: 1440, height: 900 } }], ['celular', cel(390, 844)]]) for (const model of ['TZP-22', 'TZP-46']) for (const rep of [1, 2]) {
    const tapc = dev === 'celular'; const W = `[sinfín ${model} ${dev} p${rep}]`; const { ctx, page, log } = await newPage(browser, opts);
    try {
      await open(page, urlFor({ model, rear_unit: 'reloading_auger' })); await sleep(1500); const p0 = await pose(page); const act0 = await pressed(page);
      await page.evaluate(() => document.activeElement && document.activeElement.blur()); if (tapc) await page.locator('#action-btn').tap(); else await page.click('#action-btn');
      const rows = []; for (let i = 0; i < 400; i++) { const s = await page.evaluate(() => { const a = window.__kz.action; const g = (k) => (typeof a[k] === 'function' ? a[k]() : a[k]); return { s: g('state'), t: Math.round(g('time') * 100) / 100, ph: g('phase'), p: window.__kz.pose().map((x) => Math.round(x * 10) / 10) }; }); rows.push(s); if (s.s === 'done') break; if (rows.length === 12 && rep === 1) await page.screenshot({ path: path.join(CAP, `sinfin-${model}-${dev}-primeros-segundos.png`) }); await sleep(120); }
      await sleep(1500); const fin = await pose(page); const actF = await pressed(page); if (rep === 1) await page.screenshot({ path: path.join(CAP, `sinfin-${model}-${dev}-llegada.png`) });
      const side0 = Math.sign(p0[2]); const play = rows.filter((x) => x.s === 'playing'); const flips = []; let prev = side0; for (const x of play) { const sd = Math.sign(x.p[2]) || prev; if (sd !== prev) { flips.push({ t: x.t, ph: x.ph, z: x.p[2] }); prev = sd; } }
      const first = play.filter((x) => x.t <= 8); const dur = await A(page, 'duration');
      data.sinfin[`${model}|${dev}|${rep}`] = { p0, fin, act0, actF, flips, n: rows.length, dur, firstZ: first.map((x) => x.p[2]), muestra: rows.filter((_, i) => i % 6 === 0).map((x) => [x.t, x.ph, x.p[0], x.p[2]]) };
      t.ok(act0.join() === 'overview' && first.length >= 8, `${W} arranca desde Overview con un clic real (${first.length} muestras en los primeros 8 s)`, { act0, n: first.length });
      t.ok(first.every((x) => Math.sign(x.p[2]) === side0), `${W} en los primeros 8 s la cámara no cambia de costado`, first.map((x) => [x.t, x.p[2]]).slice(0, 30));
      t.ok(flips.length === 1 && flips[0].t >= dur * 0.6, `${W} hay un solo cambio de costado y ocurre en la llegada (a los ${flips[0]?.t} s de ${dur}, fase ${flips[0]?.ph})`, flips);
      t.ok(Math.sign(fin[2]) === -side0 && actF.length === 0, `${W} termina del costado opuesto, sin cámara marcada`, { p0, fin, actF });
      // salto brusco al arrancar: distancia entre la vista de partida y la primera muestra en marcha
      const jump = play.length ? dist(play[0].p.slice(0, 3), p0.slice(0, 3)) : null; data.sinfin[`${model}|${dev}|${rep}`].jump = jump;
      clean(log, W);
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
    await ctx.close(); save();
  }
});

await sec('p040', async () => {
  data.p040 = {};
  for (const [w, h] of [[360, 740], [390, 844]]) for (const pass of [1, 2]) {
    const name = `${w}x${h}`; const { ctx, page, log } = await newPage(browser, cel(w, h));
    try {
      await open(page, urlFor({ model: 'TZP-39' })); await sleep(1500);
      await page.locator('#more-btn').tap(); await sleep(300); await page.locator('#hotspots-switch').tap(); await sleep(300); if (await page.locator('#more-pop').isVisible()) await page.locator('#more-btn').tap(); await sleep(900);
      for (const u of ['tailgate', 'beet_clamp', 'beet_reloader']) {
        await setSel(page, { rear_unit: u }); await sleep(1500); const W0 = `[P-040 ${name} ${u} p${pass}]`;
        const hs = await hot(page); const shown = hs.pts.filter((p) => p.shown);
        let mn = 1e9, pr = ''; for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) { const d = Math.hypot(shown[i].cx - shown[j].cx, shown[i].cy - shown[j].cy); if (d < mn) { mn = d; pr = shown[i].k + '/' + shown[j].k; } }
        t.ok(shown.length === 5 && mn >= 44, `${W0} se ven los 5 puntos, separados (mínimo ${Math.round(mn)} px entre centros, ${pr})`, shown.map((p) => [p.k, p.cx, p.cy]));
        if (pass === 1) await page.screenshot({ path: path.join(CAP, `p040-puntos-${name}-${u}.png`) });
        const res = {};
        for (const p of shown) {
          const W = `[P-040 ${name} ${u} «${p.k}» p${pass}]`;
          await page.touchscreen.tap(p.cx, p.cy); await sleep(700); const c = await card(page); const now = (await hot(page)).pts.filter((q) => q.shown);
          if (!c) { t.ok(false, `${W} tocar el punto abre su ficha`, null); continue; }
          const tap = now.filter((q) => q.r[0] < c.r[2] - 1 && q.r[2] > c.r[0] + 1 && q.r[1] < c.r[3] - 1 && q.r[3] > c.r[1] + 1).map((q) => ({ k: q.k, px: Math.round(Math.min(q.r[3], c.r[3]) - Math.max(q.r[1], c.r[1])) }));
          const vp = page.viewportSize(); res[p.k] = { c, tap, pts: now.map((q) => [q.k, q.r]) };
          t.ok(TITLES[p.k].test(c.title || ''), `${W} abre su propia ficha («${c.title}»)`, c.title);
          t.ok(tap.length === 0, `${W} la ficha no tapa ningún punto a la vista${tap.length ? ' — tapa: ' + tap.map((x) => `${x.k} (${x.px} px)`).join(', ') : ''}`, { card: c.r, tap, pts: now.map((q) => [q.k, q.r]) });
          t.ok(c.sh <= c.ch + 1 && c.inner === 0, `${W} sin desplazamiento interno (${c.sh}/${c.ch})`, { sh: c.sh, ch: c.ch, inner: c.inner });
          t.ok(c.r[0] >= 0 && c.r[2] <= vp.width && c.r[1] >= hs.stage[1] && c.r[3] <= hs.stage[3], `${W} entera dentro del visor`, { r: c.r, stage: hs.stage });
          if (pass === 1 && (p.k === 'rear_unit' || p.k === 'floor')) await page.screenshot({ path: path.join(CAP, `p040-ficha-${name}-${u}-${p.k}.png`) });
          await page.locator('#hotspot-card .hs-close').tap().catch(() => {}); await sleep(400);
        }
        data.p040[`${name}|${u}|${pass}`] = { stage: hs.stage, subject: hs.subject, res };
      }
      clean(log, `[P-040 ${name} p${pass}]`);
    } catch (e) { t.ok(false, `[P-040 ${name} p${pass}] excepción`, String(e).slice(0, 300)); }
    await ctx.close(); save();
  }
});

await sec('ayuda', async () => {
  data.ayuda = {};
  const pill = (page) => page.evaluate(() => { const e = document.querySelector('#help-pill'); if (!e) return { vis: false }; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); const vis = b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > 0.05 && !e.hidden; const st = document.querySelector('#stage').getBoundingClientRect(); const hit = (r) => r.width > 0 && b.left < r.right - 1 && b.right > r.left + 1 && b.top < r.bottom - 1 && b.bottom > r.top + 1; const btns = [...document.querySelectorAll('#stage button, #action-btn, #compare-fab, .tb-btn, .seg-btn')].filter((x) => { const r = x.getBoundingClientRect(); const c = getComputedStyle(x); return r.width > 0 && c.visibility !== 'hidden' && c.opacity !== '0' && !e.contains(x); }); let sub = null; try { sub = (window.__kz.frame() || {}).subject || null; } catch (x) {} const subHit = sub ? Math.max(0, Math.min(b.right, sub[2]) - Math.max(b.left, sub[0])) * Math.max(0, Math.min(b.bottom, sub[3]) - Math.max(b.top, sub[1])) : 0; const rg = document.createRange(); rg.selectNodeContents(e); return { vis, text: e.innerText.trim(), r: [b.left, b.top, b.right, b.bottom].map(Math.round), stage: [st.left, st.top, st.right, st.bottom].map(Math.round), onBtns: btns.filter((x) => hit(x.getBoundingClientRect())).map((x) => x.id || x.innerText.trim().slice(0, 14) || x.className.toString().slice(0, 14)), subject: sub, subHit: Math.round(subHit), lines: new Set([...rg.getClientRects()].map((r) => Math.round(r.top))).size, clip: e.scrollWidth - e.clientWidth, act: document.querySelector('#action-btn') ? [document.querySelector('#action-btn').getBoundingClientRect()].map((r) => [r.left, r.top, r.right, r.bottom].map(Math.round))[0] : null, fab: document.querySelector('#compare-fab') ? [document.querySelector('#compare-fab').getBoundingClientRect()].map((r) => [r.left, r.top, r.right, r.bottom].map(Math.round))[0] : null, scene: document.documentElement.dataset.scene }; });
  const cases = [];
  for (const [w, h] of [[568, 320], [667, 375], [844, 390]]) for (const pass of [1, 2]) for (const mode of ['solo', 'gesto']) cases.push([`${w}x${h}`, cel(w, h), mode, pass, 'apaisado']);
  for (const mode of ['solo', 'gesto']) { cases.push(['390x844', cel(390, 844), mode, 1, 'vertical']); cases.push(['1366x800', { viewport: { width: 1366, height: 800 } }, mode, 1, 'escritorio']); }
  for (const [name, opts, mode, pass, kind] of cases) {
    const { ctx, page, log } = await newPage(browser, { ...opts, serviceWorkers: 'block' }); const W = `[ayuda ${name} ${mode} p${pass}]`; const rec = {};
    try {
      await page.route('**/assets/scene-entry-*', async (route) => { await sleep(3000); return route.continue(); });
      const tGo = Date.now(); await page.goto(urlFor({ model: 'TZP-39' }), { waitUntil: 'domcontentloaded' }); let early = 0, samples = 0;
      while (Date.now() - tGo < 60000) { const p = await pill(page); if (p.scene === 'ready') break; samples++; if (p.vis) early++; await sleep(300); }
      t.ok(early === 0, `${W} durante la carga la ayuda no aparece (${samples} muestras)`, { early, samples });
      await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 120000 }); const tReady = Date.now();
      let p = null, tOn = null; for (let i = 0; i < 40; i++) { p = await pill(page); if (p.vis) { tOn = Date.now() - tReady; break; } await sleep(150); }
      rec.tOn = tOn; rec.pill = p; t.ok(tOn !== null && /Drag to rotate/.test(p.text), `${W} con la escena lista aparece la ayuda (a los ${tOn} ms)`, p);
      if (tOn !== null) {
        await sleep(500); p = await pill(page); rec.pill = p; await page.screenshot({ path: path.join(CAP, `ayuda-${name}-${mode}-p${pass}.png`) });
        t.ok(p.r[0] >= p.stage[0] && p.r[2] <= p.stage[2] && p.r[1] >= p.stage[1] && p.r[3] <= p.stage[3] && p.clip <= 1, `${W} la ayuda entra entera en el visor y se lee completa (${p.lines} renglón/es)`, p);
        t.ok(p.onBtns.length === 0, `${W} la ayuda no pisa ningún botón${p.onBtns.length ? ' — pisa: ' + p.onBtns.join(', ') : ''}`, p);
        if (kind === 'apaisado') {
          t.ok(p.r[3] <= p.stage[1] + (p.stage[3] - p.stage[1]) * 0.35, `${W} la ayuda queda arriba (borde inferior ${p.r[3]}, visor ${p.stage[1]}–${p.stage[3]})`, p);
          t.ok(p.subHit === 0, `${W} la ayuda no pisa el equipo`, { r: p.r, subject: p.subject, subHit: p.subHit });
          t.ok(p.act && p.fab && p.r[0] >= p.act[2] - 1 && p.r[2] <= p.fab[0] + 1, `${W} la ayuda queda entre el botón de la secuencia y Compare`, { r: p.r, act: p.act, fab: p.fab });
        } else t.ok(p.r[1] >= p.stage[1] + (p.stage[3] - p.stage[1]) * 0.55, `${W} en ${kind} la ayuda sigue abajo, como estaba`, p);
        const st = p.stage;
        if (mode === 'solo') { let tOff = null; for (let i = 0; i < 150; i++) { const q = await pill(page); if (!q.vis) { tOff = Date.now() - tReady - tOn; break; } await sleep(200); } rec.solo = tOff; t.ok(tOff !== null && tOff >= 1500 && tOff <= 15000, `${W} sin tocar nada se va sola (${tOff} ms)`, tOff); }
        else { const cx = (st[0] + st[2]) / 2, cy = st[1] + (st[3] - st[1]) * 0.6;
          if (opts.hasTouch) { const c = await ctx.newCDPSession(page); const tp = (x, y) => [{ x, y, id: 1 }]; await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(cx, cy) }); for (let i = 1; i <= 6; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(cx + i * 10, cy) }); await sleep(30); } await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
          else { await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 80, cy, { steps: 6 }); await page.mouse.up(); }
          const tG = Date.now(); let tOff = null; for (let i = 0; i < 20; i++) { const q = await pill(page); if (!q.vis) { tOff = Date.now() - tG; break; } await sleep(100); } rec.gesto = tOff; t.ok(tOff !== null && tOff <= 1500, `${W} con el primer gesto se va (${tOff} ms)`, tOff); }
      }
      clean(log, W);
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
    data.ayuda[`${name}|${mode}|${pass}`] = rec; await ctx.close(); save();
  }
});

await sec('cotas', async () => {
  data.cotas = {};
  for (const u of ['reloading_auger', 'beet_reloader']) for (const rep of [1, 2]) {
    const W = `[cotas ${u} p${rep}]`; const { ctx, page, log } = await newPage(browser, { viewport: { width: 1440, height: 900 } }); const r = {};
    try {
      await open(page, urlFor({ model: 'TZP-39', rear_unit: u })); await sleep(1500); const p0 = await pose(page);
      await page.click('[data-view="show_dimensions"]'); await sleep(1500); r.base = await dims(page); await page.screenshot({ path: path.join(CAP, `cotas-${u}-reposo-p${rep}.png`) });
      await page.click('[data-view="show_dimensions"]'); await sleep(600);
      await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.click('#action-btn'); await waitTime(page, 3);
      const s0 = { s: await A(page, 'state'), t: await A(page, 'time') };
      if (rep === 1) await page.click('[data-view="show_dimensions"]'); else await page.keyboard.press('d');
      await sleep(2500); const s1 = { s: await A(page, 'state'), t: await A(page, 'time') }; r.play = await dims(page); await page.screenshot({ path: path.join(CAP, `cotas-${u}-en-marcha-p${rep}.png`) });
      t.ok(s0.s === 'playing' && s1.s === 'playing' && s1.t > s0.t + 0.5, `${W} prender Dimensions (${rep === 1 ? 'botón' : 'tecla D'}) con la secuencia en marcha no la corta`, { s0, s1 });
      t.ok(r.play.pressed === 'true' && r.play.ls.length >= 4 && r.play.out.length === 0 && r.play.pairs.length === 0 && r.play.onHud.length === 0, `${W} en marcha las cotas se ven (${r.play.ls.map((l) => l.t).join(', ')}), dentro del visor y sin encimarse`, r.play);
      await waitDone(page); r.done = await dims(page); const sd = await A(page, 'state'); await page.screenshot({ path: path.join(CAP, `cotas-${u}-terminada-p${rep}.png`) });
      t.ok(sd === 'done' && r.done.ls.length >= 4 && r.done.out.length === 0 && r.done.pairs.length === 0 && r.done.onHud.length === 0, `${W} con la secuencia terminada las cotas siguen a la vista, dentro del visor y sin encimarse`, { sd, done: r.done });
      // cortar: pasada 1 con Play again + Stop; pasada 2 con Escape
      if (rep === 1) { await page.click('#action-btn'); await sleep(2500); await page.click('#action-btn'); } else await page.keyboard.press('Escape');
      await sleep(3500); const se = await A(page, 'state'); const pe = await pose(page); r.after = await dims(page); await page.screenshot({ path: path.join(CAP, `cotas-${u}-tras-cortar-p${rep}.png`) });
      const same = r.after.ls.length === r.base.ls.length && r.after.ls.every((l, i) => l.t === r.base.ls[i].t && Math.abs(l.r[0] - r.base.ls[i].r[0]) <= 3 && Math.abs(l.r[1] - r.base.ls[i].r[1]) <= 3);
      t.ok(se === 'idle' && dist(pe, p0) < 0.3, `${W} ${rep === 1 ? 'Stop' : 'Escape'} corta y la cámara vuelve a la vista de partida`, { se, pe, p0 });
      t.ok(r.after.pressed === 'true' && same, `${W} al cortar las cotas vuelven a su lugar (mismas etiquetas y posiciones que en reposo)`, { base: r.base.ls, after: r.after.ls });
      const moved = r.play.ls.filter((l) => { const b = r.base.ls.find((x) => x.t === l.t); return b && (Math.abs(b.r[0] - l.r[0]) > 3 || Math.abs(b.r[1] - l.r[1]) > 3); }).length; r.moved = moved;
      clean(log, W);
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
    data.cotas[`${u}|${rep}`] = r; await ctx.close(); save();
  }
});

save(); t.save(); await browser.close();
