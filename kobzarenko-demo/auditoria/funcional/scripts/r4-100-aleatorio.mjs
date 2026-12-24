// Pruebas al azar con semilla: A) 300 selecciones con __kz.set (precio = oráculo, ninguna opción inválida); B) 100 recorridas con clics reales.
// Uso: node 100-aleatorio.mjs [a|b|all] [semilla]
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, CFG, MODELS, OPTS, normalize, valueAllowed, optionApplies, price, parseMoney, sleep, Tally } from './r4-lib.mjs';
import { settle, read, check, PTO, badText } from './r4-verify.mjs';
const part = process.argv[2] || 'all';
const SEED = Number(process.argv[3] || 20261222); const NA = Number(process.argv[4] || 300);
const t = new Tally('100-aleatorio' + (part === 'all' ? '' : '-' + part));
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(SEED);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const opt = (id) => CFG.options.find((o) => o.id === id);
const valid = (s) => { const bad = []; if (!MODELS.includes(s.model)) bad.push('model'); for (const o of OPTS) { if (o.type === 'boolean') { if (typeof s[o.id] !== 'boolean') bad.push(o.id + ':tipo'); if (s[o.id] && !optionApplies(o.id, s.model)) bad.push(o.id); } else if (optionApplies(o.id, s.model) ? !valueAllowed(o.id, s[o.id], s.model) : s[o.id] !== CFG.defaults[o.id]) bad.push(o.id + '=' + s[o.id]); } if (PTO.includes(s.rear_unit) && !s.shaft_set) bad.push('regla cardanes'); return bad; };
const browser = await launch();
const { ctx, page, log } = await newPage(browser);
await open(page, BASE);
await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:last-config'); localStorage.removeItem('kobzarenko-tzp:compare:v1'); });
const light = () => page.evaluate(() => ({ sel: { ...window.__kz.selection }, kz: window.__kz.total, price: document.querySelector('#price-total').textContent.trim(), bar: document.querySelector('#bar-total').textContent.trim(), lines: [...document.querySelectorAll('#price-lines .amt')].map((e) => e.textContent.trim()), toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), col: window.__kz.collisions(), scene: document.documentElement.dataset.scene, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, q: location.search }));

// El precio en pantalla cuenta de forma animada hasta el valor nuevo: se espera a que termine (máx. 10 s) y se anota cuánto tardó.
const conv = [];
const waitPrice = async () => { const t0 = Date.now(); for (let i = 0; i < 100; i++) { const ok = await page.evaluate(() => { const num = (e) => Number(((e.textContent.match(/[\d,]+/) || ['0'])[0]).replace(/,/g, '')); return num(document.querySelector('#price-total')) === window.__kz.total && num(document.querySelector('#bar-total')) === window.__kz.total; }); if (ok) { conv.push(Date.now() - t0); return; } await sleep(100); } conv.push(-1); };
const convNote = (lbl) => { const okv = conv.filter((x) => x >= 0).sort((x, y) => x - y); t.note(`${lbl}: tiempo extra hasta que el precio animado en pantalla llega al valor final (ms, además de los ~0,5 s de espera fija)`, { muestras: conv.length, nuncaLlego: conv.filter((x) => x < 0).length, mediana: okv[Math.floor(okv.length / 2)], p95: okv[Math.floor(okv.length * 0.95)], max: okv[okv.length - 1] }); conv.length = 0; };

// ---------- A. 300 selecciones al azar con __kz.set (valores crudos, incluidos los que el modelo no admite)
if (part === 'all' || part === 'a') {
  const seen = new Set(); let diffShaft = 0;
  for (let i = 0; i < NA; i++) {
    const raw = { model: pick(MODELS) };
    for (const o of OPTS) raw[o.id] = o.type === 'boolean' ? rnd() < 0.5 : pick(o.values).id;
    const W = `[A${i} ${JSON.stringify(raw).replace(/"/g, '')}]`;
    try {
      await page.evaluate((r) => window.__kz.set(r), raw);
      await settle(page, 150);
      await waitPrice();
      const d = await light();
      const exp = normalize(raw);
      const bad = valid(d.sel);
      t.ok(bad.length === 0, `${W} la selección resultante no tiene opciones inválidas`, { bad, sel: d.sel });
      const same = JSON.stringify(d.sel) === JSON.stringify(exp);
      const onlyShaft = !same && JSON.stringify({ ...d.sel, shaft_set: 0 }) === JSON.stringify({ ...exp, shaft_set: 0 });
      if (onlyShaft) diffShaft++;
      t.ok(same || onlyShaft, `${W} selección = la esperada según el JSON`, { got: d.sel, exp });
      const P = price(d.sel);
      t.ok(d.kz === P.total, `${W} total (${d.kz}) = oráculo (${P.total})`, { kz: d.kz, exp: P.total });
      t.ok(parseMoney(d.price) === P.total && parseMoney(d.bar) === P.total, `${W} precio en pantalla = oráculo`, { price: d.price, bar: d.bar });
      t.ok(d.lines.reduce((a, x) => a + parseMoney(x), 0) === P.total && d.lines.length === P.lines.length, `${W} el desglose suma y tiene ${P.lines.length} renglones`, d.lines);
      t.ok(Array.isArray(d.col) && d.col.length === 0, `${W} collisions() vacío`, d.col);
      t.ok(d.scene === 'ready' && d.over <= 0, `${W} escena lista, sin desborde`, { scene: d.scene, over: d.over });
      seen.add(JSON.stringify(d.sel));
      if (i % 15 === 0) { const full = await read(page); check(t, full, d.sel, `${W} (chequeo completo)`); }
      if (i % 60 === 0) await page.screenshot({ path: path.join(CAP, `azar-A${i}.png`) });
    } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e).slice(0, 300)); }
    if (i % 50 === 49) { console.log(`  … A ${i + 1}/300`); t.save(); }
  }
  convNote('A');
  t.note('A: configuraciones distintas alcanzadas', seen.size);
  t.note('A: casos en que solo difiere el juego de cardanes (pedido con equipo sin toma de fuerza)', diffShaft);
  const errs = log.console.filter((c) => c.type === 'error');
  t.ok(errs.length === 0 && log.pageerror.length === 0, 'A: consola sin errores tras 300 cambios', { errs: errs.slice(0, 3), pe: log.pageerror.slice(0, 3) });
  t.ok(log.bad.length === 0 && log.third.length === 0, 'A: red sin 4xx/5xx ni pedidos a terceros', { bad: log.bad.slice(0, 3), third: log.third.slice(0, 3) });
  const mem = await page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null));
  t.note('A: memoria JS usada tras 300 cambios (MB)', mem);
  t.save();
}

// ---------- B. 100 recorridas con clics reales
if (part === 'all' || part === 'b') {
  const STEP_OF = { model: 'model', rear_unit: 'rear_unit', shaft_set: 'rear_unit', extensions: 'body', cover: 'body', tyres: 'running_gear', suspension: 'running_gear', steering_axle: 'running_gear' };
  const STEPS = ['model', 'rear_unit', 'body', 'running_gear', 'finish'];
  function apply(prev, key, value) {
    const o = opt(key);
    if (key !== 'model' && !(o.type === 'boolean' ? optionApplies(key, prev.model) : valueAllowed(key, value, prev.model))) return prev;
    if (key === 'shaft_set' && PTO.includes(prev.rear_unit)) return prev;
    let next = normalize({ ...prev, [key]: value });
    if (PTO.includes(prev.rear_unit) && !PTO.includes(next.rear_unit)) next = normalize({ ...next, shaft_set: false });
    return next;
  }
  async function clickFor(inputId) {
    const box = await page.evaluate((id) => { const lab = document.querySelector(`label[for="${CSS.escape(id)}"]`); if (!lab) return null; lab.scrollIntoView({ block: 'center' }); const r = lab.getBoundingClientRect(); return { w: r.width }; }, inputId);
    if (!box || box.w === 0) return false;
    await sleep(120);
    const b2 = await page.evaluate((id) => { const r = document.querySelector(`label[for="${CSS.escape(id)}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, inputId);
    await page.mouse.click(b2.x, b2.y);
    return true;
  }
  const curStep = () => page.evaluate(() => window.__kz.state().step);
  async function goStep(idx) {
    const cur = await curStep();
    if (cur === idx) return;
    const how = rnd();
    if (how < 0.5 || Math.abs(cur - idx) > 1) await page.click(`.step-btn[data-step="${STEPS[idx]}"]`);
    else if (idx > cur) await page.click('#step-next');
    else await page.click('#step-prev');
    await sleep(350);
    const now = await curStep();
    t.ok(now === idx, `navegación de pasos: llega al paso ${idx}`, { cur, now });
  }
  let exp = normalize(await page.evaluate(() => ({ ...window.__kz.selection })));
  let clicks = 0; const seenB = new Set();
  for (let w = 0; w < 100; w++) {
    const W = `[B${w}]`;
    const trail = [];
    try {
      if (w % 10 === 0) { // cada 10 recorridas, empezar de una carga limpia
        await page.goto('about:blank'); await open(page, BASE);
        await page.evaluate(() => localStorage.removeItem('kobzarenko-tzp:last-config'));
        await open(page, BASE); exp = normalize({});
      }
      const nAct = 6 + Math.floor(rnd() * 6);
      for (let a = 0; a < nAct; a++) {
        const key = pick(['model', 'rear_unit', 'rear_unit', 'shaft_set', 'extensions', 'cover', 'tyres', 'tyres', 'suspension', 'steering_axle']);
        const o = opt(key);
        let value, id;
        if (key === 'model') { value = pick(MODELS); id = `opt-model-${value}`; }
        else if (o.type === 'boolean') { value = !exp[key]; id = `opt-${key}`; }
        else { value = pick(o.values).id; id = `opt-${key}-${value}`; }
        await goStep(STEPS.indexOf(STEP_OF[key]));
        const clicked = await clickFor(id);
        clicks++;
        const before = exp;
        if (clicked) exp = apply(exp, key, value);
        trail.push(`${key}=${value}${clicked ? '' : '(oculto)'}`);
        await settle(page, 120);
        await waitPrice();
        const d = await light();
        const P = price(exp);
        const okSel = JSON.stringify(d.sel) === JSON.stringify(exp);
        t.ok(okSel, `${W} tras ${trail.join(' → ')}: selección esperada`, { got: d.sel, exp });
        t.ok(d.kz === P.total && parseMoney(d.price) === P.total, `${W} paso ${a}: precio = oráculo (${P.total})`, { kz: d.kz, price: d.price, trail });
        t.ok(d.lines.reduce((x, y) => x + parseMoney(y), 0) === P.total, `${W} paso ${a}: el desglose suma`, d.lines);
        t.ok(Array.isArray(d.col) && d.col.length === 0 && d.scene === 'ready', `${W} paso ${a}: collisions() vacío y escena lista`, { col: d.col, scene: d.scene, trail });
        t.ok(valid(d.sel).length === 0, `${W} paso ${a}: sin opciones inválidas`, valid(d.sel));
        if (d.toast) t.ok(badText(d.toast).length === 0, `${W} paso ${a}: aviso sin textos rotos`, d.toast);
        if (!okSel) exp = normalize(d.sel); // resincronizar para no arrastrar la falla
        seenB.add(JSON.stringify(d.sel));
      }
      // al final de cada recorrida: chequeo completo + ir al resumen
      await goStep(4);
      await settle(page, 200);
      await waitPrice();
      const full = await read(page);
      check(t, full, exp, `${W} fin (${trail.join(' → ')})`);
      if (w % 5 === 0) { // el link compartido reproduce la configuración
        const href = full.href;
        await page.goto('about:blank'); await page.goto(href, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout: 150000 });
        const d2 = await light();
        t.ok(JSON.stringify(d2.sel) === JSON.stringify(exp) && d2.kz === price(exp).total, `${W} recargar el link da la misma configuración y precio`, { href, got: d2.sel, exp });
      }
      if (w % 20 === 0) await page.screenshot({ path: path.join(CAP, `azar-B${w}.png`) });
    } catch (e) { t.ok(false, `${W} EXCEPCIÓN (${trail.join(' → ')})`, String(e).slice(0, 300)); try { exp = normalize(await page.evaluate(() => ({ ...window.__kz.selection }))); } catch {} }
    if (w % 10 === 9) { console.log(`  … B ${w + 1}/100, ${clicks} clics`); t.save(); }
  }
  convNote('B');
  t.note('B: clics reales hechos', clicks);
  t.note('B: configuraciones distintas alcanzadas', seenB.size);
  const errs = log.console.filter((c) => c.type === 'error');
  t.ok(errs.length === 0 && log.pageerror.length === 0, 'B: consola sin errores tras 100 recorridas', { errs: errs.slice(0, 3), pe: log.pageerror.slice(0, 3) });
  t.ok(log.bad.length === 0 && log.third.length === 0, 'B: red sin 4xx/5xx ni pedidos a terceros', { bad: log.bad.slice(0, 3), third: log.third.slice(0, 3) });
}
await browser.close();
t.save({ seed: SEED });
