// Ronda 3 · Reproducciones: qué corta la secuencia además de lo anunciado; avance de los esparcidores (P-030); ficha del punto «rear unit» por unidad; puntos encimados en celular.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, urlFor, sleep, Tally, CFG, devices } from './r3-lib.mjs';
import { settle } from './r3-verify.mjs';
const only = process.argv[2] || 'all';
const t = new Tally('31-repro' + (only === 'all' ? '' : '-' + only)); const data = {};
const save = () => fs.writeFileSync(path.join(RES, t.name + '-datos.json'), JSON.stringify(data, null, 1));
const browser = await launch();
const sec = async (name, fn) => { if (only !== 'all' && !only.split(',').includes(name)) return; console.log('--', name); try { await fn(); } catch (e) { t.ok(false, `${name}: el guion no pudo terminar`, String(e.stack || e).slice(0, 400)); } save(); };
const g = (page, k) => page.evaluate((k) => { const v = window.__kz.action[k]; return typeof v === 'function' ? v() : v; }, k);

await sec('cortes', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1440, height: 900 } });
  await open(page, urlFor({ model: 'TZP-39' })); await settle(page, 500); data.cortes = {};
  const acts = [
    ['tecla D (cotas)', async () => { await page.keyboard.press('d'); }, async () => { await page.keyboard.press('d'); }],
    ['botón Dimensions', async () => { await page.click('[data-view="show_dimensions"]'); }, async () => { await page.click('[data-view="show_dimensions"]'); }],
    ['tecla T (tractor)', async () => { await page.keyboard.press('t'); }, async () => { await page.keyboard.press('t'); }],
    ['botón Tractor', async () => { await page.click('[data-view="show_vehicle"]'); }, async () => { await page.click('[data-view="show_vehicle"]'); }],
    ['botón Key features', async () => { await page.click('#hotspots-btn'); }, async () => { await page.click('#hotspots-btn'); }],
    ['pestaña Technical data', async () => { await page.click('#tab-technical'); }, async () => { await page.click('#tab-configure'); }],
    ['abrir y cerrar Summary', async () => { await page.click('#summary-button'); await sleep(1500); await page.keyboard.press('Escape'); }, async () => {}],
    ['abrir y cerrar Price details', async () => { await page.click('#price-details-btn'); await sleep(600); await page.keyboard.press('Escape'); }, async () => {}],
    ['Save image', async () => { const dl = page.waitForEvent('download', { timeout: 15000 }).catch(() => null); await page.click('#capture-btn'); await dl; }, async () => {}],
    ['calidad High en el menú ···', async () => { await page.click('#more-btn'); await sleep(300); await page.click('#more-pop >> text=/^High$/'); await sleep(300); await page.keyboard.press('Escape'); }, async () => { await page.click('#more-btn'); await sleep(300); await page.click('#more-pop >> text=/^Low$/'); await page.keyboard.press('Escape'); await settle(page, 800); }],
    ['Rotate automatically', async () => { await page.click('#more-btn'); await sleep(300); await page.click('#more-pop >> text=/Rotate automatically/'); await page.keyboard.press('Escape'); }, async () => { await page.click('#more-btn'); await sleep(300); await page.click('#more-pop >> text=/Rotate automatically/'); await page.keyboard.press('Escape'); }],
    ['Save to compare', async () => { await page.click('#save-compare-btn'); await sleep(600); await page.keyboard.press('Escape'); }, async () => {}],
    ['plegar la tarjeta de precio', async () => { await page.click('.pcard-collapse'); }, async () => { await page.click('.pcard-collapse'); }],
    ['cambiar el tamaño de la ventana', async () => { await page.setViewportSize({ width: 1280, height: 800 }); }, async () => { await page.setViewportSize({ width: 1440, height: 900 }); }],
  ];
  for (const [nm, act, undo] of acts) for (let rep = 0; rep < 2; rep++) {
    try {
      if ((await g(page, 'state')) === 'playing') { await page.evaluate(() => window.__kz.action.stop()); await sleep(400); }
      await page.evaluate(() => document.activeElement.blur()); await page.click('#action-btn'); for (let i = 0; i < 60; i++) { if ((await g(page, 'time')) >= 3) break; await sleep(200); }
      const s0 = { state: await g(page, 'state'), time: await g(page, 'time') };
      await page.evaluate(() => document.activeElement.blur()); await act(); await sleep(1500);
      const s1 = { state: await g(page, 'state'), time: await g(page, 'time'), toast: await page.evaluate(() => [...document.querySelectorAll('#toast .toast-item')].map((e) => e.innerText.trim().slice(0, 100))), live: await page.evaluate(() => document.querySelector('#action-live')?.textContent.trim() || document.querySelector('#live')?.textContent.trim()) };
      data.cortes[`${nm}#${rep}`] = { s0, s1 };
      t.ok(s0.state === 'playing', `Secuencia + ${nm} (${rep + 1}): estaba en marcha`, s0);
      t.ok(s1.state === 'playing' && s1.time > s0.time, `Secuencia + ${nm} (${rep + 1}): la secuencia sigue (no figura entre lo que la corta)`, { s0, s1 });
      if (rep === 0 && s1.state !== 'playing') await page.screenshot({ path: path.join(CAP, `sec-cortada-${nm.replace(/[^a-z]/gi, '_')}.png`) });
      await page.evaluate(() => { if ((typeof window.__kz.action.state === 'function' ? window.__kz.action.state() : window.__kz.action.state) === 'playing') window.__kz.action.stop(); }); await sleep(300); await undo(); await sleep(500);
    } catch (e) { t.ok(false, `Secuencia + ${nm} (${rep + 1}): excepción`, String(e).slice(0, 200)); await page.keyboard.press('Escape').catch(() => {}); }
  }
  await ctx.close();
});

await sec('p030', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1440, height: 900 } }); data.p030 = {};
  for (const u of ['manure_spreader', 'manure_spreader_discs', 'tailgate', 'reloading_auger', 'beet_clamp']) {
    await open(page, urlFor({ model: 'TZP-39', rear_unit: u })); await settle(page, 500);
    const rd = () => page.evaluate(() => { const d = window.__kz.debug(); const a = window.__kz.action; const gg = (v) => (typeof v === 'function' ? v() : v); const pts = (p) => { try { return JSON.stringify(p).slice(0, 260); } catch { return null; } }; return { time: gg(a.time), phase: gg(a.phase), state: gg(a.state), travel: d.travel, action: JSON.stringify(d.action).slice(0, 600), trailerPts: pts(d.trailerPts), tractorPts: pts(d.tractorPts), contact: pts(d.contact), pose: window.__kz.pose().map((x) => Math.round(x * 10) / 10) }; });
    const s0 = await rd(); await page.evaluate(() => document.activeElement.blur()); await page.click('#action-btn'); const run = []; const t0 = Date.now(); let shots = 0;
    while (Date.now() - t0 < 150000) { const s = await rd(); run.push(s); if (s.state !== 'playing') break; if ([6, 10, 14, 18].includes(Math.floor(s.time)) && shots < 4 && !run.some((r, i) => i < run.length - 1 && Math.floor(r.time) === Math.floor(s.time))) { await page.screenshot({ path: path.join(CAP, `p030-${u}-t${Math.floor(s.time)}.png`) }); shots++; } await sleep(350); }
    await sleep(600); const end = await rd(); await page.screenshot({ path: path.join(CAP, `p030-${u}-fin.png`) });
    await page.evaluate(() => window.__kz.action.stop()); await sleep(800); const after = await rd();
    data.p030[u] = { s0, n: run.length, samples: run.filter((_, i) => i % 4 === 0).map((r) => ({ time: Math.round(r.time * 10) / 10, phase: r.phase, travel: r.travel, pose: r.pose })), end, after };
    console.log(u, 'travel0', JSON.stringify(s0.travel), 'max', JSON.stringify(run.map((r) => r.travel).slice(-3)), 'end', JSON.stringify(end.travel), 'after', JSON.stringify(after.travel));
  }
  await ctx.close();
});

await sec('rear_hotspot', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1440, height: 900 } }); data.rear = {};
  const rears = CFG.options.find((o) => o.id === 'rear_unit').values;
  for (const u of rears) {
    await open(page, urlFor({ model: 'TZP-35', rear_unit: u.id })); await settle(page, 400);
    await page.click('#hotspots-btn'); await sleep(500); await page.evaluate(() => window.__kz.camera('rear')); await sleep(2200);
    const h = await page.evaluate(() => { const e = document.querySelector('.hotspot[data-hotspot="rear_unit"]'); const b = e.getBoundingClientRect(); const top = document.elementFromPoint(b.x + 22, b.y + 22); return { op: getComputedStyle(e).opacity, x: Math.round(b.x), y: Math.round(b.y), hit: !!top && (e.contains(top) || top.contains(e)), all: window.__kz.hotspots() }; });
    let card = null; if (h.hit) { await page.click('.hotspot[data-hotspot="rear_unit"]'); await sleep(600); card = await page.evaluate(() => { const c = document.querySelector('#hotspot-card'); return c && !c.hidden && c.getBoundingClientRect().width > 0 ? c.innerText.trim().replace(/\s+/g, ' ') : null; }); await page.screenshot({ path: path.join(CAP, `hotspot-rear-${u.id}.png`) }); await page.keyboard.press('Escape'); }
    data.rear[u.id] = { h, card };
    t.ok(h.hit, `Punto «rear unit» con ${u.id}: se ve y se puede tocar desde la cámara Rear unit`, h);
    t.ok(!!card && card.includes(u.label), `Punto «rear unit» con ${u.id}: la ficha nombra «${u.label}»`, card);
    const figs = { reloading_auger: /4\.5 m|6 t\/min|500/, manure_spreader: /18 m/, manure_spreader_discs: /disc|Grazioli/i, beet_clamp: /900 mm|3 m/, beet_reloader: /4\.5 m|1\.5 m/, tailgate: /tailgate|slide valve/i }[u.id];
    t.ok(!!card && figs.test(card), `Punto «rear unit» con ${u.id}: la ficha trae el dato publicado de esa unidad`, card);
    // vista inicial: cuántos puntos se ven
    await page.evaluate(() => window.__kz.camera('overview')); await sleep(2000); const ov = await page.evaluate(() => window.__kz.hotspots().filter((x) => !x.hidden).map((x) => x.id)); data.rear[u.id].overview = ov;
    t.ok(ov.length === 5, `Vista inicial con ${u.id}: se ven los cinco puntos (se ven ${ov.length}: falta ${['front_wall', 'floor', 'rear_unit', 'drawbar', 'running_gear'].filter((k) => !ov.includes(k)).join(', ') || 'ninguno'})`, ov);
    if (u.id === 'tailgate' || u.id === 'beet_reloader') await page.screenshot({ path: path.join(CAP, `hotspots-vista-inicial-${u.id}.png`) });
  }
  await ctx.close();
});

await sec('movil_puntos', async () => {
  const UA = devices['iPhone 13'].userAgent; data.movil = {};
  for (const [name, vp] of [['320x568', { width: 320, height: 568 }], ['568x320', { width: 568, height: 320 }], ['390x844', { width: 390, height: 844 }]]) for (const pass of [1, 2]) {
    const { ctx, page } = await newPage(browser, { viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA }); const W = `[${name} p${pass}]`;
    try {
      await open(page, BASE); await settle(page, 500); await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:last-config'); });
      await page.locator('#more-btn').tap(); await sleep(400); await page.locator('#more-pop >> text=/Key features/i').first().tap(); await sleep(600); await page.keyboard.press('Escape'); await sleep(300); await page.touchscreen.tap(5, 300).catch(() => {}); await sleep(600);
      const hs = await page.evaluate(() => [...document.querySelectorAll('.hotspot')].filter((e) => getComputedStyle(e).opacity !== '0').map((e) => { const b = e.getBoundingClientRect(); return { k: e.dataset.hotspot, x: b.x, y: b.y, r: b.right, b: b.bottom }; }));
      const ov = []; for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) { const a = hs[i], b = hs[j]; const ix = Math.min(a.r, b.r) - Math.max(a.x, b.x), iy = Math.min(a.b, b.b) - Math.max(a.y, b.y); if (ix > 0 && iy > 0) ov.push({ a: a.k, b: b.k, px: Math.round(ix) + '×' + Math.round(iy), share: Math.round(ix * iy / (44 * 44) * 100) }); }
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `puntos-celular-${name}.png`) });
      const res = {}; for (const h of hs) { await page.touchscreen.tap((h.x + h.r) / 2, (h.y + h.b) / 2); await sleep(600); res[h.k] = await page.evaluate(() => { const c = document.querySelector('#hotspot-card'); return c && !c.hidden && c.getBoundingClientRect().width > 0 ? c.querySelector('h3, h2, strong, b, [id=hotspot-title]')?.innerText.trim() || c.innerText.trim().slice(0, 30) : null; }); const x = page.locator('#hotspot-card button').first(); if (await x.isVisible().catch(() => false)) await x.tap().catch(() => {}); await sleep(300); }
      data.movil[`${name}-p${pass}`] = { hs: hs.map((h) => [h.k, Math.round(h.x), Math.round(h.y)]), ov, res };
      t.ok(ov.every((o) => o.share < 25), `${W} puntos: ninguno encimado con otro en más de un cuarto`, ov);
      const names = { front_wall: /front wall/i, floor: /floor/i, rear_unit: /rear|tailgate|unit/i, drawbar: /drawbar/i, running_gear: /running gear/i };
      for (const h of hs) t.ok(res[h.k] && names[h.k].test(res[h.k]), `${W} punto «${h.k}»: tocar su centro abre su propia ficha`, res[h.k]);
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
    await ctx.close();
  }
});
save(); t.save(); await browser.close();
