// Ronda 2 · Textos de Privacy, Credits y Keyboard shortcuts; fila pegajosa del total en el diálogo Summary. 2 pasadas.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, urlFor, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('29-textos');
const data = {};
const browser = await launch();
for (const pass of [1, 2]) {
  const W = `[p${pass}]`;
  const { ctx, page } = await newPage(browser, { viewport: { width: 1366, height: 800 } });
  try {
    await open(page, urlFor({ model: 'TZP-39', rear_unit: 'beet_reloader', extensions: true, cover: 'awning_platform', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true })); await settle(page, 600);
    for (const [id, dlg] of [['#menu-privacy', '#privacy-modal'], ['#menu-credits', '#credits-modal'], ['#menu-shortcuts', '#shortcuts-modal']]) {
      await page.click('#menu-button'); await sleep(300); await page.click(id); await sleep(500);
      const txt = await page.evaluate((s) => { const d = document.querySelector(s); return d && d.open ? d.innerText.trim() : null; }, dlg);
      data[`${dlg}_p${pass}`] = txt; t.ok(!!txt && txt.length > 40, `${W} ${dlg} abre con texto`, txt && txt.slice(0, 80));
      await page.keyboard.press('Escape'); await sleep(300);
    }
    const priv = data[`#privacy-modal_p${pass}`] || '';
    t.note(`${W} Privacy menciona: navegador/user agent=${/browser|user.?agent|device/i.test(priv)}, idioma=${/language|locale/i.test(priv)}, IP=${/\bIP\b/i.test(priv)}, almacenamiento local=${/local|device|stored in (your|this) browser/i.test(priv)}`);
    // Summary: fila pegajosa del total
    await page.click('#summary-button'); await sleep(2500);
    const probe = () => page.evaluate(() => {
      const d = document.querySelector('#summary-modal'); const tot = d.querySelector('[data-key="total"]') || [...d.querySelectorAll('*')].find((e) => /Indicative total/i.test(e.textContent) && e.children.length <= 3);
      // contenedor que desplaza
      let sc = tot; while (sc && sc !== d) { const cs = getComputedStyle(sc); if (/auto|scroll/.test(cs.overflowY) && sc.scrollHeight > sc.clientHeight + 2) break; sc = sc.parentElement; }
      const sticky = []; let e = tot; while (e && e !== d) { const cs = getComputedStyle(e); if (cs.position === 'sticky') sticky.push({ tag: e.tagName + '.' + (e.className || '').toString().split(' ')[0], top: cs.top, bottom: cs.bottom, bg: cs.backgroundColor, r: (() => { const b = e.getBoundingClientRect(); return [Math.round(b.y), Math.round(b.bottom)]; })() }); e = e.parentElement; }
      const scR = sc ? sc.getBoundingClientRect() : null;
      return { scTag: sc ? sc.tagName + '.' + (sc.className || '').toString().split(' ')[0] : null, sh: sc?.scrollHeight, ch: sc?.clientHeight, st: sc?.scrollTop, scR: scR && [Math.round(scR.y), Math.round(scR.bottom)], sticky };
    });
    const p0 = await probe();
    // desplazar con la rueda a mitad
    const box = await page.locator('#summary-modal').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const peek = [];
    for (let i = 0; i < 12; i++) {
      await page.mouse.wheel(0, 90); await sleep(250);
      const r = await page.evaluate(() => {
        const d = document.querySelector('#summary-modal'); const st = [...d.querySelectorAll('*')].filter((e) => getComputedStyle(e).position === 'sticky' && e.getBoundingClientRect().height > 0);
        const out = [];
        for (const s of st) { const sr = s.getBoundingClientRect(); const sib = [...d.querySelectorAll('.price-lines li, .price-lines li *, dl *, p')].filter((e) => !s.contains(e) && !e.contains(s) && e.children.length === 0 && e.innerText && e.innerText.trim()); for (const e of sib) { const b = e.getBoundingClientRect(); if (b.height === 0) continue; const cx = b.x + Math.min(20, b.width / 2), cy = b.y + b.height / 2; if (cy < 0 || cy > innerHeight) continue; const top = document.elementFromPoint(cx, cy); const visible = top === e || e.contains(top); 
            if (visible && s.textContent.match(/total/i) && b.y >= sr.bottom - 2 && b.y < sr.bottom + 60) out.push({ sticky: (s.className || s.tagName).toString().slice(0, 30), sr: [Math.round(sr.y), Math.round(sr.bottom)], text: e.innerText.trim().slice(0, 50), y: Math.round(b.y), b: Math.round(b.bottom) }); } }
        return out;
      });
      if (r.length) { peek.push({ i, r: r.slice(0, 4) }); if (peek.length === 1 && pass === 1) await page.screenshot({ path: path.join(CAP, 'resumen-total-pegajoso.png') }); }
    }
    data[`sticky_p${pass}`] = { p0, peek: peek.slice(0, 4) };
    t.note(`${W} Summary: fila pegajosa`, { p0, peekN: peek.length, peek: peek.slice(0, 2) });
    t.ok(peek.length === 0, `${W} Summary: al desplazar, no queda texto del desglose asomando debajo de la fila fija del total`, peek.slice(0, 2));
    await page.keyboard.press('Escape');
  } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
  fs.writeFileSync(path.join(RES, '29-textos-datos.json'), JSON.stringify(data, null, 1));
  await ctx.close(); t.save();
}
await browser.close();
