// Ronda 2 · Comprobación en escritorio de hallazgos de la ronda 1 (F-001, 002, 004, 009, 010, 016, 017, 019, 020, 021, 022, 024, 025, 027, 030, 033, 034, 037, 040). 2 pasadas.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, CFG, urlFor, price, parseMoney, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('21-r1-escritorio');
const data = {};
const FULL = { model: 'TZP-39', rear_unit: 'beet_reloader', extensions: 1, cover: 'platform', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: 1 };
const browser = await launch();
const toasts = (page) => page.evaluate(() => [...document.querySelectorAll('#toast .toast-item')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => ({ text: (e.querySelector('.toast-text') || e).innerText.trim().replace(/\s+/g, ' '), box: (() => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(), hasX: !!e.querySelector('.toast-x') })));
const nums = (s) => (String(s).match(/\d+(?:\.\d+)?/g) || []).map(Number);

// oráculo de medidas (SUPUESTOS.md §3: una sola cuenta)
function dimOracle(c) {
  const M = CFG.models.find((m) => m.id === c.model); const T = CFG.shared.tyres; const ty = T[c.tyres || '560_60_r22_5']; const std = T['560_60_r22_5'];
  const W = M.width_m + (ty.width_m - std.width_m); const H = M.height_m + (ty.diameter_m - std.diameter_m) + (c.extensions ? 0.38 : 0);
  return { L: M.length_m, W, H, est: !!(c.tyres && c.tyres !== '560_60_r22_5') || !!c.extensions };
}
const near = (a, b, tol = 0.0061) => Math.abs(a - b) <= tol;

for (const pass of [1, 2]) {
  const P = `[p${pass}]`;
  const { ctx, page, log } = await newPage(browser);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await ctx.addInitScript(() => { try { const o = navigator.clipboard.writeText.bind(navigator.clipboard); navigator.clipboard.writeText = (x) => { window.__clip = x; return o(x).catch(() => {}); }; } catch {} });
  try {
    // ---------- F-001 medidas en los cuatro lugares ----------
    const cases = [{ model: 'TZP-27' }, { model: 'TZP-27', tyres: '710_50_r26_5' }, { model: 'TZP-27', extensions: 1 }, { model: 'TZP-27', tyres: '710_50_r26_5', extensions: 1 }, { model: 'TZP-22', tyres: '850_40_r26_5' }, { model: 'TZP-39', tyres: '650_55_r26_5', extensions: 1 }, { model: 'TZP-46', tyres: '650_50_r22_5', extensions: 1 }, { model: 'TZP-35-3', tyres: '650_55_r26_5' }];
    data.dims = data.dims || [];
    for (const c of cases) {
      const name = Object.values(c).join('+');
      await page.goto('about:blank'); await open(page, urlFor(c)); await settle(page, 600);
      await page.click('[data-view="show_dimensions"]'); await sleep(2500);
      const labels = await page.evaluate(() => [...document.querySelectorAll('.dim-label')].filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none').map((e) => e.innerText.trim().replace(/\s+/g, ' ')));
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `r1-F001-${name}-cotas.png`) });
      const sumStep = await page.evaluate(() => document.querySelector('#summary dd[data-key="dimensions"]')?.textContent.trim());
      await page.click('#summary-button'); await sleep(1200);
      const sumModal = await page.evaluate(() => document.querySelector('#summary-modal dd[data-key="dimensions"]')?.textContent.trim());
      await page.click('#summary-copy'); await sleep(600);
      const copied = await page.evaluate(() => window.__clip || null);
      await page.keyboard.press('Escape'); await sleep(400);
      await page.click('#save-compare-btn'); await sleep(700);
      await page.click('#compare-fab'); await sleep(900);
      const cmp = await page.evaluate(() => document.querySelector('#compare tr[data-row="dimensions"] td.is-current')?.textContent.trim());
      await page.keyboard.press('Escape'); await sleep(300);
      await page.evaluate(() => localStorage.removeItem('kobzarenko-tzp:compare:v1'));
      await page.click('#tab-technical'); await sleep(500);
      const tech = await page.evaluate(() => [...document.querySelectorAll('#pane-technical tr[data-row]')].filter((r) => /dim/i.test(r.dataset.row)).map((r) => ({ row: r.dataset.row, th: r.querySelector('th').innerText.trim(), td: r.querySelector('td').innerText.trim(), st: r.querySelector('.status')?.innerText.trim() })));
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `r1-F001-${name}-tech.png`) });
      const o = dimOracle(c);
      const copyDim = (copied || '').split('\n').find((l) => /length|dimension/i.test(l)) || null;
      data.dims.push({ pass, c, labels, sumStep, sumModal, cmp, copyDim, tech, oracle: o });
      const W = labels.find((l) => /^W\b/.test(l)), H = labels.find((l) => /^H\b/.test(l)), L = labels.find((l) => /^L\b/.test(l));
      t.ok(!!W && near(nums(W)[0], o.W), `${P} F-001 ${name}: cota 3D W = oráculo ${o.W.toFixed(3)}`, { W });
      t.ok(!!H && near(nums(H)[0], o.H), `${P} F-001 ${name}: cota 3D H = oráculo ${o.H.toFixed(3)}`, { H });
      t.ok(!!L && near(nums(L)[0], o.L), `${P} F-001 ${name}: cota 3D L = oráculo ${o.L}`, { L });
      for (const [where, v] of [['Summary (paso 5)', sumStep], ['Summary (diálogo)', sumModal], ['Compare', cmp], ['Copy summary', copyDim]]) {
        const n = nums(String(v).replace(/^[^0-9]*/, ''));
        t.ok(n.length >= 3 && near(n[0], o.L) && near(n[1], o.W) && near(n[2], o.H), `${P} F-001 ${name}: ${where} = oráculo L×W×H`, { v, oracle: o });
        t.ok(/est/i.test(String(v)) === o.est, `${P} F-001 ${name}: ${where} marca «est.» = ${o.est}`, { v });
        if (W && H) t.ok(near(n[1], nums(W)[0], 0.011) && near(n[2], nums(H)[0], 0.011), `${P} F-001 ${name}: ${where} coincide con las cotas 3D`, { v, W, H });
      }
      t.ok(/est/i.test(W || '') === (c.tyres && c.tyres !== '560_60_r22_5' ? true : false), `${P} F-001 ${name}: cota W marca est. solo con otra cubierta`, { W });
      t.ok(/est/i.test(H || '') === o.est, `${P} F-001 ${name}: cota H marca est. = ${o.est}`, { H });
      const conf = tech.find((r) => /config/i.test(r.th) || /config/i.test(r.row));
      if (o.est) {
        const n = conf ? nums(conf.td.replace(/,/g, '')) : [];
        t.ok(!!conf && /estim/i.test(conf.st || ''), `${P} F-001 ${name}: Technical data tiene fila «as configured · Estimated»`, tech);
        t.ok(n.length >= 3 && near(n[0] / 1000, o.L) && near(n[1] / 1000, o.W) && near(n[2] / 1000, o.H), `${P} F-001 ${name}: Technical data «as configured» = oráculo`, { conf, oracle: o });
      } else t.ok(!conf, `${P} F-001 ${name}: sin fila «as configured» cuando es de serie`, tech);
      await page.click('#tab-configure'); await sleep(200);
    }

    } catch (e) { t.ok(false, `${P} EXCEPCIÓN del script en una sección`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `r1-escritorio-EXC-p${pass}-${Date.now() % 100000}.png`) }).catch(() => {}); }
    fs.writeFileSync(path.join(RES, '21-r1-escritorio-datos.json'), JSON.stringify(data, null, 1)); t.save();
    try {
    // ---------- F-002 / F-010 / F-040: aviso largo ----------
    await page.goto('about:blank'); await open(page, urlFor(FULL)); await settle(page, 500);
    await page.click('.step-btn[data-step="model"]'); await sleep(400);
    await page.click('label[for="opt-model-TZP-22"]');
    const t0 = Date.now(); let seen = null, gone = null, hoverHeld = null;
    for (let i = 0; i < 400; i++) {
      const ts = await toasts(page);
      if (ts.length && !seen) { seen = { at: Date.now() - t0, ts }; if (pass === 1) await page.screenshot({ path: path.join(CAP, 'r1-F002-aviso-largo.png') }); }
      if (seen && !ts.length) { gone = Date.now() - t0; break; }
      if (pass === 2 && seen && !hoverHeld && Date.now() - t0 > 2000) { const b = seen.ts[0].box; await page.mouse.move(b[0] + b[2] / 2, b[1] + b[3] / 2); hoverHeld = true; }
      if (Date.now() - t0 > (pass === 1 ? 60000 : 45000)) break;
      await sleep(250);
    }
    const words = seen ? seen.ts.map((x) => x.text).join(' ').split(/\s+/).length : 0;
    data[`F002_p${pass}`] = { seen, goneMs: gone, words, hover: !!hoverHeld };
    t.ok(!!seen, `${P} F-002: aparece el aviso al perder opciones`, seen);
    t.ok(seen && seen.ts.every((x) => x.hasX), `${P} F-002: el aviso tiene botón de cierre`, seen);
    const need = words / 200 * 60 * 1000;
    t.ok(gone === null || gone >= need, `${P} F-002: el aviso (${words} palabras) dura al menos lo que se tarda en leerlo (${Math.round(need / 1000)} s) ${pass === 2 ? 'con el mouse encima' : ''}`, { goneMs: gone });
    t.note(`${P} F-002 duración del aviso`, { words, goneMs: gone, hover: !!hoverHeld });
    const txt = seen ? seen.ts.map((x) => x.text).join(' ') : '';
    t.ok(!/Suspension is not available[^.]*was removed/i.test(txt), `${P} F-010: ya no dice «Suspension is not available… was removed»`, txt);
    t.ok(/Hydraulic suspension is not available/i.test(txt) && /standard suspension/i.test(txt), `${P} F-010: explica que queda la suspensión de serie`, txt);
    // el aviso sigue a la vista en las filas
    const notes = await page.evaluate(() => [...document.querySelectorAll('.opt-note')].filter((n) => !n.hidden && n.textContent.trim()).map((n) => n.id + ': ' + n.textContent.trim()));
    t.ok(notes.length >= 3, `${P} F-002: lo que cambió queda anotado en cada fila`, notes);
    // cerrar con la X (si sigue) y foco
    if ((await toasts(page)).length) {
      await page.click('#toast .toast-x'); await sleep(500);
      t.ok((await toasts(page)).length === 0, `${P} F-002: la X cierra el aviso`);
    } else {
      await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'beet_reloader', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true })); await sleep(800);
      await page.click('label[for="opt-model-TZP-22"]'); await sleep(900);
      const had = (await toasts(page)).length; await page.click('#toast .toast-x').catch(() => {}); await sleep(500);
      t.ok(had > 0 && (await toasts(page)).length === 0, `${P} F-002: la X cierra el aviso`);
    }
    // Escape cierra el aviso?
    await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'beet_reloader', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true })); await sleep(900);
    await page.click('label[for="opt-model-TZP-22"]'); await sleep(900);
    const before = (await toasts(page)).length; await page.keyboard.press('Escape'); await sleep(500);
    t.note(`${P} F-002: Escape con un aviso visible`, { antes: before, despues: (await toasts(page)).length });

    } catch (e) { t.ok(false, `${P} EXCEPCIÓN del script en una sección`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `r1-escritorio-EXC-p${pass}-${Date.now() % 100000}.png`) }).catch(() => {}); }
    fs.writeFileSync(path.join(RES, '21-r1-escritorio-datos.json'), JSON.stringify(data, null, 1)); t.save();
    try {
    // ---------- F-030 / F-040: cardanes elegidos a mano ----------
    await page.goto('about:blank'); await open(page, urlFor({ model: 'TZP-39' })); await settle(page, 300);
    await page.click('.step-btn[data-step="rear_unit"]'); await sleep(400);
    await page.click('label[for="opt-shaft_set"]'); await sleep(500);
    await page.click('label[for="opt-rear_unit-manure_spreader"]'); await sleep(900);
    const tA = await toasts(page);
    await page.click('label[for="opt-rear_unit-tailgate"]'); await sleep(900);
    const sA = await page.evaluate(() => ({ sel: window.__kz.selection, total: window.__kz.total }));
    const tB = await toasts(page);
    t.ok(sA.sel.shaft_set === true && sA.total === 56700, `${P} F-030: el juego de cardanes elegido a mano se conserva al volver al portón`, sA);
    t.note(`${P} F-030 avisos`, { alElegirEsparcidor: tA.map((x) => x.text), alVolver: tB.map((x) => x.text) });
    // regla automática: se agrega y se quita, y el aviso nombra el paso
    await page.click('label[for="opt-shaft_set"]'); await sleep(500);
    await page.click('label[for="opt-rear_unit-reloading_auger"]'); await sleep(900);
    await page.click('.step-btn[data-step="model"]'); await sleep(400);
    await page.click('label[for="opt-model-TZP-46"]'); await sleep(600);
    await page.evaluate(() => window.__kz.set({ rear_unit: 'tailgate' })); await sleep(900);
    await page.click('.step-btn[data-step="rear_unit"]'); await sleep(300);
    await page.click('label[for="opt-rear_unit-manure_spreader"]'); await sleep(700);
    await page.click('.step-btn[data-step="model"]'); await sleep(300);
    const tC0 = await toasts(page);
    t.note(`${P} F-040: aviso visible al cambiar de paso`, tC0.map((x) => x.text));
    await page.click('.step-btn[data-step="rear_unit"]'); await sleep(300);
    await page.click('label[for="opt-rear_unit-beet_clamp"]'); await sleep(900);
    const tC = await toasts(page);
    t.ok(tC.some((x) => /shaft set removed/i.test(x.text)) && !tC.some((x) => /in this step/i.test(x.text)), `${P} F-040: el aviso de quita nombra el paso («in the Rear unit step»), no «this step»`, tC.map((x) => x.text));

    } catch (e) { t.ok(false, `${P} EXCEPCIÓN del script en una sección`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `r1-escritorio-EXC-p${pass}-${Date.now() % 100000}.png`) }).catch(() => {}); }
    fs.writeFileSync(path.join(RES, '21-r1-escritorio-datos.json'), JSON.stringify(data, null, 1)); t.save();
    try {
    // ---------- F-004: Price details en ventanas bajas ----------
    for (const vp of [{ width: 1024, height: 600 }, { width: 911, height: 512 }, { width: 1366, height: 800 }]) {
      await page.setViewportSize(vp); await page.goto('about:blank'); await open(page, urlFor(FULL)); await settle(page, 300);
      const opener = await page.evaluate(() => { for (const s of ['#price-details-btn', '#mbar .bar-price', '.pcard-collapse']) { const e = document.querySelector(s); if (e) { const r = e.getBoundingClientRect(); if (r.width > 0 && getComputedStyle(e).visibility !== 'hidden') return s; } } return null; });
      t.note(`${P} F-004 ${vp.width}×${vp.height}: se abre con`, opener);
      if (opener === '.pcard-collapse') { await page.click('.pcard-collapse'); await sleep(400); await page.click('#price-details-btn'); } else await page.click(opener);
      await sleep(700);
      const r = await page.evaluate(() => ['#details-save-compare', '#details-summary', '#details-quote'].map((s) => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { s, y: Math.round(b.y), bottom: Math.round(b.bottom), inView: b.top >= 0 && b.bottom <= innerHeight, hit: !!top && (e === top || e.contains(top)) }; }).concat([{ vh: innerHeight, card: (() => { const b = document.querySelector('#price-details .modal-card').getBoundingClientRect(); return [Math.round(b.y), Math.round(b.bottom)]; })(), bodyScroll: (() => { const b = document.querySelector('#price-details .modal-body'); return [b.scrollHeight, b.clientHeight]; })() }]));
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `r1-F004-price-details-${vp.width}x${vp.height}.png`) });
      for (const b of r.slice(0, 3)) t.ok(b.inView && b.hit, `${P} F-004 ${vp.width}×${vp.height}: ${b.s} visible y alcanzable`, { b, extra: r[3] });
      await page.keyboard.press('Escape'); await sleep(300);
    }
    await page.setViewportSize({ width: 1366, height: 800 });

    } catch (e) { t.ok(false, `${P} EXCEPCIÓN del script en una sección`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `r1-escritorio-EXC-p${pass}-${Date.now() % 100000}.png`) }).catch(() => {}); }
    fs.writeFileSync(path.join(RES, '21-r1-escritorio-datos.json'), JSON.stringify(data, null, 1)); t.save();
    try {
    // ---------- F-009: menús al salir con Tab ----------
    await page.goto('about:blank'); await open(page, BASE); await settle(page, 300);
    for (const [btn, pop] of [['#cam-btn', '#cam-pop'], ['#more-btn', '#more-pop'], ['#menu-button', '#menu-pop']]) {
      await page.focus(btn); await page.keyboard.press('Enter'); await sleep(400);
      const opened = await page.evaluate((p) => !document.querySelector(p).hidden, pop);
      let left = false;
      for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); await sleep(120); const inside = await page.evaluate(([b, p]) => { const a = document.activeElement; return document.querySelector(p).contains(a) || a === document.querySelector(b); }, [btn, pop]); if (!inside) { left = true; break; } }
      await sleep(300);
      const still = await page.evaluate((p) => !document.querySelector(p).hidden, pop);
      t.ok(opened, `${P} F-009 ${btn}: Enter abre el menú`);
      t.ok(left && !still, `${P} F-009 ${btn}: al salir con Tab el menú se cierra`, { left, sigueAbierto: still, foco: await page.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim().slice(0, 30)) });
      await page.keyboard.press('Escape'); await sleep(200);
      // Escape devuelve el foco
      await page.focus(btn); await page.keyboard.press('Enter'); await sleep(300); await page.keyboard.press('ArrowDown'); await sleep(100); await page.keyboard.press('Escape'); await sleep(300);
      const back = await page.evaluate(([b, p]) => ({ hidden: document.querySelector(p).hidden, focus: document.activeElement === document.querySelector(b) }), [btn, pop]);
      t.ok(back.hidden && back.focus, `${P} F-009 ${btn}: Escape cierra y devuelve el foco`, back);
    }

    } catch (e) { t.ok(false, `${P} EXCEPCIÓN del script en una sección`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `r1-escritorio-EXC-p${pass}-${Date.now() % 100000}.png`) }).catch(() => {}); }
    fs.writeFileSync(path.join(RES, '21-r1-escritorio-datos.json'), JSON.stringify(data, null, 1)); t.save();
    try {
    // ---------- F-019 / F-020: teclado y zoom en el visor ----------
    await page.focus('#stage canvas'); await sleep(200);
    const pose0 = await page.evaluate(() => window.__kz.pose());
    for (let i = 0; i < 6; i++) { await page.keyboard.press('ArrowLeft'); await sleep(150); }
    await sleep(800);
    const pose1 = await page.evaluate(() => window.__kz.pose());
    for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowUp'); await sleep(150); }
    await sleep(800);
    const pose2 = await page.evaluate(() => window.__kz.pose());
    for (let i = 0; i < 4; i++) { await page.keyboard.press('+'); await sleep(150); }
    await sleep(800);
    const pose3 = await page.evaluate(() => window.__kz.pose());
    for (let i = 0; i < 4; i++) { await page.keyboard.press('-'); await sleep(150); }
    await sleep(800);
    const pose4 = await page.evaluate(() => window.__kz.pose());
    data[`pose_p${pass}`] = { pose0, pose1, pose2, pose3, pose4 };
    const P3 = (p) => p.position || p.pos || p[0] || p;
    const dist = (a, b) => Math.hypot(...[0, 1, 2].map((i) => (P3(a)[i] ?? P3(a)['xyz'[i]]) - (P3(b)[i] ?? P3(b)['xyz'[i]])));
    const dl = (p) => { const a = P3(p), b = p.target || p.tgt || p[1] || [0, 0, 0]; return Math.hypot(...[0, 1, 2].map((i) => (a[i] ?? a['xyz'[i]]) - (b[i] ?? b['xyz'[i]]))); };
    t.ok(dist(pose0, pose1) > 0.3, `${P} F-019: ←×6 con foco en el visor gira la cámara`, { d: dist(pose0, pose1) });
    t.ok(dist(pose1, pose2) > 0.2, `${P} F-019: ↑×4 gira la cámara`, { d: dist(pose1, pose2) });
    t.ok(dl(pose3) < dl(pose2) - 0.2, `${P} F-019: «+» acerca`, { antes: dl(pose2), despues: dl(pose3) });
    t.ok(dl(pose4) > dl(pose3) + 0.2, `${P} F-019: «−» aleja`, { antes: dl(pose3), despues: dl(pose4) });
    const st0 = await page.evaluate(() => window.__kz.state().step);
    t.ok(st0 === 0, `${P} F-019: las flechas sobre el visor no cambian de paso`, st0);
    // zoom out máximo
    const sb = await page.evaluate(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await page.mouse.move(sb[0], sb[1]);
    for (let i = 0; i < 80; i++) { await page.mouse.wheel(0, 600); await sleep(25); }
    await sleep(1500);
    const poseMax = await page.evaluate(() => window.__kz.pose());
    const fr = await page.evaluate(() => { try { return window.__kz.frame(); } catch (e) { return String(e); } });
    data[`zoom_p${pass}`] = { dMax: dl(poseMax), frame: fr };
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'r1-F020-zoom-min.png') });
    t.ok(dl(poseMax) <= 96.5, `${P} F-020: el zoom hacia afuera tiene tope (≤ 96 m)`, { d: dl(poseMax) });
    t.note(`${P} F-020: distancia máxima y caja del sujeto`, { d: dl(poseMax), frame: fr });
    for (let i = 0; i < 120; i++) { await page.mouse.wheel(0, -600); await sleep(20); }
    await sleep(1200);
    const poseMin = await page.evaluate(() => window.__kz.pose());
    t.note(`${P} zoom máximo hacia adentro`, { d: dl(poseMin), collisions: await page.evaluate(() => window.__kz.collisions().length) });
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'r1-F020-zoom-max.png') });

    } catch (e) { t.ok(false, `${P} EXCEPCIÓN del script en una sección`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `r1-escritorio-EXC-p${pass}-${Date.now() % 100000}.png`) }).catch(() => {}); }
    fs.writeFileSync(path.join(RES, '21-r1-escritorio-datos.json'), JSON.stringify(data, null, 1)); t.save();
    try {
    // ---------- F-021: TZP-22, paso 4 ----------
    await page.goto('about:blank'); await open(page, urlFor({ model: 'TZP-22' })); await settle(page, 300);
    await page.click('.step-btn[data-step="running_gear"]'); await sleep(500);
    const rg = await page.evaluate(() => ['#row-suspension', '#row-steering_axle'].map((s) => { const e = document.querySelector(s); const r = e.getBoundingClientRect(); return { s, visible: r.height > 0 && !e.hidden, text: e.innerText.replace(/\s+/g, ' ').trim(), disabled: [...e.querySelectorAll('input')].map((i) => `${i.value || i.id}:${i.disabled ? 'off' : 'on'}${i.checked ? ':✓' : ''}`) }; }));
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'r1-F021-tzp22-running.png') });
    t.ok(rg.every((r) => r.visible), `${P} F-021: Suspension y Steering axle se muestran las dos (mismo trato)`, rg);
    t.ok(/not available/i.test(rg[0].text) && /not available|only|not offered/i.test(rg[1].text), `${P} F-021: las dos explican por qué no se pueden elegir`, rg);
    data[`F021_p${pass}`] = rg;

    } catch (e) { t.ok(false, `${P} EXCEPCIÓN del script en una sección`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `r1-escritorio-EXC-p${pass}-${Date.now() % 100000}.png`) }).catch(() => {}); }
    fs.writeFileSync(path.join(RES, '21-r1-escritorio-datos.json'), JSON.stringify(data, null, 1)); t.save();
    try {
    // ---------- F-022 / F-037: link con opciones no válidas ----------
    await page.goto('about:blank');
    await open(page, urlFor({ model: 'TZP-22', steering_axle: 1, suspension: 'hydraulic', tyres: '710_50_r26_5', rear_unit: 'beet_clamp', extensions: 1 })); await sleep(1500);
    const inv = await page.evaluate(() => ({ sel: window.__kz.selection, total: window.__kz.total, live: document.querySelector('#live').textContent.trim(), href: location.href, notes: [...document.querySelectorAll('.opt-note')].filter((n) => !n.hidden && n.textContent.trim()).map((n) => n.textContent.trim()) }));
    const invT = await toasts(page);
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'r1-F022-link-invalido.png') });
    t.ok(inv.total === 33300 && inv.sel.rear_unit === 'tailgate' && inv.sel.tyres === '560_60_r22_5', `${P} F-022: el link inválido carga la configuración válida más cercana (TZP-22 + suplementos, €33.300)`, inv);
    t.ok(invT.length > 0 || inv.notes.length > 0, `${P} F-022: avisa que el link traía opciones que el modelo no admite`, { toasts: invT.map((x) => x.text), notes: inv.notes, live: inv.live });
    data[`F022_p${pass}`] = { inv, invT };
    await page.goto('about:blank');
    await open(page, urlFor({ model: 'TZP-22', rear_unit: 'manure_spreader_discs', shaft_set: 1 })); await sleep(1200);
    const f37 = await page.evaluate(() => ({ sel: window.__kz.selection, total: window.__kz.total }));
    const f37t = await toasts(page);
    t.note(`${P} F-037: discos no disponibles en TZP-22 + shaft_set=1 en el link`, { f37, toasts: f37t.map((x) => x.text) });
    t.ok(f37.sel.rear_unit === 'tailgate' && f37.sel.shaft_set === true && f37.total === 33200, `${P} F-037: coherente con la regla nueva (cardanes pedidos a mano se conservan)`, f37);

    } catch (e) { t.ok(false, `${P} EXCEPCIÓN del script en una sección`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `r1-escritorio-EXC-p${pass}-${Date.now() % 100000}.png`) }).catch(() => {}); }
    fs.writeFileSync(path.join(RES, '21-r1-escritorio-datos.json'), JSON.stringify(data, null, 1)); t.save();
    try {
    // ---------- F-024: «Loading 3D view…» expuesto ----------
    await page.goto('about:blank'); await open(page, BASE); await settle(page, 800);
    const ph = await page.evaluate(() => { const p = document.querySelector('#placeholder'); const s = getComputedStyle(p); const tx = p.querySelector('.placeholder-text'); const bar = p.querySelector('#load-bar'); return { cls: p.className, display: s.display, visibility: s.visibility, opacity: s.opacity, ariaHidden: p.getAttribute('aria-hidden'), inert: p.inert, hiddenAttr: p.hidden, text: tx?.textContent, textVis: tx ? getComputedStyle(tx).visibility : null, barVis: bar ? getComputedStyle(bar).visibility : null }; });
    let snap = null; try { snap = await page.locator('#viewer').ariaSnapshot(); } catch (e) { snap = 'ERR ' + e; }
    data[`F024_p${pass}`] = { ph, snap: String(snap).slice(0, 1500) };
    const exposed = /Loading 3D|progressbar|Ready/i.test(String(snap).split('\n').filter((l) => !/img "3D view/.test(l)).join('\n'));
    t.ok(!exposed, `${P} F-024: con el 3D cargado, ni «Loading 3D view…» ni la barra de progreso quedan en el árbol de accesibilidad`, { ph, snap: String(snap).slice(0, 600) });

    } catch (e) { t.ok(false, `${P} EXCEPCIÓN del script en una sección`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `r1-escritorio-EXC-p${pass}-${Date.now() % 100000}.png`) }).catch(() => {}); }
    fs.writeFileSync(path.join(RES, '21-r1-escritorio-datos.json'), JSON.stringify(data, null, 1)); t.save();
    try {
    // ---------- F-025: Skip to summary ----------
    await page.goto('about:blank'); await open(page, BASE); await settle(page, 300);
    await page.keyboard.press('Tab'); const f1 = await page.evaluate(() => document.activeElement.textContent.trim());
    await page.keyboard.press('Tab'); const f2 = await page.evaluate(() => ({ text: document.activeElement.textContent.trim(), href: document.activeElement.getAttribute('href'), box: document.activeElement.getBoundingClientRect().toJSON() }));
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'r1-F025-skip-foco.png') });
    await page.keyboard.press('Enter'); await sleep(500);
    const f3 = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); const tg = document.querySelector(location.hash || '#x'); const tr = tg?.getBoundingClientRect(); return { hash: location.hash, active: a.id || a.tagName, activeVisible: r.width > 0 && r.height > 0, targetVisible: !!tr && tr.width > 0 && tr.height > 0 }; });
    await page.keyboard.press('Tab'); const f4 = await page.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim().slice(0, 40));
    data[`F025_p${pass}`] = { f1, f2, f3, f4 };
    t.ok(/skip to options/i.test(f1) && /skip to summary/i.test(f2.text), `${P} F-025: los dos enlaces de salto son las primeras paradas`, { f1, f2 });
    t.ok(f3.targetVisible, `${P} F-025: «Skip to summary» lleva a un destino visible`, f3);
    t.ok(f3.active !== 'BODY' && f3.activeVisible, `${P} F-025: el foco queda en el destino`, { f3, siguienteTab: f4 });

    } catch (e) { t.ok(false, `${P} EXCEPCIÓN del script en una sección`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `r1-escritorio-EXC-p${pass}-${Date.now() % 100000}.png`) }).catch(() => {}); }
    fs.writeFileSync(path.join(RES, '21-r1-escritorio-datos.json'), JSON.stringify(data, null, 1)); t.save();
    try {
    // ---------- F-033: foco tapado; F-034: indicador de foco en Technical data ----------
    await page.goto('about:blank'); await open(page, BASE); await settle(page, 300);
    const stops = [];
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab'); await sleep(90);
      const s = await page.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return null; let e = a; if (a.tagName === 'INPUT' && a.classList.contains('vh')) e = document.querySelector(`label[for="${CSS.escape(a.id)}"]`) || a; const r = e.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2; const top = document.elementFromPoint(cx, cy); const cs = getComputedStyle(a); const ls = getComputedStyle(e); return { id: a.id || a.textContent.trim().slice(0, 30), tag: a.tagName, inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, covered: !(top && (e.contains(top) || top.contains(e))), topIs: top ? (top.id || top.className) : null, outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 ? `${cs.outlineWidth} ${cs.outlineColor}` : (ls.outlineStyle !== 'none' && parseFloat(ls.outlineWidth) > 0 ? `label ${ls.outlineWidth}` : (cs.boxShadow !== 'none' ? 'shadow' : (ls.boxShadow !== 'none' ? 'label-shadow' : null))), box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }; });
      if (!s) break; stops.push(s);
      if (stops.length > 3 && s.id === stops[0].id) break;
    }
    data[`tab_p${pass}`] = stops;
    const cov = stops.filter((s) => !/^Skip/.test(s.id) && (s.covered || !s.inView));
    t.ok(cov.length === 0, `${P} F-033: ninguna parada de Tab queda tapada o fuera de la vista (paso 1, 1366×800)`, cov);
    const noRing = stops.filter((s) => !s.outline && !/^Skip/.test(s.id));
    t.ok(noRing.length === 0, `${P} foco visible en cada parada de Tab`, noRing);
    await page.click('#tab-technical'); await sleep(400);
    await page.focus('#tab-technical'); await page.keyboard.press('Tab'); await sleep(200);
    const f34 = await page.evaluate(() => { const a = document.activeElement; const cs = getComputedStyle(a); return { id: a.id, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow, tabindex: a.getAttribute('tabindex') }; });
    if (pass === 1) await page.screenshot({ path: path.join(CAP, 'r1-F034-tech-foco.png') });
    t.ok(f34.id !== 'pane-technical' || (!/^none/.test(f34.outline) && !/ 0px /.test(f34.outline)) || f34.shadow !== 'none', `${P} F-034: el panel Technical data, si recibe foco, lo muestra`, f34);
    data[`F034_p${pass}`] = f34;
    await page.click('#tab-configure'); await sleep(200);

    } catch (e) { t.ok(false, `${P} EXCEPCIÓN del script en una sección`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `r1-escritorio-EXC-p${pass}-${Date.now() % 100000}.png`) }).catch(() => {}); }
    fs.writeFileSync(path.join(RES, '21-r1-escritorio-datos.json'), JSON.stringify(data, null, 1)); t.save();
    try {
    // ---------- F-027: letra base 200 % ----------
    const sizes = async () => page.evaluate(() => Object.fromEntries([['title', '#step-title'], ['card', '.model-card b'], ['price', '#price-total'], ['btn', '#step-next'], ['small', '.model-card small']].map(([k, s]) => [k, getComputedStyle(document.querySelector(s)).fontSize])));
    const sz0 = await sizes();
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); await sleep(400);
    const sz1 = await sizes();
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    data[`F027_p${pass}`] = { sz0, sz1 };
    t.ok(Object.keys(sz0).some((k) => parseFloat(sz1[k]) > parseFloat(sz0[k]) * 1.2), `${P} F-027: el texto crece con la letra base del navegador`, { sz0, sz1 });

    } catch (e) { t.ok(false, `${P} EXCEPCIÓN del script en una sección`, String(e.stack || e).slice(0, 500)); await page.screenshot({ path: path.join(CAP, `r1-escritorio-EXC-p${pass}-${Date.now() % 100000}.png`) }).catch(() => {}); }
    fs.writeFileSync(path.join(RES, '21-r1-escritorio-datos.json'), JSON.stringify(data, null, 1)); t.save();
    try {
    // ---------- F-016: «copied» aunque falle ----------
    const c2 = await browser.newContext({ viewport: { width: 1366, height: 800 } });
    await c2.addInitScript(() => { try { localStorage.setItem('kobzarenko-tzp-quality', 'low'); localStorage.setItem('kobzarenko-tzp-help-seen', '1'); } catch {} try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')), readText: () => Promise.reject(new Error('denied')) }, configurable: true }); } catch {} const oe = document.execCommand.bind(document); document.execCommand = (c, ...a) => (c === 'copy' ? false : oe(c, ...a)); });
    const p2 = await c2.newPage();
    await open(p2, urlFor({ model: 'TZP-46', extensions: 1 })); await sleep(800);
    await p2.click('#share-button'); await sleep(600); await p2.click('#share-copy'); await sleep(700);
    const sh = await p2.evaluate(() => ({ btn: document.querySelector('#share-copy').textContent.trim(), toasts: [...document.querySelectorAll('#toast .toast-item')].map((e) => e.textContent.trim()), live: document.querySelector('#live').textContent.trim(), dialogText: document.querySelector('#share-modal').innerText.replace(/\s+/g, ' ').trim(), selected: (() => { const i = document.querySelector('#share-url'); return i.selectionStart === 0 && i.selectionEnd === i.value.length && i.value.length > 0; })(), focus: document.activeElement.id }));
    if (pass === 1) await p2.screenshot({ path: path.join(CAP, 'r1-F016-share-sin-copiar.png') });
    await p2.keyboard.press('Escape'); await sleep(300);
    await p2.click('#summary-button'); await sleep(900); await p2.click('#summary-copy'); await sleep(700);
    const sc = await p2.evaluate(() => ({ btn: document.querySelector('#summary-copy').textContent.trim(), toasts: [...document.querySelectorAll('#toast .toast-item')].map((e) => e.textContent.trim()), live: document.querySelector('#live').textContent.trim() }));
    if (pass === 1) await p2.screenshot({ path: path.join(CAP, 'r1-F016-summary-sin-copiar.png') });
    data[`F016_p${pass}`] = { sh, sc };
    const saysCopied = (o) => /copied/i.test([o.btn, ...(o.toasts || []), o.live].join(' ')) && !/not|could ?n.t|unable|failed|manual/i.test([o.btn, ...(o.toasts || []), o.live].join(' '));
    t.ok(!saysCopied(sh), `${P} F-016: «Copy link» no dice «copied» si el navegador no pudo copiar`, sh);
    t.ok(!saysCopied(sc), `${P} F-016: «Copy summary» no dice «copied» si el navegador no pudo copiar`, sc);
    await c2.close();

    // consola
    const errs = log.console.filter((c) => c.type === 'error');
    t.ok(errs.length === 0 && log.pageerror.length === 0, `${P} consola sin errores`, { errs: errs.slice(0, 5), pe: log.pageerror.slice(0, 5) });
    t.ok(log.bad.length === 0 && log.third.length === 0, `${P} red sin 4xx/5xx ni terceros`, { bad: log.bad.slice(0, 5), third: log.third.slice(0, 5) });
  } catch (e) { t.ok(false, `${P} EXCEPCIÓN del script`, String(e.stack || e).slice(0, 700)); await page.screenshot({ path: path.join(CAP, `r1-escritorio-EXC-p${pass}.png`) }).catch(() => {}); }
  await ctx.close();
  fs.writeFileSync(path.join(RES, '21-r1-escritorio-datos.json'), JSON.stringify(data, null, 1));
  t.save();
}
await browser.close();
t.save();
