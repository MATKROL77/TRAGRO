// Ronda 3 · Reproducciones limpias: calidad, giro automático y Save to compare durante la secuencia SIN tocar Escape; ficha del punto «rear unit» con beet_reloader en un modelo que lo admite.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally } from './r3-lib.mjs';
import { settle } from './r3-verify.mjs';
const t = new Tally('34-repro3'); const data = { cortes: {}, rear: {} };
const browser = await launch();
const g = (page, k) => page.evaluate((k) => { const v = window.__kz.action[k]; return typeof v === 'function' ? v() : v; }, k);
try {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1440, height: 900 } });
  await open(page, urlFor({ model: 'TZP-39' })); await settle(page, 500);
  const acts = [
    ['abrir el menú ··· (sin elegir nada)', async () => { await page.click('#more-btn'); await sleep(400); }, async () => { await page.click('#more-btn'); }],
    ['calidad High en el menú ···', async () => { await page.click('#more-btn'); await sleep(300); await page.click('#more-pop >> text=/^High$/'); }, async () => { if (!(await page.locator('#more-pop').isVisible())) await page.click('#more-btn'); await sleep(300); await page.click('#more-pop >> text=/^Low$/'); await sleep(300); if (await page.locator('#more-pop').isVisible()) await page.click('#more-btn'); await settle(page, 800); }],
    ['Rotate automatically', async () => { await page.click('#more-btn'); await sleep(300); await page.click('#more-pop >> text=/Rotate automatically/'); }, async () => { if (!(await page.locator('#more-pop').isVisible())) await page.click('#more-btn'); await sleep(300); await page.click('#more-pop >> text=/Rotate automatically/'); await sleep(300); if (await page.locator('#more-pop').isVisible()) await page.click('#more-btn'); }],
    ['Save to compare', async () => { await page.click('#save-compare-btn'); }, async () => {}],
    ['Escape con el menú ··· abierto', async () => { await page.click('#more-btn'); await sleep(400); await page.keyboard.press('Escape'); }, async () => {}],
  ];
  for (const [nm, act, undo] of acts) for (let rep = 0; rep < 2; rep++) {
    try {
      if ((await g(page, 'state')) === 'playing') { await page.evaluate(() => window.__kz.action.stop()); await sleep(400); }
      await page.evaluate(() => document.activeElement.blur()); await page.click('#action-btn'); for (let i = 0; i < 60; i++) { if ((await g(page, 'time')) >= 3) break; await sleep(200); }
      const s0 = { state: await g(page, 'state'), time: await g(page, 'time') };
      await act(); await sleep(1500);
      const s1 = { state: await g(page, 'state'), time: await g(page, 'time'), menu: await page.locator('#more-pop').isVisible(), toast: await page.evaluate(() => [...document.querySelectorAll('#toast .toast-item')].map((e) => e.innerText.trim().slice(0, 100))) };
      data.cortes[`${nm}#${rep}`] = { s0, s1 };
      t.ok(s0.state === 'playing', `Secuencia + ${nm} (${rep + 1}): estaba en marcha`, s0);
      t.ok(s1.state === 'playing' && s1.time > s0.time, `Secuencia + ${nm} (${rep + 1}): la secuencia sigue`, { s0, s1 });
      if (rep === 0) await page.screenshot({ path: path.join(CAP, `sec-limpio-${nm.replace(/[^a-z]/gi, '_').slice(0, 30)}.png`) });
      await page.evaluate(() => { if (window.__kz.action.state() === 'playing') window.__kz.action.stop(); }).catch(() => {}); await sleep(300); await undo(); await sleep(500);
    } catch (e) { t.ok(false, `Secuencia + ${nm} (${rep + 1}): excepción`, String(e).slice(0, 300)); await page.keyboard.press('Escape').catch(() => {}); }
  }
  await ctx.close();
} catch (e) { t.ok(false, 'cortes: el guion no pudo terminar', String(e).slice(0, 300)); }
try {
  for (const [model, unit, label, figs] of [['TZP-39', 'beet_reloader', 'Beet reloader', /4\.5 m|1\.5 m/], ['TZP-27', 'beet_reloader', 'Beet reloader', /4\.5 m|1\.5 m/], ['TZP-35', 'beet_clamp', 'Beet conveyor', /900 mm|3 m/]]) for (const rep of [1, 2]) {
    const { ctx, page } = await newPage(browser, { viewport: { width: 1440, height: 900 } });
    await open(page, urlFor({ model, rear_unit: unit })); await settle(page, 400);
    const sel = await page.evaluate(() => window.__kz.selection.rear_unit);
    await page.click('#hotspots-btn'); await sleep(500); await page.click('#cam-btn'); await sleep(300); await page.click('#cam-pop [data-camera="rear"]'); await sleep(2400); await page.keyboard.press('Escape').catch(() => {});
    const h = await page.evaluate(() => { const e = document.querySelector('.hotspot[data-hotspot="rear_unit"]'); const b = e.getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { op: getComputedStyle(e).opacity, hit: !!top && (e.contains(top) || top.contains(e)) }; });
    let card = null; if (h.hit) { await page.click('.hotspot[data-hotspot="rear_unit"]'); await sleep(600); card = await page.evaluate(() => { const c = document.querySelector('#hotspot-card'); return c && !c.hidden && c.getBoundingClientRect().width > 0 ? c.innerText.trim().replace(/\s+/g, ' ') : null; }); if (rep === 1) await page.screenshot({ path: path.join(CAP, `hotspot-rear-${model}-${unit}.png`) }); }
    data.rear[`${model}|${unit}|${rep}`] = { sel, h, card };
    t.ok(sel === unit, `${model} + ${unit} (${rep}): la app tiene puesta esa unidad`, sel);
    t.ok(h.hit, `${model} + ${unit} (${rep}): el punto «rear unit» se ve y se puede tocar desde la cámara Rear unit`, h);
    t.ok(!!card && card.includes(label), `${model} + ${unit} (${rep}): la ficha nombra «${label}»`, card);
    t.ok(!!card && figs.test(card), `${model} + ${unit} (${rep}): la ficha trae el dato publicado de esa unidad`, card);
    await ctx.close();
  }
} catch (e) { t.ok(false, 'rear: el guion no pudo terminar', String(e).slice(0, 300)); }
fs.writeFileSync(path.join(RES, '34-repro3-datos.json'), JSON.stringify(data, null, 1)); t.save(); await browser.close();
