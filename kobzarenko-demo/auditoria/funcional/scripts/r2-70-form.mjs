// Formulario de pedido — TODO interceptado (page.route('**/api/quote')). Ningún envío real sale de este script.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, urlFor, CAP, RES, CFG, price, money, parseMoney, sleep, Tally } from './r2-lib.mjs';
import { settle, badText } from './r2-verify.mjs';
const t = new Tally('70-form');
const browser = await launch();
const { ctx, page, log } = await newPage(browser);
let alerts = 0; page.on('dialog', async (d) => { alerts++; await d.dismiss().catch(() => {}); });
let hits = []; let mode = { status: 200, body: { ok: true, id: 'TEST-OK' }, delay: 0, abort: false, raw: null };
let leaked = 0;
await page.route('**/api/quote', async (route) => {
  hits.push({ method: route.request().method(), body: route.request().postData(), headers: route.request().headers() });
  if (mode.delay) await sleep(mode.delay);
  if (mode.abort) return route.abort('internetdisconnected');
  return route.fulfill({ status: mode.status, contentType: mode.raw !== null ? 'text/plain' : 'application/json', body: mode.raw !== null ? mode.raw : JSON.stringify(mode.body) });
});
const cfg = { model: 'TZP-39', rear_unit: 'manure_spreader', extensions: true, cover: 'guides', tyres: '650_50_r22_5' };
const P = price(cfg);
const F = { name: '#q-name', company: '#q-company', email: '#q-email', phone: '#q-phone', country: '#q-country', message: '#q-message', consent: '#q-consent' };
const st = () => page.evaluate(() => {
  const d = document.querySelector('dialog.quote'); const txt = (e) => e?.textContent.trim().replace(/\s+/g, ' ');
  if (!d) return { exists: false };
  const sub = d.querySelector('button[type=submit]');
  return { open: d.open, errs: Object.fromEntries([...d.querySelectorAll('.field-error')].filter((e) => !e.hidden && e.textContent.trim()).map((e) => [e.id.replace('q-', '').replace('-err', ''), txt(e)])), status: txt(d.querySelector('.quote-status')), statusCls: d.querySelector('.quote-status').className, invalid: [...d.querySelectorAll('[aria-invalid=true]')].map((e) => e.id.replace('q-', '')), active: document.activeElement.id, summary: txt(d.querySelector('.quote-summary')),
    submit: { text: txt(sub), disabled: sub.disabled, hidden: sub.hidden || getComputedStyle(sub).display === 'none', busy: sub.getAttribute('aria-busy') }, sent: d.querySelector('form').dataset.sent || null,
    vals: Object.fromEntries([...d.querySelectorAll('input,textarea')].map((e) => [e.name, e.type === 'checkbox' ? e.checked : e.value])), described: Object.fromEntries([...d.querySelectorAll('input,textarea')].map((e) => [e.name, e.getAttribute('aria-describedby')])),
    overflow: d.scrollWidth - d.clientWidth, html: d.innerHTML.length };
});
const openDlg = async () => { if (!(await page.evaluate(() => document.querySelector('dialog.quote')?.open))) { await page.click('#quote-button'); await sleep(600); } };
const closeDlg = async () => { for (let i = 0; i < 2; i++) { if (await page.evaluate(() => document.querySelector('dialog.quote')?.open)) { await page.keyboard.press('Escape'); await sleep(350); } } };
const clear = async () => { for (const k of ['name', 'company', 'email', 'phone', 'country', 'message']) await page.fill(F[k], ''); if (await page.isChecked(F.consent)) await page.uncheck(F.consent); };
const fillOk = async (over = {}) => {
  const v = { name: 'Audit Test', company: 'AUDIT TEST', email: 'audit@example.com', phone: '', country: 'Argentina', message: '', consent: true, ...over };
  for (const k of ['name', 'company', 'email', 'phone', 'country', 'message']) await page.fill(F[k], v[k]);
  if (v.consent !== (await page.isChecked(F.consent))) await page.click(F.consent);
};
const submit = async (wait = 900) => { await page.click('dialog.quote button[type=submit]'); await sleep(wait); };

try {
  await open(page, urlFor({ model: cfg.model, rear_unit: cfg.rear_unit, extensions: 1, cover: cfg.cover, tyres: cfg.tyres }));
  await openDlg();
  let s = await st();
  t.ok(s.open && s.active === 'q-name', 'abre y pone el foco en el primer campo', s.active);
  t.ok(s.summary.includes('ATLANT TZP-39') && s.summary.includes(money(P.total)) && /excl\. VAT/.test(s.summary), `el encabezado muestra modelo y total de la configuración (${money(P.total)})`, s.summary);
  // 1. vacío
  await submit();
  s = await st();
  t.ok(hits.length === 0, 'vacío: no envía nada', hits.length);
  t.ok(['name', 'company', 'email', 'country', 'consent'].every((k) => s.errs[k]), 'vacío: marca los 5 campos obligatorios', s.errs);
  t.ok(!s.errs.phone && !s.errs.message, 'vacío: no marca los opcionales', s.errs);
  t.ok(s.active === 'q-name', 'vacío: lleva el foco al primer campo con error', s.active);
  t.ok(['name', 'company', 'email', 'country', 'consent'].every((k) => s.invalid.includes(k)), 'vacío: aria-invalid en los campos con error', s.invalid);
  t.ok(['name', 'company', 'email', 'country'].every((k) => (s.described[k] || '').includes(`q-${k}-err`)), 'vacío: cada campo queda asociado a su mensaje (aria-describedby)', s.described);
  await page.screenshot({ path: path.join(CAP, 'form-01-vacio.png') });
  // el error se limpia al corregir
  await page.fill(F.name, 'Audit Test'); await page.keyboard.press('Tab'); await sleep(300);
  s = await st();
  t.ok(!s.errs.name && !s.invalid.includes('name'), 'al corregir un campo su error desaparece', s.errs);
  // 2. solo espacios
  await fillOk({ name: '   ', company: '  ', country: ' ' }); await submit();
  s = await st();
  t.ok(hits.length === 0 && s.errs.name && s.errs.company && s.errs.country, 'solo espacios en nombre/empresa/país: los rechaza', { hits: hits.length, errs: s.errs });
  // 3. emails inválidos
  const badEmails = ['a', 'a@', '@b.com', 'a b@c.com', 'a@b..com', 'a@@b.com', 'a@b', 'a@b.c', 'a@.com', 'a@b,com', 'a@b.com.', '.a@b.com', 'a..b@c.com', '<script>alert(1)</script>@x.com', 'a@b.com\nbcc: x@y.com', 'a@-b.com', 'a@b_c.com'];
  const accepted = [];
  for (const e of badEmails) {
    hits = [];
    await fillOk({ email: e }); await submit(500);
    s = await st();
    const rejected = hits.length === 0 && !!s.errs.email;
    const strict = !['a@b', 'a@b.c', '.a@b.com', 'a..b@c.com', 'a@-b.com', 'a@b_c.com', 'a@b.com.'].includes(e);
    if (strict) t.ok(rejected, `email inválido «${e.replace(/\n/g, '\\n')}»: lo rechaza`, { hits: hits.length, err: s.errs.email, val: s.vals.email });
    else { t.ok(true, `email dudoso «${e}»: ${rejected ? 'rechazado' : 'aceptado'} (anotado)`); }
    if (!rejected) { accepted.push(e); if (s.sent || !s.open) { await closeDlg(); await openDlg(); } }
  }
  t.note('emails mal formados que el formulario acepta', accepted);
  for (const e of ['a.b+tag@sub.example.co.uk', 'AUDIT@EXAMPLE.COM', 'audit_test-1@example.museum']) {
    hits = []; await closeDlg(); await openDlg();
    await fillOk({ email: e }); await submit(700);
    s = await st();
    t.ok(hits.length === 1 && !s.errs.email, `email válido «${e}»: lo acepta`, { hits: hits.length, err: s.errs.email });
  }
  await closeDlg(); await openDlg();
  // 4. sin consentimiento
  hits = []; await fillOk({ consent: false }); await submit();
  s = await st();
  t.ok(hits.length === 0 && !!s.errs.consent, 'sin consentimiento: no envía y lo pide', { hits: hits.length, errs: s.errs });
  t.ok(s.active === 'q-consent', 'sin consentimiento: el foco va a la casilla', s.active);
  await page.screenshot({ path: path.join(CAP, 'form-02-sin-consentimiento.png') });
  // 5. teléfono raro (opcional)
  for (const ph of ['abc', '+54 9 11 5555-0100', '(011) 5555 0100', '1']) {
    hits = []; await closeDlg(); await openDlg(); await fillOk({ phone: ph }); await submit(600);
    s = await st();
    t.note(`teléfono «${ph}»`, { enviado: hits.length === 1, err: s.errs.phone });
  }
  await closeDlg(); await openDlg();
  // 6. textos largos: maxlength al tipear
  await clear();
  for (const [k, max] of [['name', 200], ['company', 200], ['email', 200], ['phone', 40], ['country', 200], ['message', 2000]]) {
    await page.focus(F[k]); await page.keyboard.insertText('W'.repeat(max + 500)); await sleep(100);
    const len = await page.evaluate((sel) => document.querySelector(sel).value.length, F[k]);
    t.ok(len === max, `texto largo en ${k}: se corta en ${max} caracteres`, len);
  }
  s = await st();
  const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth - innerWidth, dlg: document.querySelector('dialog.quote').scrollWidth - document.querySelector('dialog.quote').clientWidth }));
  t.ok(ov.doc <= 0 && ov.dlg <= 0, 'textos largos sin espacios: no desbordan el diálogo', ov);
  await page.screenshot({ path: path.join(CAP, 'form-03-largos.png') });
  // pegar por programa más que el máximo (fill no respeta maxlength): ¿valida igual?
  hits = []; await fillOk({ name: 'N'.repeat(1000), message: 'M'.repeat(6000) }); await submit(700);
  s = await st();
  const sentLong = hits.length ? JSON.parse(hits[0].body) : null;
  t.ok(hits.length === 0 || (sentLong.contact.name.length <= 200 && sentLong.contact.message.length <= 2000), 'valor más largo que el máximo (pegado por programa): no se envía sin recortar ni validar', { hits: hits.length, name: sentLong?.contact.name.length, msg: sentLong?.contact.message.length, errs: s.errs });
  await closeDlg(); await openDlg();
  // 7. textos maliciosos → viajan como texto, no se ejecutan
  const evil = { name: '<script>alert(1)</script>', company: '"><img src=x onerror=alert(1)>', country: "'; DROP TABLE quotes;--", message: '{{7*7}} ${7*7} =cmd|\' /C calc\'!A0 <svg onload=alert(1)> \u202Egnp.exe' };
  hits = []; mode = { status: 200, body: { ok: true, id: '<b>X</b><img src=x onerror=alert(1)>' }, delay: 0, abort: false, raw: null };
  await fillOk(evil); await submit(1000);
  s = await st();
  if (t.ok(hits.length === 1, 'textos maliciosos: el pedido sale (son texto válido)', { hits: hits.length, errs: s.errs })) {
    const b = JSON.parse(hits[0].body);
    t.ok(b.contact.name === evil.name && b.contact.company === evil.company && b.contact.country === evil.country && b.contact.message === evil.message, 'textos maliciosos: viajan tal cual como JSON (sin alterar ni romper el cuerpo)', b.contact);
    t.ok(/application\/json/.test(hits[0].headers['content-type'] || ''), 'el pedido se envía como application/json', hits[0].headers['content-type']);
  }
  const inj = await page.evaluate(() => ({ imgs: document.querySelectorAll('img[src="x"], img[onerror], svg[onload]').length, b: document.querySelectorAll('dialog.quote .quote-status b').length, scripts: [...document.querySelectorAll('script')].filter((x) => /alert\(1\)/.test(x.textContent)).length }));
  t.ok(alerts === 0 && inj.imgs === 0 && inj.b === 0 && inj.scripts === 0, 'ni lo tipeado ni la referencia devuelta por el servidor se interpretan como HTML', { alerts, inj, status: s.status });
  await page.screenshot({ path: path.join(CAP, 'form-04-maliciosos.png') });
  mode = { status: 200, body: { ok: true, id: 'TEST-OK' }, delay: 0, abort: false, raw: null };
  await closeDlg(); await openDlg();
  // 8. doble clic en enviar (respuesta lenta)
  hits = []; mode.delay = 2500;
  await fillOk();
  await page.dblclick('dialog.quote button[type=submit]'); await sleep(400);
  s = await st();
  t.ok(s.submit.disabled || s.submit.busy === 'true' || /sending/i.test(s.submit.text + s.status), 'mientras envía: el botón queda bloqueado o indica «enviando»', { submit: s.submit, status: s.status });
  await page.screenshot({ path: path.join(CAP, 'form-05-enviando.png') });
  await page.click('dialog.quote button[type=submit]', { force: true, timeout: 2000 }).catch(() => {});
  await page.keyboard.press('Enter').catch(() => {});
  await sleep(3500);
  t.ok(hits.length === 1, 'doble clic + clic extra + Enter durante el envío: sale un solo pedido', hits.length);
  s = await st();
  t.ok(/thank you/i.test(s.status) && /TEST-OK/.test(s.status), 'éxito (interceptado): mensaje de confirmación con referencia', s.status);
  mode.delay = 0;
  // 9. éxito: contenido del pedido y del mensaje
  const body = JSON.parse(hits[0].body);
  t.ok(JSON.stringify(body.config) === JSON.stringify(P.selection), 'pedido: la configuración enviada = la seleccionada', body.config);
  t.ok(body.clientTotal === P.total, `pedido: total enviado = oráculo (${P.total})`, body.clientTotal);
  t.ok(body.contact.company === 'AUDIT TEST' && body.contact.email === 'audit@example.com' && body.contact.consent === true && body.contact.website === '', 'pedido: datos de contacto correctos, campo trampa vacío', body.contact);
  t.note('claves del pedido', { keys: Object.keys(body), contact: Object.keys(body.contact) });
  t.ok(s.summary.includes(money(P.total)), 'éxito: el total mostrado sigue siendo el de la configuración', s.summary);
  t.ok(s.submit.hidden, 'éxito: ya no se puede reenviar el mismo pedido (botón de envío oculto)', s.submit);
  const after = await page.evaluate(() => { const d = document.querySelector('dialog.quote'); const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }; return { fieldsVisible: [...d.querySelectorAll('input:not([name=website]),textarea')].filter(vis).length, editable: [...d.querySelectorAll('input:not([name=website]),textarea')].filter((e) => vis(e) && !e.disabled && !e.readOnly).length, focus: document.activeElement.id || document.activeElement.textContent.trim().slice(0, 20), statusInView: (() => { const r = d.querySelector('.quote-status').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })() }; });
  t.ok(after.statusInView, 'éxito: el mensaje de confirmación queda a la vista', after);
  t.ok(after.editable === 0, 'éxito: el formulario ya enviado no queda editable (campos ocultos o bloqueados)', after);
  t.note('éxito: estado del formulario después de enviar', after);
  await page.screenshot({ path: path.join(CAP, 'form-06-exito-interceptado.png') });
  // cerrar y reabrir tras éxito
  await page.click('dialog.quote button[value=cancel]'); await sleep(500);
  const fb = await page.evaluate(() => document.activeElement.id);
  t.ok(fb === 'quote-button', 'tras cerrar la confirmación el foco vuelve a «Order»', fb);
  await openDlg(); s = await st();
  t.ok(!/thank you/i.test(s.status || '') && !s.submit.hidden, 'reabrir tras un envío: el formulario vuelve a estar listo para otro pedido', { status: s.status, submit: s.submit });
  t.note('reabrir tras un envío: ¿conserva los datos de contacto?', s.vals);
  // 10. red caída
  hits = []; mode = { status: 200, body: {}, delay: 0, abort: true, raw: null };
  await fillOk({ message: 'texto que no se debe perder' }); await submit(1500);
  s = await st();
  t.ok(hits.length === 1 && s.open && !!s.status && !/thank you/i.test(s.status), 'red caída: avisa el error y no dice que se envió', s.status);
  t.ok(/try again|connection|network|offline|could not/i.test(s.status), 'red caída: el mensaje dice qué pasó o qué hacer', s.status);
  t.ok(s.vals.message === 'texto que no se debe perder' && s.vals.name === 'Audit Test' && s.vals.consent === true, 'red caída: no se pierde lo tipeado', s.vals);
  t.ok(!s.submit.disabled && !s.submit.hidden, 'red caída: se puede reintentar', s.submit);
  t.note('red caída: mensaje', { status: s.status, cls: s.statusCls });
  await page.screenshot({ path: path.join(CAP, 'form-07-red-caida.png') });
  // reintento con red de vuelta
  mode = { status: 200, body: { ok: true, id: 'TEST-RETRY' }, delay: 0, abort: false, raw: null };
  await submit(1000); s = await st();
  t.ok(hits.length === 2 && /TEST-RETRY/.test(s.status), 'reintento tras la red caída: funciona', s.status);
  await closeDlg(); await openDlg();
  // 11. respuestas de error
  for (const [name, m, re] of [
    ['429', { status: 429, body: { ok: false, error: 'rate_limited' } }, /too many|later|wait|minute/i],
    ['500', { status: 500, body: { ok: false, error: 'server' } }, /try again|went wrong|could not|error/i],
    ['500 con HTML', { status: 500, raw: '<html><body><h1>Worker threw exception</h1><script>alert(1)</script></body></html>' }, /try again|went wrong|could not|error/i],
    ['400 de validación', { status: 400, body: { ok: false, error: 'invalid', fields: { email: 'invalid' } } }, /./],
    ['403', { status: 403, body: { ok: false } }, /./],
    ['200 con cuerpo que no es JSON', { status: 200, raw: 'OK' }, /./],
    ['200 con ok:false', { status: 200, body: { ok: false, error: 'nope' } }, /./],
    ['503', { status: 503, raw: '' }, /try again|went wrong|could not|error|unavailable/i],
  ]) {
    hits = []; mode = { status: m.status, body: m.body || {}, delay: 0, abort: false, raw: m.raw ?? null };
    await fillOk({ message: 'no perder' }); await submit(1200);
    s = await st();
    const okShown = /thank you/i.test(s.status || '');
    t.ok(hits.length === 1, `respuesta ${name}: se hizo un pedido`, hits.length);
    if (name === '200 con cuerpo que no es JSON') t.note(`respuesta ${name}: muestra`, { status: s.status, okShown });
    else t.ok(!okShown && !!s.status, `respuesta ${name}: no dice «gracias», muestra un error`, s.status);
    if (!okShown) {
      t.ok(re.test(s.status || ''), `respuesta ${name}: el mensaje orienta al cliente`, s.status);
      t.ok(!/<|Worker threw|exception|rate_limited|nope|\bserver\b|undefined|null|\[object/i.test(s.status || ''), `respuesta ${name}: no muestra detalles técnicos crudos`, s.status);
      t.ok(s.vals.message === 'no perder' && !s.submit.disabled && !s.submit.hidden, `respuesta ${name}: conserva los datos y permite reintentar`, { msg: s.vals.message, submit: s.submit });
    }
    t.note(`respuesta ${name}: mensaje`, s.status);
    if (name === '429') await page.screenshot({ path: path.join(CAP, 'form-08-429.png') });
    if (name === '500') await page.screenshot({ path: path.join(CAP, 'form-09-500.png') });
    if (okShown || s.sent) { await closeDlg(); await openDlg(); }
  }
  t.ok(alerts === 0, 'respuestas de error con HTML: nada se ejecuta', alerts);
  mode = { status: 200, body: { ok: true, id: 'TEST-OK' }, delay: 0, abort: false, raw: null };
  // 12. respuesta que nunca llega
  hits = []; mode.delay = 20000;
  await closeDlg(); await openDlg(); await fillOk(); await submit(300);
  await sleep(12000);
  s = await st();
  t.note('servidor que no responde en 12 s: estado del formulario', { status: s.status, submit: s.submit });
  t.ok(s.submit.disabled || /sending/i.test(s.status + s.submit.text), 'servidor lento: sigue indicando que está enviando (no queda mudo)', { status: s.status, submit: s.submit });
  await page.keyboard.press('Escape'); await sleep(500);
  const escWhile = await page.evaluate(() => document.querySelector('dialog.quote').open);
  t.note('Escape mientras envía: el diálogo queda', escWhile ? 'abierto' : 'cerrado');
  await sleep(9000); mode.delay = 0;
  await closeDlg();
  // 13. campo trampa (honeypot)
  hits = []; await openDlg(); await fillOk();
  await page.evaluate(() => { const i = document.querySelector('#q-website'); i.value = 'http://spam.example'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await submit(1000); s = await st();
  t.note('campo trampa lleno: ¿sale el pedido?', { hits: hits.length, status: s.status, website: hits[0] ? JSON.parse(hits[0].body).contact.website : null });
  const hp = await page.evaluate(() => { const e = document.querySelector('.hp'); const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, vis: getComputedStyle(e).visibility, disp: getComputedStyle(e).display, ariaHidden: e.getAttribute('aria-hidden'), tab: document.querySelector('#q-website').tabIndex, x: r.x }; });
  t.ok((hp.w < 2 || hp.x < -500 || hp.disp === 'none' || hp.vis === 'hidden') && hp.tab === -1 && hp.ariaHidden === 'true', 'campo trampa: invisible, fuera del orden de tabulación y oculto a lectores', hp);
  await closeDlg();
  // 14. datos al cerrar con Escape o clic fuera
  await openDlg(); await clear(); await page.fill(F.name, 'Persisto'); await page.fill(F.message, 'mensaje a medio escribir');
  await page.keyboard.press('Escape'); await sleep(400); await openDlg(); s = await st();
  t.ok(s.vals.name === 'Persisto' && s.vals.message === 'mensaje a medio escribir', 'cerrar con Escape y reabrir: no se pierde lo tipeado', s.vals);
  await page.mouse.click(40, 500); await sleep(500);
  const closedByOutside = !(await page.evaluate(() => document.querySelector('dialog.quote').open));
  await openDlg(); s = await st();
  t.ok(!closedByOutside || (s.vals.name === 'Persisto' && s.vals.message === 'mensaje a medio escribir'), 'clic accidental fuera del diálogo: no se pierde lo tipeado', { closedByOutside, vals: s.vals });
  t.note('clic fuera del formulario lo cierra', closedByOutside);
  // 15. el encabezado sigue a la configuración
  await closeDlg();
  await page.evaluate(() => window.__kz.set({ model: 'TZP-22', rear_unit: 'reloading_auger', extensions: false, cover: 'none', tyres: '850_40_r26_5' })); await settle(page, 400);
  const P2 = price({ model: 'TZP-22', rear_unit: 'reloading_auger', tyres: '850_40_r26_5' });
  await openDlg(); s = await st();
  t.ok(s.summary.includes('ATLANT TZP-22') && s.summary.includes(money(P2.total)), `tras cambiar la configuración, el formulario muestra el nuevo modelo y total (${money(P2.total)})`, s.summary);
  // 16. Enter en un campo envía
  hits = []; await fillOk(); await page.focus(F.country); await page.keyboard.press('Enter'); await sleep(1000);
  s = await st();
  t.ok(hits.length === 1, 'Enter en un campo de texto envía el formulario', hits.length);
  if (hits.length) { const b = JSON.parse(hits[0].body); t.ok(b.clientTotal === P2.total && b.config.model === 'TZP-22' && b.config.shaft_set === true, 'el pedido lleva la configuración nueva (con cardanes por la regla)', b.config); }
  // sin pedidos reales
  const txt = await page.evaluate(() => document.querySelector('dialog.quote').innerText);
  t.ok(badText(txt).length === 0, 'formulario: sin undefined/NaN/null/claves crudas', badText(txt));
  await closeDlg();
} catch (e) { t.ok(false, 'EXCEPCIÓN del script', String(e.stack || e).slice(0, 700)); await page.screenshot({ path: path.join(CAP, 'form-EXC.png') }).catch(() => {}); }
const errs = log.console.filter((c) => c.type === 'error' && !/Failed to load resource|net::ERR|status of (4|5)\d\d/i.test(c.text));
t.ok(errs.length === 0, 'consola sin errores propios (se excluyen los de red provocados)', errs.slice(0, 5));
t.ok(log.pageerror.length === 0, 'sin excepciones JS', log.pageerror.slice(0, 5));
await browser.close();
t.save();
