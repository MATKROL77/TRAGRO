// Compare, Summary, Price details, Copy summary, Share, Request a quote, modales. Uso: node flows.js [mobile]
const L = require('./lib'); const fs = require('fs'); const { devices } = require('playwright');
const mobile = process.argv[2] === 'mobile'; const tag = mobile ? 'movil' : 'desk';
const R = []; const rec = (id, ok, info) => { R.push({ id, ok, info }); console.log(ok ? 'OK  ' : 'FAIL', id, info === undefined ? '' : JSON.stringify(info).slice(0, 500)); };
const RICH = '?model=FP2200&inliner_config=10x8&hopper_cover=automated&vibrators=8&moisture_probes=5&additive_pumps=4&silo_size=57&generator=1&custom_color=ral_5010&winter_package=1&minimix_kit=1&conveyor_length=14';
(async () => {
  const b = await L.launch();
  const ctx = { permissions: ['clipboard-read', 'clipboard-write'], ...(mobile ? devices['iPhone 13'] : {}) };
  const { page, log, context } = await L.open(b, { url: L.BASE + RICH, ctx, viewport: mobile ? devices['iPhone 13'].viewport : { width: 1920, height: 1080 } });
  const T = async (id, fn) => { try { await fn(); } catch (e) { rec(id, false, 'EXC ' + String(e.message).split('\n')[0]); await page.screenshot({ path: `${L.SHOTS}/flujos-${tag}-EXC-${id.replace(/\W+/g, '_')}.png` }).catch(() => {}); await page.keyboard.press('Escape').catch(() => {}); await page.keyboard.press('Escape').catch(() => {}); } };
  const openDialogs = () => page.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.id || d.className));
  const fibo = () => page.evaluate(() => ({ sel: JSON.stringify(window.__fibo.selection), total: window.__fibo.total, n: window.__fibo.compareCount() }));
  const clickOpen = async (sel) => { if (mobile) { await page.evaluate((s) => document.querySelector(s).click(), sel); } else await page.click(sel); await page.waitForTimeout(350); };
  const vis = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && e.offsetParent !== null; }, sel);
  const rich = await fibo(); rec('carga config rica', L.oracle(JSON.parse(rich.sel)).total === rich.total, { total: rich.total });

  // ---- modales: foco, Escape, clic fuera, foco vuelve
  const openers = mobile ? [['.bar-price', 'price-details']] : [['#price-details-btn', 'price-details'], ['#summary-button', 'summary-modal'], ['#quote-button', 'quote'], ['#share-button', 'share-modal'], ['#compare-fab', 'compare']];
  for (const [btn, id] of openers) await T('modal ' + id, async () => {
    await page.focus(btn); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    const od = await openDialogs(); if (!od.includes(id)) return rec(`modal ${id} abre con Enter`, false, od);
    const inside = await page.evaluate(() => !!document.activeElement.closest('dialog[open]')); rec(`modal ${id}: foco entra`, inside, await page.evaluate(() => document.activeElement.tagName + '#' + document.activeElement.id));
    const fits = await page.evaluate(() => { const c = document.querySelector('dialog[open]').getBoundingClientRect(); return c.left >= -1 && c.top >= -1 && c.right <= innerWidth + 1 && c.bottom <= innerHeight + 1; }); rec(`modal ${id}: entra en pantalla`, fits);
    let trapped = true; for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); const where = await page.evaluate(() => { const a = document.activeElement; return a === document.body || a === document.documentElement || a.closest('dialog[open]') ? '' : a.tagName + '#' + a.id; }); if (where) { trapped = where; break; } } rec(`modal ${id}: foco atrapado (40 Tab)`, trapped === true, trapped);
    await page.screenshot({ path: `${L.SHOTS}/flujos-${tag}-modal-${id}.png` });
    await page.keyboard.press('Escape'); await page.waitForTimeout(350);
    rec(`modal ${id}: Escape cierra`, !(await openDialogs()).length); rec(`modal ${id}: foco vuelve al botón`, await page.evaluate((s) => document.activeElement === document.querySelector(s), btn), await page.evaluate(() => document.activeElement.tagName + '#' + document.activeElement.id + '.' + document.activeElement.className));
    await clickOpen(btn); await page.mouse.click(5, 5); await page.waitForTimeout(350); const still = (await openDialogs()).length; rec(`modal ${id}: clic fuera cierra`, !still, still ? 'sigue abierto' : ''); if (still) await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  });

  // ---- Price details y Summary: líneas y total
  await T('price details', async () => {
    await clickOpen(mobile ? '.bar-price' : '#price-details-btn');
    const d = await page.evaluate(() => ({ lines: [...document.querySelectorAll('#price-lines li[data-line]')].map((li) => [li.dataset.line, li.querySelector('span')?.textContent, li.querySelector('.amt')?.textContent, li.querySelector('.detail')?.textContent]), total: document.querySelector('#price-details .price-total-row .amt').textContent }));
    const o = L.oracle(JSON.parse(rich.sel)); const sum = d.lines.filter((l) => l[0] !== 'included').reduce((s, l) => s + L.parseMoney(l[2]), 0);
    rec('price details: suma líneas = total = oráculo', sum === rich.total && L.parseMoney(d.total) === rich.total && o.total === rich.total, { sum, total: d.total }); fs.writeFileSync(`${L.OUT}/price-details-${tag}.json`, JSON.stringify(d, null, 1));
    await page.screenshot({ path: `${L.SHOTS}/flujos-${tag}-price-details.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  });
  let summaryText = '';
  await T('summary', async () => {
    if (mobile) { await page.evaluate(() => document.querySelector('#summary-button').click()); } else await page.click('#summary-button'); await page.waitForTimeout(400);
    if (!(await openDialogs()).includes('summary-modal')) return rec('summary abre', false, await openDialogs());
    const d = await page.evaluate(() => ({ opts: [...document.querySelectorAll('#summary-modal li.option, #summary-modal li.base, #summary-modal li.inliner')].map((li) => li.querySelector('.amt').textContent), heads: [...document.querySelectorAll('#summary-modal li.grp-head')].map((li) => li.textContent), total: document.querySelector('#summary-modal .price-total-row .amt').textContent, txt: document.querySelector('#summary-modal').innerText }));
    const sum = d.opts.reduce((s, x) => s + L.parseMoney(x), 0); rec('summary: suma = total', sum === rich.total && L.parseMoney(d.total) === rich.total, { sum, total: d.total, heads: d.heads }); fs.writeFileSync(`${L.OUT}/summary-${tag}.txt`, d.txt);
    rec('summary: sin texto sospechoso', !L.BAD_TEXT.test(d.txt));
    await page.click('#summary-copy'); await page.waitForTimeout(400); summaryText = await page.evaluate(() => navigator.clipboard.readText()); fs.writeFileSync(`${L.OUT}/copy-summary-${tag}.txt`, summaryText);
    rec('copy summary: portapapeles con total', summaryText.includes('401') || summaryText.replace(/[^\d]/g, '').includes(String(rich.total)), { len: summaryText.length, toast: await page.textContent('#toast') }); rec('copy summary: sin texto sospechoso', !L.BAD_TEXT.test(summaryText), summaryText.match(L.BAD_TEXT)?.[0]);
    await page.screenshot({ path: `${L.SHOTS}/flujos-${tag}-summary.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  });
  // ---- Share
  await T('share', async () => {
    await clickOpen('#share-button'); const html = await page.evaluate(() => document.querySelector('#share-modal')?.innerText); fs.writeFileSync(`${L.OUT}/share-${tag}.txt`, String(html));
    const btns = await page.evaluate(() => [...document.querySelectorAll('#share-modal button, #share-modal a, #share-modal input')].map((e) => e.tagName + ':' + (e.getAttribute('aria-label') || e.innerText || e.value).slice(0, 60)));
    await page.evaluate(() => navigator.clipboard.writeText('x')); const copy = page.locator('#share-modal button', { hasText: /copy/i }).first(); if (await copy.count()) await copy.click(); await page.waitForTimeout(300);
    const clip = await page.evaluate(() => navigator.clipboard.readText()); rec('share: copia enlace', /^https:\/\/fibo-collect-demo/.test(clip), { clip, btns });
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    if (/^https/.test(clip)) { const p2 = await context.newPage(); await p2.goto(clip); await L.ready(p2); const s2 = await p2.evaluate(() => ({ sel: JSON.stringify(window.__fibo.selection), total: window.__fibo.total })); await p2.close(); rec('share: enlace reproduce selección y total', s2.sel === rich.sel && s2.total === rich.total, { total: s2.total }); }
  });

  // ---- Compare
  await T('compare', async () => {
    await page.evaluate(() => { try { localStorage.clear(); } catch {} }); await page.reload(); await L.ready(page);
    rec('compare: vacío al inicio', (await fibo()).n === 0);
    await clickOpen('#compare-fab'); const empty = await page.evaluate(() => document.querySelector('#compare').innerText); fs.writeFileSync(`${L.OUT}/compare-vacio-${tag}.txt`, empty); await page.screenshot({ path: `${L.SHOTS}/flujos-${tag}-compare-vacio.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    const save = async () => { await page.evaluate(() => document.querySelector('#save-compare-btn').click()); await page.waitForTimeout(350); return (await page.evaluate(() => (document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent) + ' | dlg:' + [...document.querySelectorAll('dialog[open]')].map((d) => d.id || d.className + ':' + d.innerText.slice(0, 200)).join(';'))); };
    const A = await fibo(); const t1 = await save(); rec('compare: guarda A', (await fibo()).n === 1, t1);
    await page.evaluate(() => window.__fibo.set({ model: 'F1800', vibrators: 2, silo_size: '57', custom_color: 'ral_3020' })); await page.waitForTimeout(300); const B = await fibo(); const t2 = await save(); rec('compare: guarda B', (await fibo()).n === 2, t2);
    const fab = await page.evaluate(() => document.querySelector('#compare-fab').innerText); rec('compare: contador en botón', /2/.test(fab), fab);
    await page.evaluate(() => window.__fibo.set({ model: 'FS1200', generator: true })); await page.waitForTimeout(300); const C = await fibo(); const t3 = await save(); rec('compare: 3er guardado pide reemplazo explícito', (await openDialogs()).length > 0 || /replace/i.test(t3), t3); await page.screenshot({ path: `${L.SHOTS}/flujos-${tag}-compare-reemplazo.png` });
    const dl = await openDialogs(); if (dl.length) { const txt = await page.evaluate(() => document.querySelector('dialog[open]').innerText); fs.writeFileSync(`${L.OUT}/compare-reemplazo-${tag}.txt`, txt); await page.keyboard.press('Escape'); await page.waitForTimeout(250); rec('compare: cancelar reemplazo no cambia', (await fibo()).n === 2); }
    await clickOpen('#compare-fab');
    const tbl = await page.evaluate(() => ({ heads: [...document.querySelectorAll('#compare thead th')].map((th) => th.innerText.replace(/\s+/g, ' ').trim()), rows: [...document.querySelectorAll('#compare tbody tr')].map((tr) => [...tr.children].map((c) => c.innerText.replace(/\s+/g, ' ').trim())), btns: [...document.querySelectorAll('#compare button')].filter((x) => x.offsetParent).map((x) => (x.getAttribute('aria-label') || x.innerText).trim()) }));
    fs.writeFileSync(`${L.OUT}/compare-tabla-${tag}.json`, JSON.stringify(tbl, null, 1)); await page.screenshot({ path: `${L.SHOTS}/flujos-${tag}-compare-3col.png` });
    rec('compare: 3 columnas', tbl.heads.length === 4, tbl.heads);
    const flat = JSON.stringify(tbl); const fmt = (n) => '€' + n.toLocaleString('en-US'); rec('compare: totales Current/A/B presentes', [C.total, A.total, B.total].every((t) => flat.includes(fmt(t))), [C.total, A.total, B.total].map(fmt));
    const dA = A.total - C.total, dB = B.total - C.total; rec('compare: Δ correctos', [dA, dB].every((d) => flat.includes(Math.abs(d).toLocaleString('en-US'))), { dA, dB, priceRows: tbl.rows.filter((r) => /€/.test(r.join(' '))).slice(0, 4) });
    rec('compare: sin texto sospechoso', !L.BAD_TEXT.test(await page.evaluate(() => document.querySelector('#compare').innerText)));
    const n0 = tbl.rows.length; await page.evaluate(() => document.querySelector('#cmpx-diff').click()); await page.waitForTimeout(250); const n1 = await page.evaluate(() => [...document.querySelectorAll('#compare tbody tr')].filter((tr) => tr.offsetParent !== null && !tr.hidden).length); rec('compare: Show differences only reduce filas', n1 < n0 && n1 > 0, { n0, n1 }); await page.evaluate(() => document.querySelector('#cmpx-diff').click());
    const sticky = await page.evaluate(() => { const sc = document.querySelector('#compare .cmp-scroll'); const mb = document.querySelector('#compare .modal-body'); const th = document.querySelector('#compare thead th[data-col="current"]'); const y0 = th.getBoundingClientRect().top; sc.scrollTop = 400; mb.scrollTop = 400; const y1 = th.getBoundingClientRect().top; const visible = y1 >= 0 && y1 < innerHeight; sc.scrollTop = 0; mb.scrollTop = 0; return { y0, y1, visible }; }); rec('compare: encabezado fijo al desplazar', sticky.visible, sticky);
    // Copy link de A
    const cl = page.locator('#compare button', { hasText: /copy link/i }).first(); if (await cl.count()) { await cl.click(); await page.waitForTimeout(300); const clip = await page.evaluate(() => navigator.clipboard.readText()); const p2 = await context.newPage(); await p2.goto(clip); await L.ready(p2); const s2 = await p2.evaluate(() => ({ sel: JSON.stringify(window.__fibo.selection), total: window.__fibo.total })); await p2.close(); rec('compare: Copy link de A abre A', s2.sel === A.sel && s2.total === A.total, { clip, total: s2.total, exp: A.total }); } else rec('compare: Copy link existe', false, tbl.btns);
    // Rename con HTML
    const rn = page.locator('#compare button', { hasText: /rename/i }).first(); if (await rn.count()) { page.once('dialog', (d) => d.accept('<img src=x onerror=window.__xss=1> 😀 ' + 'x'.repeat(300))); await rn.click(); await page.waitForTimeout(400); const inp = page.locator('#compare input[type=text]:visible, dialog[open] input[type=text]:visible').first(); if (await inp.count()) { await inp.fill('<img src=x onerror=window.__xss=1> 😀 ' + 'x'.repeat(300)); await page.keyboard.press('Enter'); await page.waitForTimeout(400); } const x = await page.evaluate(() => ({ xss: window.__xss, head: [...document.querySelectorAll('#compare thead th')].map((th) => th.innerText.slice(0, 80)), sw: document.documentElement.scrollWidth, iw: innerWidth })); rec('compare: Rename no inyecta HTML', !x.xss, x.head); await page.screenshot({ path: `${L.SHOTS}/flujos-${tag}-compare-rename.png` }); } else rec('compare: Rename existe', false, tbl.btns);
    // Load B
    const ld = page.getByRole('button', { name: 'Load this configuration' }).last(); if (await ld.count()) { await ld.click(); await page.waitForTimeout(500); const s = await fibo(); rec('compare: Load B carga B', s.sel === B.sel && s.total === B.total, { total: s.total, exp: B.total, open: await openDialogs() }); } else rec('compare: Load existe', false);
    if (!(await openDialogs()).includes('compare')) await clickOpen('#compare-fab');
    // persistencia
    await page.keyboard.press('Escape'); await page.reload(); await L.ready(page); rec('compare: persiste tras recargar', (await fibo()).n === 2, { n: (await fibo()).n });
    await clickOpen('#compare-fab'); const rm = page.locator('#compare button', { hasText: /remove/i }).first(); if (await rm.count()) { page.once('dialog', (d) => d.accept()); await rm.click(); await page.waitForTimeout(400); rec('compare: Remove quita una', (await fibo()).n === 1, { n: (await fibo()).n }); } else rec('compare: Remove existe', false);
    // Pre-built models
    await page.click('#cmpx-tab-models'); await page.waitForTimeout(400); const pm = await page.evaluate(() => ({ txt: document.querySelector('#cmpx-panel-models')?.innerText.slice(0, 1500), btns: [...document.querySelectorAll('#cmpx-panel-models button')].map((x) => (x.getAttribute('aria-label') || x.innerText).trim()) })); fs.writeFileSync(`${L.OUT}/compare-prebuilt-${tag}.txt`, pm.txt + '\n' + pm.btns.join('|')); await page.screenshot({ path: `${L.SHOTS}/flujos-${tag}-compare-prebuilt.png` });
    rec('compare: Pre-built sin texto sospechoso', !L.BAD_TEXT.test(pm.txt || ''), pm.btns.slice(0, 12));
    const n = await page.locator('#cmpx-panel-models button').count(); let okAll = true; const got = [];
    for (let i = 0; i < n; i++) { if (!(await openDialogs()).includes('compare')) { await clickOpen('#compare-fab'); await page.click('#cmpx-tab-models'); await page.waitForTimeout(250); } const bt = page.locator('#cmpx-panel-models button').nth(i); const name = (await bt.getAttribute('aria-label')) || ''; if (!/select this model/i.test(name) || (await bt.isDisabled())) continue; await bt.click(); await page.waitForTimeout(450); const s = await fibo(); const m = JSON.parse(s.sel).model; got.push(`${name}->${m}:${s.total}`); if (L.oracle(JSON.parse(s.sel)).total !== s.total) okAll = false; }
    rec('compare: elegir modelo pre-armado carga', okAll && new Set(got.map((g) => g.split('->')[1].split(':')[0])).size >= 8, got);
    await page.keyboard.press('Escape');
  });

  // ---- Quote (todo interceptado)
  await T('quote', async () => {
    await page.goto(L.BASE + RICH); await L.ready(page); let posts = []; let mode = 'ok';
    await page.route('**/api/quote', async (route) => { posts.push(route.request().postData()); if (mode === 'abort') return route.abort(); if (mode === 'slow') await new Promise((r) => setTimeout(r, 1500)); const st = { ok: 200, slow: 200, 429: 429, 500: 500 }[mode]; await route.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(st === 200 ? { ok: true, id: 'AUDIT-INTERCEPT' } : { ok: false, error: st === 429 ? 'rate_limited' : 'server_error' }) }); });
    const openQ = async () => { if (!(await openDialogs()).some((d) => /quote/.test(d))) { await page.evaluate(() => document.querySelector('#quote-button').click()); await page.waitForTimeout(350); } };
    const errs = () => page.evaluate(() => ({ e: [...document.querySelectorAll('dialog.quote .field-error')].filter((p) => !p.hidden).map((p) => p.id + ':' + p.textContent), inv: [...document.querySelectorAll('dialog.quote [aria-invalid="true"]')].map((i) => i.id), focus: document.activeElement.id, status: document.querySelector('dialog.quote .quote-status')?.textContent, open: !!document.querySelector('dialog.quote[open]'), txt: document.querySelector('dialog.quote')?.innerText.slice(0, 400) }));
    const submit = () => page.click('dialog.quote button[type=submit]');
    await openQ(); await submit(); await page.waitForTimeout(300); let e = await errs(); rec('quote: vacío → errores en cada obligatorio y foco en el primero', e.e.length >= 5 && e.focus === 'q-name' && posts.length === 0, e); await page.screenshot({ path: `${L.SHOTS}/flujos-${tag}-quote-vacio.png` });
    const fill = async (o) => { for (const [k, v] of Object.entries(o)) await page.fill('#q-' + k, v); };
    await fill({ name: 'Audit Test', company: 'AUDIT TEST', country: 'Argentina' });
    for (const bad of ['foo', 'foo@', '@bar.com', 'a b@c.com', 'foo@bar', 'foo@@bar.com']) { await page.fill('#q-email', bad); await page.check('#q-consent'); await submit(); await page.waitForTimeout(250); e = await errs(); rec(`quote: email inválido "${bad}" rechazado`, posts.length === 0 && e.e.some((x) => x.startsWith('q-email')), { e: e.e, posts: posts.length }); posts = []; if (!e.open) { await openQ(); await fill({ name: 'Audit Test', company: 'AUDIT TEST', country: 'Argentina' }); } }
    await page.fill('#q-email', 'audit@example.com'); await page.uncheck('#q-consent'); await submit(); await page.waitForTimeout(250); e = await errs(); rec('quote: sin consentimiento rechazado', posts.length === 0 && e.e.some((x) => x.startsWith('q-consent')), e.e);
    await page.check('#q-consent'); await fill({ name: '   ', company: '   ' }); await submit(); await page.waitForTimeout(250); e = await errs(); rec('quote: solo espacios rechazado', posts.length === 0 && e.e.length > 0, { e: e.e, posts: posts.length }); posts = [];
    if (!(await errs()).open) await openQ();
    const long = 'L'.repeat(6000); await fill({ name: '<script>alert(1)</script> 😀 ' + long, company: 'AUDIT TEST <b>x</b>', country: 'Ar', phone: '+54 (11) 😀 abc', message: '<img src=x onerror=window.__xss=2>' + long }); const lens = await page.evaluate(() => ['name', 'message', 'phone'].map((k) => document.querySelector('#q-' + k).value.length)); rec('quote: maxlength recorta textos largos', lens[0] <= 200 && lens[1] <= 2000 && lens[2] <= 40, lens);
    mode = 'slow'; await page.locator('dialog.quote button[type=submit]').dblclick(); await page.waitForTimeout(300); const during = await page.evaluate(() => ({ dis: document.querySelector('dialog.quote button[type=submit]')?.disabled, status: document.querySelector('dialog.quote .quote-status')?.textContent })); await page.waitForTimeout(2200);
    rec('quote: doble clic → un solo POST', posts.length === 1, { posts: posts.length, during }); e = await errs(); await page.screenshot({ path: `${L.SHOTS}/flujos-${tag}-quote-exito.png` }); rec('quote: pantalla de éxito', /thank|sent|received|success/i.test(e.txt + e.status), { status: e.status, txt: e.txt.slice(0, 200), xss: await page.evaluate(() => window.__xss) });
    if (posts[0]) { const body = JSON.parse(posts[0]); fs.writeFileSync(`${L.OUT}/quote-post-${tag}.json`, JSON.stringify(body, null, 1).slice(0, 6000)); const flat = JSON.stringify(body); rec('quote: POST lleva modelo y total correctos', flat.includes('FP2200') && flat.includes(String(rich.total)), Object.keys(body)); }
    for (const md of ['abort', '429', '500']) { posts = []; mode = md; await page.keyboard.press('Escape'); await page.waitForTimeout(200); await page.reload(); await L.ready(page); await openQ(); await fill({ name: 'Audit Test', company: 'AUDIT TEST', email: 'audit@example.com', country: 'Argentina', message: 'keep me' }); await page.check('#q-consent'); await submit(); await page.waitForTimeout(900); e = await errs(); const kept = await page.evaluate(() => document.querySelector('#q-message')?.value); rec(`quote: ${md} → mensaje de error, formulario abierto y datos conservados`, e.open && !!e.status && kept === 'keep me', { status: e.status, kept, posts: posts.length }); await page.screenshot({ path: `${L.SHOTS}/flujos-${tag}-quote-${md}.png` }); const dis = await page.evaluate(() => document.querySelector('dialog.quote button[type=submit]')?.disabled); rec(`quote: ${md} → se puede reintentar`, dis === false, { dis }); }
    await page.keyboard.press('Escape'); await page.unroute('**/api/quote');
  });
  const errsC = log.console.filter((x) => !/Service Worker|GPU stall|GL Driver|Failed to load resource.*(429|500)|net::ERR_FAILED/.test(x)); rec('consola/red sin errores', !errsC.length && !log.pageerror.length && !log.bad.filter((x) => !/api\/quote/.test(x)).length, { errsC: errsC.slice(0, 5), pe: log.pageerror.slice(0, 5), bad: log.bad.slice(0, 5) });
  fs.writeFileSync(`${L.OUT}/flows-${tag}.json`, JSON.stringify(R, null, 1)); console.log('TOTAL', R.length, 'FAIL', R.filter((r) => !r.ok).length);
  await b.close();
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
