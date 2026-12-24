// Ronda 3 · Regresión por muestreo con clics reales: pasos en los 7 modelos, Summary, y teclado de punta a punta (pedido interceptado).
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, urlFor, sleep, Tally, CFG, MODELS, OPTS, price, normalize, valueAllowed, optionApplies, money, parseMoney } from './r3-lib.mjs';
import { settle } from './r3-verify.mjs';
const only = process.argv[2] || 'all';
const t = new Tally('60-regresion' + (only === 'all' ? '' : '-' + only)); const data = {};
const save = () => fs.writeFileSync(path.join(RES, t.name + '-datos.json'), JSON.stringify(data, null, 1));
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(20261224); const pick = (a) => a[Math.floor(rnd() * a.length)];
const browser = await launch();
const sec = async (name, fn) => { if (only !== 'all' && !only.split(',').includes(name)) return; console.log('--', name); try { await fn(); } catch (e) { t.ok(false, `${name}: el guion no pudo terminar`, String(e.stack || e).slice(0, 500)); } save(); };
const STEP_OF = { rear_unit: 'rear_unit', shaft_set: 'rear_unit', extensions: 'body', cover: 'body', tyres: 'running_gear', suspension: 'running_gear', steering_axle: 'running_gear' };
const PTO = ['reloading_auger', 'manure_spreader', 'manure_spreader_discs'];
const light = (page) => page.evaluate(async () => { const num = (e) => Number(((e.textContent.match(/[\d,]+/) || ['0'])[0]).replace(/,/g, '')); for (let i = 0; i < 80; i++) { if (num(document.querySelector('#price-total')) === window.__kz.total) break; await new Promise((r) => setTimeout(r, 100)); } return { sel: { ...window.__kz.selection }, kz: window.__kz.total, price: num(document.querySelector('#price-total')), lines: [...document.querySelectorAll('#price-lines .amt')].map((e) => num(e)), q: location.search, step: window.__kz.state().step, cur: document.querySelector('.step-btn[aria-current]')?.dataset.step, title: document.querySelector('#step-title')?.innerText.trim(), col: window.__kz.collisions().length, scene: document.documentElement.dataset.scene, num: window.__kz.number(), toast: [...document.querySelectorAll('#toast .toast-item')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.innerText.trim().replace(/\s+/g, ' ').slice(0, 120)) }; });

await sec('pasos', async () => {
  const { ctx, page, log } = await newPage(browser, { viewport: { width: 1366, height: 800 } });
  await open(page, BASE); await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:last-config'); }); data.pasos = [];
  const steps = ['model', 'rear_unit', 'body', 'running_gear', 'finish']; const seenNum = new Map();
  for (const model of [...MODELS, ...MODELS]) {
    await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:last-config'); }); await open(page, BASE); await settle(page, 300);
    const W0 = `Recorrida ${model}#${data.pasos.length}`; let exp = normalize({}); let manualShaft = false;
    const verify = async (W) => { const d = await light(page); const P = price(exp); t.ok(JSON.stringify(Object.entries(d.sel).sort()) === JSON.stringify(Object.entries(P.selection).sort()), `${W}: selección = oráculo`, { got: d.sel, exp: P.selection }); t.eq(d.kz, P.total, `${W}: total = oráculo`); t.eq(d.price, P.total, `${W}: precio en pantalla = oráculo`); t.ok(d.lines.reduce((a, b) => a + b, 0) === P.total || d.lines.length === 0, `${W}: el desglose suma el total`, d.lines); t.ok(d.col === 0 && d.scene === 'ready', `${W}: escena lista y sin choques`, { col: d.col, scene: d.scene }); const key = JSON.stringify(Object.entries(d.sel).sort()); if (seenNum.has(d.num) && seenNum.get(d.num) !== key) t.ok(false, `${W}: número de configuración repetido para otra configuración`, d.num); seenNum.set(d.num, key); return d; };
    // paso 1: clic en el modelo
    await page.click(`label[for="opt-model-${model}"]`); await settle(page, 400); exp = normalize({ ...exp, model }); let d = await verify(`${W0} modelo`);
    t.eq(d.cur, 'model', `${W0}: arranca en el paso Model`);
    for (let si = 1; si < steps.length; si++) {
      // avanzar: alternar entre Next y el botón de paso
      if ((si + data.pasos.length) % 2) await page.click('#step-next'); else await page.click(`.step-btn[data-step="${steps[si]}"]`);
      await sleep(600); d = await light(page); t.eq(d.cur, steps[si], `${W0}: llega al paso ${steps[si]}`);
      const kick = await page.evaluate(() => document.querySelector('.step-kicker')?.innerText.trim()); t.ok(new RegExp(`STEP ${si + 1} OF 5`, 'i').test(kick || ''), `${W0}: rótulo «Step ${si + 1} of 5»`, kick);
      if (steps[si] === 'finish') break;
      // dos o tres clics al azar entre las opciones de este paso
      const here = OPTS.filter((o) => STEP_OF[o.id] === steps[si] && optionApplies(o.id, model));
      for (let k = 0; k < 3; k++) {
        const o = pick(here); let next;
        if (o.type === 'boolean') { if (o.id === 'shaft_set' && PTO.includes(exp.rear_unit)) continue; next = { ...exp, [o.id]: !exp[o.id] }; const lab = page.locator(`label[for="opt-${o.id}"]`); if (!(await lab.isVisible().catch(() => false))) continue; await lab.click(); if (o.id === 'shaft_set') manualShaft = next.shaft_set; }
        else { const v = pick(o.values.map((x) => x.id).filter((x) => valueAllowed(o.id, x, model))); const lab = page.locator(`label[for="opt-${o.id}-${v}"]`); if (!(await lab.isVisible().catch(() => false))) continue; await lab.click(); next = { ...exp, [o.id]: v }; if (o.id === 'rear_unit') { if (PTO.includes(v)) next.shaft_set = true; else next.shaft_set = manualShaft; } }
        exp = normalize(next); await settle(page, 350); await verify(`${W0} ${steps[si]} clic ${o.id}=${next[o.id]}`);
      }
    }
    // paso 5: resumen en el panel
    const fin = await page.evaluate(() => ({ kv: Object.fromEntries([...document.querySelectorAll('#summary [data-key]')].map((e) => [e.dataset.key, e.innerText.trim()])), text: document.querySelector('#options, #pane-configure, .panel')?.innerText.slice(0, 1500) }));
    const P = price(exp); data.pasos.push({ model, exp, total: P.total, fin: fin.kv });
    t.ok(parseMoney(fin.kv.total || '') === P.total, `${W0} paso 5: total = oráculo (${P.total})`, fin.kv);
    t.ok((fin.kv.model || '').includes(model), `${W0} paso 5: modelo`, fin.kv.model);
    const ru = CFG.options.find((o) => o.id === 'rear_unit').values.find((v) => v.id === exp.rear_unit).label; t.eq(fin.kv.rear_unit, ru, `${W0} paso 5: unidad trasera`);
    // Previous vuelve y no pierde nada
    await page.click('#step-prev'); await sleep(500); d = await verify(`${W0} tras Previous`); t.eq(d.cur, 'running_gear', `${W0}: Previous vuelve a Running gear`);
    // recarga: el link reproduce la configuración
    await open(page, BASE.split('?')[0] + d.q); await settle(page, 300); await verify(`${W0} tras recargar el link`);
    if (data.pasos.length === 1) await page.screenshot({ path: path.join(CAP, 'reg-pasos.png') });
  }
  const errs = log.console.filter((c) => c.type === 'error'); t.ok(errs.length === 0 && log.pageerror.length === 0, 'Recorridas: consola sin errores', [...errs.slice(0, 3), ...log.pageerror.slice(0, 3)]);
  t.ok(log.bad.length === 0, 'Recorridas: sin respuestas 4xx/5xx', log.bad.slice(0, 3)); t.ok(log.third.length === 0, 'Recorridas: sin pedidos a terceros', log.third.slice(0, 3));
  await ctx.close();
});

await sec('summary', async () => {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1366, height: 800 } }); data.summary = [];
  await open(page, BASE);
  for (const model of MODELS) {
    const raw = { model }; for (const o of OPTS) raw[o.id] = o.type === 'boolean' ? rnd() < 0.5 : pick(o.values).id;
    await page.evaluate((r) => window.__kz.set(r), raw); await settle(page, 400);
    const selApp = await page.evaluate(() => ({ ...window.__kz.selection })); const nr = normalize(raw);
    t.ok(JSON.stringify({ ...selApp, shaft_set: 0 }) === JSON.stringify({ ...nr, shaft_set: 0 }), `Summary ${model}: la selección de la app = la esperada (salvo cardanes pedidos sin toma de fuerza)`, { selApp, nr });
    const P = price(selApp); const W = `Summary ${model} (${P.total})`;
    await page.click('#summary-button'); await sleep(2500);
    const s = await page.evaluate(() => { const d = document.querySelector('#summary-modal'); const num = (x) => Number((String(x).match(/[\d,]+/) || ['0'])[0].replace(/,/g, '')); return { kv: Object.fromEntries([...d.querySelectorAll('[data-key]')].map((e) => [e.dataset.key, e.innerText.trim()])), amts: [...d.querySelectorAll('.price-lines li, .price-total-row')].map((li) => ({ cls: li.className, label: li.querySelector('span')?.innerText.trim(), amt: num(li.querySelector('.amt')?.innerText || '') })), imgs: [...d.querySelectorAll('img')].map((i) => i.naturalWidth), text: d.innerText }; });
    data.summary.push({ model, sel: P.selection, total: P.total, kv: s.kv });
    t.eq(parseMoney(s.kv.total), P.total, `${W}: total`);
    t.ok(s.kv.model.includes(model), `${W}: modelo`, s.kv.model);
    for (const l of P.lines) t.ok(s.text.includes(money(l.amount)), `${W}: renglón «${l.id}» ${money(l.amount)}`, s.amts);
    for (const o of OPTS) { if (!optionApplies(o.id, model)) continue; const v = P.selection[o.id]; if (o.type === 'boolean') { if (v) t.ok(new RegExp(o.label.split(' ')[0], 'i').test(s.text), `${W}: nombra «${o.label}»`, o.label); } else if (v !== CFG.defaults[o.id] || o.id === 'rear_unit' || o.id === 'tyres') t.ok(s.text.includes(o.values.find((x) => x.id === v).label), `${W}: nombra «${o.values.find((x) => x.id === v).label}»`); }
    t.ok(s.imgs.length >= 3 && s.imgs.every((w) => w > 100), `${W}: tres vistas cargadas`, s.imgs);
    t.ok(/^KZ-[A-Z0-9]{7}$/.test(s.kv.number), `${W}: número de configuración`, s.kv.number);
    t.ok(!/undefined|NaN|\bnull\b|[a-z]+_[a-z_]+/.test(s.text), `${W}: sin textos rotos`, (s.text.match(/.{0,20}(undefined|NaN|null|[a-z]+_[a-z_]+).{0,20}/) || [])[0]);
    await page.keyboard.press('Escape'); await sleep(300);
  }
  await ctx.close();
});

await sec('teclado', async () => {
  const { ctx, page, log } = await newPage(browser, { viewport: { width: 1366, height: 800 }, __allowQuote: true }); const bodies = [];
  await ctx.route('**/api/quote', async (route) => { const rq = route.request(); if (rq.method() !== 'POST') return route.continue(); bodies.push(rq.postData()); return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ id: '11111111-2222-4333-8444-555555555555', configNumber: JSON.parse(rq.postData()).configNumber }) }); });
  await open(page, BASE); await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:last-config'); }); await open(page, BASE); await settle(page, 400);
  const foc = () => page.evaluate(() => { const a = document.activeElement; const cs = getComputedStyle(a); const lab = a.id ? document.querySelector(`label[for="${CSS.escape(a.id)}"]`) : null; const ls = lab ? getComputedStyle(lab) : null; const r = (lab || a).getBoundingClientRect(); return { tag: a.tagName, id: a.id, name: (a.getAttribute('aria-label') || a.innerText || a.value || '').trim().replace(/\s+/g, ' ').slice(0, 40), ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 || cs.boxShadow !== 'none' || (ls && (ls.outlineStyle !== 'none' || ls.boxShadow !== 'none')), inView: r.top >= 0 && r.bottom <= innerHeight + 1 && r.width > 0 }; });
  const trail = []; let lost = 0;
  const tabTo = async (pred, max = 60, key = 'Tab') => { for (let i = 0; i < max; i++) { await page.keyboard.press(key); await sleep(60); const f = await foc(); trail.push(f.id || f.name || f.tag); if (f.tag === 'BODY') lost++; if (pred(f)) return f; } return null; };
  // 1. modelo con flechas dentro del grupo
  let f = await tabTo((x) => /^opt-model-/.test(x.id)); t.ok(!!f, 'Teclado: con Tab se llega a las tarjetas de modelo', trail.slice(-8));
  for (let i = 0; i < 8; i++) { const cur = await page.evaluate(() => window.__kz.selection.model); if (cur === 'TZP-35') break; await page.keyboard.press(cur > 'TZP-35' ? 'ArrowUp' : 'ArrowDown'); await sleep(250); }
  for (let i = 0; i < 8; i++) { const cur = await page.evaluate(() => window.__kz.selection.model); if (cur === 'TZP-35') break; await page.keyboard.press('ArrowUp'); await sleep(250); }
  await settle(page, 300); t.eq(await page.evaluate(() => window.__kz.selection.model), 'TZP-35', 'Teclado: las flechas eligen el modelo TZP-35');
  f = await foc(); t.ok(f.ring && f.inView, 'Teclado: la tarjeta con foco tiene anillo visible y está a la vista', f);
  // 2. Next con Enter
  f = await tabTo((x) => x.id === 'step-next'); t.ok(!!f, 'Teclado: Tab llega a «Next»', trail.slice(-6)); await page.keyboard.press('Enter'); await sleep(600);
  t.eq(await page.evaluate(() => document.querySelector('.step-btn[aria-current]').dataset.step), 'rear_unit', 'Teclado: Enter en Next pasa a Rear unit');
  const f2 = await foc(); t.ok(f2.tag !== 'BODY', 'Teclado: tras cambiar de paso el foco no se pierde', f2);
  // 3. unidad trasera con flechas (Shift+Tab hacia las tarjetas)
  f = await tabTo((x) => /^opt-rear_unit-/.test(x.id), 40, 'Shift+Tab') || await tabTo((x) => /^opt-rear_unit-/.test(x.id), 60); t.ok(!!f, 'Teclado: se llega a las tarjetas de unidad trasera', trail.slice(-6));
  for (let i = 0; i < 6; i++) { if ((await page.evaluate(() => window.__kz.selection.rear_unit)) === 'manure_spreader') break; await page.keyboard.press('ArrowDown'); await sleep(350); }
  await settle(page, 300); let st = await page.evaluate(() => ({ ...window.__kz.selection })); t.ok(st.rear_unit === 'manure_spreader' && st.shaft_set === true, 'Teclado: flechas eligen Manure spreading unit y se agrega el Shaft set', st);
  // 4. flecha derecha fuera del 3D = paso siguiente (atajo)
  await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('ArrowRight'); await sleep(600);
  t.eq(await page.evaluate(() => document.querySelector('.step-btn[aria-current]').dataset.step), 'body', 'Teclado: → pasa al paso Body');
  f = await tabTo((x) => x.id === 'opt-extensions'); t.ok(!!f, 'Teclado: Tab llega a «extensions»', trail.slice(-6)); await page.keyboard.press('Space'); await settle(page, 300);
  t.eq(await page.evaluate(() => window.__kz.selection.extensions), true, 'Teclado: Espacio marca los suplementos');
  f = await tabTo((x) => /^opt-cover-/.test(x.id)); await page.keyboard.press('ArrowDown'); await settle(page, 300); t.eq(await page.evaluate(() => window.__kz.selection.cover), 'guides', 'Teclado: flecha elige la cobertura siguiente');
  // 5. Running gear y Summary con Next
  f = await tabTo((x) => x.id === 'step-next'); await page.keyboard.press('Enter'); await sleep(600);
  f = await tabTo((x) => /^opt-tyres-/.test(x.id), 40, 'Shift+Tab') || await tabTo((x) => /^opt-tyres-/.test(x.id)); await page.keyboard.press('ArrowDown'); await settle(page, 300);
  st = await page.evaluate(() => ({ ...window.__kz.selection })); t.eq(st.tyres, '650_50_r22_5', 'Teclado: flecha elige la cubierta siguiente disponible');
  f = await tabTo((x) => x.id === 'step-next'); await page.keyboard.press('Enter'); await sleep(900);
  t.eq(await page.evaluate(() => document.querySelector('.step-btn[aria-current]').dataset.step), 'finish', 'Teclado: se llega al paso Summary');
  const P = price({ model: 'TZP-35', rear_unit: 'manure_spreader', extensions: true, cover: 'guides', tyres: '650_50_r22_5' });
  t.eq(await page.evaluate(() => window.__kz.total), P.total, `Teclado: el total armado con teclado = oráculo (${P.total})`);
  // 6. atajos del visor
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('d'); await sleep(500); t.eq(await page.getAttribute('[data-view="show_dimensions"]', 'aria-pressed'), 'true', 'Teclado: D muestra las cotas'); await page.keyboard.press('d');
  await page.keyboard.press('2'); await sleep(1200); t.eq(await page.evaluate(() => window.__kz.frame().preset), 'side', 'Teclado: 2 pone la cámara Side');
  await page.keyboard.press('e'); await sleep(1500); const env = await page.evaluate(() => [...document.querySelectorAll('.seg-btn')].find((b) => b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-checked') === 'true')?.innerText.trim()); t.eq(env, 'Studio', 'Teclado: E cambia a Studio'); await page.keyboard.press('e'); await settle(page, 600);
  await page.keyboard.press('?'); await sleep(500); t.ok(await page.evaluate(() => document.querySelector('#shortcuts-modal').open), 'Teclado: ? abre la lista de atajos'); await page.keyboard.press('Escape'); await sleep(300);
  await page.keyboard.press('a'); await sleep(1500); t.eq(await page.evaluate(() => { const s = window.__kz.action.state; return typeof s === 'function' ? s() : s; }), 'playing', 'Teclado: A arranca la secuencia'); await page.keyboard.press('Escape'); await sleep(800); t.eq(await page.evaluate(() => { const s = window.__kz.action.state; return typeof s === 'function' ? s() : s; }), 'idle', 'Teclado: Escape la detiene');
  // 7. Summary con teclado
  f = await tabTo((x) => x.id === 'summary-button', 80); t.ok(!!f, 'Teclado: Tab llega a «Summary»', trail.slice(-6)); await page.keyboard.press('Enter'); await sleep(2500);
  t.ok(await page.evaluate(() => document.querySelector('#summary-modal').open), 'Teclado: Enter abre el Summary'); f = await foc(); t.ok(f.tag === 'BUTTON', 'Teclado: el foco entra al Summary', f);
  await page.keyboard.press('Escape'); await sleep(400); f = await foc(); t.eq(f.id, 'summary-button', 'Teclado: al cerrar, el foco vuelve a «Summary»');
  // 8. pedido con teclado
  await page.keyboard.press('Tab'); f = await foc(); if (f.id !== 'quote-button') f = await tabTo((x) => x.id === 'quote-button', 80); t.ok(f && f.id === 'quote-button', 'Teclado: Tab llega a «Order»', trail.slice(-4));
  await page.keyboard.press('Enter'); await sleep(800); f = await foc(); t.eq(f.id, 'q-name', 'Teclado: el pedido abre con el foco en el nombre');
  await page.keyboard.type('Audit Tester'); await page.keyboard.press('Tab'); await page.keyboard.type('AUDIT TEST'); await page.keyboard.press('Tab'); await page.keyboard.type('audit@example.com');
  f = await tabTo((x) => x.id === 'q-consent', 10); t.ok(!!f, 'Teclado: Tab llega a la casilla de consentimiento', trail.slice(-6)); t.ok(f && f.ring, 'Teclado: la casilla de consentimiento muestra el foco', f); await page.keyboard.press('Space'); await sleep(200);
  t.eq(await page.evaluate(() => document.querySelector('#q-consent').checked), true, 'Teclado: Espacio marca el consentimiento');
  f = await tabTo((x) => /send order/i.test(x.name), 6); t.ok(!!f, 'Teclado: Tab llega a «Send order»', trail.slice(-4)); await page.keyboard.press('Enter'); await sleep(1800);
  t.eq(bodies.length, 1, 'Teclado: Enter envía el pedido una vez (interceptado)');
  const b = bodies[0] ? JSON.parse(bodies[0]) : {}; t.ok(b.clientTotal === P.total && b.config?.model === 'TZP-35' && b.contact?.company === 'AUDIT TEST', 'Teclado: el pedido lleva la configuración armada con teclado', b);
  const done = await page.evaluate(() => ({ text: document.querySelector('dialog.quote .quote-done')?.innerText.trim().replace(/\s+/g, ' '), focus: document.activeElement.id || document.activeElement.className.toString() })); t.ok(/thank you/i.test(done.text || '') && done.text.includes(money(P.total)), 'Teclado: confirmación con el total', done); t.ok(/quote-done|quote-ref/.test(done.focus), 'Teclado: el foco pasa a la confirmación', done.focus);
  await page.screenshot({ path: path.join(CAP, 'reg-teclado-confirmacion.png') });
  f = await tabTo((x) => /^close$/i.test(x.name), 8); await page.keyboard.press('Enter'); await sleep(500); t.ok(!(await page.evaluate(() => document.querySelector('dialog.quote').open)), 'Teclado: Close cierra la confirmación');
  f = await foc(); t.ok(f.tag !== 'BODY', 'Teclado: al cerrar el pedido el foco vuelve a un control', f);
  data.teclado = { trail, lost }; t.ok(lost <= 2, `Teclado: el foco casi nunca cae en BODY durante el recorrido (${lost} veces en ${trail.length} pasos)`, lost);
  t.ok(log.pageerror.length === 0, 'Teclado: sin errores de JavaScript', log.pageerror.slice(0, 3));
  await ctx.close();
});
save(); t.save(); await browser.close();
