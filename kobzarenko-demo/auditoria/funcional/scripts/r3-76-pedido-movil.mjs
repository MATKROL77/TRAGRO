// Ronda 3 · Pedido en celular (sin enviar: el resguardo corta cualquier POST): «Show everything in this order» muestra la lista completa.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally, price, money, devices } from './r3-lib.mjs';
import { settle } from './r3-verify.mjs';
const t = new Tally('76-pedido-movil'); const data = {}; const browser = await launch();
const cfg = { model: 'TZP-27', rear_unit: 'beet_reloader', extensions: 1, cover: 'platform', tyres: '710_50_r26_5' }; const P = price({ ...cfg, extensions: true });
for (const [name, vp] of [['390x844', { width: 390, height: 844 }], ['320x568', { width: 320, height: 568 }], ['568x320', { width: 568, height: 320 }]]) for (const pass of [1, 2]) {
  const { ctx, page, log } = await newPage(browser, { viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent }); const W = `[${name} p${pass}]`;
  try {
    await open(page, urlFor(cfg)); await settle(page, 500);
    await page.evaluate(() => window.__kz.step(4)); await sleep(1200);
    const bp = page.locator('#bar-primary'); const bpText = await bp.innerText().catch(() => null); await bp.tap(); await sleep(900);
    const opened = await page.evaluate(() => document.querySelector('dialog.quote')?.open); t.ok(opened, `${W} el botón principal de la barra («${bpText}») abre el pedido en el paso 5`, bpText);
    const before = await page.evaluate(() => document.querySelector('dialog.quote .quote-review')?.innerText || '');
    const btn = page.locator('dialog.quote >> text=/Show everything in this order/i').first();
    t.ok(await btn.isVisible(), `${W} «Show everything in this order» está a la vista`); await btn.tap(); await sleep(600);
    const after = await page.evaluate(() => { const d = document.querySelector('dialog.quote'); const r = d.querySelector('.quote-review'); const b = [...d.querySelectorAll('button')].find((x) => /everything|hide|less/i.test(x.innerText)); return { text: r?.innerText || '', btn: b?.innerText.trim(), exp: b?.getAttribute('aria-expanded'), over: d.scrollWidth - d.clientWidth, docOver: document.documentElement.scrollWidth - innerWidth }; });
    data[`${name}-p${pass}`] = { before: before.slice(0, 200), after };
    if (pass === 1) await page.screenshot({ path: path.join(CAP, `pedido-movil-lista-${name}.png`) });
    for (const l of P.lines) t.ok(after.text.replace(/\s+/g, ' ').includes(money(l.amount)), `${W} lista del pedido: importe de «${l.id}» (${money(l.amount)})`, after.text.slice(0, 300));
    t.ok(after.text.includes(money(P.total)) && /Beet reloader/.test(after.text) && /710\/50 R26.5/.test(after.text), `${W} lista del pedido: total, unidad trasera y cubiertas`, after.text.slice(0, 300));
    t.ok(after.exp === 'true', `${W} el botón informa que la lista está desplegada (aria-expanded)`, after);
    t.ok(after.over <= 1 && after.docOver <= 1, `${W} el pedido no se desborda a lo ancho`, after);
    // el formulario sigue alcanzable: llegar al botón de envío con desplazamiento
    await page.locator('dialog.quote button[type=submit]').scrollIntoViewIfNeeded(); await sleep(300);
    const sub = await page.evaluate(() => { const b = document.querySelector('dialog.quote button[type=submit]').getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { inView: b.top >= 0 && b.bottom <= innerHeight, hit: !!top && !!top.closest('button[type=submit]') }; });
    t.ok(sub.inView && sub.hit, `${W} «Send order» se alcanza y se puede tocar`, sub);
    t.ok(log.guard.length === 0, `${W} no salió ningún pedido`, log.guard.length);
  } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
  await ctx.close();
}
fs.writeFileSync(path.join(RES, '76-pedido-movil-datos.json'), JSON.stringify(data, null, 1)); t.save(); await browser.close();
