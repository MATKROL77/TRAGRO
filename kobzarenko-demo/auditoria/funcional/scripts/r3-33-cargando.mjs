// Ronda 3 · Pantalla de carga: ¿la pista «Drag to rotate…» tapa el avance de la carga? Módulo 3D demorado 5 s con page.route. 2 pasadas por tamaño.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, BASE, CAP, RES, urlFor, sleep, Tally, devices } from './r3-lib.mjs';
const t = new Tally('33-cargando'); const data = {};
const browser = await launch();
for (const [name, opts, help] of [['1366x800', { viewport: { width: 1366, height: 800 } }, true], ['1440x900', { viewport: { width: 1440, height: 900 } }, true], ['1366x800-primera-visita', { viewport: { width: 1366, height: 800 } }, false], ['390x844', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent }, true]]) for (const pass of [1, 2]) {
  const { ctx, page } = await newPage(browser, { ...opts, serviceWorkers: 'block' }, { quality: 'low', seenHelp: help }); const W = `[${name} p${pass}]`;
  try {
    await page.route('**/assets/scene-entry-*', async (route) => { await sleep(6000); return route.continue(); });
    await page.goto(urlFor({ model: 'TZP-39' }), { waitUntil: 'domcontentloaded' }); await sleep(2500);
    const m = await page.evaluate(() => {
      const vis = (e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0'; };
      const R = (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), r: Math.round(b.right), b: Math.round(b.bottom) }; };
      const stage = document.querySelector('#stage'); const all = [...stage.querySelectorAll('*')].filter(vis);
      const loadTxt = all.filter((e) => e.children.length === 0 && /Loading|%/.test(e.innerText || '')).map((e) => ({ text: e.innerText.trim().slice(0, 40), cls: e.className.toString().slice(0, 30), id: e.id, ...R(e), covered: (() => { const b = e.getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return top && !(e.contains(top) || top.contains(e)) ? (top.id || top.className || top.tagName).toString().slice(0, 30) : null; })() }));
      const prog = all.filter((e) => e.tagName === 'PROGRESS' || e.getAttribute('role') === 'progressbar' || /progress|bar/i.test(e.className.toString())).map((e) => ({ cls: e.className.toString().slice(0, 30), id: e.id, now: e.getAttribute('aria-valuenow'), ...R(e), covered: (() => { const b = e.getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return top && !(e.contains(top) || top.contains(e)) ? (top.id || top.className || top.tagName).toString().slice(0, 30) : null; })() }));
      const pill = [...document.querySelectorAll('.help-pill, #help-pill')].filter(vis).map((e) => ({ text: e.innerText.trim(), ...R(e) }));
      const tb = [...document.querySelectorAll('.tb-btn')].filter(vis).map((e) => ({ nm: e.id || e.getAttribute('aria-label'), dis: e.disabled || e.getAttribute('aria-disabled') }));
      return { scene: document.documentElement.dataset.scene, loadTxt, prog, pill, tb };
    });
    data[`${name}-p${pass}`] = m; if (pass === 1) await page.screenshot({ path: path.join(CAP, `cargando-${name}.png`) });
    t.ok(m.scene !== 'ready', `${W} se alcanzó a ver la pantalla de carga`, m.scene);
    const cov = [...m.loadTxt, ...m.prog].filter((x) => x.covered);
    t.ok(cov.length === 0, `${W} el cartel de carga (texto, barra y porcentaje) no queda tapado por otro cartel`, { cov, pill: m.pill });
    t.ok(m.pill.length === 0, `${W} la pista «Drag to rotate…» no aparece mientras todavía no hay 3D para girar`, m.pill);
    // ¿los botones del visor hacen algo antes de que cargue?
    const pe = []; page.on('pageerror', (e) => pe.push(String(e).slice(0, 200)));
    await page.click('#action-btn', { timeout: 3000 }).catch(() => {}); await page.click('#cam-btn', { timeout: 3000 }).catch(() => {}); await sleep(400);
    const early = await page.evaluate(() => ({ camPop: (() => { const p = document.querySelector('#cam-pop'); return !!p && !p.hidden && p.getBoundingClientRect().width > 0; })(), toast: [...document.querySelectorAll('#toast .toast-item')].map((e) => e.innerText.trim().slice(0, 80)) }));
    await page.keyboard.press('Escape');
    const ok = await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 120000 }).then(() => true).catch(() => false);
    await sleep(1500); const st = await page.evaluate(() => { const s = window.__kz.action.state; return { act: typeof s === 'function' ? s() : s, total: window.__kz.total }; });
    data[`${name}-p${pass}`].early = { early, st, pe };
    t.ok(ok && pe.length === 0, `${W} tocar botones del visor durante la carga no rompe nada y la carga termina`, { ok, pe, early, st });
  } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
  await ctx.close();
}
fs.writeFileSync(path.join(RES, '33-cargando-datos.json'), JSON.stringify(data, null, 1)); t.save(); await browser.close();
