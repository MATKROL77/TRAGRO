// Ronda 2 · Lo nuevo: resumen con número/fecha/tres vistas, Download PDF (contenido vs configuración), menú ···, Restart+Undo, Hide prices, atajos, Credits/Privacy, cámaras Top/Inside, calidad.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch, newPage, open, BASE, CAP, RES, CFG, urlFor, price, normalize, money, parseMoney, optionApplies, sleep, Tally } from './r2-lib.mjs';
import { settle, valueLabel } from './r2-verify.mjs';
const t = new Tally('25-nuevo');
const data = {};
const PDFDIR = path.join(RES, 'pdf'); fs.mkdirSync(PDFDIR, { recursive: true });
const browser = await launch();
const { ctx, page, log } = await newPage(browser, { acceptDownloads: true });
await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
await ctx.addInitScript(() => { try { const o = navigator.clipboard.writeText.bind(navigator.clipboard); navigator.clipboard.writeText = (x) => { window.__clip = x; return o(x).catch(() => {}); }; } catch {} });
const optById = (id) => CFG.options.find((o) => o.id === id);
const toasts = () => page.evaluate(() => [...document.querySelectorAll('#toast .toast-item')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => ({ text: (e.querySelector('.toast-text') || e).innerText.trim().replace(/\s+/g, ' '), buttons: [...e.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || b.textContent).trim()) })));
const kz = () => page.evaluate(() => ({ sel: { ...window.__kz.selection }, total: window.__kz.total, step: window.__kz.state().step, query: window.__kz.state().query, prices: document.documentElement.dataset.prices, number: document.querySelector('#summary [data-key=number]')?.textContent.trim() }));
const today = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date());
function extrasOf(s) {
  const e = [];
  if (s.rear_unit !== 'tailgate') e.push(valueLabel('rear_unit', s.rear_unit));
  if (s.shaft_set) e.push(optById('shaft_set').label);
  if (s.extensions) e.push(optById('extensions').label);
  if (s.cover !== 'none') e.push(valueLabel('cover', s.cover));
  if (s.tyres !== '560_60_r22_5') e.push(valueLabel('tyres', s.tyres));
  if (optionApplies('suspension', s.model) && s.suspension !== 'leaf') e.push(valueLabel('suspension', s.suspension));
  if (optionApplies('steering_axle', s.model) && s.steering_axle) e.push(optById('steering_axle').label);
  return e;
}
async function pdfFrom(buttonSel, name) {
  const dlp = page.waitForEvent('download', { timeout: 60000 }).catch(() => null);
  await page.click(buttonSel); const dl = await dlp;
  if (!dl) return null;
  const fp = path.join(PDFDIR, name + '.pdf'); await dl.saveAs(fp);
  let text = '', info = '', imgs = '';
  try { text = execFileSync('pdftotext', ['-layout', fp, '-'], { encoding: 'utf8' }); } catch (e) { text = 'ERR ' + e; }
  try { info = execFileSync('pdfinfo', [fp], { encoding: 'utf8' }); } catch (e) { info = 'ERR'; }
  try { imgs = execFileSync('pdfimages', ['-list', fp], { encoding: 'utf8' }); } catch (e) { imgs = 'ERR'; }
  try { execFileSync('pdftoppm', ['-png', '-r', '60', fp, path.join(CAP, 'pdf-' + name)]); } catch {}
  fs.writeFileSync(path.join(PDFDIR, name + '.txt'), text);
  return { file: fp, suggested: dl.suggestedFilename(), size: fs.statSync(fp).size, text, info, imgs };
}
try {
  // ================= A. Resumen + PDF =================
  const configs = [
    ['default', {}],
    ['tzp39-completa', { model: 'TZP-39', rear_unit: 'beet_reloader', extensions: true, cover: 'platform', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true }],
    ['tzp22-esparcidor', { model: 'TZP-22', rear_unit: 'manure_spreader', tyres: '850_40_r26_5', cover: 'guides' }],
    ['tzp46-sinfin-supl', { model: 'TZP-46', rear_unit: 'reloading_auger', extensions: true, tyres: '650_50_r22_5' }],
    ['tzp27-3-cardan-mano', { model: 'TZP-27-3', shaft_set: true, steering_axle: true, tyres: '710_50_r26_5' }],
    ['tzp35-discos', { model: 'TZP-35', rear_unit: 'manure_spreader_discs', extensions: true, cover: 'platform', tyres: '850_40_r26_5', steering_axle: true }],
  ];
  const seenNumbers = {};
  for (const [name, raw] of configs) {
    const W = `[${name}]`; const Pr = price(raw); const S = Pr.selection; const M = CFG.models.find((m) => m.id === S.model);
    const q = {}; for (const [k, v] of Object.entries(raw)) q[k] = v === true ? 1 : v;
    await page.goto('about:blank'); await open(page, urlFor(q)); await settle(page, 500);
    await page.focus('#summary-button'); await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelectorAll('#summary-modal .sum-view img').length === 3 && [...document.querySelectorAll('#summary-modal .sum-view img')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 60000 }).catch(() => {});
    await sleep(600);
    const m = await page.evaluate(async () => {
      const d = document.querySelector('#summary-modal'); const txt = (e) => e?.textContent.trim().replace(/\s+/g, ' ');
      const imgs = await Promise.all([...d.querySelectorAll('.sum-view img')].map(async (im) => { const c = document.createElement('canvas'); c.width = 88; c.height = 55; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 88, 55); const px = x.getImageData(0, 0, 88, 55).data; let mn = 255, mx = 0, sum = 0; const set = new Set(); for (let i = 0; i < px.length; i += 4) { const l = (px[i] + px[i + 1] + px[i + 2]) / 3; mn = Math.min(mn, l); mx = Math.max(mx, l); sum += l; set.add((px[i] >> 4) + '-' + (px[i + 1] >> 4) + '-' + (px[i + 2] >> 4)); } const r = im.getBoundingClientRect(); return { view: im.closest('.sum-view').dataset.view, alt: im.alt, nw: im.naturalWidth, nh: im.naturalHeight, shown: [Math.round(r.width), Math.round(r.height)], range: mx - mn, colors: set.size, len: im.src.length, head: im.src.slice(0, 30), hash: im.src.length + ':' + im.src.slice(5000, 5040) }; }));
      return { open: d.open, focus: document.activeElement.closest('#summary-modal') ? (document.activeElement.id || document.activeElement.getAttribute('aria-label') || document.activeElement.tagName) : 'FUERA', kv: Object.fromEntries([...d.querySelectorAll('[data-key]')].map((e) => [e.dataset.key, txt(e)])), lines: [...d.querySelectorAll('.price-lines li')].map((li) => ({ cls: li.className, label: txt(li.querySelector('span')), amt: txt(li.querySelector('.amt')), detail: txt(li.querySelector('.detail')) })), imgs, status: txt(d.querySelector('.sum-views-status')), text: d.innerText, foot: [...d.querySelectorAll('.modal-foot button')].map((b) => ({ id: b.id, box: (() => { const r = b.getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; })() })) };
    });
    await page.screenshot({ path: path.join(CAP, `resumen-${name}.png`) });
    data[name] = { kv: m.kv, imgs: m.imgs, lines: m.lines };
    t.ok(m.open && m.focus !== 'FUERA', `${W} Summary abre con Enter y el foco entra`, m.focus);
    t.ok(/^KZ-[0-9A-Z]{7}$/.test(m.kv.number || ''), `${W} número de configuración bien formado`, m.kv.number);
    t.ok(!Object.values(seenNumbers).includes(m.kv.number), `${W} número distinto al de las otras configuraciones`, { n: m.kv.number, seenNumbers }); seenNumbers[name] = m.kv.number;
    t.ok(m.kv.date === today, `${W} fecha = hoy (${today})`, m.kv.date);
    t.ok(m.kv.model === M.name, `${W} resumen: modelo`, m.kv.model);
    t.ok(m.kv.rear_unit === valueLabel('rear_unit', S.rear_unit), `${W} resumen: equipo trasero`, m.kv.rear_unit);
    t.ok(m.kv.payload === `${M.payload_kg.toLocaleString('en-IE')} kg`, `${W} resumen: carga`, m.kv.payload);
    t.ok(m.kv.volume === `${S.extensions ? M.volume_ext_m3 : M.volume_m3} m³`, `${W} resumen: volumen`, m.kv.volume);
    t.ok(m.kv.axles === `${M.axles} axles`, `${W} resumen: ejes`, m.kv.axles);
    t.ok(m.kv.tyres === valueLabel('tyres', S.tyres), `${W} resumen: cubiertas`, m.kv.tyres);
    t.ok(m.kv.tractor === `${M.tractor_hp[0]}–${M.tractor_hp[1]} hp`, `${W} resumen: tractor`, m.kv.tractor);
    t.ok(parseMoney(m.kv.total) === Pr.total, `${W} resumen: total = oráculo (${Pr.total})`, m.kv.total);
    const ex = extrasOf(S); const optLines = m.lines.filter((l) => /\boption\b/.test(l.cls));
    t.ok(optLines.length === ex.length && ex.every((e) => optLines.some((l) => l.label.includes(e))), `${W} resumen: el desglose nombra los ${ex.length} extras`, { got: optLines.map((l) => l.label), ex });
    t.ok([...m.lines.filter((l) => /\bbase\b/.test(l.cls)), ...optLines].reduce((a, l) => a + parseMoney(l.amt), 0) === Pr.total, `${W} resumen: base + extras = total`, m.lines);
    for (const g of m.lines.filter((l) => /grp-head/.test(l.cls) && !/No extras/.test(l.amt))) { const mm = g.amt.match(/^(\d+) extras? · €([\d,]+)$/); t.ok(!!mm, `${W} resumen: subtotal de grupo «${g.label}» bien formado`, g); }
    const grpSum = m.lines.filter((l) => /grp-head/.test(l.cls)).reduce((a, g) => a + (/No extras/.test(g.amt) ? 0 : parseMoney(g.amt.split('·')[1])), 0);
    t.ok(grpSum === Pr.total - CFG.pricing.models[S.model].base, `${W} resumen: subtotales por grupo suman los extras`, { grpSum, expected: Pr.total - CFG.pricing.models[S.model].base });
    t.ok(m.imgs.length === 3 && ['overview', 'side', 'rear'].every((v) => m.imgs.some((i) => i.view === v)), `${W} tres vistas (overview, side, rear)`, m.imgs.map((i) => i.view));
    for (const im of m.imgs) {
      t.ok(im.nw >= 600 && im.range > 60 && im.colors > 25, `${W} vista ${im.view}: imagen con contenido (no vacía ni lisa)`, im);
      t.ok(im.alt.includes(M.name), `${W} vista ${im.view}: texto alternativo nombra el modelo`, im.alt);
    }
    t.ok(new Set(m.imgs.map((i) => i.hash)).size === 3, `${W} las tres vistas son imágenes distintas`, m.imgs.map((i) => i.hash));
    t.ok(m.foot.every((b) => b.box), `${W} botones del pie del resumen a la vista`, m.foot);
    t.ok(!/undefined|NaN|\bnull\b|\[object/.test(m.text), `${W} resumen sin undefined/NaN/null`, null);
    // Copy summary
    await page.evaluate(() => { window.__clip = null; }); await page.click('#summary-copy'); await sleep(700);
    const clip = await page.evaluate(() => window.__clip);
    const tcopy = await toasts();
    data[name].copy = clip;
    t.ok(!!clip && clip.includes(M.name) && clip.includes(m.kv.number) && clip.includes(money(Pr.total)), `${W} Copy summary: modelo, número y total`, clip);
    t.ok(!!clip && ex.every((e) => clip.includes(e)), `${W} Copy summary: nombra cada extra`, { clip, ex });
    t.ok(!!clip && /https:\/\/kobzarenko-tzp-demo/.test(clip), `${W} Copy summary: incluye el link`, clip && clip.slice(-200));
    t.ok(!!clip && clip.includes(`${M.payload_kg.toLocaleString('en-IE')} kg`) && clip.includes(valueLabel('tyres', S.tyres)), `${W} Copy summary: carga y cubiertas`, null);
    t.ok(/copied/i.test(JSON.stringify(tcopy)) || /copied/i.test(await page.evaluate(() => document.querySelector('#summary-copy').textContent + document.querySelector('#live').textContent)), `${W} Copy summary: confirma`, tcopy);
    if (clip) { const link = (clip.match(/https:\/\/\S+/) || [])[0]; if (link) { const u = new URL(link); const sel = {}; for (const [k, v] of u.searchParams) { const o = optById(k); if (o) sel[k] = o.type === 'boolean' ? v === '1' || v === 'true' : v; } t.ok(JSON.stringify(normalize(sel)) === JSON.stringify(S), `${W} Copy summary: el link reproduce la configuración`, link); } }
    // PDF
    const pdf = await pdfFrom('#summary-pdf', name);
    t.ok(!!pdf && pdf.size > 20000, `${W} Download PDF descarga un archivo`, pdf && { n: pdf.suggested, size: pdf.size });
    if (pdf) {
      const T = pdf.text.replace(/\s+/g, ' ');
      data[name].pdf = { suggested: pdf.suggested, size: pdf.size, pages: (pdf.info.match(/Pages:\s+(\d+)/) || [])[1], imgs: pdf.imgs.split('\n').length - 3, info: pdf.info };
      t.ok(/\.pdf$/i.test(pdf.suggested) && (pdf.suggested.includes(m.kv.number) || pdf.suggested.includes(S.model)), `${W} PDF: nombre de archivo con número o modelo`, pdf.suggested);
      t.ok(T.includes(m.kv.number), `${W} PDF: número ${m.kv.number}`, null);
      t.ok(T.includes(today), `${W} PDF: fecha de hoy`, T.slice(0, 300));
      t.ok(T.includes(M.name), `${W} PDF: modelo`, null);
      t.ok(T.includes(valueLabel('rear_unit', S.rear_unit)), `${W} PDF: equipo trasero`, null);
      for (const e of ex) t.ok(T.includes(e), `${W} PDF: nombra «${e}»`, null);
      for (const l of Pr.lines) t.ok(T.includes(money(l.amount)), `${W} PDF: importe ${l.id} ${money(l.amount)}`, null);
      t.ok(T.includes(money(Pr.total)), `${W} PDF: total ${money(Pr.total)}`, null);
      t.ok(/excl\. VAT/i.test(T) && /indicative/i.test(T), `${W} PDF: aclara precio orientativo sin IVA`, null);
      t.ok(T.includes(`${M.payload_kg.toLocaleString('en-IE')} kg`) && T.includes(`${S.extensions ? M.volume_ext_m3 : M.volume_m3} m³`) && T.includes(valueLabel('tyres', S.tyres)), `${W} PDF: carga, volumen y cubiertas`, null);
      t.ok(T.includes(m.kv.dimensions.replace(/\s+/g, ' ')), `${W} PDF: medidas iguales a las del resumen (${m.kv.dimensions})`, (T.match(/\d+(\.\d+)? × \d+(\.\d+)? × \d+(\.\d+)? m[^A-Z]{0,8}/) || [])[0]);
      t.ok(!/undefined|NaN|\bnull\b|\[object|[a-z]+_[a-z_]+/.test(T.replace(/https?:\S+/g, '')), `${W} PDF sin undefined/NaN/null/claves crudas`, (T.replace(/https?:\S+/g, '').match(/undefined|NaN|\bnull\b|\[object|[a-z]+_[a-z_]+/g) || []).slice(0, 5));
      t.ok(/kobzarenko-tzp-demo/.test(T), `${W} PDF: incluye el link de la configuración`, null);
      t.ok(data[name].pdf.imgs >= 3, `${W} PDF: trae las vistas (imágenes incrustadas ≥ 3)`, pdf.imgs);
      t.ok(/concept demo/i.test(T), `${W} PDF: aclara que es una demo conceptual`, null);
    }
    // Share desde el resumen
    await page.click('#summary-share'); await sleep(700);
    const sh = await page.evaluate(() => ({ open: document.querySelector('#share-modal')?.open, url: document.querySelector('#share-url')?.value, num: document.querySelector('#share-number')?.textContent.trim(), mail: document.querySelector('#share-email')?.getAttribute('href') }));
    t.ok(sh.open && sh.num === m.kv.number, `${W} Share: abre y muestra el mismo número`, sh);
    if (sh.url) { const u = new URL(sh.url); const sel = {}; for (const [k, v] of u.searchParams) { const o = optById(k); if (o) sel[k] = o.type === 'boolean' ? v === '1' || v === 'true' : v; } t.ok(JSON.stringify(normalize(sel)) === JSON.stringify(S), `${W} Share: el link reproduce la configuración`, sh.url); t.ok(decodeURIComponent(sh.mail || '').includes(sh.url) && decodeURIComponent(sh.mail || '').includes(m.kv.number), `${W} Share: «Send by email» lleva link y número`, sh.mail); }
    await page.keyboard.press('Escape'); await sleep(400);
    const still = await page.evaluate(() => ({ sum: document.querySelector('#summary-modal').open, share: document.querySelector('#share-modal').open, focus: document.activeElement.id }));
    t.note(`${W} Escape en Share abierto desde Summary`, still);
    if (still.sum) { await page.keyboard.press('Escape'); await sleep(400); }
    const fb = await page.evaluate(() => document.activeElement.id);
    t.ok(fb === 'summary-button', `${W} al cerrar el resumen el foco vuelve a «Summary»`, fb);
  }
  // paso 5: PDF y copia desde el paso
  await page.click('.step-btn[data-step="finish"]'); await sleep(2500);
  const stepPdf = await pdfFrom('#step-pdf', 'paso5');
  t.ok(!!stepPdf && stepPdf.text.includes(seenNumbers['tzp35-discos']), 'paso 5: «Download PDF» baja el mismo documento (mismo número)', stepPdf && stepPdf.suggested);
  const stepImgs = await page.evaluate(() => [...document.querySelectorAll('#summary .sum-view img')].map((i) => ({ w: i.naturalWidth, shown: i.getBoundingClientRect().width })));
  t.ok(stepImgs.length === 3 && stepImgs.every((i) => i.w > 0 && i.shown > 50), 'paso 5: las tres vistas se ven', stepImgs);
  await page.screenshot({ path: path.join(CAP, 'resumen-paso5.png') });
  fs.writeFileSync(path.join(RES, '25-nuevo-datos.json'), JSON.stringify(data, null, 1)); t.save();

  // ================= B. Menú ··· =================
  const FULL = { model: 'TZP-39', rear_unit: 'beet_reloader', extensions: 1, cover: 'platform', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: 1 };
  await page.goto('about:blank'); await open(page, urlFor(FULL)); await settle(page, 500);
  await page.evaluate(() => localStorage.removeItem('kobzarenko-tzp:compare:v1'));
  await page.click('#save-compare-btn'); await sleep(800); await page.click('#toast .toast-x').catch(() => {});
  await page.click('.step-btn[data-step="body"]'); await sleep(300);
  // abrir con teclado
  await page.focus('#menu-button'); await page.keyboard.press('Enter'); await sleep(400);
  let mn = await page.evaluate(() => ({ open: !document.querySelector('#menu-pop').hidden, expanded: document.querySelector('#menu-button').getAttribute('aria-expanded'), focus: document.activeElement.id, items: [...document.querySelectorAll('#menu-pop .pop-item')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()) }));
  t.ok(mn.open && mn.expanded === 'true', 'menú ···: Enter lo abre y aria-expanded = true', mn);
  t.ok(mn.items.length === 5 && /Restart/.test(mn.items[0]) && /Hide prices/.test(mn.items[1]) && /Keyboard shortcuts/.test(mn.items[2]) && /Credits/.test(mn.items[3]) && /Privacy/.test(mn.items[4]), 'menú ···: 5 entradas esperadas', mn.items);
  t.ok(mn.focus && mn.focus !== 'menu-button', 'menú ···: el foco entra al primer ítem', mn.focus);
  await page.screenshot({ path: path.join(CAP, 'menu-abierto.png') });
  await page.keyboard.press('ArrowDown'); await sleep(100); const f2 = await page.evaluate(() => document.activeElement.id);
  t.ok(f2 === 'menu-prices' || f2 === 'menu-restart', 'menú ···: flechas mueven el foco entre ítems', f2);
  await page.keyboard.press('Escape'); await sleep(300);
  t.ok(await page.evaluate(() => document.querySelector('#menu-pop').hidden && document.activeElement.id === 'menu-button'), 'menú ···: Escape cierra y devuelve el foco');
  // clic afuera cierra
  await page.click('#menu-button'); await sleep(300); await page.mouse.click(400, 400); await sleep(300);
  t.ok(await page.evaluate(() => document.querySelector('#menu-pop').hidden), 'menú ···: clic afuera lo cierra');
  // Restart + Undo
  const before = await kz();
  await page.click('#menu-button'); await sleep(300); await page.click('#menu-restart'); await sleep(1200);
  let after = await kz(); let ts = await toasts();
  const confirmDlg = await page.evaluate(() => { const d = [...document.querySelectorAll('dialog')].find((x) => x.open); return d ? { id: d.id, text: d.innerText.replace(/\s+/g, ' ').trim().slice(0, 300), buttons: [...d.querySelectorAll('button')].map((b) => b.textContent.trim()) } : null; });
  await page.screenshot({ path: path.join(CAP, 'menu-restart.png') });
  data.restart = { before, after, ts, confirmDlg };
  if (confirmDlg) { t.note('Restart pide confirmación', confirmDlg); const b = page.locator('dialog[open] button', { hasText: /restart|yes|confirm/i }).first(); await b.click(); await sleep(1200); after = await kz(); ts = await toasts(); }
  t.ok(after.total === 55500 && JSON.stringify(after.sel) === JSON.stringify(normalize({})), 'Restart: vuelve a la configuración de serie (TZP-39, €55.500)', after);
  t.ok(after.step === 0, 'Restart: vuelve al paso 1', after.step);
  t.ok(ts.some((x) => x.buttons.some((b) => /undo/i.test(b))), 'Restart: aviso con «Undo»', ts);
  const cmpKept = await page.evaluate(() => !!localStorage.getItem('kobzarenko-tzp:compare:v1') && /"A"/.test(localStorage.getItem('kobzarenko-tzp:compare:v1')));
  t.ok(cmpKept, 'Restart: conserva las comparaciones guardadas (lo dice Privacy)');
  const liveR = await page.evaluate(() => document.querySelector('#live').textContent.trim());
  t.ok(/restart|reset|standard/i.test(liveR), 'Restart: se anuncia en la región viva', liveR);
  await page.locator('#toast .toast-item button', { hasText: /undo/i }).first().click(); await sleep(1500);
  const undone = await kz();
  t.ok(undone.total === before.total && JSON.stringify(undone.sel) === JSON.stringify(before.sel), 'Undo: recupera la configuración anterior completa', { undone, before });
  t.ok(undone.step === before.step, 'Undo: recupera también el paso en el que estaba', { now: undone.step, was: before.step });
  await settle(page, 300);
  const pv = await page.evaluate(() => ({ price: document.querySelector('#price-total').textContent.trim(), col: window.__kz.collisions().length }));
  t.ok(parseMoney(pv.price) === before.total && pv.col === 0, 'Undo: precio visible correcto y 3D sin cruces', pv);
  // Restart con R y cuánto dura el Undo
  await page.click('.step-title'); await page.keyboard.press('r'); await sleep(1000);
  after = await kz(); t.ok(after.total === 55500, 'atajo R: reinicia', after.total);
  const t0 = Date.now(); let undoGone = null;
  for (let i = 0; i < 160; i++) { const x = await toasts(); if (!x.some((y) => y.buttons.some((b) => /undo/i.test(b)))) { undoGone = Date.now() - t0; break; } await sleep(250); }
  t.note('duración del aviso con «Undo» tras Restart (ms; null = sigue a los 40 s)', undoGone);
  t.ok(undoGone === null || undoGone >= 5000, 'Restart: el «Undo» queda disponible al menos 5 s', undoGone);
  // Restart estando ya en la configuración de serie
  await page.click('#toast .toast-x').catch(() => {}); await sleep(300);
  await page.keyboard.press('r'); await sleep(900);
  t.note('Restart sobre la configuración de serie', await toasts());
  await page.click('#toast .toast-x').catch(() => {});

  // Hide prices
  await page.goto('about:blank'); await open(page, urlFor(FULL)); await settle(page, 500);
  const euros = async (root = 'body') => page.evaluate((r) => { const out = []; const w = document.createTreeWalker(document.querySelector(r), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (/€\s?\d/.test(n.textContent)) { const e = n.parentElement; const rc = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (rc.width > 0 && rc.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('[hidden]') && !e.closest('.sr-only')) out.push(n.textContent.trim().slice(0, 50) + ' @' + (e.id || e.className)); } } return out; }, root);
  const e0 = await euros();
  await page.click('#menu-button'); await sleep(300); await page.click('#menu-prices'); await sleep(900);
  let hp = await page.evaluate(() => ({ html: document.documentElement.dataset.prices, label: document.querySelector('#menu-prices').innerText.replace(/\s+/g, ' ').trim(), ls: Object.fromEntries(Object.keys(localStorage).filter((k) => !/compare/.test(k)).map((k) => [k, localStorage.getItem(k).slice(0, 80)])), priceBox: document.querySelector('#pricebox').innerText.replace(/\s+/g, ' ').trim(), live: document.querySelector('#live').textContent.trim(), kzHidden: typeof window.__kz.pricesHidden === 'function' ? window.__kz.pricesHidden() : window.__kz.pricesHidden }));
  const tsH = await toasts();
  await page.screenshot({ path: path.join(CAP, 'precios-ocultos-1.png') });
  data.hide = { e0: e0.length, hp, tsH };
  t.ok(e0.length > 0, 'antes de ocultar hay precios a la vista', e0.length);
  t.ok(hp.html === 'hidden', 'Hide prices: html[data-prices=hidden]', hp);
  let e1 = await euros();
  t.ok(e1.length === 0, 'Hide prices: no queda ningún importe en € a la vista (pantalla principal)', e1.slice(0, 10));
  t.ok(/show prices/i.test(hp.label), 'Hide prices: la entrada del menú pasa a «Show prices»', hp.label);
  t.ok(/price/i.test(hp.live + JSON.stringify(tsH)), 'Hide prices: se anuncia o avisa', { live: hp.live, tsH });
  for (const st of ['model', 'rear_unit', 'body', 'running_gear', 'finish']) { await page.click(`.step-btn[data-step="${st}"]`); await sleep(st === 'finish' ? 2500 : 400); const e = await euros(); t.ok(e.length === 0, `Hide prices: paso ${st} sin importes`, e.slice(0, 8)); }
  await page.screenshot({ path: path.join(CAP, 'precios-ocultos-paso5.png') });
  // diálogos con precios ocultos
  const pdBtn = await page.evaluate(() => { const b = document.querySelector('#price-details-btn'); const r = b.getBoundingClientRect(); return r.width > 0 && getComputedStyle(b).visibility !== 'hidden'; });
  t.note('Hide prices: ¿sigue visible el botón «Price details»?', pdBtn);
  await page.click('#summary-button'); await sleep(2500); let e = await euros('#summary-modal'); t.ok(e.length === 0, 'Hide prices: diálogo Summary sin importes', e.slice(0, 8));
  await page.screenshot({ path: path.join(CAP, 'precios-ocultos-summary.png') });
  await page.evaluate(() => { window.__clip = null; }); await page.click('#summary-copy'); await sleep(600); const clipH = await page.evaluate(() => window.__clip);
  t.ok(!!clipH && !/€\s?\d/.test(clipH), 'Hide prices: «Copy summary» sin importes', clipH);
  const pdfH = await pdfFrom('#summary-pdf', 'precios-ocultos');
  t.ok(!!pdfH && !/€\s?\d/.test(pdfH.text), 'Hide prices: el PDF sale sin importes', pdfH && (pdfH.text.match(/€\s?[\d,]+/g) || []).slice(0, 5));
  await page.keyboard.press('Escape'); await sleep(400);
  await page.click('#quote-button'); await sleep(600); e = await euros('dialog.quote'); const qs = await page.evaluate(() => document.querySelector('.quote-summary').textContent.trim());
  t.ok(e.length === 0, 'Hide prices: diálogo Order sin importes', { e, qs });
  await page.screenshot({ path: path.join(CAP, 'precios-ocultos-order.png') });
  await page.keyboard.press('Escape'); await sleep(400);
  await page.click('#compare-fab'); await sleep(900); e = await euros('#compare'); t.ok(e.length === 0, 'Hide prices: comparador sin importes', e.slice(0, 8));
  await page.screenshot({ path: path.join(CAP, 'precios-ocultos-compare.png') });
  await page.click('#cmpx-tab-models'); await sleep(600); e = await euros('#compare'); t.ok(e.length === 0, 'Hide prices: tabla de modelos sin importes', e.slice(0, 8));
  await page.keyboard.press('Escape'); await sleep(400);
  await page.click('#share-button'); await sleep(500); const shH = await page.evaluate(() => document.querySelector('#share-url').value); await page.keyboard.press('Escape'); await sleep(300);
  t.note('Hide prices: link de Share', shH);
  // persistencia al recargar
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 150000 }); await sleep(800);
  hp = await page.evaluate(() => ({ html: document.documentElement.dataset.prices })); e1 = await euros();
  t.ok(hp.html === 'hidden' && e1.length === 0, 'Hide prices: se conserva al recargar', { hp, e1: e1.slice(0, 5) });
  // región viva al cambiar opción con precios ocultos
  await page.click('.step-btn[data-step="body"]'); await sleep(300); await page.click('label[for="opt-cover-guides"]'); await sleep(900);
  const liveH = await page.evaluate(() => document.querySelector('#live').textContent.trim()); const tsH2 = await toasts();
  t.ok(!/€\s?\d/.test(liveH + JSON.stringify(tsH2)), 'Hide prices: la región viva y los avisos no dicen importes', { liveH, tsH2 });
  // volver a mostrar con P
  await page.click('.step-title'); await page.keyboard.press('p'); await sleep(800);
  hp = await page.evaluate(() => ({ html: document.documentElement.dataset.prices, price: document.querySelector('#price-total').textContent.trim(), total: window.__kz.total }));
  t.ok(hp.html === 'shown' && parseMoney(hp.price) === hp.total, 'atajo P: vuelve a mostrar los precios y el total es el correcto', hp);
  fs.writeFileSync(path.join(RES, '25-nuevo-datos.json'), JSON.stringify(data, null, 1)); t.save();

  // ================= C. Atajos =================
  await page.goto('about:blank'); await open(page, BASE); await settle(page, 500);
  await page.click('.step-title'); await page.keyboard.press('?'); await sleep(500);
  let sd = await page.evaluate(() => { const d = document.querySelector('#shortcuts-modal'); return { open: !!d?.open, rows: d ? [...d.querySelectorAll('.keys-list > div')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()) : [], focusIn: !!document.activeElement.closest('#shortcuts-modal') }; });
  t.ok(sd.open && sd.rows.length >= 12 && sd.focusIn, 'atajo ?: abre «Keyboard shortcuts» y el foco entra', sd);
  await page.screenshot({ path: path.join(CAP, 'atajos.png') });
  await page.keyboard.press('Escape'); await sleep(300);
  t.ok(!(await page.evaluate(() => document.querySelector('#shortcuts-modal').open)), 'Escape cierra «Keyboard shortcuts»');
  // desde el menú, con teclado, y vuelta del foco
  await page.focus('#menu-button'); await page.keyboard.press('Enter'); await sleep(300); await page.focus('#menu-shortcuts'); await page.keyboard.press('Enter'); await sleep(500);
  t.ok(await page.evaluate(() => document.querySelector('#shortcuts-modal').open), 'menú → Keyboard shortcuts abre el diálogo');
  let esc = false; for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); if (!(await page.evaluate(() => !!document.activeElement.closest('#shortcuts-modal')))) esc = true; }
  t.ok(!esc, 'Keyboard shortcuts: Tab no se escapa');
  await page.keyboard.press('Escape'); await sleep(400);
  t.ok(await page.evaluate(() => document.activeElement.id === 'menu-button'), 'Keyboard shortcuts: al cerrar el foco vuelve al botón ···', await page.evaluate(() => document.activeElement.id || document.activeElement.tagName));
  for (const [id, dlg] of [['#menu-credits', '#credits-modal'], ['#menu-privacy', '#privacy-modal']]) {
    await page.focus('#menu-button'); await page.keyboard.press('Enter'); await sleep(300); await page.focus(id); await page.keyboard.press('Enter'); await sleep(500);
    const o = await page.evaluate((d) => ({ open: document.querySelector(d)?.open, focusIn: !!document.activeElement.closest(d), text: document.querySelector(d)?.innerText.replace(/\s+/g, ' ').trim() }), dlg);
    t.ok(o.open && o.focusIn, `${id}: abre y el foco entra`, o);
    t.ok(!/undefined|lorem|TODO|@gmail|@hotmail/i.test(o.text), `${dlg}: texto limpio`, o.text.slice(0, 200));
    await page.keyboard.press('Escape'); await sleep(400);
    t.ok(await page.evaluate((d) => !document.querySelector(d).open && document.activeElement.id === 'menu-button', dlg), `${dlg}: Escape cierra y el foco vuelve al botón ···`, await page.evaluate(() => document.activeElement.id || document.activeElement.tagName));
  }
  // 1–7 cámaras
  const camIds = ['overview', 'side', 'rear', 'axles', 'hitch', 'top', 'inside'];
  await page.click('.step-title');
  let prevPose = null;
  for (let i = 0; i < 7; i++) {
    await page.keyboard.press(String(i + 1)); await sleep(2200);
    const c = await page.evaluate(() => ({ pressed: [...document.querySelectorAll('[data-camera]')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.camera), pose: JSON.stringify(window.__kz.pose()), col: window.__kz.collisions().length, live: document.querySelector('#live').textContent.trim() }));
    t.ok(c.pressed.length === 1 && c.pressed[0] === camIds[i], `atajo ${i + 1}: cámara ${camIds[i]}`, c.pressed);
    t.ok(c.pose !== prevPose, `atajo ${i + 1}: la vista cambia`, null); prevPose = c.pose;
    t.ok(c.col === 0, `cámara ${camIds[i]}: sin cruces`, c.col);
    if (i >= 5) await page.screenshot({ path: path.join(CAP, `camara-${camIds[i]}.png`) });
  }
  await page.keyboard.press('1'); await sleep(1500);
  // ←/→ pasos
  await page.click('.step-title');
  await page.keyboard.press('ArrowRight'); await sleep(400); t.ok((await kz()).step === 1, 'atajo →: paso siguiente', (await kz()).step);
  await page.keyboard.press('ArrowRight'); await sleep(400); await page.keyboard.press('ArrowLeft'); await sleep(400); t.ok((await kz()).step === 1, 'atajo ←: paso anterior', (await kz()).step);
  // flechas dentro de un grupo de radios no cambian de paso
  await page.focus('#opt-rear_unit-tailgate'); await page.keyboard.press('ArrowDown'); await sleep(600);
  let k = await kz(); t.ok(k.step === 1 && k.sel.rear_unit === 'reloading_auger', 'flecha ↓ en el grupo de radios elige la opción siguiente y no cambia de paso', k);
  await page.keyboard.press('ArrowRight'); await sleep(600); k = await kz();
  t.ok(k.step === 1, 'flecha → dentro de un grupo de radios no salta de paso', k);
  data.arrowInRadios = k;
  await page.evaluate(() => window.__kz.set({ rear_unit: 'tailgate', shaft_set: false })); await sleep(600); await page.click('#toast .toast-x').catch(() => {});
  // D, T, E
  await page.click('.step-title');
  const view = () => page.evaluate(() => ({ dims: document.querySelector('[data-view=show_dimensions]').getAttribute('aria-pressed'), tractor: document.querySelector('[data-view=show_vehicle]').getAttribute('aria-pressed'), env: [...document.querySelectorAll('[data-env]')].find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.env, labels: [...document.querySelectorAll('.dim-label')].filter((e) => e.getBoundingClientRect().width > 0).length, action: document.querySelector('#action-btn').dataset.state, fs: !!document.fullscreenElement }));
  let v0 = await view();
  await page.keyboard.press('d'); await sleep(1200); let v1 = await view(); t.ok(v1.dims !== v0.dims && v1.labels > 0, 'atajo D: muestra las cotas', v1);
  await page.keyboard.press('d'); await sleep(800); v1 = await view(); t.ok(v1.dims === v0.dims && v1.labels === 0, 'atajo D: las oculta', v1);
  await page.keyboard.press('t'); await sleep(1200); v1 = await view(); t.ok(v1.tractor !== v0.tractor, 'atajo T: oculta el tractor', v1);
  await page.keyboard.press('t'); await sleep(1000);
  await page.keyboard.press('e'); await sleep(1500); v1 = await view(); t.ok(v1.env === 'studio', 'atajo E: pasa a Studio', v1); await page.screenshot({ path: path.join(CAP, 'atajo-studio.png') });
  await page.keyboard.press('e'); await sleep(1500); v1 = await view(); t.ok(v1.env === 'site', 'atajo E: vuelve a Field', v1);
  // A / Space
  await page.keyboard.press('a'); await sleep(1500); v1 = await view(); t.ok(v1.action !== 'idle', 'atajo A: arranca «See it in action»', v1.action);
  await page.keyboard.press('a'); await sleep(1500); v1 = await view(); t.ok(v1.action === 'idle', 'atajo A: la detiene', v1.action);
  await page.click('.step-title'); await page.keyboard.press(' '); await sleep(1500); v1 = await view(); t.ok(v1.action !== 'idle', 'atajo Espacio: arranca la secuencia', v1.action);
  await page.keyboard.press('Escape'); await sleep(1500); v1 = await view(); t.ok(v1.action === 'idle', 'Escape detiene la secuencia', v1.action);
  // Espacio sobre un botón enfocado no dispara la secuencia además del botón
  await page.focus('#step-next'); await page.keyboard.press(' '); await sleep(900); v1 = await view(); k = await kz();
  t.ok(v1.action === 'idle' && k.step === 2, 'Espacio con el foco en «Next» activa solo el botón (no arranca la secuencia)', { action: v1.action, step: k.step });
  await page.keyboard.press('Escape'); await sleep(500);
  // F
  await page.click('.step-title'); await page.keyboard.press('f'); await sleep(1200); v1 = await view(); t.ok(v1.fs, 'atajo F: pantalla completa', v1.fs);
  await page.screenshot({ path: path.join(CAP, 'atajo-fullscreen.png') });
  await page.keyboard.press('f'); await sleep(1000); v1 = await view(); t.ok(!v1.fs, 'atajo F: sale de pantalla completa', v1.fs);
  if (v1.fs) await page.evaluate(() => document.exitFullscreen().catch(() => {}));
  // modificadores: Ctrl+P / Ctrl+R / Ctrl+D no deben disparar atajos de la app
  await page.click('.step-title'); const k0 = await kz();
  await page.evaluate(() => { window.__kd = []; window.addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey) window.__kd.push([e.key, e.defaultPrevented]); }, true); });
  for (const key of ['Control+d', 'Control+e', 'Control+t', 'Meta+p', 'Alt+r']) { await page.keyboard.press(key).catch(() => {}); await sleep(400); }
  v1 = await view(); const k1 = await kz();
  t.ok(v1.dims === v0.dims && v1.env === 'site' && k1.prices === 'shown' && k1.total === k0.total && k1.step === k0.step, 'atajos con Ctrl/Meta/Alt no disparan acciones de la app', { v1, k1 });
  // en un campo de texto no disparan
  await page.click('#quote-button'); await sleep(600); await page.focus('#q-name'); await page.keyboard.type('Rapted 1234567 fe?', { delay: 30 }); await sleep(600);
  const typed = await page.evaluate(() => ({ val: document.querySelector('#q-name').value, prices: document.documentElement.dataset.prices, total: window.__kz.total, shortcuts: document.querySelector('#shortcuts-modal')?.open, dims: document.querySelector('[data-view=show_dimensions]').getAttribute('aria-pressed'), action: document.querySelector('#action-btn').dataset.state, quoteOpen: document.querySelector('dialog.quote').open }));
  t.ok(typed.val === 'Rapted 1234567 fe?' && typed.prices === 'shown' && typed.total === k0.total && !typed.shortcuts && typed.dims === 'false' && typed.action === 'idle' && typed.quoteOpen, 'tipear en un campo de texto no dispara atajos', typed);
  await page.keyboard.press('Escape'); await sleep(400);
  // con un diálogo abierto (foco en un botón) los atajos no deberían actuar por detrás
  await page.click('#summary-button'); await sleep(2500); await page.focus('#summary-copy');
  for (const key of ['r', 'p', 'd', '3', 'ArrowRight']) { await page.keyboard.press(key); await sleep(350); }
  const bg = await page.evaluate(() => ({ sumOpen: document.querySelector('#summary-modal').open, prices: document.documentElement.dataset.prices, total: window.__kz.total, step: window.__kz.state().step, dims: document.querySelector('[data-view=show_dimensions]').getAttribute('aria-pressed'), cam: [...document.querySelectorAll('[data-camera]')].find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.camera }));
  t.ok(bg.sumOpen && bg.prices === 'shown' && bg.total === k0.total && bg.step === k0.step && bg.dims === 'false', 'con un diálogo abierto, R/P/D/→ no actúan por detrás', bg);
  data.shortcutsBehindDialog = bg;
  if (bg.prices !== 'shown') await page.keyboard.press('p');
  await page.keyboard.press('Escape'); await sleep(400);
  fs.writeFileSync(path.join(RES, '25-nuevo-datos.json'), JSON.stringify(data, null, 1)); t.save();

  // ================= D. Calidad gráfica =================
  await page.goto('about:blank'); await open(page, urlFor({ model: 'TZP-39', rear_unit: 'manure_spreader_discs', cover: 'platform', suspension: 'hydraulic', steering_axle: 1 })); await settle(page, 500);
  for (const q of ['medium', 'high', 'auto', 'low']) {
    await page.click('#more-btn'); await sleep(300); await page.click(`[data-quality="${q}"]`); await sleep(q === 'high' ? 9000 : 6000);
    await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 120000 }).catch(() => {});
    const r = await page.evaluate(() => ({ ls: localStorage.getItem('kobzarenko-tzp-quality'), checked: [...document.querySelectorAll('[data-quality]')].filter((b) => b.getAttribute('aria-checked') === 'true').map((b) => b.dataset.quality), scene: document.documentElement.dataset.scene, col: window.__kz.collisions().length, canvas: [document.querySelector('#stage canvas').width, document.querySelector('#stage canvas').height], dbg: (() => { try { const d = window.__kz.debug(); return JSON.stringify(d).slice(0, 300); } catch (e) { return String(e); } })() }));
    await page.keyboard.press('Escape'); await sleep(300);
    await page.screenshot({ path: path.join(CAP, `calidad-${q}.png`) });
    data[`calidad-${q}`] = r;
    t.ok(r.ls === q && r.checked.join() === q, `calidad ${q}: queda elegida y guardada`, r);
    t.ok(r.scene === 'ready' && r.col === 0, `calidad ${q}: la escena sigue lista y sin cruces`, r);
  }
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 150000 });
  t.ok((await page.evaluate(() => [...document.querySelectorAll('[data-quality]')].find((b) => b.getAttribute('aria-checked') === 'true')?.dataset.quality)) === 'low', 'calidad: la elección persiste al recargar');
  const errs = log.console.filter((c) => c.type === 'error');
  t.ok(errs.length === 0 && log.pageerror.length === 0, 'consola sin errores en toda la tanda', { errs: errs.slice(0, 5), pe: log.pageerror.slice(0, 5) });
  t.ok(log.bad.length === 0 && log.third.length === 0, 'red sin 4xx/5xx ni terceros', { bad: log.bad.slice(0, 5), third: log.third.slice(0, 5) });
} catch (e) { t.ok(false, 'EXCEPCIÓN del script', String(e.stack || e).slice(0, 800)); await page.screenshot({ path: path.join(CAP, 'nuevo-EXC.png') }).catch(() => {}); }
fs.writeFileSync(path.join(RES, '25-nuevo-datos.json'), JSON.stringify(data, null, 1));
await browser.close();
t.save();
