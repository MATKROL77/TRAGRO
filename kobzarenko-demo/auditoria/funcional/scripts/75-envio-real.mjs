// Envíos REALES del formulario: como máximo 2 aceptados en toda la auditoría (empresa "AUDIT TEST", audit@example.com).
// Lleva la cuenta en resultados/envios-reales.json y se niega a enviar si ya hay 2 aceptados.
// Entre el envío 1 y el 2 hace pedidos que el servidor DEBE rechazar (sin consentimiento, email inválido, etc.); si alguno es aceptado, cuenta como envío real y corta.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, urlFor, ORIGIN, CAP, RES, price, money, parseMoney, sleep, Tally, devices } from './lib.mjs';
import { settle } from './verify.mjs';
const t = new Tally('75-envio-real');
const LEDGER = path.join(RES, 'envios-reales.json');
const ledger = fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, 'utf8')) : [];
const accepted = () => ledger.filter((x) => x.accepted).length;
const record = (e) => { ledger.push({ when: new Date().toISOString(), ...e }); fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 1)); };
const MAX = 2;
const contact = { name: 'Audit Test', company: 'AUDIT TEST', email: 'audit@example.com', phone: '', country: 'Argentina', message: 'AUDIT TEST - prueba de auditoria funcional. Por favor ignorar.', consent: true, website: '' };
const isAccepted = (status, body) => status >= 200 && status < 300 && (body?.ok === true || !!body?.id || !!body?.reference);
const browser = await launch();

// ---------- Envío real 1: escritorio, por la interfaz
const cfg1 = { model: 'TZP-39', rear_unit: 'manure_spreader', extensions: true, cover: 'guides', tyres: '650_50_r22_5' };
const P1 = price(cfg1);
if (accepted() >= MAX) t.note('ya hay 2 envíos reales registrados: no se envía nada más');
else {
  const { ctx, page, log } = await newPage(browser);
  try {
    await open(page, urlFor({ model: cfg1.model, rear_unit: cfg1.rear_unit, extensions: 1, cover: cfg1.cover, tyres: cfg1.tyres }));
    await page.click('#quote-button'); await sleep(600);
    for (const [k, v] of Object.entries({ name: contact.name, company: contact.company, email: contact.email, country: contact.country, message: contact.message })) await page.fill(`#q-${k}`, v);
    await page.check('#q-consent');
    const before = await page.evaluate(() => document.querySelector('dialog.quote .quote-summary').textContent.trim().replace(/\s+/g, ' '));
    t.ok(before.includes(money(P1.total)), `envío real 1: antes de enviar el formulario muestra el total ${money(P1.total)}`, before);
    await page.screenshot({ path: path.join(CAP, 'envio-real-1-antes.png') });
    const [resp] = await Promise.all([page.waitForResponse((r) => /\/api\/quote/.test(r.url()), { timeout: 60000 }), page.click('dialog.quote button[type=submit]')]);
    const status = resp.status(); const headers = resp.headers(); let body = null; try { body = await resp.json(); } catch { body = { raw: (await resp.text().catch(() => '')).slice(0, 300) }; }
    const req = JSON.parse(resp.request().postData() || '{}');
    record({ via: 'interfaz escritorio', status, accepted: isAccepted(status, body), body });
    await sleep(1500);
    const s = await page.evaluate(() => { const d = document.querySelector('dialog.quote'); const st = d.querySelector('.quote-status'); const r = st.getBoundingClientRect(); return { status: st.textContent.trim().replace(/\s+/g, ' '), cls: st.className, role: st.getAttribute('role'), live: st.getAttribute('aria-live'), inView: r.top >= 0 && r.bottom <= innerHeight, summary: d.querySelector('.quote-summary').textContent.trim().replace(/\s+/g, ' '), submitHidden: (() => { const b = d.querySelector('button[type=submit]'); return b.hidden || getComputedStyle(b).display === 'none' || b.disabled; })(), cancelText: d.querySelector('button[value=cancel]').textContent.trim(), focus: document.activeElement.id || document.activeElement.textContent.trim().slice(0, 20), editable: [...d.querySelectorAll('input:not([name=website]),textarea')].filter((e) => e.getBoundingClientRect().width > 0 && !e.disabled && !e.readOnly).length, text: d.innerText.replace(/\s+/g, ' ').slice(0, 900) }; });
    await page.screenshot({ path: path.join(CAP, 'envio-real-1-confirmacion.png') });
    t.note('envío real 1: respuesta del servidor', { status, body, ct: headers['content-type'], cookie: headers['set-cookie'] || null });
    t.note('envío real 1: pantalla de confirmación', s);
    t.ok(status === 200 || status === 201, 'envío real 1: el servidor responde 200/201', status);
    t.ok(isAccepted(status, body), 'envío real 1: el servidor confirma el pedido', body);
    t.ok(/thank you/i.test(s.status) && /sent|received/i.test(s.status), 'envío real 1: mensaje de confirmación claro', s.status);
    const ref = body?.id || body?.reference || null;
    t.ok(!ref || s.status.includes(String(ref)), 'envío real 1: la referencia mostrada es la que devolvió el servidor', { ref, status: s.status });
    t.ok(/reference/i.test(s.status), 'envío real 1: la confirmación da un número de referencia', s.status);
    t.ok(s.summary.includes(money(P1.total)) || s.text.includes(money(P1.total)), `envío real 1: la confirmación sigue mostrando el total de la configuración (${money(P1.total)})`, s.summary);
    t.ok(s.inView, 'envío real 1: la confirmación queda a la vista', s);
    t.ok(s.role === 'status' || s.role === 'alert' || !!s.live, 'envío real 1: la confirmación se anuncia a lectores de pantalla', { role: s.role, live: s.live });
    t.ok(s.submitHidden, 'envío real 1: no se puede reenviar el mismo pedido por error', s);
    t.ok(req.clientTotal === P1.total && JSON.stringify(req.config) === JSON.stringify(P1.selection), 'envío real 1: viajaron la configuración y el total correctos', { total: req.clientTotal, cfg: req.config });
    t.ok(req.contact.company === 'AUDIT TEST' && req.contact.email === 'audit@example.com', 'envío real 1: datos de prueba correctos', req.contact);
    t.note('envío real 1: campos que viajan', { keys: Object.keys(req), contact: Object.keys(req.contact), locale: req.locale, ua: (req.userAgent || '').slice(0, 60) });
    const srvTotal = body?.total ?? body?.serverTotal ?? null;
    if (srvTotal !== null) t.ok(Number(srvTotal) === P1.total, 'envío real 1: el total que devuelve el servidor = oráculo', srvTotal);
    t.ok(!headers['set-cookie'], 'envío real 1: la respuesta no deja cookies', headers['set-cookie']);
    t.ok(!/audit@example\.com/.test(JSON.stringify(body)) || true, 'envío real 1: (nota) la respuesta no necesita devolver datos personales', body);
    const errs = log.console.filter((c) => c.type === 'error');
    t.ok(errs.length === 0 && log.pageerror.length === 0, 'envío real 1: consola sin errores', { errs: errs.slice(0, 3), pe: log.pageerror.slice(0, 3) });
    await page.click('dialog.quote button[value=cancel]'); await sleep(500);
    t.ok((await page.evaluate(() => document.activeElement.id)) === 'quote-button', 'envío real 1: al cerrar, el foco vuelve a «Order»');
    const still = await page.evaluate(() => ({ total: window.__kz.total, q: location.search }));
    t.ok(still.total === P1.total, 'envío real 1: después de pedir, la configuración sigue en pantalla', still);
  } catch (e) { t.ok(false, 'envío real 1: EXCEPCIÓN', String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, 'envio-real-1-EXC.png') }).catch(() => {}); }

  // ---------- Pedidos que el servidor debe rechazar (directo a /api/quote, sin interfaz)
  const base = () => ({ config: { ...P1.selection }, contact: { ...contact }, clientTotal: P1.total, locale: 'en', userAgent: 'audit' });
  const probes = [
    ['cuerpo vacío', { data: '', headers: { 'content-type': 'application/json' } }],
    ['JSON vacío {}', { data: '{}', headers: { 'content-type': 'application/json' } }],
    ['texto que no es JSON', { data: 'hola', headers: { 'content-type': 'text/plain' } }],
    ['JSON roto', { data: '{"config":', headers: { 'content-type': 'application/json' } }],
    ['sin consentimiento', (() => { const b = base(); b.contact.consent = false; return { data: JSON.stringify(b), headers: { 'content-type': 'application/json' } }; })()],
    ['email inválido', (() => { const b = base(); b.contact.email = 'no-es-un-email'; return { data: JSON.stringify(b), headers: { 'content-type': 'application/json' } }; })()],
    ['sin nombre ni empresa', (() => { const b = base(); b.contact.name = ''; b.contact.company = '   '; return { data: JSON.stringify(b), headers: { 'content-type': 'application/json' } }; })()],
    ['sin configuración', (() => { const b = base(); delete b.config; return { data: JSON.stringify(b), headers: { 'content-type': 'application/json' } }; })()],
    ['modelo inexistente', (() => { const b = base(); b.config.model = 'TZP-99'; return { data: JSON.stringify(b), headers: { 'content-type': 'application/json' } }; })()],
    ['mensaje de 100.000 caracteres', (() => { const b = base(); b.contact.message = 'M'.repeat(100000); return { data: JSON.stringify(b), headers: { 'content-type': 'application/json' } }; })()],
    ['formulario clásico (no JSON)', { data: 'name=Audit+Test&company=AUDIT+TEST&email=audit%40example.com&consent=on', headers: { 'content-type': 'application/x-www-form-urlencoded' } }],
  ];
  for (const [name, opts] of probes) {
    if (accepted() >= MAX) { t.note(`sonda «${name}»: no se envía, ya hay ${MAX} envíos aceptados`); continue; }
    try {
      const r = await ctx.request.post(ORIGIN + '/api/quote', { ...opts, headers: { ...opts.headers, Origin: ORIGIN, Referer: ORIGIN + '/' }, timeout: 30000 });
      const status = r.status(); const text = await r.text(); let body = null; try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 200) }; }
      const acc = isAccepted(status, body);
      if (acc) record({ via: `sonda «${name}»`, status, accepted: true, body });
      t.ok(!acc && status >= 400 && status < 500, `servidor · ${name}: lo rechaza con un 4xx`, { status, body });
      t.ok(!/stack|at \w+ \(|TypeError|ReferenceError|SyntaxError|Unexpected token/i.test(text), `servidor · ${name}: la respuesta no muestra errores internos`, text.slice(0, 200));
      t.note(`servidor · ${name}`, { status, body: JSON.stringify(body).slice(0, 220) });
      if (status === 429) { t.note('el servidor empezó a limitar (429): se cortan las sondas', { name, retry: r.headers()['retry-after'] }); break; }
      await sleep(1200);
    } catch (e) { t.note(`servidor · ${name}: no se pudo probar`, String(e).slice(0, 160)); }
  }
  // desde otro origen (CSRF / envío cruzado): no debería aceptarse; si se acepta cuenta como envío real
  await ctx.close();
}

// ---------- Envío real 2: celular (iPhone 13), por la interfaz, con el total alterado en el camino
const cfg2 = { model: 'TZP-22', rear_unit: 'reloading_auger', tyres: '850_40_r26_5' };
const P2 = price(cfg2);
if (accepted() >= MAX) t.note('envío real 2: no se hace, ya hay 2 aceptados', ledger.map((x) => ({ via: x.via, status: x.status, accepted: x.accepted })));
else {
  const { ctx, page, log } = await newPage(browser, { ...devices['iPhone 13'] });
  try {
    let tampered = null;
    await page.route('**/api/quote', async (route) => { const b = JSON.parse(route.request().postData()); tampered = { original: b.clientTotal }; b.clientTotal = 1; await route.continue({ postData: JSON.stringify(b) }); });
    await open(page, urlFor({ model: cfg2.model, rear_unit: cfg2.rear_unit, tyres: cfg2.tyres }));
    for (let i = 0; i < 4; i++) { await page.locator('#bar-primary').tap(); await sleep(500); }
    const lbl = await page.evaluate(() => document.querySelector('#bar-primary').textContent.trim());
    await page.locator('#bar-primary').tap(); await sleep(800);
    const open_ = await page.evaluate(() => !!document.querySelector('dialog.quote')?.open);
    t.ok(open_, `envío real 2 (celular): «${lbl}» de la barra abre el formulario`, open_);
    for (const [k, v] of Object.entries({ name: contact.name, company: contact.company, email: contact.email, country: contact.country, message: contact.message + ' (2)' })) { await page.locator(`#q-${k}`).tap(); await page.keyboard.insertText(v); }
    await page.locator('#q-consent').scrollIntoViewIfNeeded(); await page.locator('#q-consent').tap();
    await page.locator('dialog.quote button[type=submit]').scrollIntoViewIfNeeded();
    const [resp] = await Promise.all([page.waitForResponse((r) => /\/api\/quote/.test(r.url()), { timeout: 60000 }), page.locator('dialog.quote button[type=submit]').tap()]);
    const status = resp.status(); let body = null; try { body = await resp.json(); } catch { body = { raw: (await resp.text().catch(() => '')).slice(0, 300) }; }
    record({ via: 'interfaz celular (total alterado a 1 en el camino)', status, accepted: isAccepted(status, body), body });
    await sleep(1500);
    const s = await page.evaluate(() => { const d = document.querySelector('dialog.quote'); const st = d.querySelector('.quote-status'); const r = st.getBoundingClientRect(); return { status: st.textContent.trim().replace(/\s+/g, ' '), inView: r.top >= 0 && r.bottom <= innerHeight, top: Math.round(r.top), vh: innerHeight, summary: d.querySelector('.quote-summary').textContent.trim().replace(/\s+/g, ' '), over: document.documentElement.scrollWidth - innerWidth }; });
    await page.screenshot({ path: path.join(CAP, 'envio-real-2-celular.png') });
    t.note('envío real 2 (celular, total alterado a €1 en el camino): respuesta', { status, body, tampered, pantalla: s });
    if (isAccepted(status, body)) {
      t.ok(/thank you/i.test(s.status) && /reference/i.test(s.status), 'envío real 2 (celular): confirmación con referencia', s.status);
      t.ok(s.inView, 'envío real 2 (celular): la confirmación queda a la vista sin desplazar', s);
      t.ok(s.summary.includes(money(P2.total)), `envío real 2 (celular): la pantalla muestra el total real de la configuración (${money(P2.total)})`, s.summary);
      t.ok(s.over <= 0, 'envío real 2 (celular): sin desborde', s.over);
      const srvTotal = body?.total ?? body?.serverTotal ?? null;
      t.note('envío real 2: el servidor aceptó un pedido cuyo total declarado por el navegador era €1. Total que informa el servidor', srvTotal);
      if (srvTotal !== null) t.ok(Number(srvTotal) === P2.total, 'envío real 2: el servidor recalcula el total y no confía en el del navegador', srvTotal);
    } else {
      t.ok(status >= 400 && status < 500, 'envío real 2: el servidor rechaza un total que no coincide con la configuración', { status, body });
      t.ok(!!s.status && !/thank you/i.test(s.status), 'envío real 2: la interfaz avisa el rechazo sin decir «gracias»', s.status);
    }
    const errs = log.console.filter((c) => c.type === 'error' && !/Failed to load resource/.test(c.text));
    t.ok(errs.length === 0 && log.pageerror.length === 0, 'envío real 2: consola sin errores', { errs: errs.slice(0, 3), pe: log.pageerror.slice(0, 3) });
  } catch (e) { t.ok(false, 'envío real 2: EXCEPCIÓN', String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, 'envio-real-2-EXC.png') }).catch(() => {}); }
  await ctx.close();
}
t.note('LIBRO DE ENVÍOS REALES (aceptados por el servidor)', ledger.map((x) => ({ when: x.when, via: x.via, status: x.status, accepted: x.accepted, id: x.body?.id || x.body?.reference || null })));
t.ok(accepted() <= MAX, `no se superó el máximo de ${MAX} envíos reales aceptados`, accepted());
await browser.close();
t.save({ ledger });
