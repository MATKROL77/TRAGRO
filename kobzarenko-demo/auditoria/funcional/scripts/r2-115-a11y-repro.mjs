// Accesibilidad, reproducciones (2 pasadas): primera parada de Tab y enlaces de salto, nombre de los grupos, foco tapado por el pie fijo, duración del aviso largo, nombres en celular.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, urlFor, CAP, RES, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('115-a11y-repro');
const browser = await launch();
const act = (page) => page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return { body: true }; const lab = e.tagName === 'INPUT' ? document.querySelector(`label[for="${CSS.escape(e.id)}"]`) : null; const r = (lab || e).getBoundingClientRect(); return { tag: e.tagName.toLowerCase(), id: e.id, cls: typeof e.className === 'string' ? e.className : '', text: (e.getAttribute('aria-label') || (lab || e).textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), vh: innerHeight }; });
for (const pass of [1, 2]) {
  const W = `[pasada ${pass}]`;
  const { ctx, page } = await newPage(browser);
  try {
    await open(page, BASE);
    await page.evaluate(() => localStorage.removeItem('kobzarenko-tzp:last-config'));
    await open(page, BASE);
    // 1. primera parada de Tab (sin clic previo)
    await page.keyboard.press('Tab'); await sleep(250);
    const a1 = await act(page);
    t.ok(/skip/i.test(a1.text || ''), `${W} la primera parada de Tab es un enlace de salto`, a1);
    const vis1 = await page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return { inView: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.width > 20 && r.height > 10, box: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] }; });
    t.ok(vis1.inView, `${W} el enlace de salto se ve cuando recibe foco`, vis1);
    await page.screenshot({ path: path.join(CAP, `a11y-skip-${pass}.png`) });
    await page.keyboard.press('Enter'); await sleep(400);
    const afterSkip = await act(page);
    await page.keyboard.press('Tab'); await sleep(250);
    const a2 = await act(page);
    t.ok(!a2.body && !!page && /(step-btn|opt-|tab-|step-)/.test(a2.id + ' ' + a2.cls), `${W} «Skip to options» + Tab cae dentro del configurador (no en la barra del visor)`, { afterSkip, a2 });
    // Skip to summary
    await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement.blur(); });
    await page.goto('about:blank'); await open(page, BASE);
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await sleep(250);
    const s0 = await act(page);
    await page.keyboard.press('Enter'); await sleep(600);
    const s1 = await page.evaluate(() => { const tgt = document.querySelector('#summary'); const r = tgt?.getBoundingClientRect(); return { hash: location.hash, step: window.__kz.state().step, targetExists: !!tgt, targetVisible: !!r && r.width > 0 && r.height > 0, active: document.activeElement.id || document.activeElement.tagName, q: location.search }; });
    await page.keyboard.press('Tab'); await sleep(250);
    const s2 = await act(page);
    t.note(`${W} «Skip to summary»`, { enlace: s0.text, despues: s1, siguienteTab: s2 });
    t.ok(s1.targetVisible, `${W} «Skip to summary» lleva a un resumen visible (estando en el paso 1)`, s1);
    // 2. nombre accesible de los grupos de opciones
    for (const st of ['model', 'rear_unit', 'body', 'running_gear']) {
      await page.click(`.step-btn[data-step="${st}"]`); await sleep(350);
      const groups = await page.evaluate(() => [...document.querySelectorAll('.step-sec:not([hidden]) fieldset, .step-sec:not([hidden]) [role=radiogroup], .step-sec:not([hidden]) [role=group]')].filter((f) => f.getBoundingClientRect().height > 0).map((f) => ({ tag: f.tagName.toLowerCase(), role: f.getAttribute('role'), legend: f.querySelector(':scope > legend')?.textContent.trim() || null, ariaLabel: f.getAttribute('aria-label'), labelledby: (f.getAttribute('aria-labelledby') || '').split(' ').filter(Boolean).map((i) => document.getElementById(i)?.textContent.trim()).join(' ') || null, radios: f.querySelectorAll('input[type=radio]').length, visibleHeading: f.querySelector('h3, h4, .opt-title, .group-title')?.textContent.trim().slice(0, 40) || null })));
      for (const g of groups.filter((g) => g.radios > 1)) t.ok(!!(g.legend || g.ariaLabel || g.labelledby), `${W} paso ${st}: el grupo de ${g.radios} opciones tiene nombre para lectores de pantalla (legend / aria-label / aria-labelledby)`, g);
      if (pass === 1) t.note(`paso ${st}: grupos`, groups);
    }
    // 3. foco tapado por el pie fijo (Previous / Next)
    await page.goto('about:blank'); await open(page, BASE);
    let found = null;
    for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); await sleep(90); const a = await act(page); if (/^opt-model-/.test(a.id || '')) { found = a; break; } }
    if (t.ok(!!found, `${W} con Tab se llega al grupo de modelos`, found)) {
      await sleep(400);
      const ob = await page.evaluate(() => { const e = document.activeElement; const lab = document.querySelector(`label[for="${CSS.escape(e.id)}"]`); const r = lab.getBoundingClientRect(); const foot = document.querySelector('.steps-foot')?.getBoundingClientRect(); const pts = [0.15, 0.5, 0.85].map((f) => { const y = r.top + r.height * f; const el = document.elementFromPoint(r.left + r.width / 2, y); return el ? (lab.contains(el) ? 'visible' : (el.closest('.steps-foot') ? 'pie fijo' : (el.id || el.className.toString().split(' ')[0]))) : 'fuera de la ventana'; }); const visibleH = Math.max(0, Math.min(r.bottom, foot ? foot.top : innerHeight, innerHeight) - Math.max(r.top, 0)); return { id: e.id, card: [Math.round(r.top), Math.round(r.bottom)], footTop: foot ? Math.round(foot.top) : null, vh: innerHeight, pts, visiblePct: Math.round(visibleH / r.height * 100) }; });
      t.ok(ob.visiblePct >= 50, `${W} la tarjeta de modelo que recibe el foco (${ob.id}) queda a la vista: se ve el ${ob.visiblePct} %`, ob);
      await page.screenshot({ path: path.join(CAP, `a11y-foco-tapado-${pass}.png`) });
      // flecha: ¿la siguiente queda a la vista?
      await page.keyboard.press('ArrowDown'); await settle(page, 300);
      const ob2 = await page.evaluate(() => { const e = document.activeElement; const lab = document.querySelector(`label[for="${CSS.escape(e.id)}"]`); const r = lab.getBoundingClientRect(); const foot = document.querySelector('.steps-foot')?.getBoundingClientRect(); const visibleH = Math.max(0, Math.min(r.bottom, foot ? foot.top : innerHeight, innerHeight) - Math.max(r.top, 0)); return { id: e.id, visiblePct: Math.round(visibleH / r.height * 100) }; });
      t.ok(ob2.visiblePct >= 50, `${W} al moverse con flechas, la opción enfocada (${ob2.id}) queda a la vista: ${ob2.visiblePct} %`, ob2);
    }
    // 4. duración del aviso largo y si queda en algún lado
    await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'beet_reloader', shaft_set: false, tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true, extensions: true, cover: 'platform' })); await settle(page, 600);
    await page.click('.step-btn[data-step=model]'); await sleep(300);
    for (let i = 0; i < 30 && !(await page.evaluate(() => document.querySelector('#toast').hidden)); i++) await sleep(400);
    await page.locator('label[for=opt-model-TZP-22]').scrollIntoViewIfNeeded();
    await page.click('label[for=opt-model-TZP-22]');
    const t0 = Date.now(); let shownAt = null, goneAt = null, txt = null;
    for (let i = 0; i < 150; i++) { const st = await page.evaluate(() => ({ h: document.querySelector('#toast').hidden, t: document.querySelector('#toast').textContent.trim() })); if (!st.h && shownAt === null) { shownAt = Date.now() - t0; txt = st.t; if (pass === 1) await page.screenshot({ path: path.join(CAP, 'a11y-toast-largo-escritorio.png') }); } if (st.h && shownAt !== null) { goneAt = Date.now() - t0; break; } await sleep(150); }
    const words = (txt || '').split(/\s+/).filter(Boolean).length; const dur = goneAt !== null ? (goneAt - shownAt) / 1000 : null;
    const later = await page.evaluate(() => ({ live: document.querySelector('#live').textContent.trim(), notes: [...document.querySelectorAll('.opt-note')].filter((n) => !n.hidden && n.getBoundingClientRect().height > 0).map((n) => n.textContent.trim().slice(0, 80)), body: /Beet reloader is not available|was removed/.test(document.body.innerText) }));
    t.note(`${W} aviso al pasar de TZP-39 full a TZP-22`, { palabras: words, segundosVisible: dur, texto: txt, despues: later });
    t.ok(dur === null || dur >= words / 3.3, `${W} el aviso de ${words} palabras dura lo suficiente para leerlo (≈${(words / 3.3).toFixed(0)} s a 200 palabras/min); duró ${dur} s`, { dur, words });
    t.ok(later.body, `${W} una vez que el aviso se va, la información de qué opciones se perdieron queda visible en algún lugar de la página`, later);
    // pasar el mouse por encima ¿lo detiene?
    await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'beet_reloader', shaft_set: false, tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true, extensions: true, cover: 'platform' })); await settle(page, 600);
    for (let i = 0; i < 30 && !(await page.evaluate(() => document.querySelector('#toast').hidden)); i++) await sleep(400);
    await page.click('label[for=opt-model-TZP-22]'); await sleep(500);
    const tb = await page.evaluate(() => { const r = document.querySelector('#toast').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, box: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] }; });
    await page.mouse.move(tb.x, tb.y); await sleep(6000);
    const held = await page.evaluate(() => !document.querySelector('#toast').hidden);
    t.note(`${W} con el mouse encima, el aviso sigue visible a los 6,5 s`, { held, box: tb.box });
    await page.mouse.move(5, 5);
    // 6. texto «Loading 3D view…» con la escena ya lista
    await page.goto('about:blank'); await open(page, BASE); await sleep(1500);
    const ph = await page.evaluate(() => { const e = document.querySelector('.placeholder-text') || document.querySelector('#placeholder'); if (!e) return null; const box = e.closest('#placeholder') || e; const cs = getComputedStyle(e), cb = getComputedStyle(box); const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { scene: document.documentElement.dataset.scene, text: e.textContent.trim(), hiddenAttr: e.hidden || box.hidden, ariaHidden: e.getAttribute('aria-hidden') || box.getAttribute('aria-hidden') || e.closest('[aria-hidden=true]') ? 'true' : null, display: cs.display + '/' + cb.display, visibility: cs.visibility + '/' + cb.visibility, opacity: cs.opacity + '/' + cb.opacity, color: cs.color, box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], encima: top ? (top.tagName.toLowerCase() + (top.id ? '#' + top.id : '')) : null, enInnerText: document.body.innerText.includes('Loading 3D view') }; });
    t.note(`${W} texto «Loading 3D view…» con la escena lista`, ph);
    t.ok(!ph || ph.hiddenAttr || ph.ariaHidden === 'true' || /none/.test(ph.display) || /hidden/.test(ph.visibility) || !/loading/i.test(ph.text), `${W} con el 3D ya cargado, el texto «Loading 3D view…» deja de estar disponible para lectores de pantalla`, ph);
    // 7. nombre accesible del campo Message del pedido
    await page.click('#quote-button'); await sleep(700);
    const msg = await page.evaluate(() => { const e = document.querySelector('#q-message'); const lab = document.querySelector('label[for="q-message"]'); return { label: lab ? lab.textContent.trim() : null, ariaLabel: e.getAttribute('aria-label'), labelledby: e.getAttribute('aria-labelledby'), wrapped: e.closest('label')?.textContent.trim().slice(0, 40) || null, describedby: e.getAttribute('aria-describedby'), placeholder: e.getAttribute('placeholder') }; });
    const byRole = await page.getByRole('textbox', { name: /message/i }).count();
    t.ok(byRole >= 1, `${W} el campo Message del pedido tiene nombre accesible`, { msg, byRole });
    await page.keyboard.press('Escape'); await sleep(400);
    // 8. tamaño de letra del navegador
    const fs0 = await page.evaluate(() => { const g = (s) => { const e = document.querySelector(s); return e ? parseFloat(getComputedStyle(e).fontSize) : null; }; const before = { titulo: g('#step-title'), opcion: g('label[for^=opt-model-]'), precio: g('#price-total'), boton: g('#quote-button') }; const prev = document.documentElement.style.fontSize; document.documentElement.style.fontSize = '200%'; const after = { titulo: g('#step-title'), opcion: g('label[for^=opt-model-]'), precio: g('#price-total'), boton: g('#quote-button') }; document.documentElement.style.fontSize = prev; return { before, after, htmlFont: getComputedStyle(document.documentElement).fontSize }; });
    t.note(`${W} letra con el tamaño base del documento al 200 % (simula «letra grande» del navegador)`, fs0);
    t.ok(fs0.after.titulo > fs0.before.titulo * 1.5, `${W} el texto crece cuando el usuario agranda la letra base del navegador (no solo con zoom)`, fs0);
  } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e.stack || e).slice(0, 400)); }
  await ctx.close(); t.save();
  // 5. celular: nombres accesibles
  const m = await newPage(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  try {
    await open(m.page, BASE);
    const names = await m.page.evaluate(() => { const nm = (e) => ({ ariaLabel: e.getAttribute('aria-label'), title: e.getAttribute('title'), textoVisible: [...e.querySelectorAll('*')].filter((x) => x.children.length === 0 && x.getBoundingClientRect().width > 1 && x.textContent.trim()).map((x) => x.textContent.trim()).join(' ') || (e.children.length === 0 ? e.textContent.trim() : ''), textoTotal: e.textContent.trim().replace(/\s+/g, ' '), w: Math.round(e.getBoundingClientRect().width), h: Math.round(e.getBoundingClientRect().height) }); return { share: nm(document.querySelector('#share-button')), barPrice: nm(document.querySelector('#mbar .bar-price')), fonts: null }; });
    t.ok(!!(names.share.ariaLabel || names.share.textoTotal), `${W} celular: el botón de compartir (solo ícono) tiene nombre para lectores de pantalla`, names.share);
    t.ok(/€|\d/.test(names.barPrice.ariaLabel || names.barPrice.textoTotal) , `${W} celular: el nombre accesible del botón de precio de la barra incluye el precio que se ve`, names.barPrice);
    if (pass === 1) t.note('celular: nombres', names);
    await m.page.locator('#bar-primary').tap(); await sleep(300);
    await m.page.evaluate(() => window.__kz.step(4)); await sleep(400);
    await m.page.locator('#bar-primary').tap(); await sleep(700);
    const f = await m.page.evaluate(() => { const d = document.querySelector('dialog.quote'); return d?.open ? [...d.querySelectorAll('input:not([type=checkbox]):not([name=website]),textarea')].map((e) => e.name + ':' + getComputedStyle(e).fontSize) : null; });
    t.ok(f && f.every((x) => parseFloat(x.split(':')[1]) >= 16), `${W} celular: los campos del pedido usan letra de 16 px o más (por debajo, Safari de iPhone acerca la página al enfocar)`, f);
  } catch (e) { t.ok(false, `${W} celular EXCEPCIÓN`, String(e.stack || e).slice(0, 400)); }
  await m.ctx.close(); t.save();
}
await browser.close();
t.save();
