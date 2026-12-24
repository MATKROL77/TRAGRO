// Ronda 5 · Cotas y encuadre al cortar la secuencia: Dimensions prendido antes o durante. Cinta recargadora y sinfín, 2 pasadas.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally } from './r5-lib.mjs';
const t = new Tally('11-cotas-encuadre'); const out = {}; const browser = await launch();
const A = (page, k) => page.evaluate((k) => { const v = window.__kz.action[k]; return typeof v === 'function' ? v() : v; }, k);
const pose = (page) => page.evaluate(() => window.__kz.pose().map((x) => Math.round(x * 100) / 100));
const dist = (a, b) => Math.round(Math.hypot(...a.map((x, i) => x - b[i])) * 100) / 100;
const labels = (page) => page.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); return { stage: Math.round(st.right), ls: [...document.querySelectorAll('.dim-label')].filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).opacity !== '0').map((e) => { const b = e.getBoundingClientRect(); return [e.innerText.trim(), Math.round(b.left), Math.round(b.top), Math.round(b.right)]; }) }; });
const same = (a, b) => a.ls.length === b.ls.length && a.ls.every((l, i) => l[0] === b.ls[i][0] && Math.abs(l[1] - b.ls[i][1]) <= 3 && Math.abs(l[2] - b.ls[i][2]) <= 3);
const waitTime = async (page, s) => { for (let i = 0; i < 120; i++) { if ((await A(page, 'time')) >= s) break; await sleep(200); } };
for (const u of ['beet_reloader', 'reloading_auger']) for (const rep of [1, 2]) {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1440, height: 900 } }); const W = `[${u} p${rep}]`; const r = {};
  try {
    await open(page, urlFor({ model: 'TZP-39', rear_unit: u })); await sleep(1500); r.p0 = await pose(page);
    await page.click('[data-view="show_dimensions"]'); await sleep(2000); r.pDims = await pose(page); r.base = await labels(page);
    r.reencuadra = dist(r.pDims, r.p0); t.ok(true, `${W} en reposo, prender Dimensions ${r.reencuadra > 0.3 ? 'abre el encuadre' : 'no mueve la cámara'} (distancia ${r.reencuadra})`, r.reencuadra);
    // A) Dimensions prendido ANTES de arrancar: cortar vuelve al mismo encuadre y mismas etiquetas
    await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.click('#action-btn'); await waitTime(page, 3); await page.keyboard.press('Escape'); await sleep(3500);
    r.A = { s: await A(page, 'state'), p: await pose(page), l: await labels(page) };
    t.ok(r.A.s === 'idle' && dist(r.A.p, r.pDims) < 0.3 && same(r.A.l, r.base), `${W} con Dimensions prendido antes de arrancar, al cortar vuelve el mismo encuadre y las cotas quedan donde estaban`, { p: r.A.p, pDims: r.pDims, l: r.A.l.ls, base: r.base.ls });
    // B) Dimensions prendido DURANTE: apagar, arrancar, prender, cortar
    await page.click('[data-view="show_dimensions"]'); await sleep(1500); r.pOff = await pose(page);
    await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.click('#action-btn'); await waitTime(page, 3); await page.keyboard.press('d'); await sleep(2000); const still = await A(page, 'state'); await page.keyboard.press('Escape'); await sleep(3500);
    r.B = { still, s: await A(page, 'state'), p: await pose(page), l: await labels(page) }; await page.screenshot({ path: path.join(CAP, `cotas-encuadre-${u}-durante-tras-cortar-p${rep}.png`) });
    const edge = r.B.l.ls.filter((l) => l[3] >= r.B.l.stage - 4).map((l) => l[0]);
    t.ok(still === 'playing' && r.B.s === 'idle', `${W} prender Dimensions durante la secuencia no la corta y Escape sí`, { still, s: r.B.s });
    t.ok(dist(r.B.p, r.pDims) < 0.3 && same(r.B.l, r.base), `${W} con Dimensions prendido durante la secuencia, al cortar el encuadre y las cotas quedan como en reposo con cotas${edge.length ? ' — etiquetas contra el borde derecho: ' + edge.join(', ') : ''}`, { p: r.B.p, pDims: r.pDims, pOff: r.pOff, dAlInicio: dist(r.B.p, r.pOff), l: r.B.l.ls, base: r.base.ls, edge });
    // C) apagar y prender de nuevo acomoda
    await page.click('[data-view="show_dimensions"]'); await sleep(1200); await page.click('[data-view="show_dimensions"]'); await sleep(2200); r.C = { p: await pose(page), l: await labels(page) };
    t.ok(dist(r.C.p, r.pDims) < 0.3 && same(r.C.l, r.base), `${W} apagar y volver a prender Dimensions deja todo como en reposo con cotas`, { p: r.C.p, pDims: r.pDims });
  } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
  out[`${u}|${rep}`] = r; await ctx.close();
}
fs.writeFileSync(path.join(RES, '11-cotas-encuadre-datos.json'), JSON.stringify(out, null, 1)); t.save(); await browser.close();
