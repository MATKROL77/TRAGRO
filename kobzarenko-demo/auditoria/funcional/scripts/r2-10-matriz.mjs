// (Ronda 2) Matriz 1: cada modelo × cada paso × cada control, con clics reales de mouse. Escritorio 1366×800.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, CFG, MODELS, normalize, valueAllowed, optionApplies, price, parseMoney, sleep, Tally, V } from './r2-lib.mjs';
import { settle, read, check, PTO, valueLabel } from './r2-verify.mjs';

const only = process.argv[2] ? process.argv[2].split(',') : MODELS;
const t = new Tally('10-matriz' + (process.argv[2] ? '-' + process.argv[2] : ''));
const urls = new Map();
const opt = (id) => CFG.options.find((o) => o.id === id);
const STEPS = ['model', 'rear_unit', 'body', 'running_gear', 'finish'];

function apply(prev, key, value) {
  const o = opt(key);
  if (key !== 'model' && !(o.type === 'boolean' ? optionApplies(key, prev.model) : valueAllowed(key, value, prev.model))) return prev; // control deshabilitado: nada cambia
  if (key === 'shaft_set' && PTO.includes(prev.rear_unit)) return prev; // forzado
  const raw = { ...prev, [key]: value };
  let next = normalize(raw);
  if (PTO.includes(prev.rear_unit) && !PTO.includes(next.rear_unit)) next = normalize({ ...next, shaft_set: false });
  return next;
}

const browser = await launch();
const { ctx, page, log } = await newPage(browser);

const covered = [];
async function clickFor(inputId) {
  const box = await page.evaluate((id) => {
    const lab = document.querySelector(`label[for="${CSS.escape(id)}"]`);
    if (!lab) return null;
    lab.scrollIntoView({ block: 'center' });
    const r = lab.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
  }, inputId);
  if (!box || box.w === 0) return false;
  await sleep(150);
  const b2 = await page.evaluate((id) => {
    const lab = document.querySelector(`label[for="${CSS.escape(id)}"]`); const r = lab.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2; const top = document.elementFromPoint(x, y);
    const tb = [...document.querySelectorAll('#toast .toast-item')].map((e) => { const q = e.getBoundingClientRect(); return { x: q.x, y: q.y, w: q.width, h: q.height }; });
    const inter = tb.some((q) => q.w > 0 && !(q.x > r.right || q.x + q.w < r.x || q.y > r.bottom || q.y + q.h < r.y));
    return { x, y, hit: !!top && (lab.contains(top) || top === lab), topDesc: top ? (top.id || top.className || top.tagName) : null, toastOverlap: inter };
  }, inputId);
  t.ok(b2.hit, `clic en ${inputId}: el centro del control no está tapado`, b2);
  if (b2.toastOverlap) covered.push({ inputId, url: page.url(), b2 });
  if (!b2.hit && /toast/.test(String(b2.topDesc))) { await page.click('#toast .toast-x').catch(() => {}); await sleep(300); }
  await page.mouse.click(b2.x, b2.y);
  return true;
}
async function early_(re, ms = 3500) {
  const t0 = Date.now(); let r;
  do {
    r = await page.evaluate(() => ({ toast: [...document.querySelectorAll('#toast .toast-item')].map((e) => e.textContent.trim().replace(/\s+/g, ' ')).join(' || ') || null, live: document.querySelector('#live').textContent.trim() }));
    if (!re || re.test(r.live || '')) break;
    await sleep(200);
  } while (Date.now() - t0 < ms);
  r.ms = Date.now() - t0;
  return r;
}
const fmt = (n) => String(n).replace(/(\d)(?=(\d{3})+$)/g, '$1,');
async function gotoStep(id, how = 'tab') {
  if (how === 'tab') await page.click(`.step-btn[data-step="${id}"]`);
  await sleep(500);
}
const numbers = new Map(); const animMs = [];
async function verify(exp, where) {
  await settle(page);
  const t0 = Date.now();
  await page.waitForFunction(() => { const e = document.querySelector('#price-total'); return e && e.textContent.trim() === e.dataset.total; }, null, { timeout: 5000 }).catch(() => {});
  animMs.push(Date.now() - t0);
  const d = await read(page);
  check(t, d, exp, where);
  const key = JSON.stringify(normalize(exp));
  if (numbers.has(key)) t.ok(numbers.get(key) === d.summary.number, `${where} · misma configuración → mismo número KZ`, { prev: numbers.get(key), now: d.number });
  else numbers.set(key, d.summary.number);
  const u = new URL(d.href); u.searchParams.set('v', V);
  if (!urls.has(u.toString())) urls.set(u.toString(), { exp: normalize(exp), total: price(exp).total, number: d.number });
  return d;
}

for (const model of only) {
  const M = `[${model}]`;
  try {
    log.console.length = 0; log.pageerror.length = 0; log.bad.length = 0; log.failed.length = 0; log.third.length = 0;
    await page.goto('about:blank');
    await open(page, BASE);
    await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:last-config'); localStorage.removeItem('kobzarenko-tzp:compare:v1'); });
    await open(page, BASE);
    let exp = normalize({});
    await verify(exp, `${M} carga inicial`);

    // Paso 1: modelo
    t.ok(await clickFor(`opt-model-${model}`), `${M} clic en tarjeta del modelo`);
    exp = apply(exp, 'model', model);
    let d = await verify(exp, `${M} paso Model`);
    t.ok(d.current === 'model' && /Step 1 of 5/.test(d.stepKicker) && d.prevDisabled === true, `${M} paso 1 activo y Previous deshabilitado`, { cur: d.current, k: d.stepKicker, prev: d.prevDisabled });

    // Paso 2: rear unit (con Next)
    await page.click('#step-next'); await sleep(500);
    d = await read(page);
    t.ok(d.current === 'rear_unit' && /Step 2 of 5/.test(d.stepKicker), `${M} Next lleva al paso 2`, { cur: d.current, k: d.stepKicker });
    for (const ru of ['reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp', 'beet_reloader', 'tailgate', 'manure_spreader', 'tailgate']) {
      const prev = exp;
      t.ok(await clickFor(`opt-rear_unit-${ru}`), `${M} clic rear_unit=${ru}`);
      exp = apply(exp, 'rear_unit', ru);
      const added = !prev.shaft_set && exp.shaft_set && PTO.includes(exp.rear_unit);
      const removed = PTO.includes(prev.rear_unit) && !PTO.includes(exp.rear_unit);
      const changed = JSON.stringify(prev) !== JSON.stringify(exp);
      const ev = await early_(changed ? new RegExp('€' + fmt(price(exp).total)) : null);
      if (added) {
        t.ok(/shaft set added/i.test(ev.toast || ''), `${M} rear_unit=${ru}: toast avisa que se agregó el juego de cardanes`, ev);
        t.ok(/shaft set added/i.test(ev.live || ''), `${M} rear_unit=${ru}: #live avisa que se agregó el juego de cardanes`, ev);
      } else if (removed) {
        t.ok(/shaft set (was )?removed/i.test(ev.toast || ''), `${M} rear_unit=${ru}: toast avisa que se quitó el juego de cardanes`, ev);
        t.ok(/shaft set (was )?removed/i.test(ev.live || ''), `${M} rear_unit=${ru}: #live avisa que se quitó`, ev);
      } else if (!changed) {
        t.ok(!valueAllowed('rear_unit', ru, exp.model) || prev.rear_unit === ru, `${M} rear_unit=${ru} deshabilitado: el clic no cambia nada`);
      } else {
        t.ok(!/shaft set (added|removed)/i.test(ev.live || ''), `${M} rear_unit=${ru}: #live sin aviso de regla espurio`, ev);
      }
      if (changed) t.ok(new RegExp('€' + fmt(price(exp).total)).test(ev.live || ''), `${M} rear_unit=${ru}: #live anuncia el nuevo total`, ev);
      await verify(exp, `${M} rear_unit→${ru}`);
    }
    // casilla shaft_set suelta (con portón): on / off
    for (const v of [true, false]) {
      t.ok(await clickFor('opt-shaft_set'), `${M} clic shaft_set`);
      exp = apply(exp, 'shaft_set', v);
      await verify(exp, `${M} shaft_set→${v} (portón)`);
    }
    // shaft_set manual + unidad PTO + volver: ¿se conserva lo que el cliente había elegido?
    await clickFor('opt-shaft_set'); exp = apply(exp, 'shaft_set', true); await verify(exp, `${M} shaft_set manual on`);
    await clickFor('opt-rear_unit-reloading_auger'); exp = apply(exp, 'rear_unit', 'reloading_auger'); await sleep(500);
    let e2 = await early_(null);
    t.note(`${M} shaft_set ya elegido + sinfín: toast`, e2);
    await verify(exp, `${M} sinfín con shaft_set ya elegido`);
    // clic en la casilla forzada
    await clickFor('opt-shaft_set'); exp = apply(exp, 'shaft_set', false);
    await verify(exp, `${M} clic en shaft_set forzado no lo quita`);
    await clickFor('opt-rear_unit-tailgate');
    await settle(page);
    d = await read(page);
    t.note(`${M} shaft_set elegido a mano antes del sinfín, al volver al portón queda`, { shaft_set: d.sel.shaft_set, toast: d.toast });
    exp = normalize({ ...exp, rear_unit: 'tailgate', shaft_set: d.sel.shaft_set });
    await verify(exp, `${M} vuelta a portón tras sinfín`);
    if (exp.shaft_set) { await clickFor('opt-shaft_set'); exp = apply(exp, 'shaft_set', false); await verify(exp, `${M} shaft_set off`); }

    // Paso 3: body
    await page.click('#step-next'); await sleep(500);
    d = await read(page);
    t.ok(d.current === 'body' && /Step 3 of 5/.test(d.stepKicker), `${M} Next lleva al paso 3`, { cur: d.current });
    for (const [k, v] of [['extensions', true], ['cover', 'guides'], ['cover', 'platform'], ['extensions', false], ['cover', 'none'], ['cover', 'guides'], ['extensions', true]]) {
      t.ok(await clickFor(opt(k).type === 'boolean' ? `opt-${k}` : `opt-${k}-${v}`), `${M} clic ${k}=${v}`);
      exp = apply(exp, k, v);
      await verify(exp, `${M} ${k}→${v}`);
    }
    // texto de suplementos: volumen del modelo
    const mm = CFG.models.find((m) => m.id === model);
    const extDesc = await page.evaluate(() => document.querySelector('#opt-extensions-desc')?.textContent.trim());
    t.ok(extDesc.includes(`${mm.volume_m3} m³`) && extDesc.includes(`${mm.volume_ext_m3} m³`), `${M} descripción de suplementos nombra ${mm.volume_m3}→${mm.volume_ext_m3} m³`, extDesc);

    // Paso 4: running gear
    await page.click('#step-next'); await sleep(500);
    d = await read(page);
    t.ok(d.current === 'running_gear' && /Step 4 of 5/.test(d.stepKicker), `${M} Next lleva al paso 4`, { cur: d.current });
    for (const ty of ['650_50_r22_5', '650_55_r26_5', '710_50_r26_5', '850_40_r26_5', '560_60_r22_5']) {
      t.ok(await clickFor(`opt-tyres-${ty}`), `${M} clic tyres=${ty}`);
      exp = apply(exp, 'tyres', ty);
      await verify(exp, `${M} tyres→${ty}`);
    }
    for (const su of ['hydraulic', 'leaf', 'hydraulic']) {
      const clicked = await clickFor(`opt-suspension-${su}`);
      t.ok(clicked === optionApplies('suspension', model) || clicked, `${M} suspensión ${su}: control ${optionApplies('suspension', model) ? 'visible' : 'oculto o deshabilitado'}`, { clicked });
      exp = apply(exp, 'suspension', su);
      await verify(exp, `${M} suspension→${su}`);
    }
    for (const v of [true, false, true]) {
      await clickFor('opt-steering_axle');
      exp = apply(exp, 'steering_axle', v);
      await verify(exp, `${M} steering_axle→${v}`);
    }
    await page.screenshot({ path: path.join(CAP, `r2-matriz-${model}-running.png`) });

    // Paso 5: summary
    await page.click('#step-next'); await sleep(600);
    d = await verify(exp, `${M} paso Summary`);
    t.ok(d.current === 'finish' && /Step 5 of 5/.test(d.stepKicker), `${M} Next lleva al paso 5`, { cur: d.current });
    t.ok(/order/i.test(d.nextText), `${M} en el último paso el botón principal es Order`, d.nextText);
    await page.screenshot({ path: path.join(CAP, `r2-matriz-${model}-summary.png`) });

    // Pasada «máxima»: lo más caro permitido en cada opción, navegando por los botones de paso
    const best = (k) => opt(k).values.map((v) => v.id).filter((v) => valueAllowed(k, v, model)).sort((a, b) => price({ ...exp, [k]: b }).total - price({ ...exp, [k]: a }).total)[0];
    await gotoStep('rear_unit');
    const ru = best('rear_unit'); await clickFor(`opt-rear_unit-${ru}`); exp = apply(exp, 'rear_unit', ru); await verify(exp, `${M} máx: rear_unit=${ru}`);
    if (!PTO.includes(ru)) { await clickFor('opt-shaft_set'); exp = apply(exp, 'shaft_set', true); await verify(exp, `${M} máx: shaft_set`); }
    await gotoStep('body');
    await clickFor('opt-cover-platform'); exp = apply(exp, 'cover', 'platform'); await verify(exp, `${M} máx: cover=platform`);
    await gotoStep('running_gear');
    const ty = best('tyres'); await clickFor(`opt-tyres-${ty}`); exp = apply(exp, 'tyres', ty); d = await verify(exp, `${M} máx: tyres=${ty}`);
    await page.screenshot({ path: path.join(CAP, `r2-matriz-${model}-max.png`) });

    // Desglose abierto con clic real: lo que se ve = oráculo
    await page.click('#price-details-btn'); await sleep(700);
    const vis = await page.evaluate(() => { const dl = document.querySelector('#price-details'); return { open: dl.open, text: dl.innerText, rows: [...dl.querySelectorAll('#price-lines li')].map((li) => li.querySelector('.amt').innerText.trim()), rowsText: [...dl.querySelectorAll('#price-lines li')].map((li) => li.innerText.replace(/\s+/g, ' ').trim()), total: dl.querySelector('.price-total-row .amt').innerText }; });
    const P = price(exp);
    t.ok(vis.open, `${M} «Price details» abre el diálogo`);
    t.ok(vis.rows.length === P.lines.length, `${M} desglose visible: ${P.lines.length} líneas`, vis.rows);
    t.ok(vis.rows.reduce((a, r) => a + parseMoney(r), 0) === P.total && parseMoney(vis.total) === P.total, `${M} desglose visible suma el total`, vis);
    await page.screenshot({ path: path.join(CAP, `r2-matriz-${model}-desglose.png`) });
    await page.keyboard.press('Escape'); await sleep(400);

    // Previous ×n
    await gotoStep('finish');
    for (let i = 3; i >= 0; i--) {
      await page.click('#step-prev'); await sleep(400);
      d = await read(page);
      t.ok(d.current === STEPS[i] && d.state.step === i, `${M} Previous lleva al paso ${i + 1}`, { cur: d.current, step: d.state.step });
    }
    t.ok(d.prevDisabled === true, `${M} Previous deshabilitado en el paso 1`);
    await verify(exp, `${M} estado final tras navegar`);

    // Cambio de modelo con opciones que el nuevo modelo no admite → vuelve a lo de serie y avisa
    const other = MODELS.find((m) => m !== model && (!valueAllowed('rear_unit', exp.rear_unit, m) || !valueAllowed('tyres', exp.tyres, m) || (exp.steering_axle && !optionApplies('steering_axle', m))));
    if (other) {
      await clickFor(`opt-model-${other}`);
      const before = exp; exp = apply(exp, 'model', other);
      const early = await early_(new RegExp('€' + fmt(price(exp).total)));
      const lost = Object.keys(before).filter((k) => k !== 'model' && before[k] !== exp[k]);
      t.ok(!!early.toast && early.toast.length > 10, `${M}→${other}: al perder opciones (${lost.join(', ')}) hay un aviso visible (toast)`, early);
      t.ok(/not available|removed|reset|changed|switched|standard/i.test(early.live || ''), `${M}→${other}: #live explica las opciones perdidas`, early);
      t.note(`${M}→${other} aviso por opciones perdidas (${lost.join(', ')})`, early);
      await verify(exp, `${M}→${other} con opciones no admitidas`);
    }

    const errs = log.console.filter((c) => c.type === 'error');
    const warns = log.console.filter((c) => c.type === 'warning' && !/GPU stall|GL Driver Message/i.test(c.text));
    t.ok(errs.length === 0, `${M} consola sin errores`, errs.slice(0, 5));
    t.ok(warns.length === 0, `${M} consola sin advertencias propias`, warns.slice(0, 5));
    t.ok(log.pageerror.length === 0, `${M} sin excepciones JS`, log.pageerror.slice(0, 5));
    t.ok(log.bad.length === 0, `${M} red sin 4xx/5xx`, log.bad.slice(0, 5));
    t.ok(log.failed.length === 0, `${M} sin pedidos fallidos`, log.failed.slice(0, 5));
    t.ok(log.third.length === 0, `${M} sin pedidos a terceros`, log.third.slice(0, 5));
  } catch (e) {
    t.ok(false, `${M} EXCEPCIÓN del script`, String(e).slice(0, 500));
    await page.screenshot({ path: path.join(CAP, `r2-matriz-${model}-EXC.png`) }).catch(() => {});
  }
  t.save({ urls: [...urls.entries()] });
}
const vals = [...numbers.values()];
t.ok(new Set(vals).size === vals.length, 'números KZ: configuraciones distintas → números distintos', { total: vals.length, distintos: new Set(vals).size });
t.note('avisos que se superponen con el control a tocar', covered.slice(0, 40));
t.note('espera hasta que el precio animado llega al valor final (ms)', { n: animMs.length, max: Math.max(...animMs), med: animMs.sort((a, b) => a - b)[animMs.length >> 1] });
await browser.close();
t.save({ urls: [...urls.entries()], covered });
