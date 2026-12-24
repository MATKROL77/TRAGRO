// Ronda 3 · Barra del visor en escritorio (1280×800, 1366×768, 1024×768 y otros) y cotas con dos decimales / alto real con cinta.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, urlFor, sleep, Tally, CFG, MODELS, valueAllowed } from './r3-lib.mjs';
import { settle } from './r3-verify.mjs';
const only = process.argv[2] || 'all';
const t = new Tally('40-barra-cotas' + (only === 'all' ? '' : '-' + only)); const data = {};
const save = () => fs.writeFileSync(path.join(RES, t.name + '-datos.json'), JSON.stringify(data, null, 1));
const browser = await launch();
const sec = async (name, fn) => { if (only !== 'all' && !only.split(',').includes(name)) return; console.log('--', name); try { await fn(); } catch (e) { t.ok(false, `${name}: el guion no pudo terminar`, String(e.stack || e).slice(0, 400)); } save(); };

const barInfo = (page) => page.evaluate(() => {
  const st = document.querySelector('#stage').getBoundingClientRect(); const R = (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), r: Math.round(b.right), b: Math.round(b.bottom) }; };
  const vis = (e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0'; };
  const btns = [...document.querySelectorAll('.tb-btn, .seg-btn')].filter(vis).map((e) => { const b = e.getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); const lab = [...e.querySelectorAll('span, b')].filter((s) => s.children.length === 0 && s.innerText.trim() && vis(s)).map((s) => ({ t: s.innerText.trim(), cut: s.scrollWidth > s.clientWidth + 1 || s.getBoundingClientRect().right > b.right + 1, ell: getComputedStyle(s).textOverflow })); return { nm: (e.id || e.getAttribute('aria-label') || e.innerText).trim().slice(0, 24), text: e.innerText.trim().replace(/\s+/g, ' '), ...R(e), hit: !!top && (e.contains(top) || top.contains(e)), topEl: top ? (top.id || top.className || top.tagName).toString().slice(0, 30) : null, cut: e.scrollWidth > e.clientWidth + 1, lab, inPop: !!e.closest('#more-pop, #cam-pop') }; }).filter((b) => !b.inPop);
  const others = ['#compare-fab', '#action-hud', '.pcard, #pricebox, .price-card', '.help-pill, #help-pill', '#hotspot-card', '#toast .toast-item', '.rebuild-pill'].flatMap((sel) => [...document.querySelectorAll(sel)].filter(vis).map((e) => ({ sel, ...R(e) })));
  return { stage: R(document.querySelector('#stage')), btns, others, vw: innerWidth, vh: innerHeight, docOverflow: document.documentElement.scrollWidth - innerWidth };
});
function checkBar(W, m) {
  const S = m.stage;
  t.ok(m.btns.length >= 8, `${W}: la barra muestra sus botones (${m.btns.length})`, m.btns.map((b) => b.nm));
  const out = m.btns.filter((b) => b.x < S.x - 1 || b.r > S.r + 1 || b.y < S.y - 1 || b.b > Math.min(S.b, m.vh) + 1);
  t.ok(out.length === 0, `${W}: ningún botón de la barra fuera del visor`, out);
  const ov = []; for (let i = 0; i < m.btns.length; i++) for (let j = i + 1; j < m.btns.length; j++) { const a = m.btns[i], b = m.btns[j]; if (a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1) ov.push([a.nm, b.nm]); }
  t.ok(ov.length === 0, `${W}: sin botones encimados entre sí`, ov);
  const ov2 = []; for (const a of m.btns) for (const o of m.others) if (a.x < o.r - 1 && o.x < a.r - 1 && a.y < o.b - 1 && o.y < a.b - 1) ov2.push([a.nm, o.sel]);
  t.ok(ov2.length === 0, `${W}: la barra no se encima con otros carteles del visor`, ov2);
  const nohit = m.btns.filter((b) => !b.hit); t.ok(nohit.length === 0, `${W}: todos los botones cliqueables en su centro`, nohit.map((b) => [b.nm, b.topEl]));
  const cut = m.btns.filter((b) => b.cut || b.lab.some((l) => l.cut)); t.ok(cut.length === 0, `${W}: ningún texto de botón cortado`, cut.map((b) => [b.nm, b.text]));
  t.ok(m.docOverflow <= 1, `${W}: sin desplazamiento horizontal de página`, m.docOverflow);
  const small = m.btns.filter((b) => b.r - b.x < 40 || b.b - b.y < 40); t.ok(small.length === 0, `${W}: botones de al menos 40 px`, small.map((b) => [b.nm, b.r - b.x, b.b - b.y]));
}
await sec('barra', async () => {
  data.barra = {};
  for (const [w, h] of [[1280, 800], [1366, 768], [1024, 768], [1440, 900], [1920, 1080], [1100, 700], [900, 700]]) {
    const { ctx, page } = await newPage(browser, { viewport: { width: w, height: h } });
    const V = `Barra ${w}×${h}`; const shot = (n) => page.screenshot({ path: path.join(CAP, `barra-${w}x${h}-${n}.png`) }).catch(() => {});
    try {
      await open(page, urlFor({ model: 'TZP-39', rear_unit: 'manure_spreader' })); await settle(page, 600);
      let m = await barInfo(page); data.barra[`${w}x${h}`] = { reposo: m }; checkBar(`${V} en reposo`, m); await shot('reposo');
      // todos los interruptores encendidos
      await page.click('[data-view="show_dimensions"]').catch(() => {}); await page.click('#hotspots-btn').catch(async () => { await page.click('#more-btn'); await sleep(300); await page.click('#more-pop >> text=/Key features/i').catch(() => {}); await page.keyboard.press('Escape'); }); await sleep(900);
      m = await barInfo(page); data.barra[`${w}x${h}`].encendido = m; checkBar(`${V} con cotas y puntos encendidos`, m); await shot('cotas-puntos');
      await page.click('[data-view="show_dimensions"]').catch(() => {}); await page.keyboard.press('h').catch(() => {}); await sleep(400);
      // secuencia en marcha
      await page.click('#action-btn'); await sleep(2500);
      m = await barInfo(page); data.barra[`${w}x${h}`].marcha = m; checkBar(`${V} con la secuencia en marcha`, m); await shot('marcha');
      const hud = m.others.find((o) => o.sel === '#action-hud'); t.ok(!!hud && hud.x >= m.stage.x - 1 && hud.r <= m.stage.r + 1 && hud.y >= m.stage.y - 1, `${V}: la leyenda de la secuencia queda dentro del visor`, hud);
      await page.evaluate(() => window.__kz.action.seek ? window.__kz.action.seek((typeof window.__kz.action.duration === 'function' ? window.__kz.action.duration() : window.__kz.action.duration) - 0.5) : null).catch(() => {});
      for (let i = 0; i < 40; i++) { const s = await page.evaluate(() => { const a = window.__kz.action.state; return typeof a === 'function' ? a() : a; }); if (s !== 'playing') break; await sleep(500); }
      await sleep(500); m = await barInfo(page); data.barra[`${w}x${h}`].fin = m; checkBar(`${V} con la secuencia terminada («Play again»)`, m); await shot('fin');
      await page.evaluate(() => window.__kz.action.stop()); await sleep(500);
      // menús
      for (const [btn, pop] of [['#cam-btn', '#cam-pop'], ['#more-btn', '#more-pop']]) {
        await page.click(btn); await sleep(500);
        const p = await page.evaluate((pop) => { const e = document.querySelector(pop); const r = e.getBoundingClientRect(); const st = document.querySelector('#stage').getBoundingClientRect(); const items = [...e.querySelectorAll('button,[role^=menuitem],[role=switch],[role=radio]')].filter((x) => x.getBoundingClientRect().width > 0).map((x) => { const b = x.getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { nm: (x.innerText || x.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30), hit: !!top && (x.contains(top) || top.contains(x)), cut: x.scrollWidth > x.clientWidth + 1 }; }); return { rect: [Math.round(r.x), Math.round(r.y), Math.round(r.right), Math.round(r.bottom)], stage: [Math.round(st.x), Math.round(st.y), Math.round(st.right), Math.round(st.bottom)], items, sh: e.scrollHeight, ch: e.clientHeight }; }, pop);
        data.barra[`${w}x${h}`][pop] = p;
        t.ok(p.rect[0] >= p.stage[0] - 1 && p.rect[2] <= p.stage[2] + 1 && p.rect[1] >= p.stage[1] - 1 && p.rect[3] <= p.stage[3] + 1, `${V} menú ${pop}: dentro del visor`, p);
        t.ok(p.items.every((i) => i.hit && !i.cut) && p.sh <= p.ch + 1, `${V} menú ${pop}: todos los ítems a la vista, cliqueables y sin cortar`, p.items.filter((i) => !i.hit || i.cut));
        await shot('menu-' + pop.replace('#', '')); await page.keyboard.press('Escape'); await sleep(300);
      }
      // tarjeta de precio plegada
      await page.click('.pcard-collapse').catch(() => {}); await sleep(500); m = await barInfo(page); checkBar(`${V} con la tarjeta de precio plegada`, m); await shot('precio-plegado');
    } catch (e) { t.ok(false, `${V}: excepción`, String(e).slice(0, 300)); }
    await ctx.close(); save();
  }
});

await sec('cotas', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1440, height: 900 } });
  const S = CFG.shared; const std = S.tyres['560_60_r22_5']; data.cotas = {};
  const r2 = (v) => (Math.round(Math.round(v * 1000) / 10) / 100).toFixed(2);
  await open(page, BASE); await settle(page, 500);
  const dimOn = async () => { if ((await page.getAttribute('[data-view="show_dimensions"]', 'aria-pressed')) !== 'true') { await page.click('[data-view="show_dimensions"]'); await sleep(600); } };
  await dimOn();
  const rears = CFG.options.find((o) => o.id === 'rear_unit').values.map((v) => v.id);
  const labels = () => page.evaluate(() => [...document.querySelectorAll('.dim-label')].filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' && getComputedStyle(e).opacity !== '0').map((e) => e.innerText.trim().replace(/\s+/g, ' ')));
  let n = 0;
  for (const model of MODELS) {
    const M = CFG.models.find((m) => m.id === model); const tyres = Object.keys(S.tyres).filter((ty) => valueAllowed('tyres', ty, model));
    const combos = []; for (const ty of tyres) for (const ext of [false, true]) combos.push({ tyres: ty, extensions: ext, rear_unit: rears[(n++) % rears.length] });
    for (const c of combos) {
      await page.evaluate((s) => window.__kz.set(s), { model, cover: 'none', ...c }); await settle(page, 350); await dimOn();
      const ls = await labels(); const T = S.tyres[c.tyres]; const W = `Cotas ${model} ${c.tyres}${c.extensions ? ' +ext' : ''} ${c.rear_unit}`;
      const wExp = M.width_m + (T.width_m - std.width_m), hExp = M.height_m + (T.diameter_m - std.diameter_m) + (c.extensions ? 0.38 : 0);
      const wEst = c.tyres !== '560_60_r22_5' && Math.abs(T.width_m - std.width_m) > 1e-9, hEst = c.extensions || Math.abs(T.diameter_m - std.diameter_m) > 1e-9;
      const Ls = ls.filter((l) => /^L /.test(l)), Ws = ls.filter((l) => /^W /.test(l)), Hs = ls.filter((l) => /^H /.test(l));
      data.cotas[`${model}|${c.tyres}|${c.extensions}|${c.rear_unit}`] = ls;
      t.ok(ls.length >= 4 && ls.every((l) => /^[A-Za-z]+ \d+\.\d{2} m( \(est\.\))?$/.test(l)), `${W}: todas las cotas con dos decimales y formato «X 0.00 m»`, ls);
      t.ok(Ls.includes(`L ${r2(M.length_m)} m`), `${W}: L = ${r2(M.length_m)} m (publicado)`, Ls);
      t.ok(Ws.includes(`W ${r2(wExp)} m${wEst ? ' (est.)' : ''}`), `${W}: W = ${r2(wExp)} m${wEst ? ' (est.)' : ''}`, Ws);
      t.ok(Hs.includes(`H ${r2(hExp)} m${hEst ? ' (est.)' : ''}`), `${W}: H = ${r2(hExp)} m${hEst ? ' (est.)' : ''}`, Hs);
      t.ok(ls.includes(`Body ${r2(M.body.length_m)} m`), `${W}: Body = ${r2(M.body.length_m)} m`, ls);
      // cotas del conjunto con equipo trasero
      const L2 = Ls.filter((l) => l !== `L ${r2(M.length_m)} m`), H2 = Hs.filter((l) => !l.startsWith(`H ${r2(hExp)} m`));
      const num = (l) => Number(l.match(/[\d.]+/)[0]);
      if (c.rear_unit === 'tailgate') t.ok(L2.length === 0 && H2.length === 0, `${W}: con portón no hay segunda cota de conjunto`, { L2, H2 });
      else { t.ok(L2.every((l) => / \(est\.\)$/.test(l) && num(l) > M.length_m) , `${W}: la cota de largo del conjunto va «(est.)» y supera al remolque`, L2); t.ok(H2.every((l) => / \(est\.\)$/.test(l) && num(l) > hExp), `${W}: la cota de alto del conjunto va «(est.)» y supera al remolque`, H2); }
      if (['beet_clamp', 'beet_reloader', 'reloading_auger'].includes(c.rear_unit)) t.ok(L2.length === 1 || H2.length === 1, `${W}: el equipo que sobresale tiene su cota de conjunto`, { L2, H2 });
    }
  }
  // caso pedido: TZP-39 + beet_clamp
  for (let rep = 0; rep < 2; rep++) {
    await page.evaluate(() => { try { localStorage.removeItem('kobzarenko-tzp:last-config'); } catch {} });
    await open(page, urlFor({ model: 'TZP-39', rear_unit: 'beet_clamp' })); await settle(page, 500); await dimOn(); await sleep(500);
    const ls = await labels(); data.cotas['caso-beet-clamp-' + rep] = ls;
    t.ok(ls.includes('H 3.71 m (est.)'), `TZP-39 + beet_clamp (${rep + 1}): «H 3.71 m (est.)»`, ls);
    t.ok(ls.includes('H 3.57 m') && ls.includes('L 11.60 m') && ls.includes('W 2.70 m'), `TZP-39 + beet_clamp (${rep + 1}): cotas publicadas del remolque con dos decimales`, ls);
    // las etiquetas no se enciman entre sí
    const boxes = await page.evaluate(() => [...document.querySelectorAll('.dim-label')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => { const b = e.getBoundingClientRect(); return { t: e.innerText.trim(), x: b.x, y: b.y, r: b.right, b: b.bottom }; }));
    const ov = []; for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; if (a.x < b.r - 2 && b.x < a.r - 2 && a.y < b.b - 2 && b.y < a.b - 2) ov.push([a.t, b.t]); }
    t.ok(ov.length === 0, `TZP-39 + beet_clamp (${rep + 1}): las etiquetas de cota no se enciman`, ov);
    if (rep === 0) { await page.screenshot({ path: path.join(CAP, 'cotas-TZP-39-beet_clamp.png') }); for (const cam of ['side', 'rear', 'top']) { await page.evaluate((c) => window.__kz.camera(c), cam); await sleep(1800); const l2 = await labels(); t.ok(l2.includes('H 3.71 m (est.)') || l2.length === 0 || cam === 'top', `TZP-39 + beet_clamp cámara ${cam}: la cota de alto sigue igual`, l2); await page.screenshot({ path: path.join(CAP, `cotas-TZP-39-beet_clamp-${cam}.png`) }); } }
  }
  // Summary y Technical data frente a las cotas
  await open(page, urlFor({ model: 'TZP-39', rear_unit: 'beet_clamp' })); await settle(page, 400);
  await page.click('#summary-button'); await sleep(2500); const sm = await page.evaluate(() => document.querySelector('#summary-modal [data-key="dimensions"]')?.innerText.trim()); await page.keyboard.press('Escape'); await sleep(300);
  await page.click('#tab-technical'); await sleep(500); const tech = await page.evaluate(() => [...document.querySelectorAll('#pane-technical tr')].map((r) => r.innerText.trim().replace(/\s+/g, ' ')).filter((x) => /length|height|width|dimension|overall|conveyor|as configured/i.test(x)));
  data.cotas.summaryBeet = sm; data.cotas.techBeet = tech;
  t.eq(sm, '11.60 × 2.70 × 3.57 m', 'Summary TZP-39 + beet_clamp: medidas del remolque con dos decimales');
  t.note('TZP-39 + beet_clamp: el Summary da las medidas del remolque (11.60 × 2.70 × 3.57 m) y no las del conjunto con cinta (L 16.27 / H 3.71 est.) que sí muestra el 3D', { sm, tech });
  await ctx.close();
});
save(); t.save();
await browser.close();
