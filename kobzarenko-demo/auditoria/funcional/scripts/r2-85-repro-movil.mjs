// Reproducción en celular: toque sobre una opción mientras hay un aviso (toast) visible. 2 pasadas por ancho.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, urlFor, CAP, RES, price, parseMoney, sleep, Tally, devices } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('85-repro-movil');
const browser = await launch();
const out = [];
for (const [name, vp] of [['360×740', { width: 360, height: 740 }], ['390×844', { width: 390, height: 844 }], ['320×568', { width: 320, height: 568 }]]) {
  for (const pass of [1, 2]) {
    const W = `[${name} pasada ${pass}]`;
    const { ctx, page, log } = await newPage(browser, { viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent });
    try {
      await open(page, urlFor({ model: 'TZP-27' }));
      await page.locator('.step-btn[data-step="rear_unit"]').tap(); await sleep(600);
      const tap = async (id, how = 'natural') => {
        const lab = page.locator(`label[for="${id}"]`);
        if (how === 'natural') await lab.scrollIntoViewIfNeeded(); else await page.evaluate((id) => document.querySelector(`label[for="${id}"]`).scrollIntoView({ block: 'center' }), id);
        await sleep(250);
        const info = await page.evaluate((id) => { const l = document.querySelector(`label[for="${id}"]`); const r = l.getBoundingClientRect(); const pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + r.width / 2, r.top + Math.min(r.height / 2, 30)], [r.left + 20, r.top + 14], [r.right - 20, r.bottom - 14]]; const who = pts.map(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? (l.contains(e) || e === l ? 'opción' : (e.closest('#toast') ? 'AVISO' : e.closest('#mbar') ? 'BARRA' : (e.id || e.className.toString().split(' ')[0] || e.tagName))) : 'fuera'; }); const toast = document.querySelector('#toast'); const tr = toast.hidden ? null : toast.getBoundingClientRect(); const bar = document.querySelector('#mbar').getBoundingClientRect(); const visibleH = Math.max(0, Math.min(r.bottom, bar.top) - Math.max(r.top, 0)); const covered = tr ? Math.max(0, Math.min(r.bottom, tr.bottom) - Math.max(r.top, tr.top)) : 0; return { card: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], who, toast: tr ? { box: [Math.round(tr.left), Math.round(tr.top), Math.round(tr.right), Math.round(tr.bottom)], text: toast.textContent.trim(), pe: getComputedStyle(toast).pointerEvents } : null, barTop: Math.round(bar.top), vh: innerHeight, tapadoPorAvisoPx: Math.round(covered), altoTarjeta: Math.round(r.height), altoVisible: Math.round(visibleH), cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; }, id);
        await page.touchscreen.tap(info.cx, info.cy);
        return info;
      };
      let i1 = await tap('opt-rear_unit-manure_spreader'); await sleep(700);
      let s1 = await page.evaluate(() => window.__kz.selection.rear_unit);
      t.ok(s1 === 'manure_spreader', `${W} toque 1 (esparcidor) se registra`, { s1, i1 });
      await page.screenshot({ path: path.join(CAP, `repro-movil-${name.replace(/\W/g, '')}-${pass}-1.png`) });
      let i2 = await tap('opt-rear_unit-beet_reloader'); await sleep(700);
      let s2 = await page.evaluate(() => window.__kz.selection.rear_unit);
      t.ok(s2 === 'beet_reloader', `${W} toque 2 (cargador de remolacha), hecho con el aviso del toque 1 todavía visible, se registra`, { s2, quienRecibe: i2.who, aviso: i2.toast, tarjeta: i2.card });
      await page.screenshot({ path: path.join(CAP, `repro-movil-${name.replace(/\W/g, '')}-${pass}-2.png`) });
      let i3 = await tap('opt-rear_unit-reloading_auger'); await sleep(700);
      let s3 = await page.evaluate(() => window.__kz.selection.rear_unit);
      t.ok(s3 === 'reloading_auger', `${W} toque 3 (sinfín), hecho con el aviso del toque 2 todavía visible, se registra`, { s3, quienRecibe: i3.who, aviso: i3.toast, tarjeta: i3.card });
      await page.screenshot({ path: path.join(CAP, `repro-movil-${name.replace(/\W/g, '')}-${pass}-3.png`) });
      for (const [k, i] of [['2', i2], ['3', i3]]) { t.ok(i.who[0] === 'opción', `${W} toque ${k}: el centro de la tarjeta no está tapado (${i.who[0]})`, { who: i.who, toast: i.toast?.box, card: i.card, barTop: i.barTop }); t.ok(i.tapadoPorAvisoPx <= i.altoTarjeta * 0.25, `${W} toque ${k}: el aviso tapa menos de un cuarto de la tarjeta que se quiere tocar (${i.tapadoPorAvisoPx} de ${i.altoTarjeta} px)`, { toast: i.toast, card: i.card }); }
      out.push({ name, pass, i1, i2, i3, s: [s1, s2, s3] });
      // duración del aviso y si se puede descartar
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
      for (let k = 0; k < 40 && !(await page.evaluate(() => document.querySelector('#toast').hidden)); k++) await sleep(400);
      await page.locator('label[for="opt-rear_unit-tailgate"]').scrollIntoViewIfNeeded(); await page.locator('label[for="opt-rear_unit-tailgate"]').tap();
      const t0 = Date.now(); let seen = null, gone = null, text = null, box = null;
      for (let k = 0; k < 100; k++) { const st = await page.evaluate(() => { const e = document.querySelector('#toast'); const r = e.getBoundingClientRect(); return { h: e.hidden, t: e.textContent.trim(), box: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], vh: innerHeight, bar: Math.round(document.querySelector('#mbar').getBoundingClientRect().top) }; }); if (!st.h && seen === null) { seen = Date.now() - t0; text = st.t; box = st; } if (st.h && seen !== null) { gone = Date.now() - t0; break; } await sleep(200); }
      t.note(`${W} aviso tras volver a portón estándar`, { text, segundos: gone !== null ? (gone - seen) / 1000 : '>20', box });
      if (text && pass === 1) {
        // tocar el aviso: ¿se cierra?
        await page.locator('label[for="opt-rear_unit-manure_spreader"]').tap(); await sleep(500);
        const tb = await page.evaluate(() => { const e = document.querySelector('#toast'); const r = e.getBoundingClientRect(); return e.hidden ? null : { x: r.left + r.width / 2, y: r.top + r.height / 2, btn: !!e.querySelector('button') }; });
        if (tb) { await page.touchscreen.tap(tb.x, tb.y); await sleep(500); const after = await page.evaluate(() => ({ hidden: document.querySelector('#toast').hidden, ru: window.__kz.selection.rear_unit })); t.note(`${W} tocar el aviso`, { seCierra: after.hidden, tieneBotonCerrar: tb.btn, seleccionCambio: after.ru !== 'manure_spreader' }); t.ok(after.ru === 'manure_spreader', `${W} tocar el aviso no cambia la opción que está debajo`, after); }
      }
    } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e.stack || e).slice(0, 400)); }
    await ctx.close(); t.save();
  }
}
fs.writeFileSync(path.join(RES, '85-repro-movil.json'), JSON.stringify(out, null, 1));
await browser.close();
t.save();
