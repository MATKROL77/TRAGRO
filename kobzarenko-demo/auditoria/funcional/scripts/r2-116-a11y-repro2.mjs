// Accesibilidad, reproducciones (2 pasadas): foco tapado por el pie fijo en el paso 1, y qué queda a la vista cuando se va el aviso de opciones perdidas.
import path from 'node:path';
import { launch, newPage, open, BASE, CAP, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('116-a11y-repro2');
const browser = await launch();
const FULL = { model: 'TZP-39', rear_unit: 'beet_reloader', shaft_set: true, tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true, extensions: true, cover: 'platform' };
for (const pass of [1, 2]) {
  for (const vp of [{ width: 1366, height: 800 }, { width: 1366, height: 768 }]) {
    const W = `[pasada ${pass} · ${vp.width}×${vp.height}]`;
    const { ctx, page } = await newPage(browser, { viewport: vp });
    try {
      await open(page, BASE);
      await page.evaluate(() => localStorage.removeItem('kobzarenko-tzp:last-config'));
      await page.goto('about:blank'); await open(page, BASE);
      const step = await page.evaluate(() => window.__kz.state().step);
      // Tab hasta el grupo de modelos
      let found = null; const seq = [];
      for (let i = 0; i < 45; i++) { await page.keyboard.press('Tab'); await sleep(80); const a = await page.evaluate(() => document.activeElement.id || document.activeElement.className.toString().split(' ')[0] || document.activeElement.tagName); seq.push(a); if (/^opt-model-/.test(a)) { found = a; break; } }
      if (!t.ok(!!found, `${W} con Tab se llega al grupo de modelos (paso ${step})`, seq.slice(-6))) { await ctx.close(); continue; }
      await sleep(500);
      const measure = () => page.evaluate(() => { const e = document.activeElement; const lab = document.querySelector(`label[for="${CSS.escape(e.id)}"]`); const r = lab.getBoundingClientRect(); const foot = document.querySelector('.steps-foot')?.getBoundingClientRect(); const limit = Math.min(foot ? foot.top : innerHeight, innerHeight); const visibleH = Math.max(0, Math.min(r.bottom, limit) - Math.max(r.top, 0)); const pts = [0.15, 0.5, 0.85].map((f) => { const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * f); return !el ? 'fuera de la ventana' : lab.contains(el) ? 'visible' : el.closest('.steps-foot') ? 'pie fijo (Previous / Next)' : (el.id || el.className.toString().split(' ')[0]); }); return { id: e.id, tarjeta: [Math.round(r.top), Math.round(r.bottom)], pieDesde: foot ? Math.round(foot.top) : null, alto: innerHeight, puntos: pts, visiblePct: Math.round(visibleH / r.height * 100) }; });
      const m1 = await measure();
      t.ok(m1.visiblePct >= 99, `${W} la tarjeta de modelo que recibe el foco con Tab (${m1.id}) queda entera a la vista: se ve el ${m1.visiblePct} %`, m1);
      t.ok(m1.visiblePct > 0, `${W} la tarjeta enfocada no queda totalmente tapada`, m1);
      await page.screenshot({ path: path.join(CAP, `a11y-foco-tapado-${vp.height}-${pass}.png`) });
      await page.keyboard.press('ArrowDown'); await settle(page, 400);
      const m2 = await measure();
      t.ok(m2.visiblePct >= 99, `${W} al pasar a la siguiente con flecha (${m2.id}), queda entera a la vista: ${m2.visiblePct} %`, m2);
      await page.keyboard.press('ArrowUp'); await settle(page, 400);
      const m3 = await measure();
      t.note(`${W} al volver con flecha arriba`, m3);
    } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e.stack || e).slice(0, 400)); }
    await ctx.close(); t.save();
  }
  // aviso de opciones perdidas: qué queda a la vista después
  const W = `[pasada ${pass}]`;
  const { ctx, page } = await newPage(browser);
  try {
    await open(page, BASE);
    await page.evaluate((c) => window.__kz.set(c), FULL); await settle(page, 600);
    await page.click('.step-btn[data-step=model]'); await sleep(300);
    for (let i = 0; i < 30 && !(await page.evaluate(() => document.querySelector('#toast').hidden)); i++) await sleep(400);
    await page.locator('label[for=opt-model-TZP-22]').scrollIntoViewIfNeeded();
    await page.click('label[for=opt-model-TZP-22]');
    await sleep(700);
    const during = await page.evaluate(() => ({ toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim().split(/\s+/).length, btns: document.querySelectorAll('#toast button, #toast a').length }));
    t.ok(during.btns > 0, `${W} el aviso de ${during.toast} palabras tiene un botón para cerrarlo o para ver el detalle`, during);
    for (let i = 0; i < 40 && !(await page.evaluate(() => document.querySelector('#toast').hidden)); i++) await sleep(300);
    const visibleText = () => page.evaluate(() => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const s = n.textContent.trim(); if (!s || !/was removed|Changed to|not available for the ATLANT/.test(s)) continue; const p = n.parentElement; const r = p.getBoundingClientRect(); const cs = getComputedStyle(p); const vis = r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && cs.display !== 'none' && !p.closest('[hidden]') && !p.closest('#live, .vh, .sr-only, [aria-live]') && cs.clip === 'auto' && r.bottom > 0 && r.top < innerHeight; if (vis) out.push(s.slice(0, 90)); } return out; });
    const paso1 = await visibleText();
    t.ok(paso1.length > 0, `${W} cuando el aviso se va (≈3 s), en el paso 1 queda a la vista qué opciones se cambiaron o quitaron`, paso1);
    const porPaso = {};
    for (const st of ['rear_unit', 'body', 'running_gear', 'finish']) { await page.click(`.step-btn[data-step="${st}"]`); await sleep(400); porPaso[st] = await visibleText(); }
    t.note(`${W} textos visibles sobre opciones no disponibles, paso por paso, después del aviso`, porPaso);
    await page.screenshot({ path: path.join(CAP, `a11y-despues-del-aviso-${pass}.png`) });
  } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e.stack || e).slice(0, 400)); }
  await ctx.close(); t.save();
}
await browser.close();
t.save();
