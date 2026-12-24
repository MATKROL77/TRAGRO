// Ronda 7 · Confirmación final. Secciones: f501, alrededor, p040. Sin envíos reales.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally, MODELS, devices } from './r7-lib.mjs';
const only = process.argv[2] || 'all';
const t = new Tally('10-final' + (only === 'all' ? '' : '-' + only)); const data = {};
const save = () => fs.writeFileSync(path.join(RES, t.name + '-datos.json'), JSON.stringify(data, null, 1));
const browser = await launch();
const sec = async (name, fn) => { if (only !== 'all' && !only.split(',').includes(name)) return; console.log('--', name); try { await fn(); } catch (e) { t.ok(false, `${name}: el guion no pudo terminar`, String(e.stack || e).slice(0, 500)); } save(); };
const UA = devices['iPhone 13'].userAgent;
const cel = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
const A = (page, k) => page.evaluate((k) => { const v = window.__kz.action[k]; return typeof v === 'function' ? v() : v; }, k);
const pose = (page) => page.evaluate(() => window.__kz.pose().map((x) => Math.round(x * 100) / 100));
const pressed = (page) => page.evaluate(() => [...document.querySelectorAll('#cam-pop [data-camera]')].filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.dataset.camera));
const dist = (a, b) => Math.round(Math.hypot(...a.map((x, i) => x - b[i])) * 100) / 100;
const clean = (log, W) => { const pe = log.pageerror.slice(0, 3); const ce = log.console.filter((c) => c.type === 'error').map((c) => c.text.slice(0, 160)).slice(0, 3); t.ok(pe.length === 0 && ce.length === 0, `${W} consola sin errores`, { pe, ce }); };
const waitTime = async (page, s) => { for (let i = 0; i < 150; i++) { if ((await A(page, 'time')) >= s || (await A(page, 'state')) !== 'playing') break; await sleep(200); } };
const waitDone = async (page) => { for (let i = 0; i < 250; i++) { if ((await A(page, 'state')) === 'done') break; await sleep(400); } await sleep(1500); };
const blur = (page) => page.evaluate(() => document.activeElement && document.activeElement.blur());
const DIMBTN = '[data-view="show_dimensions"]';
const dims = (page) => page.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); const ls = [...document.querySelectorAll('.dim-label')].filter((e) => { const c = getComputedStyle(e); return e.getBoundingClientRect().width > 0 && c.opacity !== '0' && c.display !== 'none' && c.visibility !== 'hidden'; }).map((e) => { const b = e.getBoundingClientRect(); return { t: e.innerText.trim(), r: [b.left, b.top, b.right, b.bottom].map(Math.round) }; }); const pairs = []; for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) { const a = ls[i].r, b = ls[j].r; if (a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) pairs.push(ls[i].t + ' / ' + ls[j].t); } const hudc = document.querySelector('#action-hud .ah-chip')?.getBoundingClientRect(); const margin = ls.length ? Math.round(Math.min(...ls.map((l) => Math.min(l.r[0] - st.left, st.right - l.r[2], l.r[1] - st.top, st.bottom - l.r[3])))) : null; return { ls, pairs, margin, onHud: hudc && hudc.width ? ls.filter((l) => l.r[0] < hudc.right && l.r[2] > hudc.left && l.r[1] < hudc.bottom && l.r[3] > hudc.top).map((l) => l.t) : [], pressed: document.querySelector('[data-view="show_dimensions"]').getAttribute('aria-pressed') }; });
const same = (a, b, tol = 3) => a.ls.length === b.ls.length && a.ls.every((l, i) => l.t === b.ls[i].t && Math.abs(l.r[0] - b.ls[i].r[0]) <= tol && Math.abs(l.r[1] - b.ls[i].r[1]) <= tol);
const shot = (page, name) => page.screenshot({ path: path.join(CAP, name + '.png') });
const setDims = async (page, want) => { const cur = (await page.getAttribute(DIMBTN, 'aria-pressed')) === 'true'; if (cur !== want) { await page.click(DIMBTN); await sleep(2000); } };
const btnText = (page) => page.evaluate(() => document.querySelector('#action-btn').innerText.trim());
// una corrida entera hasta la toma final; deja la secuencia terminada
const run = async (page, pre, during) => {
  await setDims(page, pre); const p0 = await pose(page); await blur(page); await page.click('#action-btn'); await waitTime(page, 3); let mid = null;
  if (during) { if (during === 'tecla') await page.keyboard.press('d'); else await page.click(DIMBTN); await sleep(800); mid = { s: await A(page, 'state'), t: Math.round((await A(page, 'time')) * 10) / 10, pr: await page.getAttribute(DIMBTN, 'aria-pressed') }; }
  await waitDone(page); return { p0, mid, fin: { s: await A(page, 'state'), p: await pose(page), d: await dims(page), act: await pressed(page) } };
};
const esc = async (page) => { await page.keyboard.press('Escape'); await sleep(3200); return { s: await A(page, 'state'), p: await pose(page), d: await dims(page), act: await pressed(page) }; };
const R6 = { off: [17.62, 6.27, 21.11, 2.03, 0.55, -3.84], on: [17.37, 6.68, 22.94, 2.88, 1.37, -0.24] }; // toma de llegada TZP-39 con sinfín, 1440×900, ronda 6

await sec('f501', async () => {
  data.f501 = {};
  const combos = [['TZP-39', 'reloading_auger', 1440, 900, true], ['TZP-46', 'reloading_auger', 1280, 800, true], ['TZP-39', 'reloading_auger', 1280, 800, false], ['TZP-46', 'reloading_auger', 1440, 900, false], ['TZP-39', 'tailgate', 1440, 900, false], ['TZP-39', 'beet_reloader', 1440, 900, false]];
  for (const [model, u, w, h, full] of combos) {
    const { ctx, page, log } = await newPage(browser, { viewport: { width: w, height: h } }); const W = `[F-501 ${model} ${u} ${w}×${h}]`; const r = {}; const tag = `${model}-${u}-${w}x${h}`;
    try {
      await open(page, urlFor({ model, rear_unit: u })); await sleep(1500); r.pOff = await pose(page); await setDims(page, true); r.pOn = await pose(page); r.base = await dims(page);
      // referencia: Dimensions prendido antes de arrancar
      r.ref = await run(page, true, null); await shot(page, `f501-${tag}-llegada-prendido-antes`); r.refEsc = await esc(page);
      t.ok(r.ref.fin.s === 'done' && r.ref.fin.d.ls.length === 6 && r.ref.fin.d.margin >= 8 && r.ref.fin.d.pairs.length === 0, `${W} referencia (Dimensions prendido antes): toma final con 6 cotas, margen mínimo al borde ${r.ref.fin.d.margin} px`, r.ref.fin);
      const kinds = u === 'reloading_auger' ? ['tecla', 'botón'] : ['tecla'];
      for (const k of kinds) {
        const x = await run(page, false, k); r[k] = x; await shot(page, `f501-${tag}-llegada-prendido-durante-${k === 'tecla' ? 'tecla' : 'boton'}`);
        t.ok(x.mid.s === 'playing' && x.mid.pr === 'true' && x.fin.s === 'done', `${W} prender Dimensions con ${k === 'tecla' ? 'la tecla D' : 'el botón'} a los 3 s (leído a los ${x.mid.t} s) no corta la secuencia`, x.mid);
        t.ok(dist(x.fin.p, r.ref.fin.p) < 0.3, `${W} ${k}: la toma final queda con el mismo encuadre que con Dimensions prendido antes (diferencia ${dist(x.fin.p, r.ref.fin.p)})`, { p: x.fin.p, ref: r.ref.fin.p });
        t.ok(x.fin.d.ls.length === 6 && same(x.fin.d, r.ref.fin.d) && x.fin.d.margin >= 8 && x.fin.d.pairs.length === 0 && x.fin.d.onHud.length === 0, `${W} ${k}: las 6 cotas quedan donde en la referencia y ninguna pegada al borde (margen mínimo ${x.fin.d.margin} px)`, { d: x.fin.d, ref: r.ref.fin.d.ls });
        const e = await esc(page); r[k + '-esc'] = e;
        t.ok(e.s === 'idle' && dist(e.p, r.pOn) < 0.3 && same(e.d, r.base), `${W} ${k}: Escape con la secuencia terminada devuelve la vista de partida con el encuadre de reposo con cotas (diferencia ${dist(e.p, r.pOn)})`, { p: e.p, pOn: r.pOn });
      }
      if (full) {
        r.off = await run(page, false, null); await shot(page, `f501-${tag}-llegada-sin-cotas`); const e0 = await esc(page);
        t.ok(r.off.fin.s === 'done' && r.off.fin.d.ls.length === 0 && dist(e0.p, r.pOff) <= 0.02, `${W} sin tocar Dimensions (apagado): la secuencia termina sin cotas y Escape devuelve exactamente la vista de partida`, { fin: r.off.fin.p, e0: e0.p, pOff: r.pOff });
        if (model === 'TZP-39' && w === 1440) { t.ok(dist(r.off.fin.p, R6.off) <= 0.02, `${W} sin tocar Dimensions, la toma de llegada es la misma que en la ronda 6 (diferencia ${dist(r.off.fin.p, R6.off)})`, { p: r.off.fin.p, r6: R6.off }); t.ok(dist(r.ref.fin.p, R6.on) <= 0.02, `${W} con Dimensions prendido antes, la toma de llegada es la misma que en la ronda 6 (diferencia ${dist(r.ref.fin.p, R6.on)})`, { p: r.ref.fin.p, r6: R6.on }); }
        r.inv = await run(page, true, 'tecla'); await shot(page, `f501-${tag}-llegada-apagado-durante`);
        t.ok(r.inv.mid.s === 'playing' && r.inv.mid.pr === 'false' && r.inv.fin.s === 'done', `${W} inverso: apagar Dimensions con D a los 3 s no corta la secuencia`, r.inv.mid);
        t.ok(dist(r.inv.fin.p, r.off.fin.p) < 0.3 && r.inv.fin.d.ls.length === 0, `${W} inverso: la toma de llegada usa el encuadre sin cotas (diferencia ${dist(r.inv.fin.p, r.off.fin.p)}; contra el encuadre con cotas ${dist(r.inv.fin.p, r.ref.fin.p)}) y no muestra cotas`, { p: r.inv.fin.p, off: r.off.fin.p, ref: r.ref.fin.p });
        const e1 = await esc(page); t.ok(e1.s === 'idle' && dist(e1.p, r.pOff) < 0.3 && e1.d.ls.length === 0, `${W} inverso: Escape devuelve la vista de partida sin cotas (diferencia ${dist(e1.p, r.pOff)})`, { p: e1.p, pOff: r.pOff });
      }
      clean(log, W);
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 400)); }
    data.f501[tag] = r; await ctx.close(); save();
  }
});

await sec('alrededor', async () => {
  data.alrededor = {};
  for (const u of ['reloading_auger', 'beet_reloader']) for (const pass of [1, 2]) {
    const { ctx, page, log } = await newPage(browser, { viewport: { width: 1440, height: 900 } }); const W = `[alrededor ${u} p${pass}]`; const r = {}; const order = pass === 1 ? ['Escape', 'Stop'] : ['Stop', 'Escape'];
    const cut = async (how) => { if (how === 'Escape') await page.keyboard.press('Escape'); else await page.click('#action-btn'); await sleep(3300); return { s: await A(page, 'state'), p: await pose(page), d: await dims(page), act: await pressed(page), b: await btnText(page) }; };
    try {
      await open(page, urlFor({ model: 'TZP-39', rear_unit: u })); await sleep(1500); r.pOff = await pose(page); await setDims(page, true); r.pOn = await pose(page); r.base = await dims(page);
      for (const how of order) {
        await setDims(page, false); await blur(page); await page.click('#action-btn'); await waitTime(page, 3); await page.keyboard.press('d'); await sleep(1800); const still = await A(page, 'state'); const o = await cut(how); r['corte-' + how] = o; await shot(page, `alrededor-${u}-${how}-p${pass}`);
        t.ok(still === 'playing' && o.s === 'idle' && /action/i.test(o.b), `${W} prender con D durante la secuencia no corta; ${how} corta`, { still, s: o.s, b: o.b });
        t.ok(dist(o.p, r.pOn) < 0.3 && o.act.join() === 'overview' && same(o.d, r.base) && o.d.margin >= 8, `${W} ${how}: la vista vuelve con el encuadre de reposo con cotas (diferencia ${dist(o.p, r.pOn)}, margen mínimo ${o.d.margin} px)`, { p: o.p, pOn: r.pOn, d: o.d.ls });
      }
      // arrancar de nuevo después del corte, terminar, «Play again», cortar
      await blur(page); await page.click('#action-btn'); await sleep(2500); const s1 = { s: await A(page, 'state'), t: await A(page, 'time'), z: (await pose(page))[2] };
      t.ok(s1.s === 'playing' && s1.t < 9 && Math.sign(s1.z) === Math.sign(r.pOn[2]), `${W} después del corte, «See it in action» arranca desde el principio`, s1);
      await waitDone(page); const fin = { s: await A(page, 'state'), b: await btnText(page), p: await pose(page), d: await dims(page) }; r.fin = fin;
      t.ok(fin.s === 'done' && /again/i.test(fin.b) && fin.d.ls.length === 6 && fin.d.margin >= 8, `${W} termina con «Play again» y las 6 cotas a la vista (margen mínimo ${fin.d.margin} px)`, fin);
      await page.click('#action-btn'); await sleep(2500); const s2 = { s: await A(page, 'state'), t: await A(page, 'time'), z: (await pose(page))[2], b: await btnText(page) }; r.again = s2;
      t.ok(s2.s === 'playing' && s2.t < 9 && Math.sign(s2.z) === Math.sign(r.pOn[2]) && /stop/i.test(s2.b), `${W} «Play again» arranca desde el principio, del costado de partida (t=${Math.round(s2.t * 10) / 10} s)`, s2);
      await waitTime(page, 5); const o = await cut(order[0]); t.ok(o.s === 'idle' && dist(o.p, r.pOn) <= 0.02 && same(o.d, r.base), `${W} ${order[0]} después de «Play again» devuelve exactamente la vista de partida con cotas (diferencia ${dist(o.p, r.pOn)})`, { p: o.p, pOn: r.pOn });
      clean(log, W);
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 400)); }
    data.alrededor[`${u}|${pass}`] = r; await ctx.close(); save();
  }
});

await sec('p040', async () => {
  data.p040 = {}; const TITLES = { front_wall: /front wall/i, floor: /floor/i, rear_unit: /rear unit/i, drawbar: /drawbar/i, running_gear: /running gear/i };
  const pts = (page) => page.evaluate(() => [...document.querySelectorAll('.hotspot')].map((e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { k: e.dataset.hotspot, r: [b.left, b.top, b.right, b.bottom].map(Math.round), cx: Math.round(b.x + b.width / 2), cy: Math.round(b.y + b.height / 2), shown: cs.opacity !== '0' && cs.visibility !== 'hidden' && !e.hidden && b.width > 0 }; }).filter((p) => p.shown));
  const card = (page) => page.evaluate(() => { const c = document.querySelector('#hotspot-card'); if (!c || c.hidden || c.getBoundingClientRect().width === 0) return null; const b = c.getBoundingClientRect(); const st = document.querySelector('#stage').getBoundingClientRect(); const clipped = [...c.querySelectorAll('*')].filter((e) => e.children.length === 0 && e.textContent.trim() && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) && getComputedStyle(e).overflow !== 'visible').map((e) => e.textContent.trim().slice(0, 30)); const out = [...c.querySelectorAll('*')].filter((e) => e.textContent.trim() && e.getBoundingClientRect().width > 0).filter((e) => { const r = e.getBoundingClientRect(); return r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5; }).length; return { title: c.querySelector('#hotspot-title')?.innerText.trim(), text: c.innerText.trim().replace(/\s+/g, ' '), r: [b.left, b.top, b.right, b.bottom].map(Math.round), sh: c.scrollHeight, ch: c.clientHeight, inner: [...c.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)).length, clipped, out, ellipsis: /…|\.\.\.$/.test(c.innerText.trim()), inStage: b.left >= st.left && b.right <= st.right && b.top >= st.top && b.bottom <= st.bottom }; });
  const CFGS = [...MODELS.map((m) => [m, 'tailgate']), ['TZP-39', 'beet_reloader'], ['TZP-39', 'reloading_auger'], ['TZP-39', 'beet_clamp']];
  for (const [w, h, pass] of [[360, 740, 1], [360, 740, 2], [390, 844, 1]]) {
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
          const gap = Math.min(...now.map((q) => c.r[1] - q.r[3])); res[p.k] = { r: c.r, h: c.r[3] - c.r[1], tap, gap, sh: c.sh, ch: c.ch, text: c.text, clipped: c.clipped, out: c.out };
          t.ok(TITLES[p.k].test(c.title || ''), `${W} abre su propia ficha («${c.title}»)`, c.title);
          t.ok(tap.length === 0 && now.length === 5, `${W} la ficha (${c.r[3] - c.r[1]} px) no tapa el área táctil de ningún punto (separación mínima ${gap} px)${tap.length ? ' — tapa: ' + tap.map((x) => `${x.k} ${x.px} px`).join(', ') : ''}`, { card: c.r, tap, n: now.length, pts: now.map((q) => [q.k, q.r]) });
          t.ok(c.sh <= c.ch + 1 && c.inner === 0, `${W} sin desplazamiento interno (${c.sh}/${c.ch})`, c);
          t.ok(c.clipped.length === 0 && c.out === 0 && !c.ellipsis && c.inStage, `${W} el texto se lee completo y la ficha entra entera en el visor`, { clipped: c.clipped, out: c.out, text: c.text });
          if (pass === 1 && (p.k === 'floor' || p.k === 'rear_unit') && (u !== 'tailgate' || ['TZP-22', 'TZP-39'].includes(model))) await shot(page, `p040-${name}-${model}-${u}-${p.k}`);
          await page.locator('#hotspot-card .hs-close').tap().catch(() => {}); await sleep(350);
        }
        data.p040[`${name}|${model}|${u}|${pass}`] = res;
      }
      clean(log, `[P-040 ${name} p${pass}]`);
    } catch (e) { t.ok(false, `[P-040 ${name} p${pass}] excepción`, String(e).slice(0, 300)); }
    await ctx.close(); save();
  }
});

save(); t.save(); await browser.close();
