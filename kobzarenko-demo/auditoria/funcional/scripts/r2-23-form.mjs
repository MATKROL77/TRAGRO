// Ronda 2 · Formulario de pedido, TODO interceptado. F-011 a F-014 y errores por tipo (400/429/500/sin red/sin respuesta). 2 pasadas en lo que es hallazgo.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, urlFor, CAP, RES, price, money, parseMoney, sleep, Tally } from './r2-lib.mjs';
const t = new Tally('23-form');
const data = { msgs: {}, emails: {} };
const browser = await launch();
const cfg = { model: 'TZP-39', rear_unit: 'manure_spreader', extensions: true, cover: 'guides', tyres: '650_50_r22_5' };
const P = price(cfg);
const F = { name: '#q-name', company: '#q-company', email: '#q-email', phone: '#q-phone', country: '#q-country', message: '#q-message', consent: '#q-consent' };
for (const pass of [1, 2]) {
  const W = `[p${pass}]`;
  const { ctx, page, log } = await newPage(browser);
  let alerts = 0; page.on('dialog', async (d) => { alerts++; await d.dismiss().catch(() => {}); });
  let hits = []; let mode = { status: 201, body: { ok: true, id: 'TEST-OK-0001' }, delay: 0, abort: false, raw: null, headers: {}, hang: false };
  await page.route('**/api/quote', async (route) => {
    hits.push({ method: route.request().method(), body: route.request().postData(), headers: route.request().headers() });
    if (mode.hang) return; // nunca responde
    if (mode.delay) await sleep(mode.delay);
    if (mode.abort) return route.abort('internetdisconnected');
    return route.fulfill({ status: mode.status, headers: mode.headers, contentType: mode.raw !== null ? 'text/plain' : 'application/json', body: mode.raw !== null ? mode.raw : JSON.stringify(mode.body) });
  });
  const st = () => page.evaluate(() => {
    const d = document.querySelector('dialog.quote'); const txt = (e) => e?.textContent.trim().replace(/\s+/g, ' ');
    const vis = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
    if (!d) return { exists: false };
    const form = d.querySelector('form'); const sub = form.querySelector('button[type=submit]'); const done = d.querySelector('.quote-done');
    return { open: d.open, formVisible: vis(form), doneVisible: vis(done), doneText: vis(done) ? done.innerText.replace(/\s+/g, ' ').trim() : null, ref: txt(d.querySelector('#quote-ref')), next: [...d.querySelectorAll('.quote-next li')].map(txt),
      errs: Object.fromEntries([...d.querySelectorAll('.field-error')].filter((e) => !e.hidden && e.textContent.trim()).map((e) => [e.id.replace('q-', '').replace('-err', ''), txt(e)])), status: txt(form.querySelector('.quote-status')), statusCls: form.querySelector('.quote-status').className, statusVisible: vis(form.querySelector('.quote-status')),
      invalid: [...d.querySelectorAll('[aria-invalid=true]')].map((e) => e.id.replace('q-', '')), active: document.activeElement.id || document.activeElement.tagName + ':' + (document.activeElement.textContent || '').trim().slice(0, 30), summary: txt(d.querySelector('.quote-summary')),
      submit: { text: txt(sub), disabled: sub.disabled, vis: vis(sub), busy: sub.getAttribute('aria-busy') },
      vals: Object.fromEntries([...form.querySelectorAll('input,textarea')].map((e) => [e.name, e.type === 'checkbox' ? e.checked : e.value])), editable: [...form.querySelectorAll('input:not([name=website]),textarea')].filter((e) => vis(e) && !e.disabled && !e.readOnly).length, overflow: d.scrollWidth - d.clientWidth };
  });
  const openDlg = async () => { if (!(await page.evaluate(() => document.querySelector('dialog.quote')?.open))) { await page.click('#quote-button'); await sleep(600); } };
  const closeDlg = async () => { for (let i = 0; i < 2; i++) { if (await page.evaluate(() => document.querySelector('dialog.quote')?.open)) { await page.keyboard.press('Escape'); await sleep(350); } } };
  const fillOk = async (over = {}) => {
    const v = { name: 'Audit Test', company: 'AUDIT TEST', email: 'audit@example.com', phone: '', country: 'Argentina', message: '', consent: true, ...over };
    for (const k of ['name', 'company', 'email', 'phone', 'country', 'message']) await page.fill(F[k], v[k]);
    if (v.consent !== (await page.isChecked(F.consent))) await page.click('label[for="q-consent"]');
  };
  const submit = async (wait = 900) => { await page.click('dialog.quote button[type=submit]'); await sleep(wait); };
  const reset = async () => { await closeDlg(); mode = { status: 201, body: { ok: true, id: 'TEST-OK-0001' }, delay: 0, abort: false, raw: null, headers: {}, hang: false }; hits = []; await openDlg(); };
  try {
    await open(page, urlFor({ model: cfg.model, rear_unit: cfg.rear_unit, extensions: 1, cover: cfg.cover, tyres: cfg.tyres })); await sleep(800);
    const number = await page.evaluate(() => (typeof window.__kz.number === 'function' ? window.__kz.number() : window.__kz.number) || document.querySelector('#summary [data-key=number]').textContent.trim());
    // abrir con Enter desde el botón
    await page.focus('#quote-button'); await page.keyboard.press('Enter'); await sleep(600);
    let s = await st();
    t.ok(s.open && s.active === 'q-name', `${W} abre con Enter y pone el foco en el primer campo`, s.active);
    t.ok(s.summary.includes('ATLANT TZP-39') && s.summary.includes(money(P.total)) && /excl\. VAT/.test(s.summary), `${W} el encabezado muestra modelo y total (${money(P.total)})`, s.summary);
    t.ok(s.summary.includes(number), `${W} el encabezado muestra el número de configuración ${number}`, s.summary);
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'form-00-abierto.png') });
    // 1. vacío
    await submit();
    s = await st();
    t.ok(hits.length === 0, `${W} vacío: no envía nada`, hits.length);
    t.ok(['name', 'company', 'email', 'country', 'consent'].every((k) => s.errs[k]), `${W} vacío: marca los 5 obligatorios`, s.errs);
    t.ok(!s.errs.phone && !s.errs.message, `${W} vacío: no marca los opcionales`, s.errs);
    t.ok(s.active === 'q-name', `${W} vacío: foco al primer campo con error`, s.active);
    t.ok(['name', 'company', 'email', 'country', 'consent'].every((k) => s.invalid.includes(k)), `${W} vacío: aria-invalid en cada campo con error`, s.invalid);
    data.msgs.vacio = s.errs;
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'form-01-vacio.png') });
    await page.fill(F.name, 'Audit Test'); await page.keyboard.press('Tab'); await sleep(300);
    s = await st(); t.ok(!s.errs.name, `${W} al corregir un campo su error desaparece`, s.errs);
    // 2. solo espacios
    await fillOk({ name: '   ', company: '  ', country: ' ' }); await submit();
    s = await st(); t.ok(hits.length === 0 && s.errs.name && s.errs.company && s.errs.country, `${W} solo espacios: los rechaza`, { hits: hits.length, errs: s.errs });
    // 3. sin consentimiento
    await fillOk({ consent: false }); await submit();
    s = await st(); t.ok(hits.length === 0 && !!s.errs.consent && Object.keys(s.errs).length === 1, `${W} sin consentimiento: no envía y marca solo eso`, s.errs);
    // 4. emails
    const strictBad = ['a', 'a@', '@b.com', 'a b@c.com', 'a@@b.com', 'a@.com', 'a@b,com', '<script>alert(1)</script>@x.com', 'a@b'];
    const r1Bad = ['a@b..com', 'a@b.com.', '.a@b.com', 'a..b@c.com', 'a@-b.com', 'a@b_c.com'];
    const accepted = [];
    for (const e of [...strictBad, ...r1Bad]) {
      await reset(); await fillOk({ email: e }); await submit(600);
      s = await st(); const rejected = hits.length === 0 && !!s.errs.email;
      t.ok(rejected, `${W} ${r1Bad.includes(e) ? 'F-011 ' : ''}email mal formado «${e}»: lo rechaza`, { hits: hits.length, err: s.errs.email });
      if (!rejected) accepted.push(e);
    }
    data.emails[`p${pass}`] = accepted;
    for (const e of ['a.b+tag@sub.example.co.uk', 'AUDIT@EXAMPLE.COM', 'audit_test-1@example.museum']) {
      await reset(); await fillOk({ email: e }); await submit(900);
      s = await st(); t.ok(hits.length === 1 && s.doneVisible, `${W} email válido «${e}»: lo acepta`, { hits: hits.length, errs: s.errs });
    }
    // teléfono
    for (const ph of ['abc', '1', '+54 9 11 5555-0000', '<b>1</b>']) {
      await reset(); await fillOk({ phone: ph }); await submit(800);
      s = await st(); t.note(`${W} teléfono «${ph}»: ${hits.length ? 'aceptado' : 'rechazado'}`, s.errs.phone || null);
    }
    // 5. textos largos y maliciosos
    await reset();
    const evil = '<img src=x onerror=alert(1)>"\'--;DROP TABLE x;{{7*7}}${7*7}\u202E\u0000😀';
    await fillOk({ name: evil, company: 'AUDIT TEST', country: evil, message: evil + '\n' + 'x'.repeat(5000), phone: '9'.repeat(100) });
    s = await st();
    t.ok(s.vals.message.length <= 2000 && s.vals.phone.length <= 40 && s.vals.name.length <= 200, `${W} límites de largo (200/40/2000) se respetan al tipear`, { m: s.vals.message.length, p: s.vals.phone.length });
    await submit(900);
    s = await st();
    const body = hits[0] ? JSON.parse(hits[0].body) : null;
    t.ok(alerts === 0, `${W} texto malicioso: no se ejecuta nada`, alerts);
    t.ok(!!body && body.contact && body.contact.name.includes('<img src=x onerror=alert(1)>'), `${W} texto malicioso: viaja como texto`, body && body.contact);
    data.payload = body ? { keys: Object.keys(body), contactKeys: Object.keys(body.contact || {}), config: body.config, clientTotal: body.clientTotal, number: body.number || body.configNumber || null, locale: body.locale } : null;
    t.ok(!!body && body.clientTotal === P.total, `${W} el pedido lleva el total de la configuración`, body && body.clientTotal);
    t.ok(!!body && JSON.stringify(body).includes(cfg.rear_unit) && JSON.stringify(body).includes('TZP-39'), `${W} el pedido lleva la configuración`, body && body.config);
    t.ok(!!body && JSON.stringify(body).includes(number), `${W} el pedido lleva el número de configuración`, body && Object.keys(body));
    // 6. doble clic + Enter
    await reset(); mode.delay = 1500; await fillOk();
    await page.dblclick('dialog.quote button[type=submit]'); await page.keyboard.press('Enter'); await sleep(300);
    s = await st(); const sendingState = { ...s.submit, status: s.status };
    await sleep(2200); s = await st();
    t.ok(hits.length === 1, `${W} doble clic + Enter: un solo pedido`, hits.length);
    t.ok(sendingState.disabled || /sending/i.test(sendingState.text + sendingState.status), `${W} mientras envía el botón queda bloqueado o dice «Sending…»`, sendingState);
    // 7. errores por tipo
    const errCases = [
      ['sin red', { abort: true }], ['429', { status: 429, body: { ok: false, error: 'rate_limited' }, headers: { 'retry-after': '60' } }], ['500', { status: 500, body: { ok: false, error: 'server' } }],
      ['400 con campo email', { status: 400, body: { ok: false, error: 'validation', fields: ['email'] } }], ['400 sin detalle', { status: 400, body: { ok: false } }], ['403', { status: 403, body: { ok: false } }], ['503', { status: 503, raw: 'Service Unavailable' }],
      ['200 que no es JSON', { status: 200, raw: '<html>oops</html>' }], ['200 ok:false (F-014)', { status: 200, body: { ok: false } }], ['201 sin id', { status: 201, body: { ok: true } }],
    ];
    for (const [name, m] of errCases) {
      await reset(); Object.assign(mode, { raw: null, headers: {}, ...m }); await fillOk({ message: 'caso ' + name });
      await submit(1500); s = await st();
      data.msgs[name] = { status: s.status, cls: s.statusCls, done: s.doneVisible, ref: s.ref, errs: s.errs, invalid: s.invalid, submit: s.submit, active: s.active };
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `form-err-${name.replace(/\W+/g, '_')}.png`) });
      if (name === '201 sin id') { t.note(`${W} 201 sin id`, data.msgs[name]); continue; }
      t.ok(!s.doneVisible && !/thank you/i.test(s.status || ''), `${W} ${name}: no lo muestra como éxito`, data.msgs[name]);
      t.ok(!!s.status && s.statusVisible, `${W} ${name}: muestra un mensaje de error`, s.status);
      t.ok(s.vals.name === 'Audit Test' && s.vals.message === 'caso ' + name && s.vals.consent === true, `${W} ${name}: conserva lo tipeado`, s.vals);
      t.ok(s.submit.vis && !s.submit.disabled, `${W} ${name}: se puede reintentar`, s.submit);
      // reintento con éxito
      Object.assign(mode, { status: 201, body: { ok: true, id: 'TEST-RETRY' }, abort: false, raw: null, headers: {} });
      await submit(1200); s = await st();
      t.ok(s.doneVisible && /TEST-RETRY/.test(s.ref || s.doneText || ''), `${W} ${name}: el reintento exitoso muestra la confirmación`, { done: s.doneVisible, ref: s.ref });
    }
    const m = data.msgs;
    t.ok(new Set([m['sin red'].status, m['429'].status, m['500'].status, m['400 con campo email'].status]).size >= 3, `${W} F-013: mensajes distintos para sin red / 429 / 500 / 400`, { sinRed: m['sin red'].status, r429: m['429'].status, r500: m['500'].status, r400: m['400 con campo email'].status });
    t.ok(/connection|offline|network|internet/i.test(m['sin red'].status || ''), `${W} F-013: sin red habla de la conexión`, m['sin red'].status);
    t.ok(/minute|too many|wait|moment|later/i.test(m['429'].status || '') && m['429'].status !== m['500'].status, `${W} F-013: 429 dice que espere`, m['429'].status);
    t.ok(/email/i.test(m['400 con campo email'].status || '') || !!m['400 con campo email'].errs.email || m['400 con campo email'].invalid.includes('email'), `${W} F-013: 400 con «fields:[email]» señala el campo`, m['400 con campo email']);
    // 8. servidor que no responde
    await reset(); mode.hang = true; await fillOk();
    await page.click('dialog.quote button[type=submit]');
    const t0 = Date.now(); let hung = null;
    for (let i = 0; i < 100; i++) { await sleep(500); s = await st(); if (!/sending/i.test((s.submit.text || '') + (s.status || '')) || (!s.submit.disabled && s.status)) { hung = { ms: Date.now() - t0, status: s.status, submit: s.submit }; break; } if (Date.now() - t0 > (pass === 1 ? 45000 : 25000)) break; }
    data.msgs[`sin respuesta p${pass}`] = hung || { ms: Date.now() - t0, status: s.status, submit: s.submit, sigue: true };
    t.ok(!!hung || pass === 2, `${W} F-013: si el servidor no responde, la espera se corta con un mensaje (≤ 45 s)`, data.msgs[`sin respuesta p${pass}`]);
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'form-sin-respuesta.png') });
    // Escape durante el envío
    await page.keyboard.press('Escape'); await sleep(500);
    s = await st(); t.note(`${W} Escape durante «Sending…»`, { open: s.open, status: s.status });
    // 9. éxito
    await page.unroute('**/api/quote'); hits = [];
    await page.route('**/api/quote', async (route) => { hits.push({ body: route.request().postData() }); await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, id: 'abcd1234-TEST-0000-0000-000000000000' }) }); });
    await closeDlg(); await openDlg(); await fillOk({ phone: '+54 9 11 5555-0000', message: 'Prueba interceptada' }); await submit(1200);
    s = await st();
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'form-exito.png') });
    data.exito = { doneText: s.doneText, ref: s.ref, next: s.next, formVisible: s.formVisible, editable: s.editable, active: s.active };
    t.ok(s.doneVisible && /thank you/i.test(s.doneText), `${W} éxito: pantalla de confirmación`, s.doneText);
    t.ok(/abcd1234/i.test(s.ref || s.doneText), `${W} éxito: muestra la referencia`, s.ref);
    t.ok(s.doneText.includes(number), `${W} éxito: muestra el número de configuración`, s.doneText);
    t.ok(s.doneText.includes(money(P.total)), `${W} éxito: muestra el total de la configuración (${money(P.total)})`, s.doneText);
    t.ok(!s.formVisible && s.editable === 0, `${W} F-012: tras el éxito el formulario ya no queda visible ni editable`, { formVisible: s.formVisible, editable: s.editable });
    t.ok(s.next.length >= 2, `${W} éxito: «What happens next» con pasos`, s.next);
    t.ok(/thank|quote-done|Close|reference/i.test(s.active), `${W} éxito: el foco pasa a la confirmación`, s.active);
    // Copy reference
    await page.click('#quote-copy-ref'); await sleep(600);
    const cr = await page.evaluate(() => ({ btn: document.querySelector('#quote-copy-ref').textContent.trim(), sr: [...document.querySelectorAll('dialog.quote [role=status]')].map((e) => e.textContent.trim()), toasts: [...document.querySelectorAll('#toast .toast-item')].map((e) => e.textContent.trim()) }));
    t.ok(/copied/i.test(JSON.stringify(cr)), `${W} éxito: «Copy reference» confirma`, cr);
    // PDF desde la confirmación
    const dlp = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
    await page.click('#quote-pdf'); const dl = await dlp;
    t.ok(!!dl, `${W} éxito: «Download PDF» descarga un archivo`, dl ? dl.suggestedFilename() : null);
    if (dl) { const fp = path.join(RES, `pedido-confirmacion-p${pass}.pdf`); await dl.saveAs(fp); data.pdfConfirm = { name: dl.suggestedFilename(), size: fs.statSync(fp).size }; }
    await page.click('#quote-close'); await sleep(500);
    s = await st(); t.ok(!s.open, `${W} éxito: Close cierra`);
    const back = await page.evaluate(() => document.activeElement.id);
    t.ok(back === 'quote-button', `${W} al cerrar, el foco vuelve a «Order»`, back);
    await openDlg(); s = await st();
    t.ok(s.formVisible && !s.doneVisible && !s.vals.name && !s.vals.email && s.vals.consent === false, `${W} reabrir tras el éxito: formulario vacío`, s.vals);
    // clic fuera: cierra y conserva
    await fillOk({ consent: false }); await page.mouse.click(8, 8); await sleep(500);
    s = await st(); const closedOutside = !s.open; await openDlg(); s = await st();
    t.note(`${W} clic fuera del diálogo`, { cierra: closedOutside, conserva: s.vals.name === 'Audit Test' });
    // Tab no se escapa
    await page.focus('#q-name'); let escaped = false;
    for (let i = 0; i < 25; i++) { await page.keyboard.press('Tab'); const inside = await page.evaluate(() => !!document.activeElement.closest('dialog.quote')); if (!inside) { escaped = true; break; } }
    t.ok(!escaped, `${W} Tab no se escapa del diálogo`);
    // campo trampa
    const hp = await page.evaluate(() => { const e = document.querySelector('#q-website'); const r = e.getBoundingClientRect(); const s = getComputedStyle(e.closest('.hp')); return { vis: r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0' && r.left >= 0, tabindex: e.tabIndex, ariaHidden: e.closest('.hp').getAttribute('aria-hidden') }; });
    t.ok(!hp.vis && hp.tabindex === -1, `${W} campo trampa oculto y fuera del orden de Tab`, hp);
    await closeDlg();
    t.ok(alerts === 0, `${W} ningún alert() en toda la tanda`, alerts);
    const errs = log.console.filter((c) => c.type === 'error' && !/Failed to load resource|net::ERR/i.test(c.text));
    t.ok(errs.length === 0 && log.pageerror.length === 0, `${W} consola sin errores propios`, { errs: errs.slice(0, 5), pe: log.pageerror.slice(0, 3) });
    t.ok(log.guard.length === 0, `${W} ningún POST real salió (resguardo)`, log.guard.length);
  } catch (e) { t.ok(false, `${W} EXCEPCIÓN del script`, String(e.stack || e).slice(0, 600)); await page.screenshot({ path: path.join(CAP, `form-EXC-p${pass}.png`) }).catch(() => {}); }
  await ctx.close();
  fs.writeFileSync(path.join(RES, '23-form-datos.json'), JSON.stringify(data, null, 1));
  t.save();
}
await browser.close();
t.save();
