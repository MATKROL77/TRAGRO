// Ronda 2 · Diálogo Summary con teclado (corrige r2-117: sin Space, que activaba «Close»). 2 tamaños × 2 pasadas.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('118-resumen-teclado2'); const data = {};
const browser = await launch();
for (const [vw, vh] of [[1366, 800], [1280, 720]]) for (const pass of [1, 2]) {
  const W = `[${vw}x${vh} p${pass}]`;
  const { ctx, page } = await newPage(browser, { viewport: { width: vw, height: vh } });
  try {
    await open(page, urlFor({ model: 'TZP-39', rear_unit: 'beet_reloader', extensions: true, cover: 'platform', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true })); await settle(page, 600);
    await page.focus('#summary-button'); await page.keyboard.press('Enter'); await sleep(2500);
    const st = () => page.evaluate(() => { const d = document.querySelector('#summary-modal'); const b = d.querySelector('.modal-body'); const a = document.activeElement; return { open: d.open, st: Math.round(b.scrollTop), sh: b.scrollHeight, ch: b.clientHeight, focus: (a.id || a.className || a.tagName).toString().slice(0, 40), isBody: a === b, tabindex: b.getAttribute('tabindex'), role: b.getAttribute('role'), label: b.getAttribute('aria-label') || b.getAttribute('aria-labelledby') }; });
    const s0 = await st();
    for (const k of ['PageDown', 'ArrowDown', 'ArrowDown', 'ArrowDown']) { await page.keyboard.press(k); await sleep(250); }
    const s1 = await st();
    let s2 = null, tabs = 0; const stops = [];
    for (let i = 0; i < 9; i++) { await page.keyboard.press('Tab'); await sleep(200); tabs++; const s = await st(); stops.push(s.focus); if (s.isBody) { for (const k of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'PageDown']) { await page.keyboard.press(k); await sleep(250); } s2 = await st(); break; } }
    data[`${vw}x${vh}_p${pass}`] = { s0, s1, s2, tabs, stops };
    if (pass === 1) await page.screenshot({ path: path.join(CAP, `resumen-teclado2-${vw}x${vh}.png`) });
    t.note(`${W} Summary con teclado`, { foco0: s0.focus, contenido: `${s0.sh}/${s0.ch}`, trasFlechasConFocoInicial: s1.st, tabsHastaElCuerpo: s2 ? tabs : null, trasFlechasConFocoEnCuerpo: s2 && s2.st, tabindex: s0.tabindex, stops });
    t.ok(s1.open && s1.st > 0, `${W} con el foco donde lo deja la app al abrir (${s0.focus}), AvPág y flechas desplazan el resumen`, { s0, s1 });
    t.ok(!!s2 && s2.st > 0, `${W} llevando el foco con Tab al cuerpo del diálogo, las flechas lo desplazan`, { s2, stops });
    t.ok(s0.tabindex !== null, `${W} el cuerpo desplazable del diálogo tiene tabindex propio (no depende del navegador)`, { tabindex: s0.tabindex, role: s0.role, label: s0.label });
  } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
  fs.writeFileSync(path.join(RES, '118-resumen-teclado2-datos.json'), JSON.stringify(data, null, 1));
  await ctx.close(); t.save();
}
await browser.close();
