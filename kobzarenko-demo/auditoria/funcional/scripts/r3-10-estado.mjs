// Ronda 3 · Estado de F-101, F-104…F-110, F-112, P-034, P-039 en escritorio (1366×800). Pedido siempre interceptado.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, urlFor, sleep, Tally, CFG, MODELS, OPTS, price, normalize, valueAllowed, optionApplies, money } from './r3-lib.mjs';
import { settle } from './r3-verify.mjs';
import { pdfFrom, printedLinks } from './r3-pdf.mjs';
const only = process.argv[2] || 'all';
const t = new Tally('10-estado' + (only === 'all' ? '' : '-' + only)); const data = {};
const browser = await launch();
const shot = (page, n) => page.screenshot({ path: path.join(CAP, n + '.png') }).catch(() => {});
const sec = async (name, fn) => { if (only !== 'all' && !only.split(',').includes(name)) return; console.log('--', name); try { await fn(); } catch (e) { t.ok(false, `${name}: el guion no pudo terminar`, String(e.stack || e).slice(0, 400)); } };

// combinación con el link más largo de cada modelo (según el oráculo)
function longest(model) {
  let best = null;
  const opts = OPTS.filter((o) => optionApplies(o.id, model));
  const rec = (i, cur) => {
    if (i === opts.length) { const n = normalize({ model, ...cur }); const q = Object.entries(n).filter(([k, v]) => k !== 'model' && v !== CFG.defaults[k]).map(([k, v]) => `${k}=${v === true ? 1 : v}`).join('&'); if (!best || q.length > best.q.length) best = { q, sel: n }; return; }
    const o = opts[i]; const vals = o.type === 'boolean' ? [false, true] : o.values.map((v) => v.id).filter((v) => valueAllowed(o.id, v, model));
    for (const v of vals) rec(i + 1, { ...cur, [o.id]: v });
  };
  rec(0, {}); return best;
}
const paramsOf = (sel) => Object.fromEntries(Object.entries(sel).filter(([k, v]) => k === 'model' ? v !== CFG.defaults.model : v !== CFG.defaults[k]).map(([k, v]) => [k, v === true ? 1 : v]));

await sec('f101', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1366, height: 800 }, acceptDownloads: true });
  data.f101 = {};
  for (const model of ['TZP-39', 'TZP-35', 'TZP-46', 'TZP-22'].filter((m) => MODELS.includes(m))) {
    const L = longest(model); const P = price(L.sel); const W = `F-101 ${model}`;
    await open(page, urlFor(paramsOf(L.sel))); await settle(page, 600);
    const st = await page.evaluate(() => ({ q: window.__kz.state().query, total: window.__kz.total, num: window.__kz.number() }));
    t.eq(st.total, P.total, `${W}: total de la app = oráculo`);
    await page.click('#summary-button'); await sleep(2500);
    const pdf = await pdfFrom(page, '#summary-pdf', 'f101-' + model);
    t.ok(!!pdf && pdf.size > 20000, `${W}: Download PDF descarga`, pdf && pdf.size);
    if (!pdf) continue;
    // link de Share
    await page.keyboard.press('Escape'); await sleep(300);
    await page.click('#share-btn, #share-button, button:has-text("Share")').catch(() => {}); await sleep(500);
    const share = await page.evaluate(() => document.querySelector('#share-url')?.value || document.querySelector('#share-url')?.textContent || null);
    await page.keyboard.press('Escape');
    const links = printedLinks(pdf.raw); const uris = pdf.annots.map((a) => a.uri);
    const pages = Number((pdf.info.match(/Pages:\s+(\d+)/) || [])[1]);
    data.f101[model] = { query: st.q, total: st.total, num: st.num, share, links, uris, annots: pdf.annots, pages, file: pdf.fp };
    t.ok(!!share && share.includes(st.q.replace(/^\?/, '')), `${W}: el link de Share lleva la configuración`, share);
    t.ok(links.length >= 1, `${W}: el PDF imprime un link`, links);
    const printed = links.find((l) => l.includes('rear_unit') || l.includes('model=')) || links[0];
    t.eq(printed, share, `${W}: texto impreso del link = link de Share (completo)`);
    t.ok(uris.includes(share), `${W}: el link clicable del PDF = link de Share`, uris);
    // el texto del link no se sale de la página
    const words = [...pdf.bbox.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)].map((m) => ({ x0: +m[1], y0: +m[2], x1: +m[3], y1: +m[4], w: m[5] }));
    const pw = Number((pdf.bbox.match(/<page width="([\d.]+)"/) || [])[1]); const ph = Number((pdf.bbox.match(/height="([\d.]+)"/) || [])[1]);
    const lw = words.filter((w) => /https?:|rear_unit|tyres=|cover=/.test(w.w));
    data.f101[model].linkWords = lw; data.f101[model].page = [pw, ph];
    t.ok(lw.length > 0 && lw.every((w) => w.x0 >= 10 && w.x1 <= pw - 10 && w.y1 <= ph - 5), `${W}: el link impreso queda dentro de la hoja con margen`, { pw, ph, lw });
    // abrir el link impreso y el clicable: misma configuración
    for (const [which, link] of [['impreso', printed], ['clicable', uris.find((u) => u.includes('workers.dev'))]]) {
      if (!link) { t.ok(false, `${W}: link ${which} existe`); continue; }
      await page.evaluate(() => { try { localStorage.removeItem('kobzarenko-tzp:last-config'); } catch {} });
      await open(page, link); await settle(page, 400);
      const s2 = await page.evaluate(() => ({ sel: { ...window.__kz.selection }, total: window.__kz.total, num: window.__kz.number() }));
      t.eq(s2.total, P.total, `${W}: link ${which} abre el mismo total`);
      t.eq(s2.num, st.num, `${W}: link ${which} abre el mismo número de configuración`);
      t.eq(JSON.stringify(Object.entries(s2.sel).sort()), JSON.stringify(Object.entries(P.selection).sort()), `${W}: link ${which} abre la misma selección`);
    }
  }
  await ctx.close();
});

async function fillOrder(page, { name = 'Audit Tester', email = 'audit@example.com', consent = true } = {}) {
  await page.fill('#q-name', name); await page.fill('#q-email', email);
  if (consent) { const c = await page.evaluate(() => document.querySelector('#q-consent').checked); if (!c) await page.click('label[for="q-consent"]'); }
}
const focusInfo = (page) => page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return { tag: a.tagName, id: a.id, cls: a.className.toString().slice(0, 50), role: a.getAttribute('role'), tabindex: a.getAttribute('tabindex'), text: (a.innerText || a.value || '').trim().slice(0, 160), inView: r.top >= 0 && r.bottom <= innerHeight && r.width > 0 }; });

await sec('form', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1366, height: 800 }, __allowQuote: true });
  let mode = '500'; const bodies = [];
  await ctx.route('**/api/quote', async (route) => {
    const rq = route.request(); if (rq.method() !== 'POST') return route.continue();
    bodies.push(rq.postData());
    if (mode === 'abort') return route.abort('internetdisconnected');
    if (mode === '201') return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ id: '00000000-aaaa-4bbb-8ccc-000000000000', configNumber: JSON.parse(rq.postData()).configNumber }) });
    if (mode === '400f') return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'invalid', fields: ['email'] }) });
    if (mode === '400') return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'invalid' }) });
    return route.fulfill({ status: Number(mode), contentType: 'application/json', body: JSON.stringify({ error: 'x' }) });
  });
  const cfg = { model: 'TZP-35', rear_unit: 'manure_spreader', extensions: 1, cover: 'guides', tyres: '650_50_r22_5' }; const P = price({ ...cfg, extensions: true });
  await open(page, urlFor(cfg)); await settle(page, 500);
  data.form = { errors: {} };
  for (let rep = 0; rep < 2; rep++) for (const m of ['500', '429', '503', 'abort', '400', '400f']) {
    mode = m; const W = `F-104 error ${m} (pasada ${rep + 1})`;
    await page.click('#quote-button'); await sleep(600); await fillOrder(page);
    await page.click('dialog.quote button[type=submit]'); await sleep(1800);
    const f = await focusInfo(page);
    const err = await page.evaluate(() => { const d = document.querySelector('dialog.quote'); const e = [...d.querySelectorAll('[role=alert], .quote-error, .form-error, .field-error')].filter((x) => x.getBoundingClientRect().width > 0 && x.innerText.trim()); return e.map((x) => ({ cls: x.className.toString(), role: x.getAttribute('role'), tabindex: x.getAttribute('tabindex'), text: x.innerText.trim().slice(0, 200) })); });
    data.form.errors[m + '#' + rep] = { focus: f, err };
    t.ok(err.length > 0, `${W}: se ve un mensaje de error`, err);
    t.ok(f.tag !== 'BODY' && f.tag !== 'DIALOG', `${W}: el foco no queda en BODY`, f);
    t.ok(f.inView, `${W}: el elemento con foco está a la vista`, f);
    t.ok(m === '400f' ? (f.id === 'q-email' || /email|e-mail/i.test(f.text)) : err.some((e) => f.text && e.text.includes(f.text.slice(0, 30))), `${W}: el foco queda en el mensaje (o en el campo marcado)`, { f, err });
    if (rep === 0) await shot(page, `f104-error-${m}`);
    // los datos siguen cargados
    const kept = await page.evaluate(() => [document.querySelector('#q-name').value, document.querySelector('#q-email').value, document.querySelector('#q-consent').checked]);
    t.ok(kept[0] === 'Audit Tester' && kept[1] === 'audit@example.com' && kept[2] === true, `${W}: los datos cargados no se pierden`, kept);
    await page.keyboard.press('Escape'); await sleep(400);
    if (await page.evaluate(() => document.querySelector('dialog.quote').open)) { await page.click('dialog.quote button:has-text("Cancel")').catch(() => {}); await sleep(300); }
  }
  // cuerpo del POST (F-109)
  const b = JSON.parse(bodies[0]); data.form.payloadKeys = Object.keys(b); data.form.payload = b;
  t.ok(!('userAgent' in b) && !('locale' in b), 'F-109: el POST no lleva userAgent ni locale', Object.keys(b));
  t.ok(!/Mozilla|Chrome|HeadlessChrome|en-US/.test(bodies[0]), 'F-109: el cuerpo del POST no contiene cadena de navegador ni idioma', bodies[0].slice(0, 300));
  t.eq(b.clientTotal ?? b.total, P.total, 'POST: total del cliente = oráculo');
  t.ok(/^KZ-[A-Z0-9]{7}$/.test(b.configNumber || ''), 'POST: número de configuración con formato KZ-XXXXXXX', b.configNumber);
  const contactKeys = Object.keys(b.contact || {}); data.form.contactKeys = contactKeys;
  // Privacy: lo que dice contra lo que viaja
  await page.click('#menu-button'); await sleep(300); await page.click('#menu-privacy'); await sleep(400);
  const priv = await page.evaluate(() => document.querySelector('#privacy-modal').innerText); data.form.privacy = priv; await page.keyboard.press('Escape');
  for (const [k, re] of [['name', /name/i], ['email', /e-?mail/i], ['company', /company/i], ['phone', /phone/i], ['country', /country/i], ['message', /message/i], ['consent', /consent/i], ['config', /configuration/i], ['configNumber', /number/i], ['clientTotal', /total/i]]) {
    const present = k in b || contactKeys.includes(k) || (k === 'config' && 'config' in b);
    if (present) t.ok(re.test(priv), `F-109: Privacy nombra «${k}», que viaja en el POST`, k);
  }
  const unknown = [...Object.keys(b), ...contactKeys].filter((k) => !['config', 'configNumber', 'contact', 'clientTotal', 'name', 'email', 'company', 'phone', 'country', 'message', 'consent', 'website'].includes(k));
  t.ok(unknown.length === 0, 'F-109: el POST no lleva claves que Privacy no nombre', unknown);
  // solo nombre, email y consentimiento son obligatorios (P-034)
  mode = '201'; const n0 = bodies.length;
  await page.click('#quote-button'); await sleep(600);
  await page.fill('#q-name', ''); await page.fill('#q-email', ''); 
  if (await page.evaluate(() => document.querySelector('#q-consent').checked)) await page.click('label[for="q-consent"]');
  await page.click('dialog.quote button[type=submit]'); await sleep(700);
  t.eq(bodies.length, n0, 'P-034: vacío no envía');
  const inv = await page.evaluate(() => [...document.querySelectorAll('dialog.quote [aria-invalid="true"]')].map((e) => e.id)); data.form.invalidEmpty = inv;
  t.eq(JSON.stringify(inv.sort()), JSON.stringify(['q-consent', 'q-email', 'q-name']), 'P-034: vacío marca solo nombre, email y consentimiento');
  await shot(page, 'p034-vacio');
  const review = await page.evaluate(() => document.querySelector('dialog.quote .quote-review')?.innerText || ''); data.form.review = review;
  for (const l of P.lines) t.ok(review.replace(/\s+/g, ' ').includes(money(l.amount)), `P-034: la lista del pedido muestra el importe de «${l.id}» (${money(l.amount)})`, review.slice(0, 300));
  t.ok(review.includes(money(P.total)), 'P-034: la lista del pedido muestra el total', money(P.total));
  for (const lab of ['Manure spreading unit', 'Shaft set', 'extension', '650/50 R22.5']) t.ok(new RegExp(lab, 'i').test(review), `P-034: la lista del pedido nombra «${lab}»`, review.slice(0, 500));
  await fillOrder(page); await page.click('dialog.quote button[type=submit]'); await sleep(1800);
  t.eq(bodies.length, n0 + 1, 'P-034: con nombre, email y consentimiento se envía (una sola vez)');
  const sent = JSON.parse(bodies[bodies.length - 1]); data.form.sentMin = sent;
  const done = await page.evaluate(() => { const d = document.querySelector('dialog.quote'); const q = d.querySelector('.quote-done'); return { shown: !!q && q.getBoundingClientRect().width > 0, text: q?.innerText.trim(), ref: d.querySelector('#quote-ref')?.innerText, focus: document.activeElement.id || document.activeElement.className.toString() || document.activeElement.tagName, formShown: d.querySelector('form') ? d.querySelector('#q-name').getBoundingClientRect().width > 0 : null }; });
  data.form.done = done; await shot(page, 'f106-confirmacion-interceptada');
  t.ok(done.shown && !done.formShown, 'Confirmación: reemplaza al formulario', done);
  t.ok(/00000000-aaaa/i.test(done.text) || /00000000/i.test(done.text), 'F-106: la confirmación muestra la referencia', done.text);
  t.ok(done.text.includes(sent.configNumber), 'F-106: la confirmación muestra el número de configuración', done.text);
  t.ok(done.text.includes(money(P.total)), 'F-106: la confirmación muestra el total', done.text);
  await page.keyboard.press('Escape');
  await ctx.close();
});

await sec('f105', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1366, height: 800 } });
  data.f105 = [];
  for (let rep = 0; rep < 2; rep++) {
    await page.evaluate(() => { try { localStorage.removeItem('kobzarenko-tzp:last-config'); } catch {} }).catch(() => {});
    await open(page, BASE); await settle(page, 400);
    await page.click('.step-btn[data-step="rear_unit"]'); await sleep(500);
    await page.click('label[for="opt-rear_unit-reloading_auger"]'); await settle(page, 300);
    await page.click('label[for="opt-rear_unit-tailgate"]'); await settle(page, 200);
    const toasts = () => page.evaluate(() => [...document.querySelectorAll('#toast .toast-item')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.innerText.trim().replace(/\s+/g, ' ').slice(0, 140)));
    const before = await toasts(); const s0 = await page.evaluate(() => window.__kz.selection.shaft_set);
    await page.click('label[for="opt-shaft_set"]'); await sleep(700);
    const after = await toasts(); const s1 = await page.evaluate(() => window.__kz.selection.shaft_set);
    await sleep(2500); const after3 = await toasts();
    data.f105.push({ before, s0, after, s1, after3 });
    t.ok(before.some((x) => /shaft/i.test(x)), `F-105 (${rep + 1}): al volver a Tailgate avisa que sacó el Shaft set`, before);
    t.eq(s1, true, `F-105 (${rep + 1}): Shaft set queda marcado a mano`);
    t.ok(!after.some((x) => /shaft set (was )?removed|removed/i.test(x)), `F-105 (${rep + 1}): el aviso viejo «removed» desaparece al volver a marcar`, after);
    if (rep === 0) await shot(page, 'f105-tras-remarcar');
  }
  await ctx.close();
});

await sec('f107', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1366, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const cfg = { model: 'TZP-27-3', rear_unit: 'beet_reloader', cover: 'platform' }; const P = price(cfg);
  await open(page, urlFor(cfg)); await settle(page, 400);
  await page.click('#summary-button'); await sleep(2500);
  await page.click('#summary-copy'); await sleep(600);
  const clip = await page.evaluate(() => navigator.clipboard.readText()); data.f107 = { clip };
  await page.keyboard.press('Escape'); await sleep(300);
  const links = clip.match(/https?:\/\/\S+/g) || [];
  t.ok(links.length === 1, 'F-107: Copy summary trae un link', links);
  t.ok(clip.includes(money(P.total)), 'F-107: Copy summary trae el total', clip.slice(0, 200));
  if (links[0]) { await open(page, links[0]); await settle(page, 300); const s = await page.evaluate(() => ({ total: window.__kz.total, sel: { ...window.__kz.selection } })); t.eq(s.total, P.total, 'F-107: el link copiado abre el mismo total'); t.eq(s.sel.rear_unit + '|' + s.sel.cover + '|' + s.sel.model, 'beet_reloader|platform|TZP-27-3', 'F-107: el link copiado abre la misma configuración'); }
  // Copy del paso 5
  await page.click('.step-btn[data-step="summary"]'); await sleep(800);
  await page.evaluate(() => navigator.clipboard.writeText('')); await page.click('#step-copy').catch(() => {}); await sleep(600);
  const clip2 = await page.evaluate(() => navigator.clipboard.readText()); data.f107.clip2 = clip2;
  t.ok(/https?:\/\/\S+/.test(clip2), 'F-107: Copy summary del paso 5 también trae el link', clip2.slice(-200));
  t.eq(clip2, clip, 'F-107: los dos Copy summary copian lo mismo');
  await ctx.close();
});

await sec('f108', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1366, height: 800 } });
  const cfg = { model: 'TZP-35', rear_unit: 'reloading_auger', cover: 'guides' }; const P = price(cfg); data.f108 = {};
  for (let rep = 0; rep < 2; rep++) {
    await open(page, urlFor(cfg)); await settle(page, 400);
    const tot = () => page.evaluate(() => window.__kz.total);
    for (const [name, focusSel] of [['tarjeta de opción', '#opt-model-TZP-35, input[name=model]:checked'], ['botón Summary', '#summary-button'], ['pestaña Technical data', '#tab-technical'], ['botón de paso', '.step-btn[data-step="rear_unit"]'], ['botón Order', '#quote-button']]) {
      await page.focus(focusSel); await page.keyboard.press('r'); await sleep(500);
      t.eq(await tot(), P.total, `F-108 (${rep + 1}): R con foco en ${name} no reinicia`);
    }
    await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('r'); await sleep(900);
    const after = await page.evaluate(() => ({ total: window.__kz.total, model: window.__kz.selection.model, toast: [...document.querySelectorAll('#toast .toast-item')].map((e) => e.innerText.trim().replace(/\s+/g, ' ')), dialog: [...document.querySelectorAll('dialog[open]')].map((d) => d.id || d.className) }));
    data.f108['rep' + rep] = after;
    t.ok(after.total === 55500 || after.dialog.length > 0, `F-108 (${rep + 1}): R sin foco reinicia (o pide confirmación)`, after);
    t.ok(after.toast.some((x) => /undo/i.test(x)) || after.dialog.length > 0, `F-108 (${rep + 1}): tras R hay Undo o confirmación`, after);
    if (rep === 0) await shot(page, 'f108-tras-R');
    // cuánto dura Undo
    if (rep === 0) { const t0 = Date.now(); let gone = null; for (let i = 0; i < 60; i++) { await sleep(500); const has = await page.evaluate(() => [...document.querySelectorAll('#toast .toast-item')].some((e) => /undo/i.test(e.innerText) && e.getBoundingClientRect().width > 0)); if (!has) { gone = Date.now() - t0; break; } } data.f108.undoMs = gone; t.note('Duración del aviso con Undo tras R (ms)', gone); }
    else { await page.click('#toast .toast-item button:has-text("Undo")').catch(() => {}); await sleep(800); t.eq(await tot(), P.total, 'F-108: Undo devuelve la configuración'); }
  }
  // R mientras se escribe en un campo de texto
  await open(page, urlFor(cfg)); await settle(page, 300); await page.click('#quote-button'); await sleep(500); await page.type('#q-name', 'Rr'); await sleep(300);
  t.eq(await page.evaluate(() => window.__kz.total), P.total, 'F-108: R escrita en un campo de texto no reinicia'); await page.keyboard.press('Escape');
  await ctx.close();
});

await sec('summary', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1366, height: 800 } });
  const L = longest('TZP-39'); await open(page, urlFor(paramsOf(L.sel))); await settle(page, 400);
  data.summary = {};
  for (const [w, h] of [[1366, 800], [1366, 620], [1024, 600]]) {
    await page.setViewportSize({ width: w, height: h }); await sleep(400);
    await page.click('#summary-button'); await sleep(2500);
    const m = await page.evaluate(() => { const d = document.querySelector('#summary-modal'); const b = d.querySelector('.modal-body'); const br = b.getBoundingClientRect(); const sticky = [...b.querySelectorAll('*')].filter((e) => getComputedStyle(e).position === 'sticky').map((e) => { const r = e.getBoundingClientRect(); return { cls: e.className.toString().slice(0, 40), text: e.innerText.trim().slice(0, 50), top: Math.round(r.top), bottom: Math.round(r.bottom), bottomCss: getComputedStyle(e).bottom }; }); return { sh: b.scrollHeight, ch: b.clientHeight, top: Math.round(br.top), bottom: Math.round(br.bottom), tabindex: b.getAttribute('tabindex'), role: b.getAttribute('role'), sticky, focus: document.activeElement.className.toString().slice(0, 40) }; });
    data.summary[`${w}x${h}`] = m; await shot(page, `f110-summary-${w}x${h}`);
    const scroll = m.sh > m.ch + 2;
    for (const s of m.sticky.filter((x) => /total/i.test(x.text))) t.ok(!scroll || Math.abs(m.bottom - s.bottom) <= 2, `F-110 ${w}×${h}: la fila fija del total queda pegada al borde inferior (sin franja debajo)`, { rowBottom: s.bottom, scrollerBottom: m.bottom });
    if (scroll) {
      t.ok(m.tabindex === '0', `F-112 ${w}×${h}: la zona con scroll del Summary es enfocable`, m.tabindex);
      // teclado: Tab hasta que el foco quede en la zona y PageDown
      const st0 = await page.evaluate(() => document.querySelector('#summary-modal .modal-body').scrollTop);
      await page.keyboard.press('PageDown'); await sleep(400);
      const st1 = await page.evaluate(() => document.querySelector('#summary-modal .modal-body').scrollTop);
      let tabs = 0; for (; tabs < 12; tabs++) { if (await page.evaluate(() => document.activeElement.classList.contains('modal-body'))) break; await page.keyboard.press('Tab'); }
      const onBody = await page.evaluate(() => document.activeElement.classList.contains('modal-body'));
      const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.boxShadow.slice(0, 40); });
      await page.keyboard.press('PageDown'); await sleep(400); await page.keyboard.press('ArrowDown'); await sleep(300);
      const st2 = await page.evaluate(() => document.querySelector('#summary-modal .modal-body').scrollTop);
      await page.keyboard.press('End'); await sleep(400); const st3 = await page.evaluate(() => { const b = document.querySelector('#summary-modal .modal-body'); return [b.scrollTop, b.scrollHeight - b.clientHeight]; });
      data.summary[`${w}x${h}`].kbd = { st0, st1, tabs, onBody, ring, st2, st3 };
      t.ok(onBody, `F-112 ${w}×${h}: con Tab se llega a la zona con scroll`, { tabs });
      t.ok(st2 > st1, `F-112 ${w}×${h}: PageDown / flecha desplazan el Summary con el foco en la zona`, { st0, st1, st2 });
      t.ok(Math.abs(st3[0] - st3[1]) <= 2, `F-112 ${w}×${h}: End llega al final`, st3);
      await shot(page, `f112-summary-teclado-${w}x${h}`);
    } else t.note(`Summary ${w}×${h}: entra sin scroll`, m);
    await page.keyboard.press('Escape'); await sleep(400);
  }
  // axe sobre el diálogo
  await page.setViewportSize({ width: 1366, height: 620 }); await page.click('#summary-button'); await sleep(2500);
  await page.addScriptTag({ path: '/home/user/tragro/kobzarenko-demo/node_modules/axe-core/axe.js' }).catch(async () => { const src = fs.readFileSync('/home/user/tragro/kobzarenko-demo/node_modules/axe-core/axe.js', 'utf8'); await page.evaluate(src); });
  const ax = await page.evaluate(async () => { const r = await window.axe.run('#summary-modal', { resultTypes: ['violations'] }); return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, target: v.nodes[0].target.join(' ') })); }).catch((e) => [{ id: 'ERR', impact: String(e).slice(0, 200) }]);
  data.summary.axe = ax; t.ok(ax.length === 0, 'F-112: axe sin violaciones en el diálogo Summary', ax);
  await page.keyboard.press('Escape');
  await ctx.close();
});

await sec('p039', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1366, height: 800 } });
  data.p039 = {};
  for (const model of ['TZP-39', 'TZP-22', 'TZP-46']) {
    await open(page, urlFor({ model })); await settle(page, 300);
    await page.click('.step-btn[data-step="running_gear"]'); await sleep(600);
    const off = await page.evaluate(() => [...document.querySelectorAll('#options input')].filter((i) => i.disabled || document.querySelector(`label[for="${CSS.escape(i.id)}"]`)?.classList.contains('is-off')).map((i) => { const l = document.querySelector(`label[for="${CSS.escape(i.id)}"]`); const r = l?.getBoundingClientRect(); return { id: i.id, shown: !!r && r.width > 0, text: l?.innerText.trim().replace(/\s+/g, ' '), describedby: i.getAttribute('aria-describedby'), desc: (i.getAttribute('aria-describedby') || '').split(' ').map((d) => document.getElementById(d)?.innerText.trim()).join(' | '), disabled: i.disabled, ariaDisabled: i.getAttribute('aria-disabled') }; }).filter((x) => x.shown));
    data.p039[model] = off; await shot(page, `p039-bloqueadas-${model}`);
    for (const o of off) {
      const txt = o.text + ' ' + o.desc;
      const optId = o.id.replace(/^opt-/, '').split('-')[0]; const val = o.id.replace(/^opt-[a-z_]+-?/, '');
      const od = CFG.options.find((x) => x.id === optId); const lim = od?.value_applies_to?.[val] || od?.applies_to || [];
      t.ok(/only on|available on|only for|choose|not available for/i.test(txt), `P-039 ${model}: «${o.id}» bloqueada dice por qué`, txt);
      t.ok(lim.length === 0 || lim.some((m) => txt.includes(m.replace('TZP-', '')) || txt.includes(m)), `P-039 ${model}: «${o.id}» dice en qué modelos sí está`, { txt, lim });
    }
    if (!off.length) t.note(`P-039 ${model}: sin opciones bloqueadas visibles en Running gear`);
  }
  await ctx.close();
});

t.save({ data });
await browser.close();
