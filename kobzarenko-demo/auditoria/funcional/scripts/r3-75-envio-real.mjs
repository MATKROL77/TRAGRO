// Ronda 3 · Envíos REALES del formulario. Máximo 2 en toda la ronda (registro en resultados-r3/envios-reales.json; el guion se niega a mandar un tercero).
// Uso: node r3-75-envio-real.mjs 1        → escritorio, sin tocar nada.
//      node r3-75-envio-real.mjs 2 [tamper] → celular; con «tamper» altera clientTotal a 1 en el camino (comprobación de F-044).
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, urlFor, CAP, RES, price, money, sleep, Tally, devices } from './r3-lib.mjs';
const which = process.argv[2]; const tamper = process.argv[3] === 'tamper';
const REG = path.join(RES, 'envios-reales.json');
const reg = fs.existsSync(REG) ? JSON.parse(fs.readFileSync(REG, 'utf8')) : [];
if (!['1', '2'].includes(which)) { console.log('uso: 1 | 2 [tamper]'); process.exit(1); }
if (reg.length >= 2 || reg.some((r) => r.n === which)) { console.log('YA REGISTRADO, no se envía', reg.map((r) => r.n)); process.exit(1); }
const t = new Tally('75-envio-real-' + which);
const browser = await launch();
const cfg = which === '1' ? { model: 'TZP-39', rear_unit: 'manure_spreader', extensions: true, cover: 'guides', tyres: '650_50_r22_5' } : { model: 'TZP-22', rear_unit: 'reloading_auger', tyres: '850_40_r26_5' };
const P = price(cfg);
const opts = which === '1' ? { __allowQuote: true } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent, __allowQuote: true };
const { ctx, page, log } = await newPage(browser, opts);
const net = [];
let sent = 0;
await page.route('**/api/quote', async (route) => {
  const req = route.request();
  if (req.method() !== 'POST') return route.continue();
  sent++;
  if (sent > 1) { net.push({ blocked: true }); return route.abort('blockedbyclient'); } // jamás más de un POST por corrida
  let body = req.postData();
  const original = body;
  if (tamper) { const j = JSON.parse(body); j.clientTotal = 1; body = JSON.stringify(j); }
  // registrar ANTES de dejar salir el pedido
  reg.push({ n: which, at: new Date().toISOString(), tamper, cfg, total: P.total, status: 'saliendo' }); fs.writeFileSync(REG, JSON.stringify(reg, null, 1));
  const resp = await route.fetch({ postData: body });
  const text = await resp.text();
  net.push({ status: resp.status(), headers: resp.headers(), text: text.slice(0, 2000), sentBody: JSON.parse(body), originalTotal: JSON.parse(original).clientTotal });
  reg[reg.length - 1] = { ...reg[reg.length - 1], status: resp.status(), response: text.slice(0, 600) }; fs.writeFileSync(REG, JSON.stringify(reg, null, 1));
  await route.fulfill({ response: resp, body: text });
});
try {
  const q = {}; for (const [k, v] of Object.entries(cfg)) q[k] = v === true ? 1 : v;
  await open(page, urlFor(q)); await sleep(1200);
  const number = await page.evaluate(() => window.__kz.number());
  const total0 = await page.evaluate(() => window.__kz.total);
  t.ok(total0 === P.total, `la configuración da el total del oráculo (${P.total})`, total0);
  if (which === '1') await page.click('#quote-button');
  else { await page.locator('.step-btn[data-step="finish"]').tap().catch(async () => { await page.evaluate(() => window.__kz.step(4)); }); await sleep(2500); await page.screenshot({ path: path.join(CAP, `envio-real-${which}-paso5.png`) }); const bp = page.locator('#bar-primary'); if (await bp.isVisible().catch(() => false)) await bp.tap(); else await page.locator('#quote-button, #step-quote, button:has-text("Order")').first().tap(); }
  await sleep(800);
  const head = await page.evaluate(() => (document.querySelector('dialog.quote .quote-review')?.parentElement || document.querySelector('dialog.quote')).innerText.replace(/\s+/g, ' ').trim());
  const review = await page.evaluate(() => document.querySelector('dialog.quote .quote-review')?.innerText || '');
  for (const l of P.lines) t.ok(review.replace(/\s+/g, ' ').includes(money(l.amount)), `la lista del pedido muestra el importe de «${l.id}»`, review.slice(0, 200));
  t.ok(head.includes(money(P.total)) && head.includes(number), 'el formulario muestra total y número', head);
  await page.fill('#q-name', 'Audit Test'); await page.fill('#q-company', 'AUDIT TEST'); await page.fill('#q-email', 'audit@example.com'); await page.fill('#q-country', 'Argentina');
  await page.fill('#q-message', `Auditoría funcional ronda 3, envío de prueba ${which}${tamper ? ' (total alterado a 1 en el camino, a propósito)' : ''}. Ignorar.`);
  if (which === '1') await page.click('label[for="q-consent"]'); else { await page.locator('label[for="q-consent"]').scrollIntoViewIfNeeded(); await page.locator('label[for="q-consent"]').tap(); }
  await sleep(300);
  await page.screenshot({ path: path.join(CAP, `envio-real-${which}-antes.png`) });
  if (which === '1') await page.click('dialog.quote button[type=submit]'); else { await page.locator('dialog.quote button[type=submit]').scrollIntoViewIfNeeded(); await page.locator('dialog.quote button[type=submit]').tap(); }
  await page.waitForFunction(() => { const d = document.querySelector('dialog.quote'); const done = d.querySelector('.quote-done'); const st = d.querySelector('form .quote-status'); return (done && done.getBoundingClientRect().height > 0) || (st && st.textContent.trim() && !/sending/i.test(st.textContent)); }, null, { timeout: 60000 }).catch(() => {});
  await sleep(800);
  const s = await page.evaluate(() => { const d = document.querySelector('dialog.quote'); const done = d.querySelector('.quote-done'); return { doneVisible: done.getBoundingClientRect().height > 0, doneText: done.innerText.replace(/\s+/g, ' ').trim(), ref: d.querySelector('#quote-ref')?.textContent.trim(), next: [...d.querySelectorAll('.quote-next li')].map((e) => e.textContent.trim()), formStatus: d.querySelector('form .quote-status').textContent.trim(), formVisible: d.querySelector('form').getBoundingClientRect().height > 0 }; });
  await page.screenshot({ path: path.join(CAP, `envio-real-${which}-confirmacion.png`) });
  const r = net[0] || {};
  console.log('RESPUESTA', JSON.stringify(r, null, 1).slice(0, 3000));
  console.log('PANTALLA', JSON.stringify(s, null, 1));
  t.ok(sent === 1, 'salió exactamente un POST', sent);
  t.ok(r.status === 201 || r.status === 200, `el servidor acepta el pedido (${r.status})`, r.text);
  let j = null; try { j = JSON.parse(r.text); } catch {}
  t.ok(!!j && !!j.id, 'la respuesta trae una referencia', r.text);
  if (!tamper) {
    t.ok(s.doneVisible && /thank you/i.test(s.doneText), 'pantalla de confirmación', s.doneText);
    t.ok(!!j && !!j.id && (s.doneText.includes(j.id) || s.doneText.toLowerCase().includes(String(j.id).slice(0, 8).toLowerCase())), 'la confirmación muestra la referencia del servidor', { ref: s.ref, id: j && j.id });
    t.ok(s.doneText.includes(money(P.total)), `la confirmación muestra el total de la configuración (${money(P.total)})`, s.doneText);
    t.ok(s.doneText.includes(number), `la confirmación muestra el número de configuración (${number})`, s.doneText);
    t.ok(!s.formVisible, 'el formulario deja de verse tras el envío', s.formVisible);
    t.ok(r.sentBody.clientTotal === P.total, 'el pedido viajó con el total correcto', r.sentBody.clientTotal);
  } else {
    t.ok(r.status === 400 || (s.doneText.includes(money(P.total)) && !/€1[ ,.]|€1$/.test(s.doneText)), `F-044: con el total alterado a 1 el servidor rechaza o la confirmación muestra el total real (${money(P.total)})`, { status: r.status, text: r.text, done: s.doneText });
    t.note('F-044: respuesta del servidor a un pedido con total alterado a 1', { status: r.status, text: r.text, pantalla: s.doneText || s.formStatus });
  }
  t.ok(r.sentBody && !('userAgent' in r.sentBody) && !('locale' in r.sentBody) && !/Mozilla|Chrome\//.test(JSON.stringify(r.sentBody)), 'el cuerpo real del POST no lleva userAgent ni locale', Object.keys(r.sentBody || {}));
  t.ok(r.sentBody && r.sentBody.contact.company === 'AUDIT TEST' && r.sentBody.contact.email === 'audit@example.com', 'viajó con empresa AUDIT TEST y audit@example.com', r.sentBody && r.sentBody.contact);
  t.note('cuerpo enviado (sin datos personales reales)', { keys: Object.keys(r.sentBody || {}), config: r.sentBody?.config, clientTotal: r.sentBody?.clientTotal, extra: Object.fromEntries(Object.entries(r.sentBody || {}).filter(([k]) => !['contact', 'config'].includes(k))) });
  t.note('cabeceras de la respuesta', r.headers);
  t.note('pantalla', s);
  t.ok(log.third.length === 0, 'sin pedidos a terceros', log.third.slice(0, 3));
} catch (e) { t.ok(false, 'EXCEPCIÓN del script', String(e.stack || e).slice(0, 600)); }
await browser.close();
t.save({ net, sent });
