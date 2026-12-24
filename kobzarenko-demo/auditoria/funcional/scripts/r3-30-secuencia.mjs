// Ronda 3 · «See it in action» con vista libre (P-027), avance de esparcidores (P-030), leyenda por unidad (P-033), hotspots (P-031) y Productivity (P-038). Escritorio 1440×900.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, urlFor, sleep, Tally, CFG, MODELS } from './r3-lib.mjs';
import { settle } from './r3-verify.mjs';
const only = process.argv[2] || 'all';
const t = new Tally('30-secuencia' + (only === 'all' ? '' : '-' + only)); const data = {};
const save = () => fs.writeFileSync(path.join(RES, t.name + '-datos.json'), JSON.stringify(data, null, 1));
const browser = await launch();
const { ctx, page, log } = await newPage(browser, { viewport: { width: 1440, height: 900 } });
const shot = (n) => page.screenshot({ path: path.join(CAP, n + '.png') }).catch(() => {});
const sec = async (name, fn) => { if (only !== 'all' && !only.split(',').includes(name)) return; console.log('--', name); try { await fn(); } catch (e) { t.ok(false, `${name}: el guion no pudo terminar`, String(e.stack || e).slice(0, 400)); } save(); };
const snap = () => page.evaluate(() => { const a = window.__kz.action; const hud = document.querySelector('#action-hud'); const g = (v) => (typeof v === 'function' ? v() : v); let pose = null, fr = null; try { pose = window.__kz.pose(); fr = window.__kz.frame(); } catch {} return { state: g(a.state), phase: g(a.phase), time: g(a.time), duration: g(a.duration), hud: hud && hud.getBoundingClientRect().width > 0 ? hud.innerText.trim().replace(/\s+/g, ' ') : null, btn: document.querySelector('#action-btn').innerText.trim(), pose: pose && pose.map((x) => Math.round(x * 100) / 100), preset: fr && fr.preset, free: fr && fr.free, wall: performance.now() }; });
const play = async () => { await page.click('#action-btn'); await sleep(300); };
const stopIf = async () => { const s = await snap(); if (s.state === 'playing') { await page.evaluate(() => window.__kz.action.stop()); await sleep(400); } };
const waitTime = async (sec, cap = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < cap) { const s = await snap(); if (s.state !== 'playing' || s.time >= sec) return s; await sleep(250); } return snap(); };
const stageBox = () => page.evaluate(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });

await sec('p027', async () => {
  await open(page, urlFor({ model: 'TZP-39' })); await settle(page, 600);
  data.p027 = {};
  const sb = await stageBox(); const cx = sb.x + sb.w * 0.55, cy = sb.y + sb.h * 0.45;
  // (a) arrastrar con el mouse durante la secuencia: 3 pasadas
  for (let rep = 0; rep < 3; rep++) {
    await stopIf(); await play(); const a0 = await waitTime(4);
    await page.mouse.move(cx, cy); await page.mouse.down(); for (let i = 1; i <= 10; i++) { await page.mouse.move(cx + i * 15, cy + i * 2); await sleep(30); } await page.mouse.up();
    await sleep(300); const a1 = await snap(); await sleep(2000); const a2 = await snap();
    const wall = (a2.wall - a0.wall) / 1000; const adv = a2.time - a0.time;
    data.p027['drag' + rep] = { a0, a1, a2, wall, adv };
    t.eq(a1.state, 'playing', `P-027 arrastre (${rep + 1}): la secuencia sigue en marcha`);
    t.ok(adv > 0 && adv <= wall * 1.6 + 1, `P-027 arrastre (${rep + 1}): el tiempo avanza normal, sin salto (${a0.time.toFixed(1)} → ${a2.time.toFixed(1)} s en ${wall.toFixed(1)} s de reloj)`, { adv, wall });
    t.ok(JSON.stringify(a1.pose) !== JSON.stringify(a0.pose), `P-027 arrastre (${rep + 1}): la vista giró con el arrastre`, { p0: a0.pose, p1: a1.pose });
    if (rep === 0) await shot('p027-arrastre-en-marcha');
  }
  // (b) cámaras por menú y por tecla, rueda, flechas, durante la secuencia
  await stopIf(); await play(); let prev = await waitTime(3);
  for (const [nm, act] of [
    ['menú Cameras → Inside', async () => { await page.click('#cam-btn'); await sleep(300); await page.click('#cam-pop [data-camera="inside"]'); }],
    ['tecla 3', async () => { await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('3'); }],
    ['menú Cameras → Top', async () => { await page.click('#cam-btn'); await sleep(300); await page.click('#cam-pop [data-camera="top"]'); }],
    ['rueda del mouse', async () => { await page.mouse.move(cx, cy); await page.mouse.wheel(0, -400); await sleep(200); await page.mouse.wheel(0, 300); }],
    ['flechas con foco en el 3D', async () => { await page.focus('#stage canvas, #stage').catch(() => {}); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('+'); }],
    ['Dimensions (D)', async () => { await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('d'); await sleep(300); await page.keyboard.press('d'); }],
    ['Key features (H)', async () => { await page.keyboard.press('h'); await sleep(300); await page.keyboard.press('h'); }],
  ]) {
    let s0 = await snap(); if (s0.state !== 'playing' || s0.time > s0.duration - 6) { await stopIf(); await play(); s0 = await waitTime(3); }
    await act(); await sleep(1200); const s1 = await snap();
    data.p027[nm] = { s0, s1 };
    t.eq(s1.state, 'playing', `P-027 ${nm}: la secuencia sigue en marcha`);
    t.ok(s1.time > s0.time && s1.time - s0.time <= (s1.wall - s0.wall) / 1000 * 1.6 + 1, `P-027 ${nm}: el tiempo sigue, sin volver a cero ni saltar`, { t0: s0.time, t1: s1.time, wall: (s1.wall - s0.wall) / 1000 });
    if (/Inside/.test(nm)) { t.eq(s1.preset, 'inside', 'P-027: la cámara Inside queda puesta durante la secuencia'); await sleep(1500); await shot('p027-inside-en-marcha'); }
    if (/Top/.test(nm)) await shot('p027-top-en-marcha');
  }
  // (c) lo que sí la corta
  for (const [nm, act] of [
    ['botón Stop', async () => { await page.click('#action-btn'); }],
    ['Escape', async () => { await page.keyboard.press('Escape'); }],
    ['cambiar de escena (Studio)', async () => { await page.click('.seg-btn:has-text("Studio")'); }],
    ['cambiar de paso', async () => { await page.click('.step-btn[data-step="body"]'); }],
    ['cambiar una opción', async () => { await page.click('label[for="opt-extensions"]'); }],
    ['tecla A', async () => { await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('a'); }],
  ]) {
    await stopIf(); await sleep(300); await play(); const s0 = await waitTime(2.5);
    const btn0 = s0.btn; await act(); await sleep(1500); const s1 = await snap();
    data.p027['corta: ' + nm] = { s0, s1 };
    t.eq(s0.state, 'playing', `P-027 corte con ${nm}: estaba en marcha`);
    t.ok(s1.state === 'idle' && s1.time === 0, `P-027 corte con ${nm}: la secuencia se detiene y vuelve a cero`, { state: s1.state, time: s1.time, btn: s1.btn, btn0 });
    await settle(page, 300);
  }
  await page.click('.seg-btn:has-text("Field")').catch(() => {}); await settle(page, 300);
  // (d) llega al final mientras se gira sin parar
  await open(page, urlFor({ model: 'TZP-39' })); await settle(page, 400);
  await play(); const run = []; const t0 = Date.now(); let k = 0;
  while (Date.now() - t0 < 240000) { const s = await snap(); run.push({ at: (Date.now() - t0) / 1000, state: s.state, time: s.time, phase: s.phase, hud: s.hud }); if (s.state !== 'playing') break; await page.mouse.move(cx, cy); await page.mouse.down(); for (let i = 1; i <= 6; i++) { await page.mouse.move(cx + (k % 2 ? -1 : 1) * i * 12, cy); await sleep(25); } await page.mouse.up(); k++; await sleep(500); }
  data.p027.girando = { n: run.length, last: run[run.length - 1], phases: [...new Set(run.map((r) => r.phase))], huds: [...new Set(run.map((r) => r.hud))] };
  const jumps = run.slice(1).map((r, i) => ({ dt: r.time - run[i].time, dw: r.at - run[i].at, at: r.at })).filter((j) => j.dt > j.dw * 1.6 + 1.5);
  t.eq(run[run.length - 1].state, 'done', 'P-027: girando la vista todo el tiempo, la secuencia llega al final');
  t.ok(jumps.length === 0, 'P-027: girando todo el tiempo no hay saltos de tiempo', jumps.slice(0, 5));
  t.ok(data.p027.girando.phases.length >= 4, 'P-027: girando todo el tiempo pasa por todas las etapas', data.p027.girando.phases);
});

await sec('unidades', async () => {
  data.unidades = {};
  const rears = CFG.options.find((o) => o.id === 'rear_unit').values.map((v) => v.id);
  for (const u of rears) {
    await open(page, urlFor({ model: 'TZP-39', rear_unit: u })); await settle(page, 500);
    const d0 = await page.evaluate(() => { try { return window.__kz.debug(); } catch (e) { return null; } });
    await play(); const run = []; const t0 = Date.now(); let lastHud = null; let shots = 0;
    while (Date.now() - t0 < 200000) { const s = await snap(); let dbg = null; if (run.length % 4 === 0) dbg = await page.evaluate(() => { try { const d = window.__kz.debug(); return JSON.stringify(d).length < 6000 ? d : Object.fromEntries(Object.entries(d).filter(([k, v]) => typeof v !== 'object' || JSON.stringify(v).length < 300)); } catch (e) { return null; } }); run.push({ at: (Date.now() - t0) / 1000, state: s.state, time: s.time, phase: s.phase, hud: s.hud, pose: s.pose, dbg }); if (s.hud && s.hud !== lastHud && shots < 7) { lastHud = s.hud; await sleep(700); await shot(`sec-${u}-${++shots}`); } if (s.state !== 'playing') break; await sleep(450); }
    const huds = [...new Set(run.map((r) => r.hud).filter(Boolean))];
    data.unidades[u] = { duration: run[0] && (await snap()).duration, huds, phases: [...new Set(run.map((r) => r.phase))], end: run[run.length - 1].state, secs: run[run.length - 1].at, d0keys: d0 && Object.keys(d0), dbgFirst: run.find((r) => r.dbg)?.dbg, dbgMid: run[Math.floor(run.length / 2) - (Math.floor(run.length / 2) % 4)]?.dbg, dbgLast: [...run].reverse().find((r) => r.dbg)?.dbg };
    t.eq(run[run.length - 1].state, 'done', `Secuencia ${u}: llega al final`);
    t.ok(huds.length >= 3, `Secuencia ${u}: la leyenda cambia por etapa`, huds);
    const all = huds.join(' | ');
    const expect = { tailgate: /gate|tailgate/i, reloading_auger: /auger|6 t\/min|4\.5 m/i, manure_spreader: /18 m|spread/i, manure_spreader_discs: /24 m|disc|spread/i, beet_clamp: /clamp|conveyor|beet/i, beet_reloader: /reload|truck|beet|4\.5 m/i }[u];
    t.ok(expect.test(all), `P-033 ${u}: la leyenda habla de esta unidad trasera`, all.slice(0, 400));
    t.ok(/\d/.test(all.replace(/Stage \d/gi, '')), `P-033 ${u}: la leyenda trae cifras`, all.slice(0, 400));
    if (u !== 'tailgate') t.ok(!/Opening the rear gate/i.test(all), `P-033 ${u}: no dice «Opening the rear gate»`, all.slice(0, 200));
    t.ok(!/undefined|NaN|null/.test(all), `Secuencia ${u}: leyenda sin textos rotos`, all.slice(0, 300));
  }
  // P-030: los esparcidores avanzan
  for (const u of ['manure_spreader', 'manure_spreader_discs', 'tailgate']) {
    const D = data.unidades[u]; t.note(`P-030 datos de __kz.debug() en ${u}`, { keys: D.d0keys, first: D.dbgFirst, mid: D.dbgMid, last: D.dbgLast });
  }
});

await sec('hotspots', async () => {
  await page.evaluate(() => { try { localStorage.removeItem('kobzarenko-tzp:last-config'); } catch {} });
  await open(page, urlFor({ model: 'TZP-39' })); await settle(page, 500); data.hotspots = {};
  const on = () => page.evaluate(() => (typeof window.__kz.hotspotsOn === 'function' ? window.__kz.hotspotsOn() : window.__kz.hotspotsOn));
  t.eq(await on(), false, 'Hotspots: apagados al abrir');
  await page.click('#hotspots-btn'); await sleep(1000);
  t.eq(await on(), true, 'Hotspots: el botón Key features los enciende');
  t.eq(await page.getAttribute('#hotspots-btn', 'aria-pressed'), 'true', 'Hotspots: el botón queda marcado (aria-pressed)');
  const hs = await page.evaluate(() => [...document.querySelectorAll('.hotspot')].map((e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { k: e.dataset.hotspot, aria: e.getAttribute('aria-label'), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), shown: b.width > 0 && cs.visibility !== 'hidden' && cs.opacity !== '0' && !e.hidden, op: cs.opacity, hit: !!top && (e.contains(top) || top.contains(e)), exp: e.getAttribute('aria-expanded'), tab: e.tabIndex }; }));
  data.hotspots.list = hs; data.hotspots.kz = await page.evaluate(() => { try { return window.__kz.hotspots(); } catch (e) { return String(e); } });
  t.eq(hs.length, 5, 'Hotspots: hay cinco puntos');
  t.eq(hs.map((h) => h.k).sort().join(), 'drawbar,floor,front_wall,rear_unit,running_gear', 'Hotspots: son los cinco anunciados');
  t.ok(hs.every((h) => h.aria && h.aria.length > 3), 'Hotspots: cada punto tiene nombre accesible', hs.map((h) => h.aria));
  await shot('hotspots-encendidos');
  for (const h of hs) {
    if (!h.shown || !h.hit) { t.note(`Hotspot «${h.k}» no visible o tapado en la vista general`, h); continue; }
    await page.click(`.hotspot[data-hotspot="${h.k}"]`); await sleep(700);
    const card = await page.evaluate(() => { const c = document.querySelector('#hotspot-card'); if (!c || c.hidden || c.getBoundingClientRect().width === 0) return null; const r = c.getBoundingClientRect(); const st = document.querySelector('#stage').getBoundingClientRect(); return { text: c.innerText.trim(), rect: [Math.round(r.x), Math.round(r.y), Math.round(r.right), Math.round(r.bottom)], stage: [Math.round(st.x), Math.round(st.y), Math.round(st.right), Math.round(st.bottom)], role: c.getAttribute('role'), label: c.getAttribute('aria-label') || c.getAttribute('aria-labelledby'), focus: document.activeElement.id || document.activeElement.className.toString().slice(0, 30), btns: [...c.querySelectorAll('button')].map((b) => b.innerText.trim() || b.getAttribute('aria-label')) }; });
    data.hotspots[h.k] = card;
    t.ok(!!card && card.text.length > 40, `Hotspot «${h.k}»: el clic abre una ficha con texto`, card);
    if (card) { t.ok(card.rect[0] >= card.stage[0] - 1 && card.rect[2] <= card.stage[2] + 1 && card.rect[1] >= card.stage[1] - 1 && card.rect[3] <= card.stage[3] + 1, `Hotspot «${h.k}»: la ficha queda dentro del visor`, card); t.ok(!/undefined|NaN|\bnull\b|[a-z]+_[a-z]+/.test(card.text), `Hotspot «${h.k}»: ficha sin textos rotos`, card.text.slice(0, 200)); await shot(`hotspot-${h.k}`); }
    await page.keyboard.press('Escape'); await sleep(400);
    const closed = await page.evaluate(() => { const c = document.querySelector('#hotspot-card'); return !c || c.hidden || c.getBoundingClientRect().width === 0; });
    t.ok(closed, `Hotspot «${h.k}»: Escape cierra la ficha`);
    t.eq(await on(), true, `Hotspot «${h.k}»: Escape cierra la ficha pero no apaga los puntos`);
  }
  // teclado: Tab llega a un punto y Enter abre
  const first = hs.find((h) => h.shown);
  if (first) { await page.focus(`.hotspot[data-hotspot="${first.k}"]`); await page.keyboard.press('Enter'); await sleep(600); const c = await page.evaluate(() => { const c = document.querySelector('#hotspot-card'); return c && !c.hidden && c.getBoundingClientRect().width > 0 ? c.innerText.trim().slice(0, 80) : null; }); t.ok(!!c, 'Hotspots: con teclado (foco + Enter) se abre la ficha', c); const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle + ' ' + s.outlineWidth; }); await page.keyboard.press('Escape'); await sleep(300); const back = await page.evaluate(() => document.activeElement.dataset?.hotspot || document.activeElement.id || document.activeElement.tagName); t.ok(back === first.k || back === 'hotspots-btn', 'Hotspots: al cerrar con Escape el foco vuelve al punto', back); }
  // el contenido cambia con la configuración
  const before = data.hotspots.rear_unit?.text || null;
  await page.evaluate(() => window.__kz.set({ rear_unit: 'manure_spreader_discs' })); await settle(page, 500);
  const h2 = await page.evaluate(() => { const e = document.querySelector('.hotspot[data-hotspot="rear_unit"]'); const b = e.getBoundingClientRect(); return { on: (typeof window.__kz.hotspotsOn === 'function' ? window.__kz.hotspotsOn() : window.__kz.hotspotsOn), shown: b.width > 0 }; });
  if (h2.on && h2.shown) { await page.click('.hotspot[data-hotspot="rear_unit"]').catch(() => {}); await sleep(600); const tx = await page.evaluate(() => document.querySelector('#hotspot-card')?.innerText.trim()); data.hotspots.rear_discs = tx; t.ok(!!tx && /disc|spread|Grazioli/i.test(tx), 'Hotspot rear_unit: la ficha habla de la unidad elegida (discos)', tx && tx.slice(0, 250)); t.ok(tx !== before, 'Hotspot rear_unit: el texto cambia al cambiar la unidad trasera', { before: before && before.slice(0, 100), tx: tx && tx.slice(0, 100) }); await page.keyboard.press('Escape'); }
  else t.note('Hotspots tras cambiar la unidad trasera', h2);
  // H apaga y prende; no actúa escribiendo en un campo
  await page.evaluate(() => document.activeElement.blur()); const o0 = await on(); await page.keyboard.press('h'); await sleep(500); const o1 = await on(); await page.keyboard.press('h'); await sleep(500); const o2 = await on();
  t.ok(o1 === !o0 && o2 === o0, 'Hotspots: la tecla H los apaga y los prende', { o0, o1, o2 });
  await page.click('#quote-button'); await sleep(500); await page.type('#q-name', 'Hh'); await sleep(300); t.eq(await on(), o2, 'Hotspots: H escrita en un campo de texto no los cambia'); await page.keyboard.press('Escape'); await sleep(300);
  // con la secuencia en marcha y en otras cámaras siguen en su lugar o se ocultan, pero no quedan flotando fuera del visor
  if (!(await on())) { await page.click('#hotspots-btn'); await sleep(500); }
  for (const cam of ['side', 'rear', 'axles', 'drawbar', 'top', 'inside', 'overview']) {
    await page.evaluate((c) => window.__kz.camera(c), cam).catch(() => {}); await sleep(1500);
    const st = await page.evaluate(() => { const s = document.querySelector('#stage').getBoundingClientRect(); return [...document.querySelectorAll('.hotspot')].map((e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); const shown = b.width > 0 && cs.visibility !== 'hidden' && cs.opacity !== '0' && !e.hidden; const tb = document.querySelector('.toolbar, #toolbar, .tb')?.getBoundingClientRect(); return { k: e.dataset.hotspot, shown, inside: b.x >= s.x - 1 && b.right <= s.right + 1 && b.y >= s.y - 1 && b.bottom <= s.bottom + 1, x: Math.round(b.x), y: Math.round(b.y) }; }); });
    data.hotspots['cam-' + cam] = st;
    t.ok(st.filter((h) => h.shown).every((h) => h.inside), `Hotspots cámara ${cam}: los puntos visibles quedan dentro del visor`, st);
    // no tapan la barra ni la tarjeta de precio: el botón Order sigue cliqueable
    const blocked = await page.evaluate(() => ['#quote-button', '#summary-button', '#action-btn', '#cam-btn', '#more-btn'].filter((sel) => { const e = document.querySelector(sel); const b = e.getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !(top && (e.contains(top) || top.contains(e))); }));
    t.ok(blocked.length === 0, `Hotspots cámara ${cam}: no tapan los botones del visor`, blocked);
    if (['side', 'inside', 'top'].includes(cam)) await shot(`hotspots-cam-${cam}`);
  }
});

await sec('productividad', async () => {
  data.prod = {};
  const num = (s) => Number(String(s).replace(/[^\d.]/g, ''));
  for (const model of MODELS) {
    await open(page, urlFor({ model })); await settle(page, 300);
    await page.click('#tab-productivity'); await sleep(500);
    const M = CFG.models.find((m) => m.id === model);
    const rd = () => page.evaluate(() => { const p = document.querySelector('#pane-productivity'); const v = (id) => Number(document.querySelector('#prod-' + id).value); return { text: p.innerText, distance: v('distance_km'), speed: v('speed_kmh'), load: v('load_min'), unload: v('unload_min'), density: v('density_kg_m3'), hours: (() => { const e = [...p.querySelectorAll('input')].find((i) => /hour|day/i.test(i.id)); return e ? Number(e.value) : null; })(), ids: [...p.querySelectorAll('input')].map((i) => i.id) }; });
    const chk = (d, W) => {
      const vol = M.volume_m3 ?? M.volume; const pay = (M.payload_kg ?? M.payload) / (M.payload_kg ? 1000 : 1);
      const hours = d.hours ?? 10; const cyc = d.load + 2 * d.distance / d.speed * 60 + d.unload; const tph = 60 / cyc; const tonTrip = Math.min(vol * d.density / 1000, pay); const m3Trip = tonTrip >= pay && vol * d.density / 1000 > pay ? pay * 1000 / d.density : vol; const trips = Math.floor(hours * 60 / cyc + 1e-9);
      const T = d.text.replace(/\s+/g, ' ');
      const g = (re) => { const m = T.match(re); return m ? num(m[1]) : NaN; };
      const got = { cyc: g(/Cycle time ([\d.,]+) min/), tripsH: g(/Trips per hour ([\d.,]+)/i), tH: g(/Per hour ([\d.,]+) t/), m3H: g(/Per hour [\d.,]+ t · ([\d.,]+) m³/), trips: g(/Complete trips per day ([\d.,]+)/), tDay: g(/Per working day ([\d.,]+) t/), m3Day: g(/Per working day [\d.,]+ t · ([\d.,]+) m³/), load: g(/Load per trip ([\d.,]+) t/), loadM3: g(/Load per trip [\d.,]+ t · ([\d.,]+) m³/) };
      const exp = { cyc, tripsH: tph, tH: tph * tonTrip, m3H: tph * m3Trip, trips, tDay: trips * tonTrip, m3Day: trips * m3Trip, load: tonTrip, loadM3: m3Trip };
      for (const k of Object.keys(exp)) t.ok(Math.abs(got[k] - exp[k]) <= Math.max(0.06, Math.abs(exp[k]) * 0.012) + (k === 'cyc' || k === 'load' || k === 'loadM3' || k.endsWith('Day') ? 0.5 : 0), `${W}: ${k} = ${exp[k].toFixed(2)} según la fórmula que la pantalla declara`, { got: got[k], exp: exp[k], d: { ...d, text: undefined } });
      t.ok(T.includes(`${vol} m³`) && T.includes(`${pay} t payload`), `${W}: muestra el volumen y la carga publicados del modelo`, T.slice(0, 200));
      t.ok(got.load <= pay + 0.01, `${W}: las toneladas por viaje no pasan la carga útil`, got.load);
      t.ok(!/undefined|NaN|Infinity|\bnull\b/.test(T), `${W}: sin textos rotos`, (T.match(/.{20}(undefined|NaN|Infinity|null).{20}/) || [])[0]);
      return { got, exp };
    };
    const d0 = await rd(); data.prod[model] = { d0: { ...d0, text: undefined }, r0: chk(d0, `Productivity ${model} (valores iniciales)`) };
    if (model === MODELS[0]) data.prod.text = d0.text;
    // mover los controles con el teclado
    await page.focus('#prod-distance_km'); for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight');
    await page.focus('#prod-density_kg_m3'); for (let i = 0; i < 25; i++) await page.keyboard.press('ArrowRight');
    await page.focus('#prod-speed_kmh'); for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft');
    await sleep(400); const d1 = await rd(); data.prod[model].r1 = chk(d1, `Productivity ${model} (tras mover distancia, densidad y velocidad con teclado)`);
    t.ok(d1.distance !== d0.distance && d1.density !== d0.density && d1.speed !== d0.speed, `Productivity ${model}: los controles responden al teclado`, { d0: [d0.distance, d0.density, d0.speed], d1: [d1.distance, d1.density, d1.speed] });
    // extremos
    await page.focus('#prod-density_kg_m3'); await page.keyboard.press('End'); await page.focus('#prod-distance_km'); await page.keyboard.press('Home'); await page.focus('#prod-load_min'); await page.keyboard.press('Home'); await page.focus('#prod-unload_min'); await page.keyboard.press('Home'); await page.focus('#prod-speed_kmh'); await page.keyboard.press('End');
    await sleep(400); const d2 = await rd(); data.prod[model].r2 = chk(d2, `Productivity ${model} (extremos: densidad máxima, tiempos mínimos)`);
    // atajo de densidad con clic
    await page.click('#pane-productivity button:has-text("Maize silage")'); await sleep(400); const d3 = await rd(); t.eq(d3.density, 400, `Productivity ${model}: el atajo «Maize silage» pone 400 kg/m³`); chk(d3, `Productivity ${model} (atajo Maize silage)`);
    if (model === 'TZP-39') await shot('productivity-TZP-39');
    await page.click('#pane-productivity button:has-text("Reset")'); await sleep(400); const d4 = await rd();
    t.ok(d4.distance === d0.distance && d4.density === d0.density && d4.speed === d0.speed && d4.load === d0.load, `Productivity ${model}: «Reset to starting values» vuelve al inicio`, { d4: { ...d4, text: undefined } });
    // no cambia el precio ni la configuración
    const st = await page.evaluate(() => ({ total: window.__kz.total, q: window.__kz.state().query }));
    t.ok(!/prod|distance|density/.test(st.q), `Productivity ${model}: no ensucia el link de la configuración`, st.q);
  }
  // cambia con el modelo sin recargar
  await page.click('#tab-configure'); await sleep(300); await page.evaluate(() => window.__kz.set({ model: 'TZP-22' })); await settle(page, 400); await page.click('#tab-productivity'); await sleep(400);
  const tx = await page.evaluate(() => document.querySelector('#pane-productivity').innerText); t.ok(/TZP-22/.test(tx) && /22 m³/.test(tx), 'Productivity: sigue al modelo elegido sin recargar', tx.slice(0, 200));
});

data.console = log.console.filter((c) => !/GPU stall|ReadPixels/.test(c.text)).slice(0, 10); data.pageerror = log.pageerror.slice(0, 10); data.bad = log.bad.slice(0, 10);
t.ok(data.pageerror.length === 0, 'Sin errores de JavaScript durante las pruebas', data.pageerror);
t.ok(data.console.filter((c) => c.type === 'error').length === 0, 'Sin errores de consola durante las pruebas', data.console);
save(); t.save({ data: undefined });
await ctx.close(); await browser.close();
