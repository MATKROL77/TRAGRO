// Comparador: vacío, guardar A y B, reemplazar, persistencia, renombrar con HTML y emoji, tabla de modelos y «Select this model».
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, urlFor, CAP, RES, CFG, MODELS, price, normalize, money, parseMoney, sleep, Tally } from './r2-lib.mjs';
import { settle, valueLabel, badText } from './r2-verify.mjs';
const t = new Tally('40-comparador');
const browser = await launch();
const { ctx, page, log } = await newPage(browser);
await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
let alerts = 0; let prompts = [];
let promptAnswer = null;
page.on('dialog', async (d) => { if (d.type() === 'prompt') { prompts.push(d.message()); await d.accept(promptAnswer ?? d.defaultValue()); } else { alerts++; await d.dismiss(); } });
const toast = () => page.evaluate(() => (document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim()));
const fab = () => page.evaluate(() => document.querySelector('#compare-fab').textContent.trim());
const count = () => page.evaluate(() => (typeof window.__kz.compareCount === 'function' ? window.__kz.compareCount() : window.__kz.compareCount));
const stored = () => page.evaluate(() => { try { const o = JSON.parse(localStorage.getItem('kobzarenko-tzp:compare:v1') || 'null'); if (!o) return null; const r = {}; for (const k of Object.keys(o)) r[k] = o[k] && typeof o[k] === 'object' ? { ...o[k], thumb: o[k].thumb ? `[${o[k].thumb.length} bytes]` : null } : o[k]; return r; } catch (e) { return 'ERR ' + e; } });
const table = () => page.evaluate(() => {
  const d = document.querySelector('#compare'); const txt = (e) => e?.textContent.trim().replace(/\s+/g, ' ');
  const heads = [...d.querySelectorAll('#cmpx-panel-mine thead th[data-col]')].map((th) => ({ col: th.dataset.col, name: txt(th.querySelector('.cmpx-name')), nameHTML: th.querySelector('.cmpx-name')?.innerHTML, total: txt(th.querySelector('.cmpx-total')), delta: txt(th.querySelector('.cmpx-delta')), deltaData: th.querySelector('.cmpx-delta')?.dataset.delta, thumb: th.querySelector('img')?.src.length || 0, thumbAlt: th.querySelector('img')?.alt, w: Math.round(th.getBoundingClientRect().width) }));
  let sec = '';
  const rows = [];
  for (const tr of d.querySelectorAll('#cmpx-panel-mine tbody tr')) {
    if (tr.classList.contains('cmpx-sec')) { sec = txt(tr); continue; }
    rows.push({ sec, k: tr.dataset.row, label: txt(tr.querySelector('th')), cells: [...tr.querySelectorAll('td')].map(txt), hidden: tr.hidden || getComputedStyle(tr).display === 'none', diff: tr.classList.contains('is-diff-row'), cls: tr.className });
  }
  const sc = d.querySelector('.cmp-scroll');
  return { open: d.open, empty: !!d.querySelector('.cmpx-empty') && d.querySelector('.cmpx-empty').getBoundingClientRect().height > 0, replace: !!d.querySelector('.cmpx-replace'), heads, rows, text: d.innerText, imgsBad: d.querySelectorAll('img[src="x"], img[onerror]').length,
    docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, innerScroll: sc ? sc.scrollWidth - sc.clientWidth : null };
});
const opt = (id) => CFG.options.find((o) => o.id === id);
function checkColumn(W, tb, colIdx, cfg, curTotal) {
  const P = price(cfg); const s = P.selection; const M = CFG.models.find((m) => m.id === s.model);
  const h = tb.heads[colIdx];
  const cell = (sec, k) => tb.rows.find((r) => r.k === k && (sec ? r.sec === sec : true))?.cells[colIdx];
  t.ok(parseMoney(h.total) === P.total, `${W} total de la columna = oráculo ${P.total}`, h);
  if (colIdx > 0) { const dl = P.total - curTotal; t.ok(Number(h.deltaData) === dl || (dl === 0 && !h.delta), `${W} diferencia contra la actual = ${dl}`, h); if (dl !== 0) t.ok(h.delta.includes(money(Math.abs(dl))) && (dl > 0 ? /\+/.test(h.delta) : /[-−]/.test(h.delta)), `${W} texto de diferencia con signo`, h.delta); }
  t.ok(h.thumb > 2000, `${W} miniatura presente`, h.thumb);
  t.ok(parseMoney(cell('Price', 'base')) === CFG.pricing.models[s.model].base, `${W} Base price`, cell('Price', 'base'));
  t.ok(parseMoney(cell('Price', 'options')) === P.total - CFG.pricing.models[s.model].base, `${W} Options`, cell('Price', 'options'));
  t.ok(parseMoney(cell('Price', 'total')) === P.total, `${W} Indicative total`, cell('Price', 'total'));
  t.ok(cell('Specifications', 'model') === M.name, `${W} Model`, cell('Specifications', 'model'));
  t.ok(cell('Specifications', 'rear_unit') === valueLabel('rear_unit', s.rear_unit), `${W} Rear unit`, cell('Specifications', 'rear_unit'));
  t.ok(cell('Specifications', 'payload') === `${M.payload_kg.toLocaleString('en-IE')} kg`, `${W} Payload`, cell('Specifications', 'payload'));
  t.ok(cell('Specifications', 'volume') === `${s.extensions ? M.volume_ext_m3 : M.volume_m3} m³`, `${W} Body volume`, cell('Specifications', 'volume'));
  t.ok(cell('Specifications', 'axles') === `${M.axles} axles`, `${W} Axles`, cell('Specifications', 'axles'));
  t.ok(cell('Specifications', 'tyres') === valueLabel('tyres', s.tyres), `${W} Tyres`, cell('Specifications', 'tyres'));
  t.ok(cell('Specifications', 'tractor') === `${M.tractor_hp[0]}–${M.tractor_hp[1]} hp`, `${W} Tractor power`, cell('Specifications', 'tractor'));
  t.ok(cell('Specifications', 'weight') === `${M.own_kg.toLocaleString('en-IE')} kg`, `${W} Own weight`, cell('Specifications', 'weight'));
  // filas de opciones con precio
  for (const l of P.lines.filter((x) => x.id !== 'model')) {
    const r = tb.rows.find((r) => r.k === l.id && r.sec !== 'Specifications' && r.sec !== 'Price');
    t.ok(r && parseMoney((r.cells[colIdx] || '').split('(')[0]) === l.amount && /✓/.test(r.cells[colIdx]), `${W} opción ${l.id} marcada con ${l.amount}`, r?.cells);
  }
  for (const r of tb.rows.filter((r) => r.sec !== 'Specifications' && r.sec !== 'Price' && r.k)) {
    if (!P.lines.some((l) => l.id === r.k)) t.ok(/^(—|–|-)$/.test(r.cells[colIdx] || ''), `${W} opción ${r.k} no elegida → «—»`, r.cells[colIdx]);
  }
}
const cfgA = { model: 'TZP-39', rear_unit: 'manure_spreader', cover: 'guides' };
const cfgB = { model: 'TZP-46', rear_unit: 'beet_clamp', extensions: true, tyres: '650_50_r22_5' };
const cfgC = { model: 'TZP-27', rear_unit: 'beet_reloader', tyres: '710_50_r26_5', steering_axle: true };
const cfgD = { model: 'TZP-22', tyres: '850_40_r26_5', cover: 'platform' };
const setCfg = async (c) => { await page.evaluate((c) => window.__kz.set(c), { ...CFG.defaults, ...c }); await settle(page, 300); };

try {
  await open(page);
  // 1. vacío
  t.ok((await fab()) === 'Compare', 'vacío: el botón dice «Compare» sin contador', await fab());
  t.ok((await count()) === 0, 'vacío: compareCount = 0', await count());
  await page.click('#compare-fab'); await sleep(600);
  let tb = await table();
  t.ok(tb.open && tb.empty && tb.heads.length === 0, 'vacío: muestra el estado vacío con instrucciones', { empty: tb.empty, heads: tb.heads.length });
  t.ok(/Save to compare/.test(tb.text) && /Configuration A/.test(tb.text), 'vacío: explica cómo guardar', tb.text.slice(0, 200));
  await page.screenshot({ path: path.join(CAP, 'cmp-01-vacio.png') });
  // guardar desde el estado vacío
  await setCfg(cfgA).catch(() => {});
  await page.click('#compare [data-save-slot="A"]'); await sleep(900);
  tb = await table();
  t.ok((await count()) === 1 && tb.heads.some((h) => h.col === 'A'), 'vacío → «Save current configuration here» guarda como A', { count: await count(), heads: tb.heads.map((h) => h.col) });
  await page.keyboard.press('Escape'); await sleep(400);
  t.ok(/Compare · 1/.test(await fab()), 'tras guardar A el botón dice «Compare · 1»', await fab());
  // 2. guardar B con el botón de la tarjeta de precio
  await setCfg(cfgB);
  await page.click('#save-compare-btn'); await sleep(700);
  t.ok(/Configuration B/.test((await toast()) || ''), 'guardar B: aviso «Saved as Configuration B.»', await toast());
  t.ok(/Compare · 2/.test(await fab()) && (await count()) === 2, 'contador = 2', await fab());
  let st = await stored();
  t.ok(st && st.A && st.B && st.B.query.includes('model=TZP-46'), 'se guarda en localStorage (clave compare:v1)', st);
  // 3. tabla con Current, A y B
  await setCfg(cfgC);
  await page.click('#compare-fab'); await sleep(900);
  tb = await table();
  t.ok(tb.heads.map((h) => h.col).join() === 'current,A,B', 'tabla con columnas Current, A, B', tb.heads.map((h) => h.col));
  checkColumn('[Current=C]', tb, 0, cfgC, price(cfgC).total);
  checkColumn('[A]', tb, 1, cfgA, price(cfgC).total);
  checkColumn('[B]', tb, 2, cfgB, price(cfgC).total);
  t.ok(tb.docOverflow <= 0, 'comparador: la página no desborda a lo ancho', tb.docOverflow);
  t.ok(badText(tb.text).length === 0, 'comparador: sin textos rotos', badText(tb.text));
  await page.screenshot({ path: path.join(CAP, 'cmp-02-current-A-B.png') });
  fs.writeFileSync(path.join(RES, '40-tabla.json'), JSON.stringify(tb, null, 1));
  // dimensiones en el comparador vs. resumen
  const dimsRow = tb.rows.find((r) => r.k === 'dimensions');
  t.note('fila Length × width × height del comparador', dimsRow?.cells);
  // 4. solo diferencias
  const before = tb.rows.filter((r) => !r.hidden).length;
  await page.click('#cmpx-diff', { force: true }); await sleep(500);
  let tb2 = await table();
  const vis = tb2.rows.filter((r) => !r.hidden);
  const same = (r) => r.cells.every((c) => c === r.cells[0]);
  t.ok(vis.every((r) => !same(r) || !r.k), '«Show differences only»: no quedan filas con las tres columnas iguales', vis.filter(same).map((r) => r.label));
  t.ok(tb2.rows.filter((r) => r.k && !same(r)).every((r) => !r.hidden), '«Show differences only»: no oculta filas que sí difieren', tb2.rows.filter((r) => r.k && !same(r) && r.hidden).map((r) => r.label));
  t.note('filas visibles antes/después de «differences only»', { before, after: vis.length });
  await page.click('#cmpx-diff', { force: true }); await sleep(300);
  await page.keyboard.press('Escape'); await sleep(400);
  // 5. tercer guardado → reemplazar
  await page.click('#save-compare-btn'); await sleep(900);
  tb = await table();
  t.ok(tb.open && tb.replace, 'con A y B llenos, guardar abre el comparador y pregunta cuál reemplazar', { open: tb.open, replace: tb.replace });
  await page.screenshot({ path: path.join(CAP, 'cmp-03-reemplazar.png') });
  // Cancel
  await page.locator('#compare .cmpx-replace button', { hasText: 'Cancel' }).click(); await sleep(500);
  tb = await table(); st = await stored();
  t.ok(!tb.replace && st.A.query.includes('manure_spreader') , 'Cancel: no reemplaza nada', { replace: tb.replace, A: st.A.query });
  await page.keyboard.press('Escape'); await sleep(300);
  await page.click('#save-compare-btn'); await sleep(900);
  await page.click('#compare [data-replace="A"]'); await sleep(900);
  tb = await table(); st = await stored();
  t.ok(st.A.query.includes('model=TZP-27') && st.A.query.includes('beet_reloader'), 'Replace Configuration A: A pasa a ser la configuración actual', st.A);
  t.ok(st.B.query.includes('model=TZP-46'), 'Replace A no toca B', st.B.query);
  if (tb.open) { checkColumn('[A reemplazada=C]', tb, 1, cfgC, price(cfgC).total); await page.keyboard.press('Escape'); await sleep(300); }
  t.note('aviso tras reemplazar', await toast());
  // 6. persistencia al recargar
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout: 150000 });
  t.ok(/Compare · 2/.test(await fab()) && (await count()) === 2, 'tras recargar: siguen A y B (contador 2)', await fab());
  await setCfg(cfgD);
  await page.click('#compare-fab'); await sleep(900);
  tb = await table();
  checkColumn('[recarga Current=D]', tb, 0, cfgD, price(cfgD).total);
  checkColumn('[recarga A=C]', tb, 1, cfgC, price(cfgD).total);
  checkColumn('[recarga B]', tb, 2, cfgB, price(cfgD).total);
  // 7. renombrar
  const rename = async (slot, text, label) => {
    promptAnswer = text; prompts = [];
    const btn = page.locator(`#compare td[data-col="${slot}"] .cmpx-links button`, { hasText: 'Rename' });
    await btn.click(); await sleep(500);
    const how = await page.evaluate(() => { const a = document.activeElement; return { tag: a.tagName, type: a.type, inDialog: !!a.closest('#compare'), val: a.value, max: a.maxLength, label: a.getAttribute('aria-label') || a.labels?.[0]?.textContent }; });
    if (how.tag === 'INPUT' && how.inDialog) {
      await page.keyboard.press('Control+A'); await page.keyboard.insertText(text); await sleep(150);
      await page.keyboard.press('Enter'); await sleep(600);
    }
    const tb = await table(); const st = await stored();
    t.note(`renombrar ${slot} (${label}): mecanismo`, { how, prompts });
    return { tb, st, how };
  };
  const XSS = '<img src=x onerror=alert(1)>';
  let r = await rename('A', XSS, 'HTML');
  let hA = r.tb.heads.find((h) => h.col === 'A');
  t.ok(alerts === 0, 'renombrar con HTML: no ejecuta el onerror (sin alert)', alerts);
  t.ok(r.tb.imgsBad === 0 && !/<img/i.test(hA.nameHTML), 'renombrar con HTML: no inserta la etiqueta en el DOM', hA);
  t.ok(hA.name === XSS, 'renombrar con HTML: el nombre se muestra como texto literal', hA.name);
  t.ok(r.st.A.name === XSS, 'renombrar con HTML: se guarda el texto tal cual', r.st.A.name);
  await page.screenshot({ path: path.join(CAP, 'cmp-04-rename-html.png') });
  const EMO = '🚜 Beet season ✅ ñ é 中文';
  r = await rename('B', EMO, 'emoji');
  let hB = r.tb.heads.find((h) => h.col === 'B');
  t.ok(hB.name === EMO && r.st.B.name === EMO, 'renombrar con emoji y acentos: se conserva', { shown: hB.name, stored: r.st.B.name });
  await page.screenshot({ path: path.join(CAP, 'cmp-05-rename-emoji.png') });
  // toast de guardar usa el nombre → ¿escapa?
  await page.keyboard.press('Escape'); await sleep(300);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout: 150000 });
  await page.click('#compare-fab'); await sleep(900);
  tb = await table();
  t.ok(tb.heads.find((h) => h.col === 'A')?.name === XSS && tb.heads.find((h) => h.col === 'B')?.name === EMO, 'los nombres persisten tras recargar', tb.heads.map((h) => h.name));
  t.ok(alerts === 0 && tb.imgsBad === 0, 'tras recargar tampoco se ejecuta ni se inserta el HTML', { alerts, imgs: tb.imgsBad });
  // nombre larguísimo y vacío
  const LONG = 'L'.repeat(300);
  r = await rename('A', LONG, '300 caracteres');
  hA = r.tb.heads.find((h) => h.col === 'A');
  t.ok(r.tb.docOverflow <= 0, 'nombre de 300 caracteres: no rompe el ancho de la página', r.tb.docOverflow);
  t.ok(hA.w <= 420, 'nombre de 300 caracteres: la columna no se estira sin límite', { w: hA.w, len: hA.name.length });
  t.note('nombre de 300 caracteres: largo guardado', { shown: hA.name.length, stored: r.st.A.name.length, colWidth: hA.w });
  await page.screenshot({ path: path.join(CAP, 'cmp-06-rename-largo.png') });
  r = await rename('A', '   ', 'solo espacios');
  hA = r.tb.heads.find((h) => h.col === 'A');
  t.ok(hA.name.trim().length > 0, 'nombre vacío/espacios: no deja la columna sin nombre', hA.name);
  t.note('nombre con solo espacios → queda', hA.name);
  // 8. Copy link de A
  await page.evaluate(() => navigator.clipboard.writeText('VACIO'));
  await page.locator('#compare td[data-col="A"] .cmpx-links button', { hasText: 'Copy link' }).click(); await sleep(500);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  t.ok(/model=TZP-27/.test(clip) && /rear_unit=beet_reloader/.test(clip) && /tyres=710_50_r26_5/.test(clip) && /steering_axle=1/.test(clip), 'Copy link de A copia el link de esa configuración', clip);
  // 9. Load this configuration
  await page.click('#compare [data-load="B"]'); await sleep(1500); await settle(page, 300);
  let cur = await page.evaluate(() => ({ sel: { ...window.__kz.selection }, total: window.__kz.total, open: document.querySelector('#compare').open, price: document.querySelector('#price-total').textContent }));
  t.ok(JSON.stringify(cur.sel) === JSON.stringify(price(cfgB).selection) && cur.total === price(cfgB).total && parseMoney(cur.price) === price(cfgB).total, '«Load this configuration» (B) carga esa configuración y precio', cur);
  t.note('tras Load: el comparador queda', cur.open ? 'abierto' : 'cerrado');
  t.note('aviso tras Load', await toast());
  if (cur.open) { await page.keyboard.press('Escape'); await sleep(300); }
  // 10. Remove
  await page.click('#compare-fab'); await sleep(700);
  await page.click('#compare [data-remove="B"]'); await sleep(700);
  tb = await table();
  t.ok((await count()) === 1 && !tb.heads.some((h) => h.col === 'B'), 'Remove B: desaparece la columna B', tb.heads.map((h) => h.col));
  await page.click('#compare [data-remove="A"]').catch(() => {}); await sleep(700);
  tb = await table();
  t.ok((await count()) === 0 && tb.empty, 'Remove A: vuelve al estado vacío', { count: await count(), empty: tb.empty });
  st = await stored();
  t.note('localStorage tras borrar todo', st);
  await page.keyboard.press('Escape'); await sleep(300);
  t.ok((await fab()) === 'Compare', 'sin guardados el botón vuelve a «Compare»', await fab());
  // guardar dos veces la misma
  await page.click('#save-compare-btn'); await sleep(600); const t1 = await toast();
  await page.click('#save-compare-btn'); await sleep(600); const t2 = await toast();
  t.note('guardar dos veces la misma configuración', { t1, t2, count: await count() });

  // 11. Pre-built models
  await setCfg({ model: 'TZP-39', rear_unit: 'beet_reloader', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true, extensions: true });
  await page.click('#compare-fab'); await sleep(700);
  await page.locator('#cmpx-tab-mine').focus(); await page.keyboard.press('ArrowRight'); await sleep(400);
  let tabs = await page.evaluate(() => ({ sel: document.querySelector('#cmpx-tab-models').getAttribute('aria-selected'), act: document.activeElement.id, vis: !document.querySelector('#cmpx-panel-models')?.hidden }));
  t.ok(tabs.sel === 'true' && tabs.act === 'cmpx-tab-models', 'pestañas del comparador: flecha derecha pasa a «Pre-built models»', tabs);
  if (tabs.sel !== 'true') { await page.click('#cmpx-tab-models'); await sleep(400); }
  const mt = await page.evaluate(() => {
    const p = document.querySelector('#cmpx-panel-models'); const txt = (e) => e?.textContent.trim().replace(/\s+/g, ' ');
    return { heads: [...p.querySelectorAll('thead th')].slice(1).map((th) => ({ model: txt(th.querySelector('.cmp-model')), current: !!th.querySelector('.cmp-current') })), rows: [...p.querySelectorAll('tbody tr')].map((tr) => ({ label: txt(tr.querySelector('th')), cells: [...tr.querySelectorAll('td')].map(txt) })), btns: [...p.querySelectorAll('[data-select-model]')].map((b) => ({ m: b.dataset.selectModel, dis: b.disabled, text: txt(b), aria: b.getAttribute('aria-label') })), text: p.innerText, docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, est: [...p.querySelectorAll('.est-dot')].length };
  });
  fs.writeFileSync(path.join(RES, '40-modelos.json'), JSON.stringify(mt, null, 1));
  await page.screenshot({ path: path.join(CAP, 'cmp-07-modelos.png') });
  t.ok(mt.heads.length === 7, 'tabla de modelos: 7 columnas', mt.heads.length);
  t.ok(mt.heads[0].model === 'ATLANT TZP-39' && mt.heads[0].current, 'tabla de modelos: el actual va primero y marcado', mt.heads[0]);
  const rowOf = (l) => mt.rows.find((r) => r.label === l);
  mt.heads.forEach((h, i) => {
    const M = CFG.models.find((m) => m.name === h.model); if (!t.ok(!!M, `tabla de modelos: columna ${h.model} existe en el JSON`)) return;
    const W = `[modelos ${M.id}]`;
    t.ok(rowOf('Axles').cells[i] === String(M.axles), `${W} Axles`, rowOf('Axles').cells[i]);
    t.ok(rowOf('Payload').cells[i] === `${M.payload_kg.toLocaleString('en-IE')} kg`, `${W} Payload`, rowOf('Payload').cells[i]);
    t.ok(rowOf('Gross weight').cells[i] === `${M.gross_kg.toLocaleString('en-IE')} kg`, `${W} Gross weight`, rowOf('Gross weight').cells[i]);
    t.ok(rowOf('Own weight').cells[i] === `${M.own_kg.toLocaleString('en-IE')} kg`, `${W} Own weight`, rowOf('Own weight').cells[i]);
    t.ok(rowOf('Body volume').cells[i] === `${M.volume_m3} m³`, `${W} Body volume`, rowOf('Body volume').cells[i]);
    t.ok(rowOf('With extensions').cells[i] === `${M.volume_ext_m3} m³`, `${W} With extensions`, rowOf('With extensions').cells[i]);
    const r2 = (x) => String(Math.round((x + 1e-9) * 100) / 100);
    t.ok(rowOf('L × W × H').cells[i] === `${r2(M.length_m)} × ${r2(M.width_m)} × ${r2(M.height_m)} m`, `${W} L × W × H`, rowOf('L × W × H').cells[i]);
    t.ok(rowOf('Tractor power').cells[i] === `${M.tractor_hp[0]}–${M.tractor_hp[1]} hp`, `${W} Tractor power`, rowOf('Tractor power').cells[i]);
    t.ok(parseMoney(rowOf('Base price').cells[i]) === CFG.pricing.models[M.id].base, `${W} Base price`, rowOf('Base price').cells[i]);
  });
  t.ok(mt.btns.filter((b) => b.dis).length === 1 && mt.btns.find((b) => b.dis).m === 'TZP-39', 'tabla de modelos: solo el actual está deshabilitado («Current»)', mt.btns);
  t.ok(mt.docOverflow <= 0, 'tabla de modelos: la página no desborda', mt.docOverflow);
  // Select this model para cada modelo (partiendo de una config cargada de TZP-39)
  let exp = price({ model: 'TZP-39', rear_unit: 'beet_reloader', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true, extensions: true }).selection;
  for (const m of ['TZP-46', 'TZP-22', 'TZP-27', 'TZP-27-3', 'TZP-35', 'TZP-35-3', 'TZP-39']) {
    const isOpen = await page.evaluate(() => document.querySelector('#compare').open);
    if (!isOpen) { await page.click('#compare-fab'); await sleep(600); }
    const sel = await page.evaluate(() => document.querySelector('#cmpx-tab-models').getAttribute('aria-selected'));
    if (sel !== 'true') { await page.click('#cmpx-tab-models'); await sleep(400); }
    await page.click(`#compare [data-select-model="${m}"]`); await sleep(1200); await settle(page, 300);
    exp = normalize({ ...exp, model: m });
    if (!['reloading_auger', 'manure_spreader', 'manure_spreader_discs'].includes(exp.rear_unit)) exp = normalize({ ...exp, shaft_set: false });
    const P = price(exp);
    cur = await page.evaluate(() => ({ sel: { ...window.__kz.selection }, total: window.__kz.total, price: document.querySelector('#price-total').textContent, open: document.querySelector('#compare').open, toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), focus: document.activeElement.id || document.activeElement.tagName, col: window.__kz.collisions() }));
    t.ok(cur.sel.model === m, `Select this model → ${m}: cambia el modelo`, cur.sel);
    t.ok(JSON.stringify(cur.sel) === JSON.stringify(P.selection), `Select this model → ${m}: conserva lo compatible y repone lo de serie en lo que no`, { got: cur.sel, exp: P.selection });
    t.ok(cur.total === P.total && parseMoney(cur.price) === P.total, `Select this model → ${m}: precio = oráculo ${P.total}`, cur);
    t.ok(cur.col.length === 0, `Select this model → ${m}: collisions() vacío`, cur.col);
    t.ok(cur.focus !== 'BODY', `Select this model → ${m}: el foco no queda perdido`, cur.focus);
    t.note(`Select this model → ${m}`, { open: cur.open, toast: cur.toast, focus: cur.focus });
  }
  for (let i = 0; i < 2; i++) { await page.keyboard.press('Escape'); await sleep(250); }
} catch (e) { t.ok(false, 'EXCEPCIÓN del script', String(e.stack || e).slice(0, 600)); await page.screenshot({ path: path.join(CAP, 'cmp-EXC.png') }).catch(() => {}); }
const errs = log.console.filter((c) => c.type === 'error');
t.ok(errs.length === 0, 'consola sin errores', errs.slice(0, 5));
t.ok(log.pageerror.length === 0, 'sin excepciones JS', log.pageerror.slice(0, 5));
t.ok(log.bad.filter((b) => !/\/x$/.test(b.url)).length === 0, 'red sin 4xx/5xx', log.bad.slice(0, 5));
t.ok(!log.bad.some((b) => /\/x$/.test(b.url)) && !log.failed.some((b) => /\/x$/.test(b.url)), 'no se pidió la imagen «x» del nombre con HTML', [...log.bad, ...log.failed].slice(0, 3));
await browser.close();
t.save();
