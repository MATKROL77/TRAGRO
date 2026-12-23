// Comparador: «Load this configuration» con la configuración actual sin guardar (aviso con 3 salidas), y «Remove». 2 pasadas.
import path from 'node:path';
import { launch, newPage, open, BASE, CAP, price, parseMoney, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('46-comparador-carga');
const browser = await launch();
const DEF = { model: 'TZP-39', rear_unit: 'tailgate', shaft_set: false, extensions: false, cover: 'none', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false };
const cfgA = { ...DEF }; const cfgB = { ...DEF, model: 'TZP-27', rear_unit: 'manure_spreader', extensions: true }; const cfgC = { ...DEF, model: 'TZP-46', rear_unit: 'beet_clamp' };
const PA = price(cfgA).total, PB = price(cfgB).total, PC = price(cfgC).total;
for (const pass of [1, 2]) {
  const W = `[pasada ${pass}]`;
  const { ctx, page, log } = await newPage(browser);
  const state = () => page.evaluate(() => { const d = document.querySelector('#compare'); const num = (s) => (s ? Number((s.match(/[\d,]+/) || ['0'])[0].replace(/,/g, '')) : null); return { open: !!d?.open, kz: window.__kz.total, model: window.__kz.selection.model, heads: d ? [...d.querySelectorAll('thead th[data-col]')].map((th) => ({ col: th.dataset.col, total: num(th.querySelector('.cmpx-total')?.textContent) })) : [], prompt: d ? [...d.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0 && /then load|without saving|^Cancel$/i.test(b.textContent.trim())).map((b) => b.textContent.trim()) : [], promptText: d ? ([...d.querySelectorAll('p, div')].find((e) => e.children.length === 0 && /not saved/i.test(e.textContent))?.textContent.trim() || null) : null, n: window.__kz.compareCount, toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), focus: document.activeElement.id || document.activeElement.textContent.trim().slice(0, 40), stored: localStorage.getItem('kobzarenko-tzp:compare:v1') }; });
  const openCmp = async () => { if (!(await page.evaluate(() => document.querySelector('#compare')?.open))) { await page.click('#compare-fab'); await sleep(900); } };
  const btn = (re) => page.locator('#compare button', { hasText: re }).first();
  const setup = async () => {
    await page.goto('about:blank'); await open(page, BASE);
    await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:compare:v1'); localStorage.removeItem('kobzarenko-tzp:last-config'); });
    await open(page, BASE);
    await page.evaluate((c) => window.__kz.set(c), cfgA); await settle(page, 400);
    await page.click('#save-compare-btn'); await sleep(900);
    await page.evaluate((c) => window.__kz.set(c), cfgB); await settle(page, 400);
    await page.click('#save-compare-btn'); await sleep(900);
    await page.keyboard.press('Escape'); await sleep(300);
    await page.evaluate((c) => window.__kz.set(c), cfgC); await settle(page, 500);
    await openCmp();
  };
  try {
    // 1. Cancel
    await setup();
    let s = await state();
    t.ok(s.heads.map((h) => h.total).join() === [PC, PA, PB].join(), `${W} punto de partida: Current ${PC}, A ${PA}, B ${PB}`, s.heads);
    await page.locator('#compare [data-load="B"]').click(); await sleep(900);
    s = await state();
    t.ok(s.prompt.length === 3, `${W} cargar B con la actual sin guardar: pregunta antes de pisarla (3 salidas)`, { prompt: s.prompt, text: s.promptText, focus: s.focus });
    t.ok(/then load/i.test(s.focus), `${W} el foco entra al aviso (primer botón)`, s.focus);
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'cmp-carga-aviso.png') });
    await btn(/^Cancel$/).click(); await sleep(700);
    s = await state();
    t.ok(s.kz === PC && s.prompt.length === 0 && s.heads.map((h) => h.total).join() === [PC, PA, PB].join(), `${W} Cancel: no cambia nada y el aviso se cierra`, s);
    // 2. Escape con el aviso abierto
    await page.locator('#compare [data-load="B"]').click(); await sleep(900);
    await page.keyboard.press('Escape'); await sleep(700);
    s = await state();
    t.note(`${W} Escape con el aviso abierto`, { dialogoAbierto: s.open, avisoAbierto: s.prompt.length > 0, kz: s.kz });
    t.ok(s.kz === PC, `${W} Escape con el aviso abierto no carga nada`, s.kz);
    // 3. Load without saving
    await openCmp();
    if (!(await state()).prompt.length) { await page.locator('#compare [data-load="B"]').click(); await sleep(900); }
    await btn(/without saving/i).click(); await sleep(1500); await settle(page, 600);
    s = await state();
    t.ok(s.kz === PB && s.model === 'TZP-27', `${W} «Load without saving»: queda la configuración B (total ${PB})`, { kz: s.kz, model: s.model });
    const price1 = await page.evaluate(async () => { for (let i = 0; i < 60; i++) { const n = Number((document.querySelector('#price-total').textContent.match(/[\d,]+/) || ['0'])[0].replace(/,/g, '')); if (n === window.__kz.total) return n; await new Promise((r) => setTimeout(r, 100)); } return document.querySelector('#price-total').textContent; });
    t.ok(price1 === PB, `${W} el precio en pantalla es el de B`, price1);
    t.note(`${W} tras «Load without saving»`, { dialogoAbierto: s.open, toast: s.toast, focus: s.focus });
    await openCmp(); s = await state();
    t.ok(s.heads.map((h) => h.total).join() === [PB, PA, PB].join(), `${W} A y B siguen guardadas; Current = B`, s.heads);
    // 4. cargar A ahora que la actual (= B) ya está guardada: sin aviso
    await page.locator('#compare [data-load="A"]').click(); await sleep(1500); await settle(page, 500);
    s = await state();
    t.ok(s.kz === PA && s.model === 'TZP-39' && s.prompt.length === 0, `${W} con la actual ya guardada, «Load this configuration» (A) carga directo, sin aviso`, { kz: s.kz, model: s.model, prompt: s.prompt });
    // 5. «Save current as A, then load» con A y B ocupadas
    await setup();
    await page.locator('#compare [data-load="B"]').click(); await sleep(900);
    s = await state();
    const firstBtn = s.prompt[0];
    await btn(/then load/i).click(); await sleep(1500); await settle(page, 600);
    await openCmp(); s = await state();
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'cmp-carga-guardar-y-cargar.png') });
    t.note(`${W} «${firstBtn}» con A (${PA}) y B (${PB}) ocupadas y actual ${PC}`, { heads: s.heads, kz: s.kz, toast: s.toast, prompt: s.prompt });
    t.ok(s.kz === PB, `${W} tras «${firstBtn}» queda cargada B`, s.kz);
    const aNow = s.heads.find((h) => h.col === 'A')?.total;
    t.ok(aNow === PC, `${W} la configuración que estaba sin guardar quedó en A (${PC})`, aNow);
    t.ok(aNow === PA || s.prompt.length > 0, `${W} la configuración A que el cliente había guardado (${PA}) no se pierde sin avisar: el botón «${firstBtn}» la reemplaza`, { antes: PA, ahora: aNow, texto: 'Your current configuration is not saved. Save it before loading Configuration B?' });
    // 6. Remove B
    await setup();
    await page.locator('#compare [data-remove="B"]').scrollIntoViewIfNeeded(); await page.locator('#compare [data-remove="B"]').click(); await sleep(900);
    s = await state();
    const bNow = s.heads.find((h) => h.col === 'B');
    t.ok(!bNow?.total && !/"B":\{/.test(s.stored || '') || s.n === 1, `${W} «Remove» (B) la quita (queda el casillero vacío)`, { heads: s.heads, n: s.n });
    const undo = await page.locator('#compare button, #toast button', { hasText: /undo|restore/i }).count();
    t.note(`${W} «Remove»: pide confirmación / ofrece deshacer`, { confirmacion: false, deshacer: undo, toast: s.toast, focus: s.focus });
    t.ok(s.focus && s.focus !== 'BODY' && s.focus !== '', `${W} tras «Remove», el foco queda en un control del comparador (no se pierde)`, s.focus);
    await page.keyboard.press('Escape'); await sleep(300);
    await page.goto('about:blank'); await open(page, BASE); await openCmp(); s = await state();
    t.ok(s.heads.find((h) => h.col === 'A')?.total === PA && !s.heads.find((h) => h.col === 'B')?.total, `${W} tras recargar: A sigue, B sigue quitada`, s.heads);
    const errs = log.console.filter((x) => x.type === 'error');
    t.ok(errs.length === 0 && log.pageerror.length === 0, `${W} consola sin errores`, { errs: errs.slice(0, 3), pe: log.pageerror.slice(0, 3) });
  } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `cmp-carga-EXC-${pass}.png`) }).catch(() => {}); }
  await ctx.close(); t.save();
}
await browser.close();
t.save();
