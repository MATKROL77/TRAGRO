// Ronda 3 · Reproducciones 2: cota del conjunto con beet_reloader por modelo; Copy summary del paso 5; fila fija del Summary a 1024×600; medidas en Summary/PDF/Technical data con cinta.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, urlFor, sleep, Tally, CFG, MODELS, price, money, valueAllowed } from './r3-lib.mjs';
import { settle } from './r3-verify.mjs';
const only = process.argv[2] || 'all';
const t = new Tally('32-repro2' + (only === 'all' ? '' : '-' + only)); const data = {};
const save = () => fs.writeFileSync(path.join(RES, t.name + '-datos.json'), JSON.stringify(data, null, 1));
const browser = await launch();
const sec = async (name, fn) => { if (only !== 'all' && !only.split(',').includes(name)) return; console.log('--', name); try { await fn(); } catch (e) { t.ok(false, `${name}: el guion no pudo terminar`, String(e.stack || e).slice(0, 400)); } save(); };
const labels = (page) => page.evaluate(() => [...document.querySelectorAll('.dim-label')].filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' && getComputedStyle(e).opacity !== '0').map((e) => e.innerText.trim().replace(/\s+/g, ' ')));

await sec('cotas', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1440, height: 900 } }); data.cotas = {};
  for (let rep = 0; rep < 2; rep++) for (const model of MODELS) for (const u of ['beet_reloader', 'beet_clamp', 'reloading_auger', 'manure_spreader']) {
    if (rep === 1 && !['beet_reloader'].includes(u)) continue;
    if (!valueAllowed('rear_unit', u, model)) continue;
    await page.evaluate(() => { try { localStorage.removeItem('kobzarenko-tzp:last-config'); } catch {} }).catch(() => {});
    await open(page, urlFor({ model, rear_unit: u })); await settle(page, 500);
    await page.click('[data-view="show_dimensions"]'); await sleep(1500);
    const ls = await labels(page); const M = CFG.models.find((m) => m.id === model); const fx = (v) => (Math.round(Math.round(v * 1000) / 10) / 100).toFixed(2);
    const L2 = ls.filter((l) => /^L /.test(l) && l !== `L ${fx(M.length_m)} m`), H2 = ls.filter((l) => /^H /.test(l) && l !== `H ${fx(M.height_m)} m`);
    data.cotas[`${model}|${u}|${rep}`] = ls;
    t.ok(L2.length === 1 && / \(est\.\)$/.test(L2[0]), `Cotas ${model} + ${u} (${rep + 1}): hay cota de largo del conjunto «(est.)»`, ls);
    if (u !== 'manure_spreader') t.ok(H2.length === 1 && / \(est\.\)$/.test(H2[0]), `Cotas ${model} + ${u} (${rep + 1}): hay cota de alto del conjunto «(est.)»`, ls);
    if (rep === 0 && u === 'beet_reloader') await page.screenshot({ path: path.join(CAP, `cotas-${model}-beet_reloader.png`) });
    if (rep === 0 && u === 'beet_reloader') { await page.evaluate(() => window.__kz.camera('side')); await sleep(2000); const l2 = await labels(page); data.cotas[`${model}|${u}|side`] = l2; await page.screenshot({ path: path.join(CAP, `cotas-${model}-beet_reloader-side.png`) }); }
  }
  await ctx.close();
});

await sec('copy5', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1366, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true });
  const cfg = { model: 'TZP-39', rear_unit: 'beet_clamp', tyres: '650_55_r26_5', suspension: 'hydraulic' }; const P = price(cfg);
  await open(page, urlFor(cfg)); await settle(page, 400);
  await page.click('.step-btn[data-step="finish"]'); await sleep(900);
  const st5 = await page.evaluate(() => ({ btns: [...document.querySelectorAll('#options button, .panel button, #pane-configure button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => b.id || b.innerText.trim()), kv: Object.fromEntries([...document.querySelectorAll('#summary [data-key]')].map((e) => [e.dataset.key, e.innerText.trim()])) })); data.step5 = st5;
  await page.evaluate(() => navigator.clipboard.writeText('')); await page.click('#step-copy'); await sleep(600);
  const clip = await page.evaluate(() => navigator.clipboard.readText()); data.clip5 = clip;
  const link = (clip.match(/https?:\/\/\S+/) || [])[0];
  t.ok(!!link, 'F-107: Copy summary del paso 5 trae el link', clip.slice(-200));
  t.ok(clip.includes(money(P.total)), 'F-107: Copy summary del paso 5 trae el total', money(P.total));
  const share = await page.evaluate(() => location.origin + '/' + window.__kz.state().query); t.eq(link, share, 'F-107: el link copiado es el de la configuración');
  // medidas con cinta en Summary, Copy, PDF y Technical data
  const dimsCopy = (clip.match(/Length × width × height: (.*)/) || [])[1];
  await page.click('#summary-button'); await sleep(2500); const sm = await page.evaluate(() => document.querySelector('#summary-modal [data-key="dimensions"]')?.innerText.trim()); await page.keyboard.press('Escape'); await sleep(300);
  await page.click('#tab-technical'); await sleep(500); const tech = await page.evaluate(() => [...document.querySelectorAll('#pane-technical tr')].map((r) => r.innerText.trim().replace(/\s+/g, ' ')).filter((x) => /length|height|as configured|rear unit|conveyor|unloading/i.test(x)));
  await page.click('#tab-configure'); await sleep(300); await page.click('[data-view="show_dimensions"]'); await sleep(1200); const ls = await labels(page);
  data.medidas = { dimsCopy, sm, tech, ls };
  t.note('TZP-39 + beet_clamp + 650/55 + hidráulica: medidas en cada lugar', data.medidas);
  t.eq(sm, dimsCopy, 'Medidas: Summary y Copy summary dicen lo mismo');
  await ctx.close();
});

await sec('f110', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1024, height: 600 } }); data.f110 = {};
  await open(page, urlFor({ model: 'TZP-39', rear_unit: 'manure_spreader_discs', extensions: 1, cover: 'platform', tyres: '650_50_r22_5', suspension: 'hydraulic', steering_axle: 1 })); await settle(page, 400);
  for (const [w, h] of [[1024, 600], [1024, 768], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: h }); await sleep(400); await page.click('#summary-button'); await sleep(2500);
    const out = []; for (const frac of [0, 0.5, 1]) { const m = await page.evaluate((frac) => { const b = document.querySelector('#summary-modal .modal-body'); b.scrollTop = (b.scrollHeight - b.clientHeight) * frac; const br = b.getBoundingClientRect(); const row = b.querySelector('.price-total-row'); const r = row.getBoundingClientRect(); const cs = getComputedStyle(row); const below = document.elementFromPoint(r.x + 30, Math.min(br.bottom - 3, r.bottom + 6)); return { frac, st: b.scrollTop, max: b.scrollHeight - b.clientHeight, body: [Math.round(br.top), Math.round(br.bottom)], row: [Math.round(r.top), Math.round(r.bottom)], pos: cs.position, cols: getComputedStyle(b.firstElementChild).display + '/' + getComputedStyle(b).display, below: below ? (below.className || below.tagName).toString().slice(0, 30) : null, belowText: below ? below.innerText.trim().slice(0, 40) : null }; }, frac); out.push(m); await sleep(200); if (frac === 0) await page.screenshot({ path: path.join(CAP, `f110-${w}x${h}-arriba.png`) }); }
    data.f110[`${w}x${h}`] = out;
    for (const m of out) t.ok(m.row[1] <= m.body[1] + 1 && (m.row[1] >= m.body[1] - 2 || m.row[0] < m.body[1]), `F-110 ${w}×${h} (scroll ${Math.round(m.frac * 100)} %): la fila del total no deja ver texto por debajo cuando está pegada`, m);
    await page.keyboard.press('Escape'); await sleep(300);
  }
  await ctx.close();
});
save(); t.save(); await browser.close();
