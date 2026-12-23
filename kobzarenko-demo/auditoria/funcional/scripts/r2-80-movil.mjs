// Celular: iPhone 13 y anchos 320, 360, 390 y 412 px, con toques. Barra inferior, pasos, desglose, pedido (interceptado), comparador, datos técnicos, objetivos táctiles.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, urlFor, CAP, RES, CFG, MODELS, price, normalize, valueAllowed, optionApplies, money, parseMoney, sleep, Tally, devices } from './r2-lib.mjs';
import { settle, read, check, badText } from './r2-verify.mjs';
const t = new Tally('80-movil');
const browser = await launch();
const UA = devices['iPhone 13'].userAgent;
const VPS = [
  ['iPhone 13', { ...devices['iPhone 13'] }],
  ['320×568', { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA }],
  ['360×740', { viewport: { width: 360, height: 740 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: devices['Pixel 5'].userAgent }],
  ['390×844', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UA }],
  ['412×915', { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true, userAgent: devices['Pixel 7'].userAgent }],
];
const only = process.argv[2];
const targets = {};

for (const [name, opts] of VPS) {
  if (only && !name.startsWith(only)) continue;
  const W = `[${name}]`;
  const { ctx, page, log } = await newPage(browser, opts);
  let hits = [];
  await page.route('**/api/quote', async (route) => { hits.push(route.request().postData()); await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id: 'TEST-MOVIL' }) }); });
  const geo = () => page.evaluate(() => {
    const de = document.documentElement; const vw = innerWidth, vh = innerHeight;
    const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05; };
    const openDlg = [...document.querySelectorAll('dialog')].find((d) => d.open);
    const root = openDlg || document;
    const els = [...root.querySelectorAll('button, a[href], [role=tab], label.opt-card, label.model-card, label.check-card, label.check, label.cmpx-switch, input:not(.vh):not([type=hidden]), textarea, select')].filter(vis).filter((e) => !e.closest('.skip') && !e.closest('.hp') && !e.classList.contains('skip') && !(e.tagName === 'INPUT' && e.closest('label.check, label.cmpx-switch')));
    const small = []; const off = [];
    for (const e of els) {
      const r = e.getBoundingClientRect();
      const nm = (e.id ? '#' + e.id : '') + ' ' + (e.getAttribute('aria-label') || e.textContent || e.name || '').trim().replace(/\s+/g, ' ').slice(0, 32);
      if (r.width < 43.5 || r.height < 43.5) small.push({ nm: nm.trim(), w: Math.round(r.width), h: Math.round(r.height), tag: e.tagName.toLowerCase() });
      if (r.left < -1 || r.right > vw + 1) { const sc = e.closest('.cmp-scroll, .pane-scroll, .steps-nav, .tb, .modal-body'); const scrollable = sc && sc.scrollWidth > sc.clientWidth + 1; if (!scrollable) off.push({ nm: nm.trim(), l: Math.round(r.left), r: Math.round(r.right) }); }
    }
    // texto cortado: elementos con texto cuyo scrollWidth supera su ancho y que ocultan el exceso
    const clipped = [...root.querySelectorAll('h1,h2,h3,p,span,b,small,button,th,td,dd,dt,label,output')].filter(vis).filter((e) => e.children.length === 0 && e.clientWidth > 4 && !e.closest('.vh, .sr-only') && e.scrollWidth > e.clientWidth + 2 && ['hidden', 'clip'].includes(getComputedStyle(e).overflowX) && e.textContent.trim().length > 2).map((e) => ({ t: e.textContent.trim().slice(0, 40), sw: e.scrollWidth, cw: e.clientWidth, ell: getComputedStyle(e).textOverflow })).slice(0, 12);
    return { vw, vh, overflowX: de.scrollWidth - de.clientWidth, bodyOverflowX: document.body.scrollWidth - vw, n: els.length, small, off, clipped };
  });
  const baseChecks = async (where, { strictTargets = true } = {}) => {
    const g = await geo();
    t.ok(g.overflowX <= 0 && g.bodyOverflowX <= 0, `${W} ${where}: sin desborde horizontal`, { o: g.overflowX, b: g.bodyOverflowX });
    t.ok(g.off.length === 0, `${W} ${where}: ningún control queda fuera de la pantalla a lo ancho`, g.off.slice(0, 6));
    t.ok(g.small.length === 0, `${W} ${where}: objetivos táctiles ≥ 44 px (${g.n} controles)`, g.small.slice(0, 12));
    t.ok(g.clipped.filter((c) => c.ell !== 'ellipsis').length === 0, `${W} ${where}: ningún texto cortado sin puntos suspensivos`, g.clipped);
    targets[`${name} · ${where}`] = { n: g.n, small: g.small, clipped: g.clipped };
    return g;
  };
  const tapFor = async (id) => {
    const lab = page.locator(`label[for="${id}"]`);
    await lab.scrollIntoViewIfNeeded().catch(() => {});
    await sleep(200);
    const hit = await page.evaluate((id) => { const l = document.querySelector(`label[for="${id}"]`); const r = l.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; const e = document.elementFromPoint(cx, cy); return { ok: !!e && (l.contains(e) || e === l), covered: e && !l.contains(e) ? (e.id || e.className).toString().slice(0, 40) : null, cx, cy, vh: innerHeight }; }, id);
    if (!hit.ok) { // recentrar y reintentar
      await page.evaluate((id) => document.querySelector(`label[for="${id}"]`).scrollIntoView({ block: 'center' }), id); await sleep(300);
    }
    const b = await lab.boundingBox();
    await page.touchscreen.tap(b.x + b.width / 2, b.y + Math.min(b.height / 2, 30));
    return hit;
  };
  try {
    await open(page);
    await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:last-config'); localStorage.removeItem('kobzarenko-tzp:compare:v1'); });
    await sleep(800);
    await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-01-inicio.png`) });
    await baseChecks('inicio');
    // barra inferior fija con precio
    let bar = await page.evaluate(() => { const b = document.querySelector('#mbar'); const r = b.getBoundingClientRect(); const pc = document.querySelector('#pricebox'); return { vis: r.height > 0 && getComputedStyle(b).display !== 'none', bottom: Math.round(r.bottom), top: Math.round(r.top), vh: innerHeight, pos: getComputedStyle(b).position, total: document.querySelector('#bar-total').textContent.trim(), primary: document.querySelector('#bar-primary').textContent.trim(), disc: document.querySelector('#bar-disclaimer').textContent.trim(), pcardVis: pc.getBoundingClientRect().height > 0 && getComputedStyle(pc).display !== 'none' }; });
    t.ok(bar.vis && Math.abs(bar.bottom - bar.vh) <= 1 && ['fixed', 'sticky'].includes(bar.pos), `${W} barra inferior visible y pegada abajo`, bar);
    t.ok(parseMoney(bar.total) === 55500 && /excl\. VAT/.test(bar.disc), `${W} barra inferior: precio 55.500 y aclaración sin IVA`, bar);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await sleep(400);
    const foot = await page.evaluate(() => { const hitOf = (sel) => { const e = document.querySelector(sel); const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { vis: r.height > 0, hit: !!top && (e === top || e.contains(top)), top: Math.round(r.top), bottom: Math.round(r.bottom) }; }; return { next: hitOf('#step-next'), prev: hitOf('#step-prev'), bar: Math.round(document.querySelector('#mbar').getBoundingClientRect().top), sy: scrollY }; });
    t.ok(!foot.next.vis || foot.next.hit, `${W} al final de la página, la barra fija no tapa los botones Previous/Next`, foot);
    const lastCard = await page.evaluate(() => { const c = [...document.querySelectorAll('.step-sec:not([hidden]) label')].pop(); const r = c.getBoundingClientRect(); return { bottom: Math.round(r.bottom), bar: Math.round(document.querySelector('#mbar').getBoundingClientRect().top) }; });
    t.ok(lastCard.bottom <= lastCard.bar + 1, `${W} la última tarjeta del paso se puede ver entera por encima de la barra`, lastCard);
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);

    // recorrido completo con toques
    let exp = normalize({});
    const model = name === 'iPhone 13' ? 'TZP-46' : name.startsWith('320') ? 'TZP-22' : name.startsWith('360') ? 'TZP-27' : name.startsWith('390') ? 'TZP-39' : 'TZP-35-3';
    const stepTap = async (id) => { const b = page.locator(`.step-btn[data-step="${id}"]`); await b.scrollIntoViewIfNeeded(); await b.tap(); await sleep(500); };
    const verify = async (where) => { await settle(page, 300); const d = await read(page); check(t, d, exp, `${W} ${where}`, { mobile: true }); return d; };
    let h = await tapFor(`opt-model-${model}`); exp = normalize({ ...exp, model });
    await verify(`toque modelo ${model}`);
    // avanzar con el botón de la barra
    await page.locator('#bar-primary').tap(); await sleep(600);
    let d = await read(page);
    t.ok(d.current === 'rear_unit', `${W} «Next» de la barra lleva al paso 2`, d.current);
    const top2 = await page.evaluate(() => { const r = document.querySelector('#step-title').getBoundingClientRect(); return { top: Math.round(r.top), vh: innerHeight, sy: scrollY }; });
    t.ok(top2.top >= 0 && top2.top < top2.vh, `${W} al cambiar de paso el título del paso queda a la vista`, top2);
    await baseChecks('paso Rear unit');
    for (const ru of ['manure_spreader', 'beet_reloader', 'reloading_auger']) {
      h = await tapFor(`opt-rear_unit-${ru}`);
      if (valueAllowed('rear_unit', ru, exp.model)) { const was = exp.rear_unit; exp = normalize({ ...exp, rear_unit: ru, shaft_set: false }); }
      await sleep(500);
      const tt = await page.evaluate(() => { const e = document.querySelector('#toast'); if (e.hidden) return null; const r = e.getBoundingClientRect(); const b = document.querySelector('#mbar').getBoundingClientRect(); return { text: e.textContent.trim(), l: Math.round(r.left), r: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), barTop: Math.round(b.top), vw: innerWidth }; });
      if (tt) { t.ok(tt.l >= 0 && tt.r <= tt.vw, `${W} aviso (toast) entra en el ancho`, tt); t.ok(tt.bottom <= tt.barTop + 1 || tt.top >= tt.barTop, `${W} aviso (toast) no tapa el precio de la barra`, tt); }
      await verify(`toque rear_unit=${ru}`);
    }
    if (name === 'iPhone 13' || name.startsWith('320')) await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-02-rear.png`), fullPage: true });
    await page.locator('#bar-primary').tap(); await sleep(600);
    await baseChecks('paso Body');
    await tapFor('opt-extensions'); exp = normalize({ ...exp, extensions: true }); await verify('toque extensions');
    await tapFor('opt-cover-platform'); exp = normalize({ ...exp, cover: 'platform' }); await verify('toque cover=platform');
    await page.locator('#bar-primary').tap(); await sleep(600);
    await baseChecks('paso Running gear');
    for (const ty of ['650_50_r22_5', '850_40_r26_5', '710_50_r26_5']) { await tapFor(`opt-tyres-${ty}`); if (valueAllowed('tyres', ty, exp.model)) exp = normalize({ ...exp, tyres: ty }); await verify(`toque tyres=${ty}`); }
    if (optionApplies('suspension', exp.model)) { await tapFor('opt-suspension-hydraulic'); exp = normalize({ ...exp, suspension: 'hydraulic' }); await verify('toque suspension=hydraulic'); }
    await tapFor('opt-steering_axle'); if (optionApplies('steering_axle', exp.model)) exp = normalize({ ...exp, steering_axle: true }); await verify('toque steering_axle');
    if (name === 'iPhone 13' || name.startsWith('320')) await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-03-running.png`), fullPage: true });
    await page.locator('#bar-primary').tap(); await sleep(600);
    d = await verify('paso Summary');
    await baseChecks('paso Summary');
    bar = await page.evaluate(() => ({ primary: document.querySelector('#bar-primary').textContent.trim() }));
    t.ok(/order/i.test(bar.primary), `${W} en el último paso el botón de la barra dice «Order»`, bar);
    await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-04-summary.png`), fullPage: true });
    const P = price(exp);

    // desglose desde la barra
    await page.locator('#mbar .bar-price').tap(); await sleep(700);
    let dl = await page.evaluate(() => { const d = document.querySelector('#price-details'); const c = d.querySelector('.modal-card').getBoundingClientRect(); const foot = d.querySelector('.modal-foot').getBoundingClientRect(); return { open: d.open, l: Math.round(c.left), r: Math.round(c.right), top: Math.round(c.top), bottom: Math.round(c.bottom), vw: innerWidth, vh: innerHeight, footBottom: Math.round(foot.bottom), amts: [...d.querySelectorAll('#price-lines .amt')].map((e) => e.textContent.trim()), total: d.querySelector('.price-total-row .amt').textContent.trim(), bodyScroll: d.querySelector('.modal-body').scrollHeight > d.querySelector('.modal-body').clientHeight }; });
    t.ok(dl.open, `${W} tocar el precio de la barra abre el desglose`, dl);
    t.ok(dl.l >= 0 && dl.r <= dl.vw && dl.top >= 0 && dl.bottom <= dl.vh + 1, `${W} desglose: la hoja entra en la pantalla`, dl);
    t.ok(dl.footBottom <= dl.vh + 1, `${W} desglose: los botones del pie quedan a la vista`, dl);
    t.ok(dl.amts.reduce((a, x) => a + parseMoney(x), 0) === P.total && parseMoney(dl.total) === P.total, `${W} desglose: suma = total = oráculo (${P.total})`, dl);
    await baseChecks('desglose');
    await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-05-desglose.png`) });
    await page.locator('#price-details .modal-close').tap(); await sleep(500);
    t.ok(!(await page.evaluate(() => document.querySelector('#price-details').open)), `${W} desglose: se cierra con la X`);

    // pedido (interceptado)
    await page.locator('#bar-primary').tap(); await sleep(800);
    let q = await page.evaluate(() => { const d = document.querySelector('dialog.quote'); if (!d || !d.open) return { open: false }; const r = d.getBoundingClientRect(); return { open: true, l: Math.round(r.left), r: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), vw: innerWidth, vh: innerHeight, fonts: [...d.querySelectorAll('input:not([type=checkbox]):not([name=website]),textarea')].map((e) => parseFloat(getComputedStyle(e).fontSize)), summary: d.querySelector('.quote-summary').textContent.trim(), scroll: d.scrollHeight > d.clientHeight || d.querySelector('form').scrollHeight > d.querySelector('form').clientHeight, types: Object.fromEntries([...d.querySelectorAll('input')].map((e) => [e.name, e.type + '/' + (e.inputMode || '') + '/' + (e.autocomplete || '')])) }; });
    t.ok(q.open, `${W} «Order» de la barra abre el formulario`, q);
    if (q.open) {
      t.ok(q.l >= 0 && q.r <= q.vw && q.top >= 0 && q.bottom <= q.vh + 1, `${W} pedido: el diálogo entra en la pantalla`, q);
      t.ok(q.fonts.every((f) => f >= 16), `${W} pedido: campos con letra ≥ 16 px (iOS no hace zoom al enfocar)`, q.fonts);
      t.ok(q.summary.includes(money(P.total)), `${W} pedido: muestra el total de la configuración (${money(P.total)})`, q.summary);
      t.ok(/email/.test(q.types.email) && /tel/.test(q.types.phone), `${W} pedido: teclados adecuados (email, tel)`, q.types);
      await baseChecks('pedido');
      await page.locator('dialog.quote button[type=submit]').scrollIntoViewIfNeeded(); await page.locator('dialog.quote button[type=submit]').tap(); await sleep(700);
      const e1 = await page.evaluate(() => { const d = document.querySelector('dialog.quote'); const first = [...d.querySelectorAll('.field-error')].find((e) => !e.hidden); const r = first?.getBoundingClientRect(); return { n: [...d.querySelectorAll('.field-error')].filter((e) => !e.hidden).length, firstInView: r ? r.top >= 0 && r.bottom <= innerHeight : null, active: document.activeElement.id }; });
      t.ok(e1.n === 5 && hits.length === 0, `${W} pedido vacío: 5 errores y nada enviado`, { e1, hits: hits.length });
      t.ok(e1.firstInView, `${W} pedido vacío: el primer error queda a la vista`, e1);
      await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-06-pedido-errores.png`) });
      for (const [sel, v] of [['#q-name', 'Audit Test'], ['#q-company', 'AUDIT TEST'], ['#q-email', 'audit@example.com'], ['#q-country', 'Argentina']]) { await page.locator(sel).tap(); await page.keyboard.insertText(v); }
      await page.locator('label[for=q-consent]').scrollIntoViewIfNeeded(); await page.locator('#q-consent').tap(); await sleep(200);
      t.ok(await page.isChecked('#q-consent'), `${W} pedido: la casilla de consentimiento se marca con un toque`);
      await page.locator('dialog.quote button[type=submit]').tap(); await sleep(1200);
      const ok = await page.evaluate(() => { const s = document.querySelector('dialog.quote .quote-status'); const r = s.getBoundingClientRect(); return { text: s.textContent.trim(), inView: r.top >= 0 && r.bottom <= innerHeight, top: Math.round(r.top), vh: innerHeight }; });
      t.ok(hits.length === 1 && /thank you/i.test(ok.text), `${W} pedido (interceptado): confirma el envío`, { hits: hits.length, ok });
      t.ok(ok.inView, `${W} pedido: la confirmación queda a la vista sin tener que desplazar`, ok);
      if (hits.length) { const b = JSON.parse(hits[0]); t.ok(b.clientTotal === P.total && JSON.stringify(b.config) === JSON.stringify(P.selection), `${W} pedido: viaja la configuración y el total correctos`, { total: b.clientTotal, exp: P.total }); }
      await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-07-pedido-ok.png`) });
      await page.locator('dialog.quote button[value=cancel]').scrollIntoViewIfNeeded(); await page.locator('dialog.quote button[value=cancel]').tap(); await sleep(500);
    }
    // datos técnicos
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(200);
    await page.locator('#tab-technical').scrollIntoViewIfNeeded(); await page.locator('#tab-technical').tap(); await sleep(600);
    const tech = await page.evaluate(() => { const p = document.querySelector('#pane-technical'); const tb = p.querySelector('table'); return { vis: !p.hidden, rows: p.querySelectorAll('tr[data-row]').length, tableW: Math.round(tb.getBoundingClientRect().width), paneW: p.clientWidth, over: tb.scrollWidth - p.clientWidth, minFont: Math.min(...[...p.querySelectorAll('td,th,.status')].map((e) => parseFloat(getComputedStyle(e).fontSize))), statusVis: [...p.querySelectorAll('.st-col')].every((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right <= innerWidth + 1) }; });
    t.ok(tech.vis && tech.rows >= 15, `${W} Technical data: se abre con un toque y muestra las filas`, tech);
    t.ok(tech.over <= 1 && tech.statusVis, `${W} Technical data: la tabla entra a lo ancho y la columna Status se ve`, tech);
    t.ok(tech.minFont >= 11, `${W} Technical data: letra legible (mínimo ${tech.minFont}px)`, tech.minFont);
    await baseChecks('Technical data');
    await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-08-tech.png`), fullPage: true });
    await page.locator('#tab-configure').tap(); await sleep(400);

    // comparador
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(200);
    await page.locator('#mbar .bar-price').tap(); await sleep(600);
    await page.locator('#details-save-compare').tap(); await sleep(800);
    const sv = await page.evaluate(() => ({ toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), n: typeof window.__kz.compareCount === 'function' ? window.__kz.compareCount() : window.__kz.compareCount, detailsOpen: document.querySelector('#price-details').open }));
    t.ok(sv.n === 1, `${W} «Save to compare» desde el desglose guarda A`, sv);
    if (sv.detailsOpen) { await page.locator('#price-details .modal-close').tap(); await sleep(400); }
    await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'beet_clamp', extensions: false, cover: 'guides', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true })); await settle(page, 400);
    const fabHit = await page.evaluate(() => { const f = document.querySelector('#compare-fab'); const r = f.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { vis: r.width > 0, hit: !!e && f.contains(e), top: Math.round(r.top), text: f.textContent.trim() }; });
    t.ok(fabHit.vis && fabHit.hit, `${W} botón Compare visible y tocable`, fabHit);
    await page.locator('#compare-fab').tap(); await sleep(900);
    const cmp = await page.evaluate(() => { const d = document.querySelector('#compare'); const c = d.querySelector('.modal-card').getBoundingClientRect(); const sc = d.querySelector('.cmp-scroll'); return { open: d.open, l: Math.round(c.left), r: Math.round(c.right), top: Math.round(c.top), bottom: Math.round(c.bottom), vw: innerWidth, vh: innerHeight, cols: [...d.querySelectorAll('thead th[data-col]')].map((th) => th.dataset.col), innerScroll: sc ? sc.scrollWidth - sc.clientWidth : null, docOver: document.documentElement.scrollWidth - innerWidth, sticky: getComputedStyle(d.querySelector('tbody th.sticky')).position, firstColW: Math.round(d.querySelector('tbody th.sticky').getBoundingClientRect().width), totals: [...d.querySelectorAll('.cmpx-total')].map((e) => e.textContent.trim()) }; });
    t.ok(cmp.open && cmp.cols.slice(0, 2).join() === 'current,A' && cmp.totals.length === 2, `${W} comparador: abre con Current y A`, cmp);
    t.ok(cmp.l >= 0 && cmp.r <= cmp.vw && cmp.bottom <= cmp.vh + 1, `${W} comparador: el diálogo entra en la pantalla`, cmp);
    t.ok(cmp.docOver <= 0, `${W} comparador: la página no desborda (la tabla se desplaza dentro de su caja)`, cmp);
    t.ok(parseMoney(cmp.totals[0]) === price({ model: 'TZP-39', rear_unit: 'beet_clamp', cover: 'guides', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true }).total && parseMoney(cmp.totals[1]) === P.total, `${W} comparador: totales correctos`, cmp.totals);
    t.ok(cmp.firstColW <= cmp.vw * 0.45, `${W} comparador: la columna fija de títulos no ocupa más del 45 % del ancho`, cmp);
    await baseChecks('comparador');
    await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-09-comparador.png`) });
    await page.locator('#cmpx-tab-models').tap(); await sleep(600);
    const mod = await page.evaluate(() => { const p = document.querySelector('#cmpx-panel-models'); const sc = p.querySelector('.cmp-scroll'); return { vis: !p.hidden, cols: p.querySelectorAll('thead th').length - 1, innerScroll: sc.scrollWidth - sc.clientWidth, docOver: document.documentElement.scrollWidth - innerWidth }; });
    t.ok(mod.vis && mod.cols === 7 && mod.docOver <= 0, `${W} comparador · modelos: 7 columnas, se desplaza dentro de su caja`, mod);
    await baseChecks('comparador · modelos');
    await page.locator('#compare [data-select-model="TZP-27"]').scrollIntoViewIfNeeded(); await page.locator('#compare [data-select-model="TZP-27"]').tap(); await sleep(1500); await settle(page, 300);
    const selm = await page.evaluate(() => ({ m: window.__kz.selection.model, open: document.querySelector('#compare').open }));
    t.ok(selm.m === 'TZP-27', `${W} «Select this model» con un toque cambia el modelo`, selm);
    await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-10-modelos.png`) });
    if (selm.open) { await page.locator('#compare .modal-close').tap(); await sleep(400); }

    // barra del visor con toques
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
    await page.locator('#cam-btn').tap(); await sleep(400);
    let pop = await page.evaluate(() => { const p = document.querySelector('#cam-pop'); const r = p.getBoundingClientRect(); return { hidden: p.hidden, l: Math.round(r.left), r: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), vw: innerWidth, vh: innerHeight, itemH: Math.min(...[...p.querySelectorAll('button')].map((b) => b.getBoundingClientRect().height)) }; });
    t.ok(!pop.hidden && pop.l >= 0 && pop.r <= pop.vw && pop.top >= 0 && pop.bottom <= pop.vh, `${W} menú Cameras: abre y entra en la pantalla`, pop);
    t.ok(pop.itemH >= 43.5, `${W} menú Cameras: ítems ≥ 44 px de alto`, pop.itemH);
    await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-11-camaras.png`) });
    const pz0 = await page.evaluate(() => window.__kz.pose());
    await page.locator('#cam-pop [data-camera=rear]').tap(); await sleep(2500);
    const pz1 = await page.evaluate(() => window.__kz.pose());
    t.ok(Math.hypot(pz0[0] - pz1[0], pz0[1] - pz1[1], pz0[2] - pz1[2]) > 1, `${W} cámara Rear unit con un toque cambia la vista`, { pz0, pz1 });
    await page.locator('#more-btn').tap(); await sleep(400);
    pop = await page.evaluate(() => { const p = document.querySelector('#more-pop'); const r = p.getBoundingClientRect(); return { hidden: p.hidden, l: Math.round(r.left), r: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), vw: innerWidth, vh: innerHeight, small: [...p.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 43.5 || b.getBoundingClientRect().width < 43.5).map((b) => b.textContent.trim() + ' ' + Math.round(b.getBoundingClientRect().width) + '×' + Math.round(b.getBoundingClientRect().height)), items: [...p.querySelectorAll('button')].map((b) => b.textContent.trim()) }; });
    t.ok(!pop.hidden && pop.l >= 0 && pop.r <= pop.vw && pop.top >= 0 && pop.bottom <= pop.vh, `${W} menú ···: abre y entra en la pantalla`, pop);
    t.ok(pop.small.length === 0, `${W} menú ···: ítems ≥ 44 px`, pop.small);
    t.note(`${W} menú ··· en móvil: ítems`, pop.items);
    await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-12-mas.png`) });
    await page.touchscreen.tap(pop.vw / 2, 30); await sleep(400);
    t.ok(await page.evaluate(() => document.querySelector('#more-pop').hidden), `${W} menú ···: se cierra tocando fuera`);
    await page.locator('[data-view=show_dimensions]').tap(); await sleep(1500);
    const dm = await page.evaluate(() => { const box = document.querySelector('#stage').getBoundingClientRect(); const ls = [...document.querySelectorAll('.labels .dim-label')].map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim(), in: r.left >= box.left - 1 && r.right <= box.right + 1 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1, r: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] }; }); const ov = []; for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) { const a = ls[i].r, b = ls[j].r; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) ov.push(ls[i].t + ' ⟷ ' + ls[j].t); } return { ls, ov }; });
    t.ok(dm.ls.length >= 4 && dm.ls.every((l) => l.in), `${W} Dimensions: las cotas se ven dentro del visor`, dm.ls);
    t.ok(dm.ov.length === 0, `${W} Dimensions: las cotas no se pisan entre sí`, dm.ov);
    await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-13-cotas.png`) });
    await page.locator('[data-view=show_dimensions]').tap(); await sleep(500);
    // gestos: arrastre con un dedo y pellizco (CDP)
    const cdp = await ctx.newCDPSession(page);
    const cb = await page.locator('#stage canvas').boundingBox();
    const mx = cb.x + cb.width / 2, my = cb.y + cb.height * 0.4;
    const g0 = await page.evaluate(() => window.__kz.pose());
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: mx, y: my, id: 1 }] });
    for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: mx + i * 12, y: my, id: 1 }] }); await sleep(30); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(800);
    const g1 = await page.evaluate(() => window.__kz.pose());
    t.ok(Math.hypot(g0[0] - g1[0], g0[1] - g1[1], g0[2] - g1[2]) > 0.4, `${W} arrastrar con un dedo gira la vista`, { g0, g1 });
    const dd = (p) => Math.hypot(p[0] - p[3], p[1] - p[4], p[2] - p[5]);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: mx - 30, y: my, id: 1 }, { x: mx + 30, y: my, id: 2 }] });
    for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: mx - 30 - i * 8, y: my, id: 1 }, { x: mx + 30 + i * 8, y: my, id: 2 }] }); await sleep(30); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(800);
    const g2 = await page.evaluate(() => window.__kz.pose());
    t.ok(dd(g2) < dd(g1) - 0.3, `${W} pellizcar hacia afuera acerca`, { before: dd(g1), after: dd(g2) });
    const zoomed = await page.evaluate(() => ({ scale: window.visualViewport.scale, sy: scrollY }));
    t.ok(zoomed.scale === 1, `${W} el pellizco sobre el visor no hace zoom de toda la página`, zoomed);
    // deslizar vertical empezando sobre el visor: ¿se puede bajar la página?
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: mx, y: my + 40, id: 1 }] });
    for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: mx, y: my + 40 - i * 20, id: 1 }] }); await sleep(30); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(600);
    const swipe = await page.evaluate(() => ({ sy: scrollY, canvasShare: document.querySelector('#stage').getBoundingClientRect().height / innerHeight }));
    t.note(`${W} deslizar hacia arriba empezando sobre el visor`, { paginaSeMovio: swipe.sy > 0, proporcionDePantallaQueOcupaElVisor: Number(swipe.canvasShare.toFixed(2)) });
    await page.evaluate(() => window.scrollTo(0, 0));
    // See it in action con toque
    await page.locator('#action-btn').tap(); await sleep(2500);
    const ac = await page.evaluate(() => { const hud = document.querySelector('#action-hud'); const r = hud.getBoundingClientRect(); const chip = hud.querySelector('.ah-chip').getBoundingClientRect(); return { state: window.__kz.action.state, hudHidden: hud.hidden, l: Math.round(chip.left), r: Math.round(chip.right), vw: innerWidth, text: hud.querySelector('.ah-main').textContent.trim(), btn: document.querySelector('#action-btn').getBoundingClientRect().width }; });
    t.ok(ac.state === 'playing' && !ac.hudHidden, `${W} «See it in action» arranca con un toque`, ac);
    t.ok(ac.l >= 0 && ac.r <= ac.vw, `${W} cartel de la secuencia: entra a lo ancho`, ac);
    await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-14-accion.png`) });
    await baseChecks('secuencia en marcha');
    await page.locator('#action-btn').tap(); await sleep(1000);
    t.ok((await page.evaluate(() => window.__kz.action.state)) === 'idle', `${W} «Stop» con un toque detiene la secuencia`);
    // Share
    await page.locator('#share-button').tap(); await sleep(600);
    const shm = await page.evaluate(() => { const d = document.querySelector('#share-modal'); const c = d.querySelector('.modal-card').getBoundingClientRect(); return { open: d.open, l: Math.round(c.left), r: Math.round(c.right), vw: innerWidth, val: d.querySelector('#share-url').value }; });
    t.ok(shm.open && shm.l >= 0 && shm.r <= shm.vw && /model=TZP-27/.test(shm.val), `${W} Share: abre, entra en pantalla y trae el link`, shm);
    await baseChecks('Share');
    await page.locator('#share-modal .modal-close').tap(); await sleep(400);
    // apaisado
    if (name === 'iPhone 13' || name.startsWith('360')) {
      const vp = page.viewportSize();
      await page.setViewportSize({ width: name === 'iPhone 13' ? 750 : 740, height: name === 'iPhone 13' ? 342 : 360 }); await sleep(1500);
      const ls = await page.evaluate(() => { const vis = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null; }; return { vw: innerWidth, vh: innerHeight, over: document.documentElement.scrollWidth - innerWidth, canvas: vis('#stage canvas'), mbar: vis('#mbar'), pcard: vis('#pricebox'), panel: vis('#panel'), tools: vis('#view-tools') }; });
      t.ok(ls.over <= 0, `${W} apaisado (${ls.vw}×${ls.vh}): sin desborde horizontal`, ls);
      t.ok(ls.canvas && ls.canvas[3] - ls.canvas[1] >= 150, `${W} apaisado: el visor conserva al menos 150 px de alto`, ls);
      t.ok(!!(ls.mbar || ls.pcard), `${W} apaisado: el precio sigue a la vista`, ls);
      await baseChecks('apaisado');
      await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-15-apaisado.png`) });
      await page.setViewportSize(vp); await sleep(800);
    }
    const errs = log.console.filter((c) => c.type === 'error');
    t.ok(errs.length === 0, `${W} consola sin errores`, errs.slice(0, 5));
    t.ok(log.pageerror.length === 0, `${W} sin excepciones JS`, log.pageerror.slice(0, 5));
    t.ok(log.bad.length === 0, `${W} red sin 4xx/5xx`, log.bad.slice(0, 5));
  } catch (e) { t.ok(false, `${W} EXCEPCIÓN del script`, String(e.stack || e).slice(0, 700)); await page.screenshot({ path: path.join(CAP, `movil-${name.replace(/\W/g, '')}-EXC.png`) }).catch(() => {}); }
  await ctx.close();
  fs.writeFileSync(path.join(RES, '80-objetivos.json'), JSON.stringify(targets, null, 1));
  t.save();
}
await browser.close();
t.save();
