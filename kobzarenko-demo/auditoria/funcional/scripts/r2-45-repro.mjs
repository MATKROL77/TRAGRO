// Reproducciones puntuales (2 veces cada una): comparador Load/Remove, Share con portapapeles que falla, dimensiones según cubiertas/extensiones.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, urlFor, CAP, RES, CFG, price, parseMoney, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('45-repro');
const browser = await launch();

// ---------- A. Comparador: Load y Remove (2 pasadas en contextos limpios)
for (const pass of [1, 2]) {
  const W = `[comparador pasada ${pass}]`;
  const { ctx, page, log } = await newPage(browser);
  try {
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page, BASE);
    await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:compare:v1'); localStorage.removeItem('kobzarenko-tzp:last-config'); });
    await open(page, BASE);
    const cfgA = { model: 'TZP-39', rear_unit: 'tailgate' }; const cfgB = { model: 'TZP-27', rear_unit: 'manure_spreader', extensions: true };
    await page.click('#save-compare-btn'); await sleep(900);
    await page.evaluate((c) => window.__kz.set({ model: 'TZP-39', rear_unit: 'tailgate', shaft_set: false, extensions: false, cover: 'none', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false, ...c }), cfgB); await settle(page, 500);
    await page.click('#save-compare-btn'); await sleep(900);
    await page.keyboard.press('Escape'); await sleep(300);
    const cfgC = { model: 'TZP-46', rear_unit: 'beet_clamp' };
    await page.evaluate((c) => window.__kz.set({ model: 'TZP-39', rear_unit: 'tailgate', shaft_set: false, extensions: false, cover: 'none', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false, ...c }), cfgC); await settle(page, 500);
    if (!(await page.evaluate(() => document.querySelector('#compare')?.open))) { await page.click('#compare-fab'); await sleep(900); }
    const cols = () => page.evaluate(() => { const d = document.querySelector('#compare'); return { open: d.open, heads: [...d.querySelectorAll('thead th[data-col]')].map((th) => ({ col: th.dataset.col, name: (th.querySelector('.cmpx-name, input, b')?.value || th.querySelector('.cmpx-name, b')?.textContent || '').trim(), total: th.querySelector('.cmpx-total')?.textContent.trim() })), buttons: [...d.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => ({ text: b.textContent.trim().slice(0, 30), data: Object.entries(b.dataset).map(([k, v]) => k + '=' + v).join(','), col: b.closest('[data-col]')?.dataset.col || null })), stored: Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem('kobzarenko-tzp:compare:v1') || '{}')).filter(([, v]) => v).map(([k, v]) => [k, v.query])) }; });
    let c = await cols();
    t.note(`${W} columnas y botones`, c);
    t.ok(c.heads.map((h) => h.col).join() === 'current,A,B', `${W} columnas Current, A, B`, c.heads);
    t.ok(parseMoney(c.heads[0].total) === price(cfgC).total && parseMoney(c.heads[1].total) === price(cfgA).total && parseMoney(c.heads[2].total) === price(cfgB).total, `${W} totales de las tres columnas = oráculo`, c.heads.map((h) => h.total));
    await page.screenshot({ path: path.join(CAP, `repro-cmp-${pass}-antes.png`) });
    // Load B con clic real
    const loadB = page.locator('#compare [data-load="B"]');
    t.ok((await loadB.count()) === 1, `${W} hay un botón para cargar B`, await loadB.count());
    await loadB.scrollIntoViewIfNeeded(); await loadB.click(); await sleep(1500); await settle(page, 400);
    let cur = await page.evaluate(() => ({ sel: { ...window.__kz.selection }, total: window.__kz.total, open: document.querySelector('#compare')?.open, price: document.querySelector('#price-total').textContent.trim(), toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), focus: document.activeElement.id || document.activeElement.textContent.trim().slice(0, 30), q: location.search }));
    t.ok(JSON.stringify(cur.sel) === JSON.stringify(price(cfgB).selection) && cur.total === price(cfgB).total && parseMoney(cur.price) === price(cfgB).total, `${W} «Load this configuration» (B) deja la configuración y el precio de B`, cur);
    t.note(`${W} tras Load B`, cur);
    await page.screenshot({ path: path.join(CAP, `repro-cmp-${pass}-load.png`) });
    if (!cur.open) { await page.click('#compare-fab'); await sleep(900); }
    c = await cols();
    t.ok(parseMoney(c.heads[0].total) === price(cfgB).total, `${W} tras cargar B, la columna Current muestra el total de B`, c.heads);
    // Load A
    await page.locator('#compare [data-load="A"]').click(); await sleep(1500); await settle(page, 400);
    cur = await page.evaluate(() => ({ sel: { ...window.__kz.selection }, total: window.__kz.total, open: document.querySelector('#compare')?.open }));
    t.ok(cur.total === price(cfgA).total && cur.sel.model === 'TZP-39', `${W} «Load this configuration» (A) deja la configuración de A`, cur);
    if (!cur.open) { await page.click('#compare-fab'); await sleep(900); }
    // Remove B
    const rmB = page.locator('#compare [data-remove="B"]');
    t.ok((await rmB.count()) === 1, `${W} hay un botón para quitar B`, await rmB.count());
    await rmB.scrollIntoViewIfNeeded(); await rmB.click(); await sleep(900);
    c = await cols();
    const dlgs = await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.id || d.className));
    t.ok(!c.heads.some((h) => h.col === 'B') && !c.stored.B, `${W} «Remove» (B) quita la columna y la borra del almacenamiento`, { heads: c.heads, stored: c.stored, dlgs });
    t.note(`${W} tras Remove B`, { heads: c.heads.map((h) => h.col), stored: c.stored, toast: await page.evaluate(() => (document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim())), confirm: c.buttons.filter((b) => /confirm|yes|cancel|undo/i.test(b.text)) });
    await page.screenshot({ path: path.join(CAP, `repro-cmp-${pass}-remove.png`) });
    // si pide confirmación, confirmar
    const conf = page.locator('#compare button', { hasText: /^(Remove|Yes|Confirm|Delete)/ }).first();
    if (c.heads.some((h) => h.col === 'B') && (await conf.count())) { await conf.click(); await sleep(700); c = await cols(); t.note(`${W} tras confirmar`, c.heads.map((h) => h.col)); }
    const errs = log.console.filter((x) => x.type === 'error');
    t.ok(errs.length === 0 && log.pageerror.length === 0, `${W} consola sin errores`, { errs: errs.slice(0, 3), pe: log.pageerror.slice(0, 3) });
  } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `repro-cmp-${pass}-EXC.png`) }).catch(() => {}); }
  await ctx.close(); t.save();
}

// ---------- B. Share / Copy con portapapeles que falla (2 pasadas)
for (const pass of [1, 2]) {
  const W = `[portapapeles pasada ${pass}]`;
  const { ctx, page } = await newPage(browser);
  try {
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await ctx.addInitScript(() => { try { const c = navigator.clipboard; window.__origWrite = c.writeText.bind(c); window.__calls = []; c.writeText = (x) => { window.__calls.push('writeText'); return Promise.reject(new DOMException('denied', 'NotAllowedError')); }; const oe = document.execCommand.bind(document); document.execCommand = (cmd, ...a) => { const r = oe(cmd, ...a); window.__calls.push('execCommand ' + cmd + ' → ' + r); return r; }; } catch (e) { window.__ovErr = String(e); } });
    await open(page, urlFor({ model: 'TZP-46', extensions: 1 }));
    const reset = () => page.evaluate(() => { window.__calls = []; return window.__origWrite('VACIO'); });
    const clip = () => page.evaluate(() => navigator.clipboard.readText());
    // 1. Share → Copy link
    await page.click('#share-button'); await sleep(600); await reset();
    await page.click('#share-copy'); await sleep(900);
    let s = await page.evaluate(() => ({ toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), btn: document.querySelector('#share-copy').textContent.trim(), val: document.querySelector('#share-url').value, selected: (() => { const i = document.querySelector('#share-url'); return document.activeElement === i && i.selectionStart === 0 && i.selectionEnd === i.value.length; })(), calls: window.__calls, live: document.querySelector('#live').textContent.trim() }));
    let cb = await clip();
    const saidCopied = /copied/i.test((s.toast || '') + s.btn);
    t.note(`${W} Share → Copy link con writeText rechazado`, { ...s, portapapeles: cb.slice(0, 80) });
    t.ok(!saidCopied || cb === s.val || s.calls.some((c) => /copy → true/.test(c)), `${W} Share: dice «copied» solo si el navegador confirmó el copiado (API o vía alternativa)`, { toast: s.toast, btn: s.btn, portapapeles: cb.slice(0, 60), calls: s.calls });
    await page.screenshot({ path: path.join(CAP, `repro-share-${pass}.png`) });
    await page.keyboard.press('Escape'); await sleep(300);
    // 2. Summary → Copy summary
    await page.click('#summary-button'); await sleep(600); await reset();
    await page.click('#summary-copy'); await sleep(900);
    s = await page.evaluate(() => ({ toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), calls: window.__calls }));
    cb = await clip();
    t.note(`${W} Summary → Copy summary con writeText rechazado`, { ...s, portapapeles: cb.slice(0, 60) });
    t.ok(!/copied/i.test(s.toast || '') || /ATLANT TZP-46/.test(cb) || s.calls.some((c) => /copy → true/.test(c)), `${W} Copy summary: dice «copied» solo si el navegador confirmó el copiado`, { toast: s.toast, portapapeles: cb.slice(0, 60), calls: s.calls });
    await page.keyboard.press('Escape'); await sleep(300);
    // 3. Comparador → Copy link
    await page.click('#save-compare-btn'); await sleep(900); if (!(await page.evaluate(() => document.querySelector('#compare')?.open))) { await page.click('#compare-fab'); await sleep(800); }
    await reset();
    await page.locator('#compare td[data-col="A"] .cmpx-links button, #compare [data-col="A"] button', { hasText: 'Copy link' }).first().click(); await sleep(900);
    s = await page.evaluate(() => ({ toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), calls: window.__calls }));
    cb = await clip();
    t.note(`${W} Comparador → Copy link con writeText rechazado`, { ...s, portapapeles: cb.slice(0, 80) });
    t.ok(!/copied/i.test(s.toast || '') || /model=TZP-46/.test(cb) || s.calls.some((c) => /copy → true/.test(c)), `${W} Comparador · Copy link: dice «copied» solo si el navegador confirmó el copiado`, { toast: s.toast, portapapeles: cb.slice(0, 60), calls: s.calls });
    await page.keyboard.press('Escape'); await sleep(300);
    // 4. sin ninguna vía de copiado: writeText rechazado y execCommand devuelve false
    await page.evaluate(() => { document.execCommand = (cmd) => { window.__calls.push('execCommand ' + cmd + ' → false (forzado)'); return false; }; });
    await page.click('#share-button'); await sleep(600); await reset();
    await page.click('#share-copy'); await sleep(900);
    s = await page.evaluate(() => ({ toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), btn: document.querySelector('#share-copy').textContent.trim(), selected: (() => { const i = document.querySelector('#share-url'); return document.activeElement === i && i.selectionStart === 0 && i.selectionEnd === i.value.length; })(), calls: window.__calls }));
    cb = await clip();
    t.note(`${W} Share → Copy link sin ninguna vía de copiado`, { ...s, portapapeles: cb.slice(0, 60) });
    t.ok(!/copied/i.test((s.toast || '') + s.btn), `${W} Share sin ninguna vía de copiado: no dice «copied»`, s);
    t.ok(s.selected || /select|press|ctrl|manually|could not|copy it/i.test(s.toast || ''), `${W} Share sin ninguna vía de copiado: deja el link seleccionado o explica cómo copiarlo a mano`, s);
    await page.screenshot({ path: path.join(CAP, `repro-share-sin-copiado-${pass}.png`) });
    await page.keyboard.press('Escape'); await sleep(300);
    await page.click('#summary-button'); await sleep(600); await reset();
    await page.click('#summary-copy'); await sleep(900);
    s = await page.evaluate(() => ({ toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), calls: window.__calls }));
    t.note(`${W} Copy summary sin ninguna vía de copiado`, s);
    t.ok(!/copied/i.test(s.toast || ''), `${W} Copy summary sin ninguna vía de copiado: no dice «copied»`, s);
    await page.keyboard.press('Escape');
  } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e.stack || e).slice(0, 500)); }
  await ctx.close(); t.save();
}

// ---------- C. Dimensiones: cotas 3D vs Summary vs Technical data vs comparador (2 pasadas por caso)
{
  const { ctx, page } = await newPage(browser);
  await open(page, BASE);
  const M = (id) => CFG.models.find((m) => m.id === id);
  const cases = [
    ['TZP-27 de serie', { model: 'TZP-27' }],
    ['TZP-27 + 710/50 R26.5', { model: 'TZP-27', tyres: '710_50_r26_5' }],
    ['TZP-27 + extensiones 380 mm', { model: 'TZP-27', extensions: true }],
    ['TZP-27 + 710/50 R26.5 + extensiones', { model: 'TZP-27', tyres: '710_50_r26_5', extensions: true }],
    ['TZP-22 + 850/40 R26.5', { model: 'TZP-22', tyres: '850_40_r26_5' }],
    ['TZP-39 + 650/55 R26.5 + extensiones', { model: 'TZP-39', tyres: '650_55_r26_5', extensions: true }],
  ];
  const out = [];
  for (const pass of [1, 2]) for (const [name, c] of cases) {
    const W = `[dimensiones pasada ${pass} · ${name}]`;
    try {
      await page.evaluate((c) => window.__kz.set({ model: 'TZP-39', rear_unit: 'tailgate', shaft_set: false, extensions: false, cover: 'none', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false, ...c }), c); await settle(page, 500);
      if ((await page.evaluate(() => document.querySelector('[data-view=show_dimensions]').getAttribute('aria-pressed'))) !== 'true') { await page.click('[data-view=show_dimensions]'); await sleep(1200); }
      await sleep(800);
      const d = await page.evaluate(() => ({ labels: [...document.querySelectorAll('.labels .dim-label')].map((e) => e.textContent.trim()), plan: window.__kz.plan().dims, summary: document.querySelector('#summary dd[data-key=dimensions], #summary dd[data-key=dims]')?.textContent.trim() || Object.fromEntries([...document.querySelectorAll('#summary dd[data-key]')].map((e) => [e.dataset.key, e.textContent.trim()])), tech: (() => { const r = document.querySelector('#pane-technical tr[data-row=dims]'); return r ? { value: r.querySelector('td')?.textContent.trim(), status: r.querySelector('.status')?.textContent.trim() } : null; })(), note: document.querySelector('.tech-note, #pane-technical .note, #pane-technical p')?.textContent.trim().slice(0, 200) }));
      const sm = typeof d.summary === 'string' ? d.summary : Object.entries(d.summary).find(([k, v]) => /×/.test(v))?.[1];
      const num = (s) => (String(s).match(/[\d.,]+/g) || []).map((x) => Number(x.replace(/,/g, '')));
      const labW = num(d.labels.find((l) => /^W /.test(l)))[0], labH = num(d.labels.find((l) => /^H /.test(l)))[0];
      const [sl, sw, sh] = num(sm); const [tl, tw, th] = num(d.tech?.value).map((x) => x / 1000);
      const m = M(c.model); const pubW = m.dimensions_mm?.width ?? null;
      out.push({ pass, name, cotas3D: d.labels, resumen: sm, technical: d.tech });
      if (pass === 1) t.note(`${W}`, { cotas3D: d.labels, resumen: sm, technical: d.tech });
      t.ok(Math.abs(labH - sh) <= 0.011, `${W} alto: cota 3D (${labH} m) = Summary (${sh} m)`, { cota: d.labels, resumen: sm });
      t.ok(Math.abs(labW - sw) <= 0.011 || (Math.abs(labW - sw) <= 0.051 && /2\.7\b/.test(String(sw))), `${W} ancho: cota 3D (${labW} m) = Summary (${sw} m)`, { cota: d.labels, resumen: sm });
      t.ok(Math.abs(labH - th) <= 0.011, `${W} alto: cota 3D (${labH} m) = Technical data (${th} m)`, { cota: d.labels, tech: d.tech });
      const estLab = d.labels.some((l) => /^H .*est/.test(l)); const estSum = /est/.test(sm || ''); const estTech = !/^Published$/i.test(d.tech?.status || '');
      t.ok(estLab === estSum, `${W} la marca «(est.)» coincide entre la cota 3D y el Summary`, { cota: estLab, resumen: estSum });
      t.ok(estLab === estTech, `${W} si el alto mostrado en 3D es estimado, Technical data no lo da como «Published»`, { cota3D: estLab ? 'estimado' : 'publicado', tech: d.tech });
      if (pass === 1) { await page.screenshot({ path: path.join(CAP, `repro-dims-${name.replace(/\W+/g, '_')}.png`) }); await page.click('#tab-technical'); await sleep(300); await page.locator('#pane-technical tr[data-row=dims]').scrollIntoViewIfNeeded().catch(() => {}); await page.screenshot({ path: path.join(CAP, `repro-dims-${name.replace(/\W+/g, '_')}-tech.png`) }); await page.click('#tab-configure'); }
    } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e.stack || e).slice(0, 400)); }
  }
  fs.writeFileSync(path.join(RES, '45-dims.json'), JSON.stringify(out, null, 1));
  await ctx.close();
}
await browser.close();
t.save();
