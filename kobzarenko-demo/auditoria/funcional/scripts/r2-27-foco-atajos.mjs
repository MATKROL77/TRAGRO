// Ronda 2 · Repeticiones puntuales (2 pasadas): flechas dentro de un grupo de radios vs atajo de paso; Espacio sobre botones; ciclo de Tab en cada diálogo; foco tras un error del pedido; duración de avisos por tipo; avisos viejos que contradicen el estado; F-033 (foco tapado en el paso 1).
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, urlFor, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('27-foco-atajos');
const data = {};
const browser = await launch();
for (const pass of [1, 2]) {
  const P = `[p${pass}]`;
  const { ctx, page, log } = await newPage(browser);
  await page.route('**/api/quote', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"ok":false}' }));
  const kz = () => page.evaluate(() => ({ sel: { ...window.__kz.selection }, total: window.__kz.total, step: window.__kz.state().step, action: document.querySelector('#action-btn').dataset.state }));
  const act = () => page.evaluate(() => { const a = document.activeElement; return a === document.body ? 'BODY' : (a.id || (a.getAttribute('aria-label') || a.textContent || a.tagName).trim().slice(0, 30)); });
  const toasts = () => page.evaluate(() => [...document.querySelectorAll('#toast .toast-item')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => (e.querySelector('.toast-text') || e).innerText.trim().replace(/\s+/g, ' ')));
  const clean = async (url = BASE) => { await page.goto('about:blank'); await open(page, url); await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:last-config'); localStorage.removeItem('kobzarenko-tzp:compare:v1'); }); await page.goto('about:blank'); await open(page, url); await settle(page, 400); };
  const sec = async (name, fn) => { try { await fn(); } catch (e) { t.ok(false, `${P} EXCEPCIÓN en ${name}`, String(e.stack || e).slice(0, 500)); } fs.writeFileSync(path.join(RES, '27-foco-atajos-datos.json'), JSON.stringify(data, null, 1)); t.save(); };

  await sec('flechas en radios', async () => {
    await clean();
    // paso 1: llegar con Tab al radio marcado del modelo
    let k0 = await kz(); t.ok(k0.step === 0 && k0.sel.model === 'TZP-39', `${P} arranque limpio en el paso 1`, k0);
    await page.focus('#opt-model-TZP-39'); await sleep(150);
    const foc = await page.evaluate(() => document.activeElement.id);
    await page.keyboard.press('ArrowRight'); await sleep(900);
    let k = await kz(); const a1 = await page.evaluate(() => document.activeElement.id);
    data[`radioModel_p${pass}`] = { foc, k, a1 };
    t.ok(k.step === 0, `${P} → con el foco en el grupo de modelos NO salta de paso`, { step: k.step, model: k.sel.model, foco: a1 });
    t.ok(k.sel.model !== 'TZP-39', `${P} → con el foco en el grupo de modelos elige el modelo siguiente (comportamiento nativo del grupo)`, { model: k.sel.model, foco: a1 });
    await page.keyboard.press('ArrowLeft'); await sleep(900); k = await kz();
    t.ok(k.step === 0 && k.sel.model === 'TZP-39', `${P} ← vuelve al modelo anterior sin cambiar de paso`, { step: k.step, model: k.sel.model });
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'atajo-flecha-en-radios.png') });
    // paso 2: rear unit
    await page.evaluate(() => window.__kz.set({ model: 'TZP-39' })); await sleep(500);
    await page.click('.step-btn[data-step="rear_unit"]'); await sleep(400);
    await page.focus('#opt-rear_unit-tailgate'); await page.keyboard.press('ArrowDown'); await sleep(900); k = await kz();
    t.ok(k.step === 1 && k.sel.rear_unit === 'reloading_auger', `${P} ↓ en Rear unit elige la opción siguiente y sigue en el paso 2`, { step: k.step, ru: k.sel.rear_unit });
    await page.keyboard.press('ArrowRight'); await sleep(900); k = await kz();
    t.ok(k.step === 1, `${P} → en Rear unit no salta al paso 3`, { step: k.step, ru: k.sel.rear_unit });
    data[`radioRear_p${pass}`] = k;
    // casilla: flechas con foco en un checkbox (no es grupo)
    await page.evaluate(() => window.__kz.set({ rear_unit: 'tailgate', shaft_set: false })); await sleep(500); await page.click('#toast .toast-x').catch(() => {});
    await page.click('.step-btn[data-step="rear_unit"]'); await sleep(300);
    await page.focus('#opt-shaft_set'); await page.keyboard.press('ArrowRight'); await sleep(600); k = await kz();
    t.note(`${P} → con el foco en la casilla «Shaft set»`, { step: k.step });
    // Espacio sobre botones y casillas
    await page.click('.step-btn[data-step="rear_unit"]'); await sleep(300);
    await page.focus('#opt-shaft_set'); await page.keyboard.press(' '); await sleep(900); k = await kz();
    t.ok(k.sel.shaft_set === true && k.action === 'idle', `${P} Espacio sobre la casilla la marca y no arranca la secuencia`, { shaft: k.sel.shaft_set, action: k.action });
    await page.focus('#step-next'); await page.keyboard.press(' '); await sleep(900); k = await kz();
    t.ok(k.step === 2 && k.action === 'idle', `${P} Espacio sobre «Next» avanza un paso y no arranca la secuencia`, { step: k.step, action: k.action });
    await page.focus('.step-btn[data-step="model"]'); await page.keyboard.press('Enter'); await sleep(500); k = await kz();
    t.ok(k.step === 0, `${P} Enter sobre el botón de paso lo abre`, k.step);
    // letras con el foco en un botón o tarjeta: ¿se disparan igual? (R reinicia)
    await page.evaluate(() => window.__kz.set({ model: 'TZP-27', extensions: true })); await sleep(700);
    await page.focus('#opt-model-TZP-27'); await page.keyboard.press('r'); await sleep(900); k = await kz();
    const ts = await toasts();
    data[`rEnRadio_p${pass}`] = { k, ts };
    t.note(`${P} tecla R con el foco en una tarjeta de modelo`, { model: k.sel.model, total: k.total, ts });
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'atajo-R-reinicia.png') });
  });

  await sec('ciclo de Tab en diálogos', async () => {
    await clean(urlFor({ model: 'TZP-39', rear_unit: 'manure_spreader' }));
    await page.click('#save-compare-btn'); await sleep(700); await page.click('#toast .toast-x').catch(() => {});
    const dialogs = [['Order', async () => { await page.focus('#quote-button'); await page.keyboard.press('Enter'); }, 'dialog.quote'], ['Summary', async () => { await page.focus('#summary-button'); await page.keyboard.press('Enter'); await sleep(1500); }, '#summary-modal'], ['Price details', async () => { await page.focus('#price-details-btn'); await page.keyboard.press('Enter'); }, '#price-details'], ['Compare', async () => { await page.focus('#compare-fab'); await page.keyboard.press('Enter'); }, '#compare'], ['Share', async () => { await page.focus('#share-button'); await page.keyboard.press('Enter'); }, '#share-modal'], ['Keyboard shortcuts', async () => { await page.focus('#menu-button'); await page.keyboard.press('Enter'); await sleep(250); await page.focus('#menu-shortcuts'); await page.keyboard.press('Enter'); }, '#shortcuts-modal'], ['Credits', async () => { await page.focus('#menu-button'); await page.keyboard.press('Enter'); await sleep(250); await page.focus('#menu-credits'); await page.keyboard.press('Enter'); }, '#credits-modal'], ['Privacy', async () => { await page.focus('#menu-button'); await page.keyboard.press('Enter'); await sleep(250); await page.focus('#menu-privacy'); await page.keyboard.press('Enter'); }, '#privacy-modal']];
    for (const [name, opener, sel] of dialogs) {
      const pose0 = await page.evaluate(() => window.__kz.pose());
      await opener(); await sleep(1500);
      const poseD = await page.evaluate(() => window.__kz.pose());
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `dialogo-${name.replace(/\W/g, '_')}.png`) });
      const info = await page.evaluate((s) => { const d = document.querySelector(s); return { open: !!d?.open, modal: !!d && d.matches(':modal'), focusIn: !!document.activeElement.closest(s), focusables: d ? [...d.querySelectorAll('button, a[href], input:not([type=hidden]), textarea, [tabindex]:not([tabindex="-1"])')].filter((e) => !e.disabled && e.getBoundingClientRect().width > 0 && e.tabIndex >= 0).length : 0, first: document.activeElement.id || document.activeElement.getAttribute('aria-label') || document.activeElement.tagName }; }, sel);
      const seq = [];
      for (let i = 0; i < info.focusables + 4; i++) { await page.keyboard.press('Tab'); await sleep(60); seq.push(await page.evaluate((s) => { const a = document.activeElement; return a === document.body ? 'BODY' : (a.closest(s) ? 'in' : 'FUERA:' + (a.id || a.tagName)); }, sel)); }
      const back = []; for (let i = 0; i < 3; i++) { await page.keyboard.press('Shift+Tab'); await sleep(60); back.push(await page.evaluate((s) => { const a = document.activeElement; return a === document.body ? 'BODY' : (a.closest(s) ? 'in' : 'FUERA:' + (a.id || a.tagName)); }, sel)); }
      data[`tab_${name}_p${pass}`] = { info, seq: seq.join(','), back: back.join(',') };
      t.ok(info.open && info.focusIn, `${P} ${name}: abre con Enter y el foco entra`, info);
      t.ok(info.modal, `${P} ${name}: es un diálogo modal (lo de atrás queda inerte)`, info);
      t.ok(!seq.concat(back).some((x) => x.startsWith('FUERA')), `${P} ${name}: Tab nunca cae en un control de atrás`, { seq: seq.join(','), back: back.join(',') });
      t.ok(!seq.includes('BODY'), `${P} ${name}: Tab da la vuelta dentro del diálogo (no pasa por el cuerpo de la página)`, { seq: seq.join(','), n: info.focusables });
      await page.keyboard.press('Escape'); await sleep(450);
      const closed = await page.evaluate((s) => ({ open: document.querySelector(s).open, focus: document.activeElement.id || document.activeElement.tagName }), sel);
      t.ok(!closed.open, `${P} ${name}: Escape cierra`, closed);
      t.ok(closed.focus !== 'BODY', `${P} ${name}: el foco vuelve a un control (${closed.focus})`, closed);
      await sleep(1800);
      const pose1 = await page.evaluate(() => window.__kz.pose());
      const dd = (a, b) => Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 10) / 10;
      data[`pose_${name}_p${pass}`] = { pose0, poseD, pose1, alAbrir: dd(pose0, poseD), alCerrar: dd(pose0, pose1) };
      t.ok(dd(pose0, pose1) < 0.5, `${P} ${name}: al cerrar el diálogo la cámara del visor queda donde estaba`, data[`pose_${name}_p${pass}`]);
      if (pass === 1 && dd(pose0, pose1) >= 0.5) await page.screenshot({ path: path.join(CAP, `camara-tras-cerrar-${name.replace(/\W/g, '_')}.png`) });
    }
  });

  await sec('foco tras error del pedido', async () => {
    await clean();
    await page.focus('#quote-button'); await page.keyboard.press('Enter'); await sleep(600);
    await page.fill('#q-name', 'Audit Test'); await page.fill('#q-company', 'AUDIT TEST'); await page.fill('#q-email', 'audit@example.com'); await page.fill('#q-country', 'Argentina');
    await page.focus('#q-consent'); await page.keyboard.press(' '); await sleep(150);
    // enviar con teclado: Tab hasta «Send order» y Enter
    for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); if ((await page.evaluate(() => document.activeElement.type)) === 'submit') break; }
    const onSubmit = await act();
    await page.keyboard.press('Enter'); await sleep(1600);
    const a1 = await act(); const st = await page.evaluate(() => document.querySelector('dialog.quote form .quote-status').textContent.trim());
    await page.keyboard.press('Tab'); const a2 = await act();
    data[`focoError_p${pass}`] = { onSubmit, a1, st, a2 };
    t.ok(/could not save|try again/i.test(st), `${P} error 500 (interceptado): mensaje`, st);
    t.ok(a1 !== 'BODY', `${P} tras un error enviado con teclado, el foco sigue en un control del formulario`, { antes: onSubmit, despues: a1, siguienteTab: a2 });
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'form-foco-tras-error.png') });
    // Enter dentro de un campo
    await page.focus('#q-name'); await page.keyboard.press('Enter'); await sleep(1600);
    const a3 = await act(); t.ok(a3 !== 'BODY', `${P} tras un error enviado con Enter desde un campo, el foco no se pierde`, a3);
    await page.keyboard.press('Escape'); await sleep(400);
  });

  await sec('avisos: duración y avisos viejos', async () => {
    await clean();
    const life = async (trigger, max = 40000) => { await trigger(); const t0 = Date.now(); let seen = null; for (;;) { const ts = await toasts(); if (ts.length && !seen) seen = ts.join(' || '); if (seen && !ts.length) return { text: seen, ms: Date.now() - t0, words: seen.split(/\s+/).length }; if (Date.now() - t0 > max) return { text: seen, ms: null, words: seen ? seen.split(/\s+/).length : 0 }; await sleep(250); } };
    const L = {};
    L.save = await life(async () => { await page.click('#save-compare-btn'); });
    await page.click('.step-btn[data-step="rear_unit"]'); await sleep(300);
    L.shaft = await life(async () => { await page.click('label[for="opt-rear_unit-manure_spreader"]'); });
    L.shaftOff = await life(async () => { await page.click('label[for="opt-rear_unit-tailgate"]'); });
    data[`vida_p${pass}`] = L;
    for (const [k, v] of Object.entries(L)) { const need = Math.max(4000, (v.words / 200) * 60000); t.ok(v.ms === null || v.ms >= need, `${P} aviso «${(v.text || '').slice(0, 40)}…» (${v.words} palabras) dura lo suficiente para leerlo (${v.ms} ms)`, v); }
    // aviso viejo que contradice el estado
    await page.click('label[for="opt-rear_unit-manure_spreader"]'); await sleep(600);
    await page.click('label[for="opt-rear_unit-tailgate"]'); await sleep(600); // «Shaft set removed…»
    const tA = await toasts();
    await page.click('label[for="opt-shaft_set"]'); await sleep(900); // el cliente lo vuelve a marcar
    const tB = await toasts(); const k = await kz();
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'aviso-viejo-contradice.png') });
    data[`avisoViejo_p${pass}`] = { tA, tB, shaft: k.sel.shaft_set };
    t.ok(!(k.sel.shaft_set === true && tB.some((x) => /shaft set removed/i.test(x))), `${P} al volver a marcar «Shaft set», el aviso «Shaft set removed…» no sigue a la vista`, { tB, shaft: k.sel.shaft_set });
    // apilado: varios avisos seguidos
    await page.click('#toast .toast-x').catch(() => {});
    await page.click('#save-compare-btn'); await sleep(300); await page.click('label[for="opt-rear_unit-reloading_auger"]'); await sleep(300); await page.click('#share-button'); await sleep(400); await page.click('#share-copy'); await sleep(500); await page.keyboard.press('Escape'); await sleep(300);
    const stack = await page.evaluate(() => [...document.querySelectorAll('#toast .toast-item')].map((e) => { const r = e.getBoundingClientRect(); return { text: e.innerText.trim().slice(0, 50), y: Math.round(r.y), b: Math.round(r.bottom) }; }));
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'avisos-apilados.png') });
    data[`apilado_p${pass}`] = stack;
    t.ok(stack.length <= 3, `${P} avisos seguidos: se apilan como mucho 3`, stack);
    const tb = await page.evaluate(() => { const tools = document.querySelector('#view-tools').getBoundingClientRect(); const box = document.querySelector('#pricebox').getBoundingClientRect(); return [...document.querySelectorAll('#toast .toast-item')].map((e) => { const r = e.getBoundingClientRect(); const ov = (q) => !(r.right < q.left || r.left > q.right || r.bottom < q.top || r.top > q.bottom); return { tools: ov(tools), price: ov(box) }; }); });
    t.ok(tb.every((x) => !x.tools && !x.price), `${P} los avisos apilados no tapan la barra del visor ni la tarjeta de precio`, tb);
  });

  await sec('F-033 foco tapado en paso 1', async () => {
    for (const vp of [{ width: 1366, height: 800 }, { width: 1366, height: 768 }, { width: 1280, height: 720 }]) {
      await page.setViewportSize(vp); await clean();
      const bad = [];
      for (const m of ['TZP-22', 'TZP-27', 'TZP-35', 'TZP-27-3', 'TZP-35-3', 'TZP-39', 'TZP-46']) {
        await page.focus(`#opt-model-${m}`); await sleep(200);
        const r = await page.evaluate((id) => { const l = document.querySelector(`label[for="${id}"]`); const b = l.getBoundingClientRect(); const foot = document.querySelector('.steps-foot').getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, Math.min(b.bottom - 4, innerHeight - 1)); return { y: Math.round(b.y), b: Math.round(b.bottom), footTop: Math.round(foot.top), hiddenPx: Math.max(0, Math.round(b.bottom - foot.top)), h: Math.round(b.height), topIn: !!top && l.contains(top) }; }, `opt-model-${m}`);
        if (r.hiddenPx > r.h * 0.5) bad.push({ m, ...r });
      }
      data[`F033_${vp.width}x${vp.height}_p${pass}`] = bad;
      if (pass === 1 && bad.length) await page.screenshot({ path: path.join(CAP, `r1-F033-foco-tapado-${vp.width}x${vp.height}.png`) });
      t.ok(bad.length === 0, `${P} F-033 ${vp.width}×${vp.height}: al enfocar una tarjeta de modelo con teclado, no queda tapada (más de la mitad) por el pie fijo`, bad);
    }
    await page.setViewportSize({ width: 1366, height: 800 });
    // con Tab real hasta el radio marcado (TZP-39, el sexto)
    await clean(); let found = null;
    for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); const id = await page.evaluate(() => document.activeElement.id); if (id && id.startsWith('opt-model-')) { await sleep(300); found = await page.evaluate((id) => { const l = document.querySelector(`label[for="${id}"]`); const b = l.getBoundingClientRect(); const foot = document.querySelector('.steps-foot').getBoundingClientRect(); return { id, y: Math.round(b.y), b: Math.round(b.bottom), footTop: Math.round(foot.top), vh: innerHeight }; }, id); break; } }
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'r1-F033-tab-al-modelo.png') });
    data[`F033_tab_p${pass}`] = found;
    t.ok(!!found && found.b <= found.footTop + 2, `${P} F-033: al llegar con Tab a la tarjeta marcada (1366×800) queda entera por encima del pie fijo`, found);
  });
  const errs = log.console.filter((c) => c.type === 'error' && !/Failed to load resource/i.test(c.text));
  t.ok(errs.length === 0 && log.pageerror.length === 0, `${P} consola sin errores propios`, { errs: errs.slice(0, 4), pe: log.pageerror.slice(0, 4) });
  await ctx.close(); t.save();
}
await browser.close();
fs.writeFileSync(path.join(RES, '27-foco-atajos-datos.json'), JSON.stringify(data, null, 1));
t.save();
