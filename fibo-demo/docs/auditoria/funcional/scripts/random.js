// Prueba aleatoria: N selecciones por __fibo.set + W recorridos con clics reales. Uso: node random.js [N] [W] [seed]
const L = require('./lib'); const fs = require('fs');
const N = Number(process.argv[2] || 300), W = Number(process.argv[3] || 100), seed = Number(process.argv[4] || 20261207);
(async () => {
  const b = await L.launch(); const { page, log, context } = await L.open(b); const r = L.rng(seed); const fails = []; const _push = fails.push.bind(fails); fails.push = (x) => { console.log('FAIL', JSON.stringify(x).slice(0, 1500)); return _push(x); }; let links = 0;
  const p2 = await context.newPage();
  const verify = async (label) => {
    await page.waitForTimeout(60);
    let st; for (let i = 0; i < 25; i++) { st = await page.evaluate(() => ({ sel: { ...window.__fibo.selection }, total: window.__fibo.total, shown: document.querySelector('#price-total').textContent, lines: [...document.querySelectorAll('#price-lines li[data-line]:not([data-line=included]) .amt')].map((x) => x.textContent), txt: document.body.innerText, sy: scrollY, sw: document.documentElement.scrollWidth - innerWidth })); if (L.parseMoney(st.shown) === st.total) break; await page.waitForTimeout(80); }
    const o = L.oracle(st.sel), inv = L.invariants(st.sel), sum = st.lines.reduce((s, x) => s + L.parseMoney(x), 0);
    if (o.total !== st.total || sum !== st.total || L.parseMoney(st.shown) !== st.total || inv.length || st.sy || st.sw > 0 || L.BAD_TEXT.test(st.txt)) fails.push({ label, app: st.total, oracle: o.total, sum, shown: st.shown, inv, sy: st.sy, bad: st.txt.match(L.BAD_TEXT)?.[0], sel: st.sel });
    return st;
  };
  for (let i = 0; i < N; i++) {
    const s = L.randomSelection(r); await page.evaluate((s) => window.__fibo.set(s), s); const st = await verify('set#' + i);
    if (i % 10 === 0) { await page.waitForTimeout(450); const c = await page.evaluate(() => { try { return window.__fibo.collisions(); } catch (e) { return 'ERR ' + e.message; } }); if (c && (typeof c === 'string' || (Array.isArray(c) ? c.length : Object.keys(c).length))) fails.push({ label: 'colisión set#' + i, c: JSON.stringify(c).slice(0, 300), url: page.url() });
      const url = page.url(); await p2.goto(url); await p2.waitForFunction(() => !!window.__fibo); const s2 = await p2.evaluate(() => [JSON.stringify(window.__fibo.selection), window.__fibo.total]); links++; if (s2[0] !== JSON.stringify(st.sel) || s2[1] !== st.total) fails.push({ label: 'enlace set#' + i, url, got: s2[1], exp: st.total }); }
  }
  console.log('sets', N, 'links', links, 'fails', fails.length);
  // recorridos con clics reales: paso al azar, control habilitado al azar
  let clicks = 0;
  for (let w = 0; w < W; w++) {
    const step = Math.floor(r() * 6); await page.locator('.step-btn').nth(step).click(); await page.waitForTimeout(120);
    for (let k = 0; k < 6; k++) {
      const targets = await page.evaluate(() => [...document.querySelectorAll('#options label.opt-card, #options label.model-card, #options label.check-card, #options .qty-btn, #options .swatch, #options label[for^="opt-custom_color"]')].filter((e) => e.offsetParent !== null && !e.disabled && !e.classList.contains('is-disabled') && !e.classList.contains('is-off') && !e.classList.contains('is-included')).map((e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, top: r.top, bottom: r.bottom, id: e.getAttribute('for') || e.getAttribute('aria-label') }; }));
      if (!targets.length) break; const t = targets[Math.floor(r() * targets.length)];
      const loc = t.id && !/ /.test(t.id) ? page.locator(`#options label[for="${t.id}"]`) : page.getByRole('button', { name: t.id, exact: true });
      try { await loc.first().click({ timeout: 4000 }); clicks++; } catch (e) { fails.push({ label: `clic imposible w${w}`, id: t.id, err: String(e.message).split('\n')[0] }); continue; }
      await verify(`walk#${w}.${k} ${t.id}`);
    }
    if (w % 10 === 0) { await page.waitForTimeout(450); const c = await page.evaluate(() => { try { return window.__fibo.collisions(); } catch (e) { return 'ERR ' + e.message; } }); if (c && (typeof c === 'string' || (Array.isArray(c) ? c.length : Object.keys(c).length))) fails.push({ label: 'colisión walk#' + w, c: JSON.stringify(c).slice(0, 300), url: page.url() });
      await page.waitForTimeout(300); const url = page.url(); const st = await page.evaluate(() => [JSON.stringify(window.__fibo.selection), window.__fibo.total]); await p2.goto(url); await p2.waitForFunction(() => !!window.__fibo); const s2 = await p2.evaluate(() => [JSON.stringify(window.__fibo.selection), window.__fibo.total]); links++; if (s2[0] !== st[0] || s2[1] !== st[1]) fails.push({ label: 'enlace walk#' + w, url, got: s2[1], exp: st[1] }); }
  }
  const errs = log.console.filter((x) => !/Service Worker|GPU stall|GL Driver/.test(x));
  const out = { N, W, seed, clicks, links, fails, console: errs, pageerror: log.pageerror, bad: log.bad };
  fs.writeFileSync(`${L.OUT}/random-${N}-${W}.json`, JSON.stringify(out, null, 1)); console.log('walks', W, 'clicks', clicks, 'links', links, 'fails', fails.length, 'console', errs.length, 'pageerror', log.pageerror.length, 'bad', log.bad.length); console.log(JSON.stringify(fails.slice(0, 6)).slice(0, 1800));
  await b.close();
})().catch((e) => { console.error('CRASH', String(e).slice(0, 500)); process.exit(1); });
