// Matriz: modelo × 6 pasos × cada control, con clics reales y teclado. Uso: node matrix.js FS1200 F1200 ...
const L = require('./lib'); const fs = require('fs');
const models = process.argv.slice(2);
(async () => {
  const b = await L.launch(); const res = { cases: 0, fails: [], locks: {}, notes: [] };
  for (const m of models) {
    const { page, log, context } = await L.open(b, { url: L.BASE });
    const fail = (what, extra) => { res.fails.push({ model: m, what, ...extra }); console.log('FAIL', m, what, JSON.stringify(extra || {}).slice(0, 300)); };
    let shot = 0;
    async function check(label) {
      res.cases++;
      let st;
      for (let i = 0; i < 20; i++) {
        st = await page.evaluate(() => ({ sel: { ...window.__fibo.selection }, total: window.__fibo.total, shown: document.querySelector('#price-total')?.textContent, lines: [...document.querySelectorAll('#price-lines li[data-line]')].map((li) => [li.dataset.line, li.querySelector('.amt')?.textContent || '']), row: document.querySelector('.price-total-row .amt')?.textContent, sy: scrollY, sh: document.documentElement.scrollHeight, ih: innerHeight, sw: document.documentElement.scrollWidth, iw: innerWidth, txt: document.body.innerText, toast: document.querySelector('#toast')?.hidden ? '' : document.querySelector('#toast')?.textContent }));
        if (L.parseMoney(st.shown) === st.total) break; await page.waitForTimeout(100);
      }
      const o = L.oracle(st.sel);
      if (o.total !== st.total) fail('total != oráculo', { label, app: st.total, oracle: o.total, sel: st.sel });
      if (L.parseMoney(st.shown) !== st.total) fail('precio visible != total', { label, shown: st.shown, total: st.total });
      if (L.parseMoney(st.row) !== st.total) fail('total de Price details != total', { label, row: st.row, total: st.total });
      const dl = st.lines.filter((l) => l[0] !== 'included').map((l) => [l[0], L.parseMoney(l[1])]);
      const sum = dl.reduce((s, l) => s + l[1], 0);
      if (sum !== st.total) fail('suma de líneas != total', { label, sum, total: st.total, lines: st.lines });
      const om = Object.fromEntries(o.lines.map((l) => [l.id, l.amount])); const dm = Object.fromEntries(dl);
      if (JSON.stringify(Object.entries(om).sort()) !== JSON.stringify(Object.entries(dm).sort())) fail('líneas != oráculo', { label, dom: dm, oracle: om });
      const inv = L.invariants(st.sel); if (inv.length) fail('invariante', { label, inv });
      if (st.sy !== 0 || st.sh > st.ih) fail('salto/scroll de página', { label, sy: st.sy, sh: st.sh, ih: st.ih });
      if (st.sw > st.iw) fail('desborde horizontal', { label, sw: st.sw, iw: st.iw });
      const bt = st.txt.match(L.BAD_TEXT); if (bt) fail('texto sospechoso', { label, bt: bt[0], ctx: st.txt.slice(Math.max(0, bt.index - 60), bt.index + 60) });
      return st;
    }
    const sel = () => page.evaluate(() => ({ ...window.__fibo.selection }));
    async function collide(label) {
      await page.waitForTimeout(500);
      const c = await page.evaluate(() => { try { return window.__fibo.collisions(); } catch (e) { return 'ERR ' + e.message; } });
      if (c && (typeof c === 'string' || (Array.isArray(c) ? c.length : Object.keys(c).length))) fail('colisiones', { label, c: JSON.stringify(c).slice(0, 400) });
    }
    // paso 1: elegir modelo con clic real
    await page.click(`label[for="opt-model-${m}"]`); let st = await check('modelo'); if (st.sel.model !== m) fail('modelo no cambió', {});
    for (let step = 0; step < 6; step++) {
      if (step > 0) { await page.click('#step-next'); await page.waitForTimeout(350); }
      const title = await page.textContent('#step-title'); const counter = await page.evaluate(() => document.body.innerText.match(/\b(\d) \/ 6\b/)?.[1]);
      if (Number(counter) !== step + 1) fail('contador de paso', { step, counter });
      const rows = await page.evaluate(() => [...document.querySelectorAll('#options [id^="row-"]')].filter((r) => r.offsetParent !== null).map((r) => ({ id: r.id.slice(4), disabled: r.classList.contains('is-disabled'), note: r.querySelector('.opt-note:not([hidden])')?.textContent || '', lock: !!r.querySelector('.opt-note:not([hidden]) svg') })));
      for (const r of rows) {
        if (r.id === 'model') continue;
        const opt = L.CFG.options.find((o) => o.id === r.id); if (!opt) { res.notes.push(`${m}: fila sin opción ${r.id}`); continue; }
        const before = await sel(); const shouldAvail = L.avail(opt, before);
        Object.assign(r, await page.evaluate((id) => { const x = document.getElementById('row-' + id); return { disabled: x.classList.contains('is-disabled'), note: x.querySelector('.opt-note:not([hidden])')?.textContent || '', lock: !!x.querySelector('.opt-note:not([hidden]) svg') }; }, r.id));
        if (r.disabled) {
          res.locks[`${r.id}|${r.note}`] = (res.locks[`${r.id}|${r.note}`] || []).concat(m);
          if (!r.note || !r.lock) fail('deshabilitada sin candado/motivo', { id: r.id, note: r.note, lock: r.lock });
          if (shouldAvail && opt.type !== 'included' && !['minimix_kit', 'pivoting_conveyor'].includes(r.id)) fail('deshabilitada pero debería estar disponible', { id: r.id, note: r.note });
          // intento de clic forzado: no debe cambiar nada
          await page.locator(`#row-${r.id}`).click({ force: true, timeout: 2000 }).catch(() => {});
          const after = await sel(); if (JSON.stringify(after) !== JSON.stringify(before)) fail('clic en deshabilitada cambió estado', { id: r.id });
          continue;
        }
        if (!shouldAvail) fail('habilitada pero no debería', { id: r.id });
        if (opt.type === 'included') continue;
        if (opt.type === 'boolean') {
          await page.click(`#row-${r.id}`); st = await check(`${r.id} on`);
          if (st.sel[r.id] !== true) { fail('checkbox no se tildó', { id: r.id, toast: st.toast }); }
          await page.focus(`#opt-${r.id}`); await page.keyboard.press('Space'); st = await check(`${r.id} off teclado`);
          if (st.sel[r.id] !== false) fail('checkbox no se destildó con teclado', { id: r.id });
          if (['minimix_kit', 'pivoting_conveyor', 'generator', 'winter_package', 'hopper_extended_sides', 'big_bag_silo', 'telescopic_chute'].includes(r.id)) { await page.click(`#row-${r.id}`); await check(`${r.id} on (queda)`); if (r.id === 'minimix_kit' || r.id === 'pivoting_conveyor') { await collide(r.id); await page.click(`#row-${r.id}`); await check(`${r.id} off`); } }
        } else if (opt.type === 'select' || opt.type === 'color') {
          const vals = opt.type === 'color' ? opt.presets : opt.values;
          for (const v of [...vals, vals[0], vals[vals.length - 1]]) {
            const dis = await page.evaluate((id) => document.getElementById(id)?.disabled, `opt-${r.id}-${v}`);
            const cur = await sel();
            if (dis) { await page.click(`label[for="opt-${r.id}-${v}"]`, { force: true, timeout: 2000 }).catch(() => {}); const a = await sel(); if (String(a[r.id]) === String(v)) fail('valor deshabilitado seleccionable', { id: r.id, v }); res.locks[`${r.id}=${v}|off`] = (res.locks[`${r.id}=${v}|off`] || []).concat(m); continue; }
            await page.click(`label[for="opt-${r.id}-${v}"]`); st = await check(`${r.id}=${v}`);
            if (String(st.sel[r.id]) !== String(v)) fail('radio no seleccionó', { id: r.id, v, got: st.sel[r.id], toast: st.toast });
            if (st.toast) res.notes.push(`${m} ${r.id}=${v} (antes ${cur[r.id]}): aviso "${st.toast}"`);
          }
          // teclado: flecha derecha/izquierda dentro del grupo
          await page.focus(`input[name="${r.id}"]:checked`); await page.keyboard.press('ArrowLeft'); await check(`${r.id} flecha izq`); await page.keyboard.press('ArrowRight'); await check(`${r.id} flecha der`);
        } else if (opt.type === 'quantity') {
          let max = opt.max ?? Infinity; if (opt.max_rule) max = Math.min(max, L.hoppers(before));
          const inc = page.locator(`#row-${r.id} .qty-btn.inc`), dec = page.locator(`#row-${r.id} .qty-btn.dec`);
          if (!(await dec.isDisabled())) fail('− habilitado en 0', { id: r.id });
          let n = 0; while (!(await inc.isDisabled()) && n < 20) { await inc.click(); n++; st = await check(`${r.id}=${n}`); if (st.sel[r.id] !== n) fail('cantidad no sube', { id: r.id, n, got: st.sel[r.id] }); }
          if (n !== max) fail('máximo de cantidad', { id: r.id, n, max });
          const maxTxt = await page.textContent(`#row-${r.id} .qty-max`); if (!maxTxt.includes(String(max))) fail('texto de máximo', { id: r.id, maxTxt, max });
          await inc.click({ force: true, timeout: 1500 }).catch(() => {}); st = await check(`${r.id} > max`); if (st.sel[r.id] !== max) fail('pasa el máximo', { id: r.id });
          await dec.dblclick(); st = await check(`${r.id} dblclick −`); if (st.sel[r.id] !== max - 2 && max >= 2) fail('doble clic − ', { id: r.id, got: st.sel[r.id], max });
          await dec.focus(); for (let i = 0; i < 12; i++) { if (await dec.isDisabled()) break; await page.keyboard.press('Enter'); } st = await check(`${r.id}=0 teclado`); if (st.sel[r.id] !== 0) fail('no vuelve a 0', { id: r.id, got: st.sel[r.id] });
          await inc.click(); await check(`${r.id}=1 (queda)`);
        } else if (opt.type === 'range') {
          const inp = page.locator(`#opt-${r.id}`); const cap = L.maxDH(before);
          if (await inp.isDisabled()) { res.notes.push(`${m}: deslizador deshabilitado (minimix=${before.minimix_kit})`); continue; }
          await inp.focus(); await page.keyboard.press('End'); st = await check('range End'); if (Math.abs(st.sel[r.id] - cap) > 1e-9) fail('range End != tope', { got: st.sel[r.id], cap });
          await page.keyboard.press('Home'); st = await check('range Home'); if (st.sel[r.id] !== opt.min) fail('range Home', { got: st.sel[r.id] });
          for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight'); st = await check('range →×3'); if (Math.abs(st.sel[r.id] - (opt.min + 0.3)) > 1e-6) fail('range flechas', { got: st.sel[r.id] });
          const bb = await inp.boundingBox(); await page.mouse.click(bb.x + bb.width - 2, bb.y + bb.height / 2); st = await check('range clic extremo der'); if (st.sel[r.id] > cap + 1e-9) fail('range mouse pasa tope', { got: st.sel[r.id], cap });
          await page.mouse.click(bb.x + 2, bb.y + bb.height / 2); st = await check('range clic extremo izq'); if (st.sel[r.id] !== opt.min) fail('range mouse min', { got: st.sel[r.id] });
          const bub = await page.textContent(`#row-${r.id} .range-bubble`); if (!bub.includes(String(st.sel[r.id]))) fail('burbuja del deslizador', { bub, v: st.sel[r.id] });
        }
      }
      await collide(`fin paso ${step + 1}`);
      await page.screenshot({ path: `${L.SHOTS}/matriz-${m}-paso${step + 1}.png` });
    }
    // ida y vuelta: Previous ×5, clic en número de paso, teclado
    for (let i = 5; i > 0; i--) { await page.click('#step-prev'); await page.waitForTimeout(120); }
    if (!(await page.locator('#step-prev').isDisabled())) fail('Previous no deshabilitado en paso 1', {});
    for (const i of [3, 0, 5, 2, 4, 1]) { await page.locator('.step-btn').nth(i).click(); await page.waitForTimeout(200); const c = await page.evaluate(() => document.body.innerText.match(/\b(\d) \/ 6\b/)?.[1]); if (Number(c) !== i + 1) fail('clic en número de paso', { i, c }); await check(`paso ${i + 1} directo`); }
    await page.locator('.step-btn').nth(0).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    // enlace compartible: recargar la URL actual reproduce selección y total
    await page.waitForTimeout(400); const url = page.url(); const s1 = await page.evaluate(() => [JSON.stringify(window.__fibo.selection), window.__fibo.total]);
    const p2 = await context.newPage(); await p2.goto(url); await L.ready(p2); const s2 = await p2.evaluate(() => [JSON.stringify(window.__fibo.selection), window.__fibo.total]); await p2.close();
    if (s1[0] !== s2[0] || s1[1] !== s2[1]) fail('enlace no reproduce', { url, s1, s2 });
    res.notes.push(`${m}: URL final ${url} total ${s1[1]}`);
    const errs = log.console.filter((x) => !/Service Worker|GPU stall|GL Driver/.test(x));
    if (errs.length || log.pageerror.length || log.bad.length || log.failed.length) fail('consola/red', { errs, pe: log.pageerror, bad: log.bad, failed: log.failed });
    await context.close(); console.log('ok', m, res.cases);
  }
  fs.writeFileSync(`${L.OUT}/matrix-${models.join('_')}.json`, JSON.stringify(res, null, 1)); console.log('cases', res.cases, 'fails', res.fails.length);
  await b.close();
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
