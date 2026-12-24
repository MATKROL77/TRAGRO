// Ronda 4 · Atajos de una tecla con el foco en un campo: numérico (Productivity) y de texto (pedido). 2 pasadas.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally } from './r4-lib.mjs';
const t = new Tally('14-atajos-campos'); const out = {}; const browser = await launch();
const S = (page) => page.evaluate(() => { const a = window.__kz.action; const g = (o, k) => (typeof o[k] === 'function' ? o[k]() : o[k]); const dbg = window.__kz.debug(); return { hot: g(window.__kz, 'hotspotsOn'), hotBtn: document.querySelector('#hotspots-btn').getAttribute('aria-pressed'), dims: document.querySelector('[data-view="show_dimensions"]').getAttribute('aria-pressed'), tractor: document.querySelector('[data-view="show_vehicle"]').getAttribute('aria-pressed'), preset: window.__kz.frame().preset, act: g(a, 'state'), total: window.__kz.total, sel: JSON.stringify(window.__kz.selection), scene: document.querySelector('.seg-btn[aria-pressed="true"], .seg-btn.is-on, .seg-btn[aria-checked="true"]')?.innerText.trim(), focus: document.activeElement?.id || document.activeElement?.tagName, toast: [...document.querySelectorAll('#toast .toast-item')].map((e) => e.innerText.trim().slice(0, 60)) }; });
const diff = (a, b) => Object.keys(a).filter((k) => !['focus'].includes(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k]));
for (const rep of [1, 2]) {
  const { ctx, page, log } = await newPage(browser, { viewport: { width: 1440, height: 900 } });
  try {
    await open(page, urlFor({ model: 'TZP-35', rear_unit: 'manure_spreader', cover: 'guides' })); await sleep(1500);
    // sin foco: los atajos actúan (control)
    await page.evaluate(() => document.activeElement && document.activeElement.blur()); const c0 = await S(page); await page.keyboard.press('h'); await sleep(600); const c1 = await S(page); await page.keyboard.press('h'); await sleep(600);
    t.ok(diff(c0, c1).includes('hot'), `(${rep}) control: sin foco en ningún campo, H sí alterna los puntos`, diff(c0, c1));
    // campo numérico de Productivity
    await page.click('#tab-productivity'); await sleep(600);
    const info = await page.evaluate(() => [...document.querySelectorAll('#pane-productivity input')].map((e) => ({ id: e.id, type: e.type, im: e.getAttribute('inputmode'), v: e.value })));
    out['campos' + rep] = info;
    for (const id of ['prod-distance_km', 'prod-hours']) for (const key of ['h', 'd', 't', '3', 'a', 'r', 'k']) {
      await page.click('#' + id); await sleep(200); const v0 = await page.inputValue('#' + id); const s0 = await S(page);
      await page.keyboard.press(key); await sleep(900); const s1 = await S(page); const v1 = await page.inputValue('#' + id); const ch = diff(s0, s1);
      out[`${id}-${key}-${rep}`] = { ch, v0, v1, s0, s1 };
      t.ok(ch.length === 0, `(${rep}) tecla «${key}» escribiendo en ${id}: no dispara ningún atajo${ch.length ? ' — cambió: ' + ch.join(', ') : ''}`, { ch, antes: Object.fromEntries(ch.map((k) => [k, s0[k]])), despues: Object.fromEntries(ch.map((k) => [k, s1[k]])), v0, v1 });
      if (ch.length && rep === 1) await page.screenshot({ path: path.join(CAP, `atajo-en-campo-${id}-${key}.png`) });
      // deshacer lo que haya cambiado, sin foco en el campo
      if (ch.length) { await page.evaluate(() => document.activeElement && document.activeElement.blur()); if (ch.includes('act')) { await page.keyboard.press('Escape'); await sleep(600); } else if (!ch.includes('sel') && !ch.includes('total') && !ch.includes('preset')) { await page.keyboard.press(key); await sleep(700); } else if (ch.includes('preset')) { await page.keyboard.press('1'); await sleep(900); } }
      await page.fill('#' + id, v0); await sleep(200);
    }
    // campo de texto del pedido
    await page.click('#tab-configure'); await sleep(400); await page.click('#quote-button'); await sleep(900);
    for (const id of ['q-name', 'q-message', 'q-email']) for (const key of ['h', 'd', 't', '3', 'a', 'r']) {
      await page.click('#' + id); const s0 = await S(page); await page.keyboard.press(key); await sleep(700); const s1 = await S(page); const ch = diff(s0, s1); const v1 = await page.inputValue('#' + id);
      t.ok(ch.length === 0 && v1.endsWith(key), `(${rep}) tecla «${key}» escribiendo en ${id}: se escribe y no dispara ningún atajo${ch.length ? ' — cambió: ' + ch.join(', ') : ''}`, { ch, v1 });
    }
    t.ok(log.guard.length === 0, `(${rep}) no salió ningún pedido`, log.guard.length);
    await page.keyboard.press('Escape'); await sleep(500);
  } catch (e) { t.ok(false, `(${rep}) excepción`, String(e).slice(0, 400)); }
  await ctx.close();
}
fs.writeFileSync(path.join(RES, '14-atajos-campos-datos.json'), JSON.stringify(out, null, 1)); t.save(); await browser.close();
