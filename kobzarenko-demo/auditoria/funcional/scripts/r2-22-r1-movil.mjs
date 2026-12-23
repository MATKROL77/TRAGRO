// Ronda 2 · Celular: hallazgos F-003, F-005, F-006, F-007, F-008, F-026 y lo nuevo (visor fijo arriba, apaisado, avisos, resumen). Toques reales. 2 pasadas por tamaño en lo que es hallazgo.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, urlFor, parseMoney, sleep, Tally, devices } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('22-r1-movil');
const data = {};
const UA = devices['iPhone 13'].userAgent;
const VPS = [
  ['320x568', { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA }],
  ['360x740', { viewport: { width: 360, height: 740 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: devices['Pixel 5'].userAgent }],
  ['390x844', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UA }],
  ['412x915', { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true, userAgent: devices['Pixel 7'].userAgent }],
  ['iPhone13', { ...devices['iPhone 13'] }],
  ['apaisado-844x390', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UA }],
  ['apaisado-740x360', { viewport: { width: 740, height: 360 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: devices['Pixel 5'].userAgent }],
  ['apaisado-568x320', { viewport: { width: 568, height: 320 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA }],
];
const only = process.argv[2];
const browser = await launch();
for (const [name, opts] of VPS) {
  if (only && !name.startsWith(only)) continue;
  const land = name.startsWith('apaisado');
  for (const pass of land ? [1] : [1, 2]) {
    const W = `[${name} p${pass}]`;
    const { ctx, page, log } = await newPage(browser, opts);
    await page.route('**/api/quote', (r) => r.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true,"id":"TEST-MOVIL-R2"}' }));
    const shot = (n) => (pass === 1 ? page.screenshot({ path: path.join(CAP, `movil-${name}-${n}.png`) }) : null);
    const toasts = () => page.evaluate(() => [...document.querySelectorAll('#toast .toast-item')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => { const r = e.getBoundingClientRect(); return { text: (e.querySelector('.toast-text') || e).innerText.trim().replace(/\s+/g, ' '), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), xBtn: (() => { const b = e.querySelector('.toast-x'); if (!b) return null; const q = b.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height)]; })() }; }));
    const layout = () => page.evaluate(() => { const R = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { y: Math.round(r.y), b: Math.round(r.bottom), x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height), pos: cs.position, disp: cs.display }; }; const de = document.documentElement; return { vw: innerWidth, vh: innerHeight, sy: Math.round(scrollY), docH: de.scrollHeight, overflowX: de.scrollWidth - de.clientWidth, viewer: R('#viewer'), stage: R('#stage'), topbar: R('.topbar'), panel: R('#panel'), mbar: R('#mbar'), tools: R('#view-tools'), pricebox: R('#pricebox'), stepsNav: R('.steps-nav'), title: R('#step-title'), fab: R('#compare-fab'), foot: R('.steps-foot') }; });
    const small = (rootSel) => page.evaluate((rs) => { const root = rs ? document.querySelector(rs) : ([...document.querySelectorAll('dialog')].find((d) => d.open) || document); const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05; }; return [...root.querySelectorAll('button, a[href], [role=tab], label.opt-card, label.model-card, label.check-card, label.check, label.cmpx-switch, input:not(.vh):not([type=hidden]):not([type=checkbox]), textarea')].filter(vis).filter((e) => !e.closest('.skip') && !e.classList.contains('skip') && !e.closest('.hp')).map((e) => { const r = e.getBoundingClientRect(); return { nm: ((e.id ? '#' + e.id + ' ' : '') + (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)).trim(), w: Math.round(r.width), h: Math.round(r.height), off: r.left < -1 || r.right > innerWidth + 1 }; }).filter((x) => x.w < 43.5 || x.h < 43.5 || x.off); }, rootSel || null);
    const tapSel = async (sel) => { const l = page.locator(sel).first(); await l.scrollIntoViewIfNeeded().catch(() => {}); await sleep(150); await l.tap(); };
    try {
      await open(page, BASE); await settle(page, 600);
      await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:last-config'); localStorage.removeItem('kobzarenko-tzp:compare:v1'); });
      // ---- disposición: visor fijo arriba ----
      const L0 = await layout(); await shot('01-inicio');
      await page.evaluate(() => window.scrollTo(0, 300)); await sleep(500); const L1 = await layout();
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await sleep(500); const L2 = await layout(); await shot('02-scroll-fin');
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
      data[`${name}-layout`] = { L0, L1, L2 };
      t.ok(L0.overflowX <= 0, `${W} sin desborde horizontal`, L0.overflowX);
      if (L0.stage && L0.stage.h > 0) {
        t.ok(L1.stage.b > 60 && L1.stage.y >= -2 && L2.stage.y >= -2 && L2.stage.b > 60, `${W} el visor 3D queda fijo arriba al desplazar la página`, { y0: L0.stage.y, y1: L1.stage.y, y2: L2.stage.y, b2: L2.stage.b });
        const free = L0.vh - L0.stage.b - (L0.mbar && L0.mbar.h ? L0.mbar.h : 0);
        t.ok(free >= (land ? 0 : 150), `${W} debajo del visor fijo queda lugar útil para las opciones (${free} px de ${L0.vh})`, { stage: L0.stage, mbar: L0.mbar, free });
        data[`${name}-libre`] = { free, vh: L0.vh, stageH: L0.stage.h };
      }
      if (L0.mbar && L0.mbar.h > 0) t.ok(Math.abs(L0.mbar.b - L0.vh) <= 1 && Math.abs(L2.mbar.b - L2.vh) <= 1, `${W} barra inferior pegada abajo`, { m0: L0.mbar, m2: L2.mbar });
      else t.note(`${W} sin barra inferior en este tamaño`, L0.mbar);
      // ---- F-005 Share con nombre ----
      const sh = await page.evaluate(() => { const b = document.querySelector('#share-button'); const r = b.getBoundingClientRect(); return { aria: b.getAttribute('aria-label'), text: b.innerText.trim(), w: Math.round(r.width), h: Math.round(r.height), vis: r.width > 0 }; });
      t.ok(sh.vis && (!!sh.aria || !!sh.text), `${W} F-005: el botón Share tiene nombre accesible`, sh);
      t.ok(sh.w >= 44 && sh.h >= 44, `${W} Share: objetivo ≥ 44 px`, sh);
      // ---- F-026 nombre del botón de precio de la barra ----
      const bp = await page.evaluate(() => { const b = document.querySelector('#mbar .bar-price'); if (!b || b.getBoundingClientRect().width === 0) return null; return { aria: b.getAttribute('aria-label'), labelledby: b.getAttribute('aria-labelledby'), text: b.textContent.replace(/\s+/g, ' ').trim(), visible: b.innerText.replace(/\s+/g, ' ').trim() }; });
      if (bp) t.ok(!bp.aria || /€/.test(bp.aria), `${W} F-026: el nombre accesible del botón de precio incluye el precio visible`, bp);
      // ---- F-007 objetivos táctiles en la pantalla inicial ----
      const s0 = await small(); data[`${name}-small-inicio`] = s0;
      t.ok(s0.length === 0, `${W} F-007: objetivos táctiles ≥ 44 px y dentro de la pantalla (inicio)`, s0.slice(0, 12));
      // ---- F-003 aviso sobre tarjetas ----
      await tapSel('.step-btn[data-step="rear_unit"]'); await sleep(500);
      const tapCard = async (id) => { const r = await page.evaluate((id) => { const l = document.querySelector(`label[for="${id}"]`); l.scrollIntoView({ block: 'center' }); const b = l.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, id); await sleep(250); const r2 = await page.evaluate((id) => { const l = document.querySelector(`label[for="${id}"]`); const b = l.getBoundingClientRect(); const cx = b.x + b.width / 2, cy = b.y + b.height / 2; const top = document.elementFromPoint(cx, cy); return { x: cx, y: cy, box: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)], hit: !!top && l.contains(top), top: top ? (top.id || top.className).toString().slice(0, 40) : null }; }, id); await page.touchscreen.tap(r2.x, r2.y); return r2; };
      await tapCard('opt-rear_unit-manure_spreader'); await sleep(700);
      const ts = await toasts(); const Lt = await layout(); await shot('03-aviso-cardanes');
      t.ok(ts.length === 1 && /shaft set added/i.test(ts[0].text), `${W} aviso de regla visible al elegir el esparcidor`, ts);
      const cards = await page.evaluate(() => [...document.querySelectorAll('.step-sec:not([hidden]) label.opt-card, .step-sec:not([hidden]) label.check-card')].map((l) => { const b = l.getBoundingClientRect(); return { id: l.getAttribute('for'), y: Math.round(b.y), b: Math.round(b.bottom), x: Math.round(b.x), r: Math.round(b.right) }; }));
      const ov = ts.length ? cards.filter((c) => c.b > Lt.stage.b && c.y < (Lt.mbar?.y ?? Lt.vh) && !(ts[0].y >= c.b || ts[0].y + ts[0].h <= c.y || ts[0].x >= c.r || ts[0].x + ts[0].w <= c.x)).map((c) => ({ id: c.id, tapa: Math.min(c.b, ts[0].y + ts[0].h) - Math.max(c.y, ts[0].y), alto: c.b - c.y })) : [];
      data[`${name}-F003-p${pass}`] = { toast: ts[0], overlaps: ov, stageB: Lt.stage.b, mbarY: Lt.mbar?.y };
      t.ok(ov.length === 0, `${W} F-003: el aviso no se pone encima de las tarjetas de opción`, { toast: ts[0], ov });
      if (ts.length) t.ok(ts[0].x >= 0 && ts[0].x + ts[0].w <= Lt.vw, `${W} el aviso entra en el ancho`, ts[0]);
      if (ts.length && ts[0].xBtn) t.ok(ts[0].xBtn[0] >= 44 && ts[0].xBtn[1] >= 44, `${W} botón de cierre del aviso ≥ 44 px`, ts[0].xBtn);
      if (ts.length && Lt.mbar && Lt.mbar.h) t.ok(ts[0].y + ts[0].h <= Lt.mbar.y + 1, `${W} el aviso no tapa la barra de precio`, { toast: ts[0], mbar: Lt.mbar });
      if (ts.length && Lt.tools) t.note(`${W} posición del aviso respecto del visor`, { toast: [ts[0].y, ts[0].y + ts[0].h], stage: [Lt.stage.y, Lt.stage.b], tools: [Lt.tools.y, Lt.tools.b], sobreElVisor: ts[0].y < Lt.stage.b });
      // con el aviso visible, tocar otra tarjeta
      const hit = await tapCard('opt-rear_unit-beet_reloader'); await sleep(800);
      const sel = await page.evaluate(() => window.__kz.selection.rear_unit);
      t.ok(sel === 'beet_reloader', `${W} F-003: con el aviso visible, el toque en «Beet reloader» llega a la tarjeta`, { sel, hit });
      // cerrar el aviso con un toque en la X
      await tapCard('opt-rear_unit-reloading_auger'); await sleep(700);
      if ((await toasts()).length) { await page.locator('#toast .toast-x').first().tap(); await sleep(500); t.ok((await toasts()).length === 0, `${W} el aviso se cierra tocando la X`); }
      // ---- aviso largo en celular ----
      await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'beet_reloader', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true })); await sleep(900);
      await page.locator('#toast .toast-x').first().tap().catch(() => {});
      await tapSel('.step-btn[data-step="model"]'); await sleep(500);
      await tapCard('opt-model-TZP-22'); await sleep(900);
      const tl = await toasts(); const Ll = await layout(); await shot('04-aviso-largo');
      data[`${name}-aviso-largo`] = { tl, vh: Ll.vh, stage: Ll.stage, mbar: Ll.mbar };
      if (tl.length) {
        t.ok(tl[0].h <= Ll.vh * 0.45, `${W} el aviso largo no ocupa más del 45 % del alto (${tl[0].h}/${Ll.vh})`, tl[0]);
        t.ok(tl[0].x >= 0 && tl[0].x + tl[0].w <= Ll.vw && tl[0].y >= 0, `${W} el aviso largo entra en la pantalla`, tl[0]);
        const covNext = await page.evaluate(() => { const hitOf = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); if (r.width === 0) return null; const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!top && (e === top || e.contains(top)); }; return { barPrimary: hitOf('#bar-primary'), barPrice: hitOf('#mbar .bar-price'), stepNext: hitOf('#step-next') }; });
        t.ok(covNext.barPrimary !== false && covNext.barPrice !== false, `${W} el aviso largo no tapa los botones de la barra inferior`, covNext);
        await page.locator('#toast .toast-x').first().tap(); await sleep(400);
      } else t.ok(false, `${W} aviso largo al perder opciones`, tl);
      // ---- F-008 cotas con cámara Rear ----
      await page.evaluate(() => window.__kz.set({ model: 'TZP-27', rear_unit: 'tailgate', tyres: '560_60_r22_5' })); await sleep(900);
      await page.locator('#toast .toast-x').first().tap().catch(() => {});
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(200);
      const toolsVisible = await page.evaluate(() => { const b = document.querySelector('[data-view="show_dimensions"]'); const r = b.getBoundingClientRect(); return r.width > 0 && r.right <= innerWidth + 1 && r.left >= -1; });
      if (!toolsVisible) { const tb = await page.evaluate(() => { const e = document.querySelector('#view-tools .tb'); return { sw: e.scrollWidth, cw: e.clientWidth }; }); t.note(`${W} barra del visor: «Dimensions» no está a la vista sin desplazar`, tb); }
      await tapSel('[data-view="show_dimensions"]'); await sleep(1500);
      await tapSel('#cam-btn'); await sleep(400); await shot('05-menu-camaras');
      const sCam = await small('#cam-pop'); t.ok(sCam.length === 0, `${W} menú Cameras: objetivos ≥ 44 px y dentro de la pantalla`, sCam);
      await page.locator('#cam-pop [data-camera="rear"]').tap(); await sleep(2500);
      const lab = await page.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); return [...document.querySelectorAll('.dim-label')].filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' && Number(getComputedStyle(e).opacity) > 0.1).map((e) => { const r = e.getBoundingClientRect(); return { text: e.innerText.trim(), x: Math.round(r.x), r: Math.round(r.right), y: Math.round(r.y), b: Math.round(r.bottom), cut: r.x < st.x - 1 || r.right > st.right + 1 || r.y < st.y - 1 || r.bottom > st.bottom + 1 }; }); });
      await shot('06-cotas-rear');
      data[`${name}-F008-p${pass}`] = lab;
      t.ok(lab.filter((l) => l.cut).length === 0, `${W} F-008: con la cámara Rear unit ninguna cota queda cortada`, lab.filter((l) => l.cut));
      // otras cámaras con cotas
      for (const cam of ['overview', 'side', 'top']) { await tapSel('#cam-btn'); await sleep(300); await page.locator(`#cam-pop [data-camera="${cam}"]`).tap(); await sleep(2200); const lb = await page.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); return [...document.querySelectorAll('.dim-label')].filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden' && Number(getComputedStyle(e).opacity) > 0.1).map((e) => { const r = e.getBoundingClientRect(); return { text: e.innerText.trim(), cut: r.x < st.x - 1 || r.right > st.right + 1 || r.y < st.y - 1 || r.bottom > st.bottom + 1 }; }); }); t.ok(lb.length > 0 && lb.every((l) => !l.cut), `${W} cotas enteras con la cámara ${cam}`, lb.filter((l) => l.cut)); if (cam === 'top') await shot('07-cotas-top'); }
      await tapSel('[data-view="show_dimensions"]'); await sleep(500);
      // menú More
      await tapSel('#more-btn'); await sleep(400); const sMore = await small('#more-pop'); await shot('08-menu-more');
      t.ok(sMore.length === 0, `${W} menú More (calidad, giro): objetivos ≥ 44 px y dentro de la pantalla`, sMore);
      await page.touchscreen.tap(5, Ll.vh - 200); await sleep(300); await page.keyboard.press('Escape');
      // menú ···
      await tapSel('#menu-button'); await sleep(400); const sMenu = await small('#menu-pop'); await shot('09-menu-general');
      const mp = await page.evaluate(() => { const r = document.querySelector('#menu-pop').getBoundingClientRect(); return { x: Math.round(r.x), r: Math.round(r.right), b: Math.round(r.bottom), vw: innerWidth, vh: innerHeight }; });
      t.ok(sMenu.length === 0 && mp.x >= 0 && mp.r <= mp.vw && mp.b <= mp.vh, `${W} menú ···: entra en la pantalla y objetivos ≥ 44 px`, { sMenu, mp });
      await page.keyboard.press('Escape'); await sleep(300);
      // ---- F-006 campos del pedido ----
      const qb = await page.evaluate(() => { const b = document.querySelector('#quote-button'); return b.getBoundingClientRect().width > 0; });
      if (qb) await tapSel('#quote-button'); else { await tapSel('.step-btn[data-step="finish"]'); await sleep(1500); await tapSel('#bar-primary'); }
      await sleep(800);
      const q = await page.evaluate(() => { const d = document.querySelector('dialog.quote'); if (!d?.open) return { open: false }; const r = d.getBoundingClientRect(); return { open: true, box: [Math.round(r.x), Math.round(r.y), Math.round(r.right), Math.round(r.bottom)], vw: innerWidth, vh: innerHeight, fonts: [...d.querySelectorAll('input:not([type=checkbox]):not([name=website]),textarea')].map((e) => parseFloat(getComputedStyle(e).fontSize)), scroll: [d.scrollHeight, d.clientHeight], inner: (() => { const f = d.querySelector('form'); return [f.scrollHeight, f.clientHeight, getComputedStyle(f).overflowY]; })() }; });
      await shot('10-pedido');
      t.ok(q.open, `${W} «Order» abre el formulario`, q);
      if (q.open) {
        t.ok(q.fonts.every((f) => f >= 16), `${W} F-006: campos del pedido con letra ≥ 16 px`, q.fonts);
        t.ok(q.box[0] >= 0 && q.box[2] <= q.vw && q.box[1] >= 0 && q.box[3] <= q.vh + 1, `${W} pedido: el diálogo entra en la pantalla`, q);
        const sQ = await small(); t.ok(sQ.length === 0, `${W} pedido: objetivos ≥ 44 px`, sQ);
        // enviar (interceptado): alcanzar el botón
        await page.fill('#q-name', 'Audit Test'); await page.fill('#q-company', 'AUDIT TEST'); await page.fill('#q-email', 'audit@example.com'); await page.fill('#q-country', 'Argentina');
        await page.locator('label[for="q-consent"]').scrollIntoViewIfNeeded(); await page.locator('label[for="q-consent"]').tap(); await sleep(200);
        const sb = page.locator('dialog.quote button[type=submit]'); await sb.scrollIntoViewIfNeeded(); await sleep(200);
        const sbHit = await page.evaluate(() => { const e = document.querySelector('dialog.quote button[type=submit]'); const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { hit: !!top && (e === top || e.contains(top)), y: Math.round(r.y), b: Math.round(r.bottom), vh: innerHeight }; });
        t.ok(sbHit.hit && sbHit.b <= sbHit.vh, `${W} pedido: «Send order» se alcanza con el dedo`, sbHit);
        await sb.tap(); await sleep(1200);
        const done = await page.evaluate(() => { const d = document.querySelector('dialog.quote .quote-done'); const r = d.getBoundingClientRect(); const dl = document.querySelector('dialog.quote').getBoundingClientRect(); return { vis: r.height > 0, text: d.innerText.replace(/\s+/g, ' ').trim().slice(0, 400), box: [Math.round(dl.y), Math.round(dl.bottom)], vh: innerHeight, btns: [...d.querySelectorAll('button')].map((b) => { const q = b.getBoundingClientRect(); return { t: b.textContent.trim(), w: Math.round(q.width), h: Math.round(q.height), inView: q.bottom <= innerHeight && q.top >= 0 }; }) }; });
        await shot('11-pedido-exito');
        t.ok(done.vis && /thank you/i.test(done.text) && /TEST-MOVIL-R2/.test(done.text), `${W} pedido (interceptado): confirmación con referencia`, done);
        t.ok(done.btns.every((b) => b.h >= 44 && b.w >= 44), `${W} confirmación: botones ≥ 44 px`, done.btns);
        await page.locator('#quote-close').scrollIntoViewIfNeeded(); await page.locator('#quote-close').tap(); await sleep(500);
      }
      // ---- resumen en celular ----
      await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'beet_reloader', extensions: true, cover: 'platform', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true })); await sleep(900);
      await page.locator('#toast .toast-x').first().tap().catch(() => {});
      await tapSel('.step-btn[data-step="finish"]'); await sleep(3500);
      const sm = await page.evaluate(() => { const s = document.querySelector('#summary'); const de = document.documentElement; return { overflowX: de.scrollWidth - de.clientWidth, imgs: [...s.querySelectorAll('.sum-view img')].map((i) => { const r = i.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), i.naturalWidth]; }), number: s.querySelector('[data-key=number]').textContent.trim(), total: s.querySelector('[data-key=total]').textContent.trim(), wide: [...s.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length, bar: document.querySelector('#bar-primary')?.textContent.trim() }; });
      await page.screenshot({ path: path.join(CAP, `movil-${name}-12-resumen-paso5.png`), fullPage: true }).catch(() => {});
      data[`${name}-resumen`] = sm;
      t.ok(sm.overflowX <= 0 && sm.wide === 0, `${W} paso Summary: sin desborde`, sm);
      t.ok(sm.imgs.length === 3 && sm.imgs.every((i) => i[0] >= 80 && i[2] > 0), `${W} paso Summary: tres vistas visibles`, sm.imgs);
      t.ok(parseMoney(sm.total) === 104600 && /^KZ-/.test(sm.number), `${W} paso Summary: número y total (€104.600)`, sm);
      const s5 = await small('#summary'); t.ok(s5.length === 0, `${W} paso Summary: botones ≥ 44 px`, s5);
      // desglose y comparador: objetivos
      const bpv = await page.evaluate(() => { const b = document.querySelector('#mbar .bar-price'); return !!b && b.getBoundingClientRect().width > 0; });
      if (bpv) { await page.locator('#mbar .bar-price').tap(); await sleep(800); } else { await page.evaluate(() => window.scrollTo(0, 0)); await tapSel('#price-details-btn'); await sleep(800); }
      const pd = await page.evaluate(() => { const d = document.querySelector('#price-details'); const c = d.querySelector('.modal-card').getBoundingClientRect(); return { open: d.open, box: [Math.round(c.x), Math.round(c.y), Math.round(c.right), Math.round(c.bottom)], vw: innerWidth, vh: innerHeight, foot: [...d.querySelectorAll('.modal-foot button')].map((b) => { const r = b.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { id: b.id, inView: r.top >= 0 && r.bottom <= innerHeight, hit: !!top && (b === top || b.contains(top)) }; }), sum: [...d.querySelectorAll('#price-lines li .amt')].reduce((a, e) => a + Number(e.textContent.replace(/[^\d]/g, '')), 0) }; });
      await shot('13-desglose');
      t.ok(pd.open && pd.box[1] >= 0 && pd.box[3] <= pd.vh + 1 && pd.foot.every((b) => b.inView && b.hit) && pd.sum === 104600, `${W} F-004 (celular): desglose entra, pie alcanzable y suma €104.600`, pd);
      const sPd = await small(); t.ok(sPd.length === 0, `${W} desglose: objetivos ≥ 44 px`, sPd);
      await page.locator('#price-details .modal-close').tap(); await sleep(500);
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(200);
      const fabVis = await page.evaluate(() => { const b = document.querySelector('#compare-fab'); const r = b.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { vis: r.width > 0, hit: !!top && (b === top || b.contains(top)), box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }; });
      t.ok(fabVis.vis && fabVis.hit, `${W} botón Compare visible y alcanzable`, fabVis);
      if (fabVis.vis && fabVis.hit) {
        await page.locator('#compare-fab').tap(); await sleep(900);
        const sC = await small(); await shot('14-comparador'); data[`${name}-small-compare`] = sC;
        t.ok(sC.length === 0, `${W} F-007: comparador, objetivos ≥ 44 px`, sC.slice(0, 10));
        await page.locator('#cmpx-tab-models').tap(); await sleep(700); const sC2 = await small(); await shot('15-comparador-modelos');
        t.ok(sC2.length === 0, `${W} F-007: comparador (modelos), objetivos ≥ 44 px`, sC2.slice(0, 10));
        const cur = await page.evaluate(() => [...document.querySelectorAll('#cmpx-panel-models button')].filter((b) => /current/i.test(b.textContent)).map((b) => ({ text: b.textContent.trim(), aria: b.getAttribute('aria-label'), disabled: b.disabled || b.getAttribute('aria-disabled') })));
        t.ok(cur.every((c) => !c.aria || c.aria.toLowerCase().includes(c.text.toLowerCase())), `${W} F-026: el botón «Current» de la tabla de modelos tiene un nombre que incluye lo visible`, cur);
        await page.locator('#compare .modal-close').tap(); await sleep(400);
      }
      // share
      await tapSel('#share-button'); await sleep(600); const sS = await small(); await shot('16-share');
      t.ok(sS.length === 0, `${W} F-007: diálogo Share, objetivos ≥ 44 px`, sS);
      const shf = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#share-url')).fontSize));
      t.ok(shf >= 16, `${W} Share: el campo del link usa letra ≥ 16 px`, shf);
      await page.keyboard.press('Escape'); await sleep(300);
      // datos técnicos
      await tapSel('#tab-technical'); await sleep(500);
      const tech = await page.evaluate(() => { const p = document.querySelector('#pane-technical'); const de = document.documentElement; return { overflowX: de.scrollWidth - de.clientWidth, wide: [...p.querySelectorAll('td,th,p,li')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length, rows: p.querySelectorAll('tr[data-row]').length, statusVis: [...p.querySelectorAll('.status')].filter((e) => e.getBoundingClientRect().width > 0).length }; });
      await page.screenshot({ path: path.join(CAP, `movil-${name}-17-tecnicos.png`), fullPage: false }).catch(() => {});
      t.ok(tech.overflowX <= 0 && tech.wide === 0 && tech.rows >= 18, `${W} Technical data: sin desborde`, tech);
      t.ok(tech.statusVis >= 18, `${W} Technical data: la marca Published/Estimated se ve en celular`, tech);
      await tapSel('#tab-configure'); await sleep(300);
      // See it in action en celular
      await page.evaluate(() => window.scrollTo(0, 0));
      await tapSel('#action-btn'); await sleep(3500);
      const hud = await page.evaluate(() => { const h = document.querySelector('#action-hud'); const c = h.querySelector('.ah-chip')?.getBoundingClientRect(); const st = document.querySelector('#stage').getBoundingClientRect(); return { hidden: h.hidden, text: h.innerText.replace(/\s+/g, ' ').trim(), chip: c ? [Math.round(c.x), Math.round(c.y), Math.round(c.right), Math.round(c.bottom)] : null, stage: [Math.round(st.x), Math.round(st.y), Math.round(st.right), Math.round(st.bottom)], state: document.querySelector('#action-btn').dataset.state }; });
      await shot('18-accion');
      t.ok(!hud.hidden && hud.state !== 'idle' && hud.chip && hud.chip[0] >= 0 && hud.chip[2] <= Ll.vw, `${W} «See it in action»: arranca y el cartel entra en el ancho`, hud);
      await tapSel('#action-btn'); await sleep(1500);
      t.ok((await page.evaluate(() => document.querySelector('#action-btn').dataset.state)) === 'idle', `${W} «See it in action»: se detiene con otro toque`);
      const errs = log.console.filter((c) => c.type === 'error');
      t.ok(errs.length === 0 && log.pageerror.length === 0, `${W} consola sin errores`, { errs: errs.slice(0, 4), pe: log.pageerror.slice(0, 4) });
      t.ok(log.bad.length === 0 && log.third.length === 0 && log.guard.length === 0, `${W} red limpia`, { bad: log.bad.slice(0, 4), third: log.third.slice(0, 4) });
    } catch (e) { t.ok(false, `${W} EXCEPCIÓN del script`, String(e.stack || e).slice(0, 600)); await page.screenshot({ path: path.join(CAP, `movil-${name}-EXC-p${pass}.png`) }).catch(() => {}); }
    await ctx.close();
    fs.writeFileSync(path.join(RES, '22-r1-movil-datos.json'), JSON.stringify(data, null, 1));
    t.save();
  }
}
await browser.close();
t.save();
