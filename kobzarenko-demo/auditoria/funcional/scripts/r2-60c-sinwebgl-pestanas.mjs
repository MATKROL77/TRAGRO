// Robustez C: sin WebGL (--disable-3d-apis) y 8 pestañas a la vez. Uso: node 60c-sinwebgl-pestanas.mjs [nogl|tabs|all]
import fs from 'node:fs';
import path from 'node:path';
import { chromium, launch, newPage, open, BASE, urlFor, CAP, RES, MODELS, price, parseMoney, sleep, Tally } from './r2-lib.mjs';
import { badText } from './r2-verify.mjs';
const part = process.argv[2] || 'all';
const t = new Tally('60c-sinwebgl-pestanas' + (part === 'all' ? '' : '-' + part));

if (part === 'all' || part === 'nogl') {
  const W = '[sin WebGL]';
  const browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu'] });
  for (const [vp, ctxOpts] of [['escritorio', {}], ['celular 390×844', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
    const { ctx, page, log } = await newPage(browser, ctxOpts, { quality: null, seenHelp: true });
    const WW = `${W} ${vp}`;
    try {
      await page.goto(BASE, { waitUntil: 'domcontentloaded' });
      const gl = await page.evaluate(() => { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); });
      t.ok(gl === false, `${WW}: el navegador de prueba realmente no tiene WebGL`, gl);
      await page.waitForFunction(() => !!document.querySelector('#price-total')?.textContent.trim(), null, { timeout: 60000 });
      await sleep(6000);
      const s = await page.evaluate(() => { const gp = document.querySelector('.gpu-panel'); const ph = document.querySelector('#placeholder'); const vis = (e) => !!e && !e.hidden && e.getBoundingClientRect().height > 0; const r = gp?.getBoundingClientRect(); return { scene: document.documentElement.dataset.scene, panel: vis(gp) ? gp.innerText.trim() : null, panelRole: gp?.getAttribute('role'), panelBox: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null, placeholder: vis(ph) && !ph.classList.contains('is-hidden') ? ph.innerText.trim() : null, poster: (() => { const p = document.querySelector('.gpu-poster, .gpu-panel img, #viewer img'); return p ? { vis: vis(p), src: (p.getAttribute('src') || '').slice(0, 60), alt: p.getAttribute('alt'), natural: p.naturalWidth } : null; })(), kz: !!window.__kz, price: document.querySelector('#price-total').textContent.trim(), tools: [...document.querySelectorAll('#view-tools button, .tb button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => ({ n: (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 20), dis: b.disabled || b.getAttribute('aria-disabled') === 'true' })), over: document.documentElement.scrollWidth - innerWidth, vw: innerWidth }; });
      s.panel = s.panel || (s.placeholder && !/loading/i.test(s.placeholder) ? s.placeholder : null);
      s.panelRole = await page.evaluate(() => { const ph = document.querySelector('#placeholder'); return (ph && (ph.getAttribute('role') || ph.querySelector('[role]')?.getAttribute('role') || (ph.closest('[aria-live]') ? 'live' : null))) || document.querySelector('.gpu-panel')?.getAttribute('role'); });
      t.note(`${WW}: estado`, s);
      await page.screenshot({ path: path.join(CAP, `rob-sin-webgl-${vp.split(' ')[0]}.png`) });
      t.ok(!!s.panel, `${WW}: el visor muestra un cartel que explica que no hay 3D`, s.panel);
      t.ok(['alert', 'status', 'live'].includes(s.panelRole), `${WW}: el cartel se anuncia a lectores de pantalla (role alert/status o región viva)`, s.panelRole);
      t.ok(!s.placeholder || !/loading/i.test(s.placeholder), `${WW}: no queda «Loading 3D view…» para siempre`, s.placeholder);
      t.ok(s.panel && /webgl|3d|browser|graphics|hardware/i.test(s.panel), `${WW}: el mensaje dice qué pasa en palabras de cliente`, s.panel);
      t.ok(s.panel && !/undefined|null|Error:|TypeError|stack/i.test(s.panel), `${WW}: el mensaje no muestra errores técnicos crudos`, s.panel);
      t.ok(s.over <= 0 && (!s.panelBox || (s.panelBox[0] >= 0 && s.panelBox[2] <= s.vw + 1)), `${WW}: sin desborde; el cartel entra en pantalla`, { over: s.over, box: s.panelBox });
      t.ok(parseMoney(s.price) === 55500, `${WW}: el precio de serie se muestra igual (55.500)`, s.price);
      const live = s.tools.filter((b) => !b.dis);
      t.note(`${WW}: botones del visor que quedan activos sin 3D`, live.map((b) => b.n));
      // configurar igual con clics reales
      const tap = async (sel) => { const l = page.locator(sel); await l.scrollIntoViewIfNeeded(); await l.click(); await sleep(500); };
      await tap('label[for=opt-model-TZP-27-3]');
      await tap('.step-btn[data-step=rear_unit]'); await tap('label[for=opt-rear_unit-manure_spreader_discs]');
      await tap('.step-btn[data-step=body]'); await tap('label[for=opt-extensions]'); await tap('label[for=opt-cover-guides]');
      await tap('.step-btn[data-step=running_gear]'); await tap('label[for=opt-tyres-650_55_r26_5]'); await tap('label[for=opt-steering_axle]');
      await sleep(600);
      const mid = await page.evaluate(() => document.querySelector('#price-total').textContent.trim());
      await sleep(2500);
      const P = price({ model: 'TZP-27-3', rear_unit: 'manure_spreader_discs', extensions: true, cover: 'guides', tyres: '650_55_r26_5', steering_axle: true });
      const d = await page.evaluate(() => ({ price: document.querySelector('#price-total').textContent.trim(), bar: document.querySelector('#bar-total').textContent.trim(), lines: [...document.querySelectorAll('#price-lines .amt')].map((e) => e.textContent.trim()), q: location.search, toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), text: document.body.innerText }));
      t.ok(parseMoney(d.price) === P.total && parseMoney(d.bar) === P.total, `${WW}: configurar con clics funciona y el precio = oráculo (${P.total})`, d);
      t.note(`${WW}: precio leído 1,1 s después del último clic / 3,6 s después`, { a1s: mid, a3s: d.price });
      t.ok(d.lines.reduce((a, x) => a + parseMoney(x), 0) === P.total, `${WW}: el desglose suma`, d.lines);
      t.ok(/model=TZP-27-3/.test(d.q) && /rear_unit=manure_spreader_discs/.test(d.q) && /shaft_set=1/.test(d.q), `${WW}: la dirección refleja la configuración (link compartible)`, d.q);
      t.ok(badText(d.text).length === 0, `${WW}: sin textos rotos`, badText(d.text));
      await tap('.step-btn[data-step=finish]');
      const sum = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#summary dd[data-key]')].map((e) => [e.dataset.key, e.textContent.trim()])));
      t.ok(/TZP-27-3/.test(sum.model || '') && /Grazioli/.test(sum.rear_unit || ''), `${WW}: el resumen del paso 5 muestra la selección`, sum);
      // pedido interceptado
      let hits = 0; await page.route('**/api/quote', async (r) => { hits++; await r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"id":"TEST-NOGL"}' }); });
      await page.locator('#quote-button:visible, #bar-primary:visible').first().click(); await sleep(600);
      const qo = await page.evaluate(() => !!document.querySelector('dialog.quote')?.open);
      t.ok(qo, `${WW}: se puede abrir el pedido`, qo);
      if (qo) { await page.fill('#q-name', 'Audit Test'); await page.fill('#q-company', 'AUDIT TEST'); await page.fill('#q-email', 'audit@example.com'); await page.fill('#q-country', 'Argentina'); await page.locator('#q-consent').check(); await page.locator('dialog.quote button[type=submit]').click(); await sleep(1000); const st = await page.evaluate(() => document.querySelector('dialog.quote .quote-status').textContent.trim()); t.ok(hits === 1 && /thank you/i.test(st), `${WW}: el pedido (interceptado) se envía sin 3D`, { hits, st }); await page.keyboard.press('Escape'); }
      // comparador, compartir, datos técnicos, guardar imagen
      await page.locator('#share-button:visible').first().click().catch(() => {}); await sleep(500);
      const sh = await page.evaluate(() => ({ open: document.querySelector('#share-modal')?.open, val: document.querySelector('#share-url')?.value }));
      t.ok(sh.open && /TZP-27-3/.test(sh.val || ''), `${WW}: Share funciona`, sh); await page.keyboard.press('Escape'); await sleep(300);
      await page.locator('#save-compare-btn:visible').first().click().catch(() => {}); await sleep(900);
      const cmp = await page.evaluate(() => ({ toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), n: window.__kz ? (typeof window.__kz.compareCount === 'function' ? window.__kz.compareCount() : window.__kz.compareCount) : null, ls: localStorage.getItem('kobzarenko-tzp:compare:v1')?.length }));
      t.note(`${WW}: Save to compare sin 3D`, cmp);
      await page.keyboard.press('Escape'); await sleep(300);
      await page.locator('#compare-fab:visible').first().click().catch(() => {}); await sleep(700);
      const co = await page.evaluate(() => { const d = document.querySelector('#compare'); return { open: d?.open, thumbs: [...(d?.querySelectorAll('img') || [])].map((i) => ({ w: i.naturalWidth, src: (i.getAttribute('src') || '').slice(0, 30), vis: i.getBoundingClientRect().width > 0 })), text: d?.innerText.slice(0, 300) }; });
      t.ok(co.open, `${WW}: el comparador abre`, co);
      t.ok(co.thumbs.every((i) => !i.vis || i.w > 0), `${WW}: el comparador no muestra miniaturas rotas`, co.thumbs);
      await page.screenshot({ path: path.join(CAP, `rob-sin-webgl-${vp.split(' ')[0]}-comparador.png`) });
      await page.keyboard.press('Escape'); await sleep(300);
      await page.locator('#tab-technical').click(); await sleep(400);
      t.ok(await page.evaluate(() => document.querySelectorAll('#pane-technical tr[data-row]').length >= 15), `${WW}: Technical data funciona`);
      await page.locator('#tab-configure').click();
      const errs = log.console.filter((c) => c.type === 'error');
      t.ok(log.pageerror.length === 0, `${WW}: sin excepciones JS sin atrapar`, log.pageerror.slice(0, 4));
      t.ok(errs.length === 0, `${WW}: consola sin errores`, errs.slice(0, 4));
      t.note(`${WW}: advertencias de consola`, [...new Set(log.console.filter((c) => c.type === 'warning').map((c) => c.text.slice(0, 140)))].slice(0, 6));
      // recarga con link
      await page.goto(urlFor({ model: 'TZP-46', rear_unit: 'beet_clamp' }), { waitUntil: 'domcontentloaded' }); await sleep(3000);
      const r2 = await page.evaluate(() => document.querySelector('#price-total').textContent.trim());
      t.ok(parseMoney(r2) === 66000 + 16000, `${WW}: un link compartido abre con su precio aunque no haya 3D`, r2);
    } catch (e) { t.ok(false, `${WW}: EXCEPCIÓN`, String(e.stack || e).slice(0, 400)); await page.screenshot({ path: path.join(CAP, `rob-sin-webgl-${vp.split(' ')[0]}-EXC.png`) }).catch(() => {}); }
    await ctx.close(); t.save();
  }
  await browser.close();
}

if (part === 'all' || part === 'tabs') {
  const W = '[8 pestañas]';
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => { try { if (!localStorage.getItem('kobzarenko-tzp-quality')) localStorage.setItem('kobzarenko-tzp-quality', 'low'); localStorage.setItem('kobzarenko-tzp-help-seen', '1'); } catch {} });
  const pages = []; const errs = [];
  try {
    const t0 = Date.now();
    for (let i = 0; i < 8; i++) {
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errs.push(`pestaña ${i + 1}: ${String(e).slice(0, 200)}`));
      p.on('console', (m) => { if (m.type() === 'error') errs.push(`pestaña ${i + 1} consola: ${m.text().slice(0, 200)}`); });
      p.on('response', (r) => { if (r.status() >= 400) errs.push(`pestaña ${i + 1} red ${r.status()} ${r.url().slice(-60)}`); });
      await p.goto(urlFor({ model: MODELS[i % 7], ...(i === 7 ? { rear_unit: 'manure_spreader' } : {}) }), { waitUntil: 'domcontentloaded' });
      pages.push(p);
    }
    // esperar a todas (las pestañas en segundo plano pueden frenar el dibujo: traerlas al frente de a una)
    const ready = [];
    for (let i = 0; i < 8; i++) {
      const p = pages[i]; await p.bringToFront();
      const ok = await p.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout: 300000 }).then(() => true).catch(() => false);
      ready.push(ok);
      t.ok(ok, `${W} pestaña ${i + 1} (${MODELS[i % 7]}): el 3D queda listo`, await p.evaluate(() => document.documentElement.dataset.scene).catch(() => '?'));
    }
    t.note(`${W} tiempo hasta tener las 8 listas (s)`, Math.round((Date.now() - t0) / 1000));
    // cada pestaña mantiene su configuración y precio
    for (let i = 0; i < 8; i++) {
      const p = pages[i]; await p.bringToFront(); await sleep(600);
      const exp = price({ model: MODELS[i % 7], ...(i === 7 ? { rear_unit: 'manure_spreader' } : {}) });
      const d = await p.evaluate(() => ({ model: window.__kz.selection.model, total: window.__kz.total, price: document.querySelector('#price-total').textContent.trim(), gpu: window.__kz.debug().gpu, col: window.__kz.collisions(), panel: !document.querySelector('.gpu-panel')?.hidden, scene: document.documentElement.dataset.scene }));
      t.ok(d.model === exp.selection.model && d.total === exp.total && parseMoney(d.price) === exp.total, `${W} pestaña ${i + 1}: conserva su modelo y precio (${exp.total})`, d);
      t.ok(!d.panel && d.scene === 'ready' && !d.gpu.some((g) => /contextLost:true/.test(g)), `${W} pestaña ${i + 1}: no perdió el contexto gráfico por abrir las demás`, d.gpu);
      t.ok(d.col.length === 0, `${W} pestaña ${i + 1}: collisions() vacío`, d.col);
      const shot = await p.locator('#stage canvas').screenshot();
      const colors = await p.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = 100; c.height = 70; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 100, 70); const dd = x.getImageData(0, 0, 100, 70).data; const s = new Set(); for (let k = 0; k < dd.length; k += 4) s.add((dd[k] >> 4) + ',' + (dd[k + 1] >> 4) + ',' + (dd[k + 2] >> 4)); return s.size; }, shot.toString('base64'));
      t.ok(colors > 30, `${W} pestaña ${i + 1}: la imagen 3D no está vacía`, colors);
      if (i === 0 || i === 7) await p.screenshot({ path: path.join(CAP, `rob-8pestanas-${i + 1}.png`) });
    }
    // interacción en la 1 no altera la 2
    await pages[0].bringToFront(); await pages[0].click('.step-btn[data-step=rear_unit]'); await pages[0].click('label[for=opt-rear_unit-reloading_auger]'); await sleep(1500);
    const a = await pages[0].evaluate(() => window.__kz.total); const b = await pages[1].evaluate(() => ({ total: window.__kz.total, ru: window.__kz.selection.rear_unit }));
    t.ok(a === price({ model: MODELS[0], rear_unit: 'reloading_auger' }).total && b.total === price({ model: MODELS[1] }).total && b.ru === 'tailgate', `${W} cambiar una opción en la pestaña 1 no toca la pestaña 2`, { a, b });
    // comparador compartido entre pestañas
    await pages[0].click('#save-compare-btn'); await sleep(900);
    await pages[2].bringToFront(); await sleep(800);
    let c3 = await pages[2].evaluate(() => ({ n: typeof window.__kz.compareCount === 'function' ? window.__kz.compareCount() : window.__kz.compareCount, fab: document.querySelector('#compare-fab').textContent.trim() }));
    t.note(`${W} guardar A en la pestaña 1 → la pestaña 3 (ya abierta) ve`, c3);
    await pages[2].click('#save-compare-btn'); await sleep(900);
    const st = await pages[2].evaluate(() => { const o = JSON.parse(localStorage.getItem('kobzarenko-tzp:compare:v1') || '{}'); return { keys: Object.keys(o).filter((k) => o[k]), A: o.A?.query, B: o.B?.query, toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), dlg: document.querySelector('#compare')?.open }; });
    t.ok(st.keys.includes('A') && /reloading_auger/.test(st.A || ''), `${W} guardar desde la pestaña 3 no pisa la configuración A guardada en la pestaña 1`, st);
    t.note(`${W} tras guardar en pestañas 1 y 3`, st);
    await pages[2].keyboard.press('Escape');
    await pages[0].bringToFront(); await pages[0].keyboard.press('Escape'); await pages[0].click('#compare-fab'); await sleep(900);
    const c1 = await pages[0].evaluate(() => ({ cols: [...document.querySelectorAll('#compare thead th[data-col]')].map((th) => th.dataset.col), n: typeof window.__kz.compareCount === 'function' ? window.__kz.compareCount() : window.__kz.compareCount }));
    t.ok(c1.cols.includes('A') && c1.cols.includes('B'), `${W} la pestaña 1 ve lo que se guardó en la pestaña 3 al abrir el comparador`, c1);
    await pages[0].screenshot({ path: path.join(CAP, 'rob-8pestanas-comparador.png') });
    await pages[0].keyboard.press('Escape');
    t.ok(errs.length === 0, `${W} sin errores de consola, JS ni red en ninguna pestaña`, errs.slice(0, 8));
    // cerrar 7 y seguir usando la última
    for (let i = 0; i < 7; i++) await pages[i].close();
    await pages[7].bringToFront(); await pages[7].click('.step-btn[data-step=body]'); await pages[7].click('label[for=opt-extensions]'); await sleep(1500);
    const last = await pages[7].evaluate(() => ({ total: window.__kz.total, scene: document.documentElement.dataset.scene }));
    t.ok(last.total === price({ model: MODELS[0], rear_unit: 'manure_spreader', extensions: true }).total && last.scene === 'ready', `${W} tras cerrar 7 pestañas, la restante sigue funcionando`, last);
  } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e.stack || e).slice(0, 400)); }
  await browser.close();
}
t.save();
