// Ronda 6 · F-402: prender/apagar Dimensions dentro de la etapa 2 con sinfín (lecturas con fase), toma de llegada con cotas prendidas durante, Top con la secuencia terminada.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally } from './r6-lib.mjs';
const t = new Tally('11-f402-etapa2'); const out = {}; const browser = await launch();
const R = (page) => page.evaluate(() => { const a = window.__kz.action; const g = (k) => (typeof a[k] === 'function' ? a[k]() : a[k]); const st = document.querySelector('#stage').getBoundingClientRect(); const ls = [...document.querySelectorAll('.dim-label')].filter((e) => { const c = getComputedStyle(e); return e.getBoundingClientRect().width > 0 && c.opacity !== '0' && c.display !== 'none' && c.visibility !== 'hidden'; }).map((e) => { const b = e.getBoundingClientRect(); return [e.innerText.trim(), Math.round(b.left - st.left), Math.round(st.right - b.right), Math.round(b.top - st.top), Math.round(st.bottom - b.bottom)]; }); return { s: g('state'), ph: g('phase'), t: Math.round(g('time') * 10) / 10, z: Math.round(window.__kz.pose()[2] * 10) / 10, n: ls.length, margin: ls.length ? Math.min(...ls.map((l) => Math.min(l[1], l[2], l[3], l[4]))) : null, edge: ls.filter((l) => Math.min(l[1], l[2], l[3], l[4]) < 8).map((l) => l[0]), pr: document.querySelector('[data-view="show_dimensions"]').getAttribute('aria-pressed'), cam: [...document.querySelectorAll('#cam-pop [data-camera]')].filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.dataset.camera).join() }; });
const BTN = '[data-view="show_dimensions"]';
for (const how of ['botón', 'tecla D']) for (const rep of [1, 2]) {
  const { ctx, page, log } = await newPage(browser, { viewport: { width: 1440, height: 900 } }); const W = `[${how} p${rep}]`; const r = {};
  const tog = async () => { if (how === 'botón') await page.click(BTN); else await page.keyboard.press('d'); await sleep(450); };
  try {
    await open(page, urlFor({ model: 'TZP-39', rear_unit: 'reloading_auger' })); await sleep(1500); const z0 = (await R(page)).z;
    await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.click('#action-btn');
    for (let i = 0; i < 150; i++) { const x = await R(page); if (x.t >= 3 || x.s !== 'playing') break; await sleep(200); }
    await tog(); r.on1 = await R(page);
    t.ok(r.on1.s === 'playing' && r.on1.pr === 'true' && r.on1.n === 0 && Math.sign(r.on1.z) === Math.sign(z0), `${W} prender Dimensions a los 3 s: sigue en marcha, botón marcado, ninguna etiqueta (cámara del costado del camión)`, r.on1);
    for (let i = 0; i < 300; i++) { const x = await R(page); if (x.ph === 'stage2' || x.s !== 'playing') break; await sleep(120); }
    r.a = await R(page); await tog(); r.b = await R(page); await tog(); r.c = await R(page);
    const inStage2 = [r.a, r.b, r.c].every((x) => x.ph === 'stage2');
    t.ok(inStage2, `${W} las tres lecturas cayeron dentro de la etapa 2 (t=${r.a.t}, ${r.b.t}, ${r.c.t} s)`, [r.a, r.b, r.c]);
    t.ok(r.a.s === 'playing' && r.a.n === 0 && r.a.pr === 'true', `${W} etapa 2: ninguna etiqueta de cota`, r.a);
    t.ok(r.b.s === 'playing' && r.b.pr === 'false' && r.b.n === 0, `${W} etapa 2: apagar Dimensions no corta`, r.b);
    t.ok(r.c.s === 'playing' && r.c.pr === 'true' && r.c.n === 0, `${W} etapa 2: volver a prender no corta y sigue sin etiquetas`, r.c);
    await page.screenshot({ path: path.join(CAP, `f402b-etapa2-${how === 'botón' ? 'boton' : 'tecla'}-p${rep}.png`) });
    // seguir la fase de llegada: cuándo aparecen las etiquetas respecto del cambio de costado
    const rows = []; for (let i = 0; i < 400; i++) { const x = await R(page); rows.push([x.t, x.ph, x.z, x.n]); if (x.s !== 'playing') break; await sleep(150); }
    const firstLab = rows.find((x) => x[3] > 0); const bad = rows.filter((x) => x[3] > 0 && Math.sign(x[2]) === Math.sign(z0)); r.firstLab = firstLab; r.bad = bad.slice(0, 5);
    t.ok(!!firstLab && bad.length === 0, `${W} las etiquetas aparecen solo con la cámara del costado libre (primera a los ${firstLab?.[0]} s, fase ${firstLab?.[1]}, z=${firstLab?.[2]})`, { firstLab, bad: bad.slice(0, 5) });
    await sleep(1500); r.fin = await R(page); await page.screenshot({ path: path.join(CAP, `f402b-llegada-${how === 'botón' ? 'boton' : 'tecla'}-p${rep}.png`) });
    t.ok(r.fin.s === 'done' && r.fin.n === 6 && Math.sign(r.fin.z) === -Math.sign(z0), `${W} toma de llegada: 6 cotas a la vista del costado libre`, r.fin);
    t.ok(r.fin.margin >= 8, `${W} toma de llegada con Dimensions prendido durante la secuencia: ninguna etiqueta pegada al borde (margen mínimo ${r.fin.margin} px${r.fin.edge.length ? ', ' + r.fin.edge.join(', ') : ''})`, r.fin);
    await page.click('#cam-btn'); await sleep(400); await page.click('#cam-pop [data-camera="top"]'); await sleep(2500); if (await page.locator('#cam-pop').isVisible()) await page.click('#cam-btn'); await sleep(400);
    r.top = await R(page); await page.screenshot({ path: path.join(CAP, `f402b-top-terminada-${how === 'botón' ? 'boton' : 'tecla'}-p${rep}.png`) });
    t.ok(r.top.s === 'done' && r.top.n === 0 && r.top.cam === 'top', `${W} Top con la secuencia terminada: ninguna etiqueta`, r.top);
    await page.keyboard.press('Escape'); await sleep(3500); r.cut = await R(page);
    t.ok(r.cut.s === 'idle' && r.cut.n === 6 && r.cut.margin >= 8, `${W} Escape corta y vuelven las 6 cotas (cámara ${r.cut.cam}, margen mínimo ${r.cut.margin} px)`, r.cut);
    const e = log.pageerror.length + log.console.filter((c) => c.type === 'error').length; t.ok(e === 0, `${W} consola sin errores`, e);
  } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
  out[`${how}|${rep}`] = r; await ctx.close(); fs.writeFileSync(path.join(RES, '11-f402-etapa2-datos.json'), JSON.stringify(out, null, 1));
}
t.save(); await browser.close();
