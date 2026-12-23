// Ronda 2 · Diálogo Summary con teclado: ¿se puede desplazar el cuerpo del diálogo sin mouse? 2 pasadas × 2 tamaños.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('117-resumen-teclado'); const data = {};
const browser = await launch();
for (const [vw, vh] of [[1366, 800], [1280, 720]]) for (const pass of [1, 2]) {
  const W = `[${vw}x${vh} p${pass}]`;
  const { ctx, page } = await newPage(browser, { viewport: { width: vw, height: vh } });
  try {
    await open(page, urlFor({ model: 'TZP-39', rear_unit: 'beet_reloader', extensions: true, cover: 'platform', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true })); await settle(page, 600);
    await page.focus('#summary-button'); await page.keyboard.press('Enter'); await sleep(2500);
    const st = () => page.evaluate(() => { const b = document.querySelector('#summary-modal .modal-body'); const a = document.activeElement; return { st: Math.round(b.scrollTop), sh: b.scrollHeight, ch: b.clientHeight, focus: (a.id || a.className || a.tagName).toString().slice(0, 40), inBody: b.contains(a), tabindex: b.getAttribute('tabindex') }; });
    const s0 = await st(); const seq = [['inicio', s0]];
    for (const k of ['PageDown', 'ArrowDown', 'ArrowDown', 'Space', 'End']) { await page.keyboard.press(k); await sleep(350); seq.push([k, await st()]); }
    // recorrer con Tab todos los controles del diálogo y ver si alguna vez se desplaza
    let maxSt = Math.max(...seq.map((x) => x[1].st)); const stops = [];
    for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); await sleep(200); const s = await st(); stops.push(s.focus + (s.inBody ? '*' : '')); maxSt = Math.max(maxSt, s.st); for (const k of ['ArrowDown', 'PageDown']) { await page.keyboard.press(k); await sleep(150); const s2 = await st(); maxSt = Math.max(maxSt, s2.st); } }
    data[`${vw}x${vh}_p${pass}`] = { seq, stops, maxSt };
    if (pass === 1) await page.screenshot({ path: path.join(CAP, `resumen-teclado-${vw}x${vh}.png`) });
    if (s0.sh > s0.ch + 4) t.ok(maxSt > 0, `${W} Summary: el cuerpo del diálogo (${s0.sh} px de contenido en ${s0.ch} px) se puede desplazar con teclado`, { s0, maxSt, stops: stops.slice(0, 8) });
    else t.note(`${W} el contenido entra entero`, s0);
    // con rueda sí
    const box = await page.locator('#summary-modal .modal-body').boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.wheel(0, 400); await sleep(400);
    t.ok((await st()).st > 0 || s0.sh <= s0.ch + 4, `${W} con la rueda del mouse sí se desplaza`, await st());
  } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
  fs.writeFileSync(path.join(RES, '117-resumen-teclado-datos.json'), JSON.stringify(data, null, 1));
  await ctx.close(); t.save();
}

// ---- F-036 (zoom 400 % = 320×256), primera parada de Tab, nombres de grupos y del campo Message ----
for (const pass of [1, 2]) {
  const W = `[p${pass}]`;
  try {
    const { ctx, page } = await newPage(browser, { viewport: { width: 320, height: 256 } });
    await open(page, urlFor({ model: 'TZP-39' })); await settle(page, 600);
    const occ = () => page.evaluate(() => { const fx = [...document.querySelectorAll('body *')].filter((e) => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return (cs.position === 'fixed' || cs.position === 'sticky') && r.width > 100 && r.height > 8 && r.bottom > 0 && r.top < innerHeight && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05; }).map((e) => { const r = e.getBoundingClientRect(); return { el: (e.id || e.className || e.tagName).toString().slice(0, 24), pos: getComputedStyle(e).position, y: Math.round(Math.max(0, r.top)), b: Math.round(Math.min(innerHeight, r.bottom)) }; }); const rows = new Array(innerHeight).fill(0); for (const f of fx) for (let y = f.y; y < f.b; y++) rows[y] = 1; return { vh: innerHeight, sy: Math.round(scrollY), covered: rows.reduce((a, b) => a + b, 0), fx: fx.slice(0, 8), overflowX: document.documentElement.scrollWidth - innerWidth }; });
    const o0 = await occ();
    await page.evaluate(() => window.__kz.step(1)); await sleep(500);
    const reach = await page.evaluate(async () => { const out = []; for (const l of document.querySelectorAll('#options label[for^="opt-"]')) { if (l.getBoundingClientRect().width === 0) continue; l.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 120)); const b = l.getBoundingClientRect(); const pts = [[b.x + b.width / 2, b.y + 6], [b.x + b.width / 2, b.y + b.height / 2], [b.x + b.width / 2, b.bottom - 6]]; const vis = pts.map(([x, y]) => { if (y < 0 || y >= innerHeight) return 'fuera'; const e = document.elementFromPoint(x, y); return e && (l.contains(e) || e.contains(l)) ? 'ok' : 'tapado:' + (e ? (e.id || e.className || e.tagName).toString().slice(0, 20) : 'nada'); }); out.push({ id: l.getAttribute('for'), h: Math.round(b.height), y: Math.round(b.y), vis }); } return out; });
    const o1 = await occ();
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'zoom400-320x256-paso2.png') });
    data[`zoom400_p${pass}`] = { o0, o1, reach };
    t.note(`${W} zoom 400 % (320×256): alto ocupado por elementos fijos`, { inicio: `${o0.covered}/${o0.vh}`, paso2: `${o1.covered}/${o1.vh}`, fx: o1.fx });
    t.ok(o1.covered <= o1.vh * 0.5, `${W} F-036: a 320×256 los elementos fijos dejan libre al menos la mitad de la ventana (${o1.covered}/${o1.vh} px ocupados)`, o1.fx);
    const bad = reach.filter((r) => r.vis[1] !== 'ok');
    t.ok(bad.length === 0, `${W} F-036: a 320×256 cada opción del paso 2 se puede traer a la vista sin que quede tapada (${reach.length - bad.length}/${reach.length})`, bad);
    t.ok(o0.overflowX <= 0, `${W} a 320×256 no hay desplazamiento horizontal`, o0.overflowX);
    await ctx.close();
    // primera parada de Tab y nombres
    const { ctx: c2, page: p2 } = await newPage(browser, { viewport: { width: 1366, height: 800 } });
    await open(p2, urlFor({ model: 'TZP-39' })); await settle(p2, 600);
    await p2.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
    const stops = []; for (let i = 0; i < 3; i++) { await p2.keyboard.press('Tab'); await sleep(200); stops.push(await p2.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return { tag: a.tagName, id: a.id, text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 30), vis: r.width > 1 && r.height > 1 && r.bottom > 0 }; })); }
    const names = await p2.evaluate(() => { const nm = (e) => { if (!e) return null; const lb = e.getAttribute('aria-labelledby'); if (lb) return lb.split(/\s+/).map((i) => document.getElementById(i)?.textContent.trim()).join(' '); return e.getAttribute('aria-label') || e.querySelector(':scope > legend')?.textContent.trim() || null; }; return [...document.querySelectorAll('#options fieldset, #options [role=radiogroup], #options [role=group]')].map((f) => ({ tag: f.tagName, role: f.getAttribute('role'), name: nm(f) })); });
    await p2.click('#quote-button'); await sleep(600);
    const msg = await p2.evaluate(() => { const e = document.querySelector('#q-message'); return { labels: [...(e.labels || [])].map((l) => l.textContent.trim()), aria: e.getAttribute('aria-label'), lb: e.getAttribute('aria-labelledby'), ph: e.placeholder }; });
    data[`tab_p${pass}`] = { stops, names, msg };
    t.ok(/skip/i.test(stops[0].text), `${W} la primera parada de Tab en una página recién abierta es «Skip to…»`, stops);
    t.ok(names.length > 0 && names.every((n) => !!n.name), `${W} los grupos de opciones tienen nombre accesible`, names);
    t.ok(msg.labels.length > 0 || !!msg.aria || !!msg.lb, `${W} el campo Message del pedido tiene etiqueta`, msg);
    await c2.close();
  } catch (e) { t.ok(false, `${W} excepción F-036/tab`, String(e).slice(0, 300)); }
  fs.writeFileSync(path.join(RES, '117-resumen-teclado-datos.json'), JSON.stringify(data, null, 1)); t.save();
}
await browser.close();
