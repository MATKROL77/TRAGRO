// Accesibilidad: axe-core (del node_modules del proyecto, solo lectura), contraste calculado, orden de tabulación, foco visible, roles y nombres, teclado, zoom 150 % y 200 %.
// Uso: node 110-a11y.mjs [axe|contraste|tab|roles|zoom|all]
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, urlFor, CAP, RES, CFG, price, parseMoney, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const part = process.argv[2] || 'all';
const t = new Tally('110-a11y' + (part === 'all' ? '' : '-' + part));
const AXE = '/home/user/tragro/kobzarenko-demo/node_modules/axe-core/axe.min.js';
const axeSrc = fs.existsSync(AXE) ? fs.readFileSync(AXE, 'utf8') : null;
const browser = await launch();
const on = (p) => part === 'all' || part === p;
const dump = {};

// estados de la página a evaluar
const STATES = [
  ['paso 1 Model', async (p) => { await p.click('.step-btn[data-step=model]'); }],
  ['paso 2 Rear unit', async (p) => { await p.click('.step-btn[data-step=rear_unit]'); }],
  ['paso 3 Body', async (p) => { await p.click('.step-btn[data-step=body]'); }],
  ['paso 4 Running gear', async (p) => { await p.click('.step-btn[data-step=running_gear]'); }],
  ['paso 5 Summary', async (p) => { await p.click('.step-btn[data-step=finish]'); }],
  ['Technical data', async (p) => { await p.click('#tab-technical'); }, async (p) => { await p.click('#tab-configure'); }],
  ['diálogo Price details', async (p) => { await p.click('#price-details-btn, #pricebox .pcard-main, #price-total').catch(() => {}); if (!(await p.evaluate(() => document.querySelector('#price-details').open))) await p.evaluate(() => document.querySelector('#price-details').showModal()); }, 'esc'],
  ['diálogo Summary', async (p) => { await p.click('#summary-button'); }, 'esc'],
  ['diálogo Share', async (p) => { await p.click('#share-button'); }, 'esc'],
  ['diálogo Order', async (p) => { await p.click('#quote-button'); }, 'esc'],
  ['diálogo Order con errores', async (p) => { await p.click('#quote-button'); await sleep(400); await p.click('dialog.quote button[type=submit]'); }, 'esc'],
  ['comparador vacío', async (p) => { await p.evaluate(() => localStorage.removeItem('kobzarenko-tzp:compare:v1')); await p.click('#compare-fab'); }, 'esc'],
  ['comparador con A y B', async (p) => { await p.click('#save-compare-btn'); await sleep(700); await p.evaluate(() => window.__kz.set({ model: 'TZP-27', rear_unit: 'manure_spreader' })); await sleep(1500); await p.click('#save-compare-btn'); await sleep(700); if (!(await p.evaluate(() => document.querySelector('#compare').open))) await p.click('#compare-fab'); }, 'esc'],
  ['comparador · modelos', async (p) => { await p.click('#compare-fab'); await sleep(500); await p.click('#cmpx-tab-models'); }, 'esc'],
  ['diálogo Credits', async (p) => { await p.click('#more-btn'); await sleep(300); await p.click('#credits-btn'); }, 'esc'],
  ['menú Cameras abierto', async (p) => { await p.click('#cam-btn'); }, 'esc'],
  ['menú ··· abierto', async (p) => { await p.click('#more-btn'); }, 'esc'],
  ['Dimensions + secuencia en marcha', async (p) => { await p.click('[data-view=show_dimensions]'); await sleep(600); await p.click('#action-btn'); await sleep(1500); }, async (p) => { await p.click('#action-btn'); await sleep(500); await p.click('[data-view=show_dimensions]'); }],
  ['aviso (toast) visible', async (p) => { await p.click('.step-btn[data-step=rear_unit]'); await sleep(300); await p.click('label[for=opt-rear_unit-reloading_auger]'); await sleep(300); }, async (p) => { await p.click('label[for=opt-rear_unit-tailgate]'); }],
];
const leave = async (p, how) => { if (how === 'esc') { for (let i = 0; i < 3; i++) { if (await p.evaluate(() => !!document.querySelector('dialog[open]') || [...document.querySelectorAll('.pop')].some((x) => !x.hidden))) { await p.keyboard.press('Escape'); await sleep(350); } } } else if (typeof how === 'function') await how(p); await sleep(300); };

// ---------- 1. axe-core
if (on('axe')) {
  if (!axeSrc) t.note('NO SE PUDO PROBAR axe-core: no está en node_modules del proyecto');
  else {
    for (const [vpName, ctxOpts] of [['escritorio 1366×800', {}], ['celular 390×844', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
      const { ctx, page, log } = await newPage(browser, ctxOpts);
      await open(page, BASE);
      await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:last-config'); localStorage.removeItem('kobzarenko-tzp:compare:v1'); });
      await page.evaluate(axeSrc);
      const ver = await page.evaluate(() => window.axe.version);
      t.note(`axe-core ${ver} cargado (${vpName})`);
      const agg = {};
      for (const [name, enter, exit] of STATES) {
        const W = `[axe · ${vpName} · ${name}]`;
        try {
          await enter(page); await sleep(900);
          if (!(await page.evaluate(() => !!window.axe))) await page.evaluate(axeSrc);
          const res = await page.evaluate(async () => { const r = await window.axe.run(document, { resultTypes: ['violations', 'incomplete', 'passes'], runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } }); const slim = (x) => ({ id: x.id, impact: x.impact, help: x.help, tags: x.tags.filter((g) => /^wcag\d|best/.test(g)).join(','), nodes: x.nodes.slice(0, 8).map((n) => ({ target: n.target.join(' '), html: n.html.slice(0, 160), msg: (n.failureSummary || '').replace(/\s+/g, ' ').slice(0, 260), data: n.any?.[0]?.data && (n.any[0].data.contrastRatio ? { ratio: n.any[0].data.contrastRatio, fg: n.any[0].data.fgColor, bg: n.any[0].data.bgColor, size: n.any[0].data.fontSize, exp: n.any[0].data.expectedContrastRatio } : undefined) })), n: x.nodes.length }); return { violations: r.violations.map(slim), incomplete: r.incomplete.map(slim), passes: r.passes.map((x) => x.id) }; });
          for (const id of res.passes) t.ok(true, `${W} regla ${id}`);
          for (const v of res.violations) { t.ok(false, `${W} regla ${v.id} (${v.impact}): ${v.help} — ${v.n} elemento(s)`, v.nodes.slice(0, 4)); (agg[v.id] ||= { impact: v.impact, help: v.help, tags: v.tags, states: [], nodes: [] }).states.push(name); agg[v.id].nodes.push(...v.nodes.slice(0, 4).map((n) => ({ state: name, ...n }))); }
          dump[`${vpName} · ${name}`] = { violations: res.violations, incomplete: res.incomplete.map((x) => ({ id: x.id, n: x.n, nodes: x.nodes.slice(0, 3) })), passes: res.passes.length };
          if (res.violations.length) await page.screenshot({ path: path.join(CAP, `a11y-axe-${vpName.split(' ')[0]}-${name.replace(/\W+/g, '_')}.png`) });
          await leave(page, exit);
        } catch (e) { t.note(`${W} no se pudo evaluar`, String(e).slice(0, 200)); await leave(page, 'esc').catch(() => {}); }
      }
      t.note(`axe · ${vpName}: reglas con violaciones`, Object.fromEntries(Object.entries(agg).map(([k, v]) => [k, { impact: v.impact, estados: v.states.length }])));
      dump[`RESUMEN ${vpName}`] = agg;
      fs.writeFileSync(path.join(RES, '110-axe-dump.json'), JSON.stringify(dump, null, 1));
      await ctx.close(); t.save();
    }
  }
}

// ---------- 2. contraste calculado (propio, además de axe)
if (on('contraste')) {
  const { ctx, page } = await newPage(browser);
  await open(page, BASE);
  const measure = () => page.evaluate(() => {
    const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
    const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
    const bgOf = (el) => { const layers = []; let e = el; let uncertain = false; while (e && e.nodeType === 1) { const s = getComputedStyle(e); if (s.backgroundImage && s.backgroundImage !== 'none') uncertain = true; const c = parse(s.backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 0.999) break; } if (s.backdropFilter && s.backdropFilter !== 'none') uncertain = true; if (e.tagName === 'DIALOG' || s.position === 'fixed') { /* sigue: puede estar sobre el visor */ } e = e.parentElement; } let base = { r: 255, g: 255, b: 255, a: 1 }; if (!layers.length || layers[layers.length - 1].a < 0.999) uncertain = uncertain || !!el.closest('#viewer, #stage, .viewer'); for (const l of layers.reverse()) base = over(l, base); return { bg: base, uncertain }; };
    const root = [...document.querySelectorAll('dialog')].find((d) => d.open) || document.body;
    const out = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (w.nextNode()) {
      const n = w.currentNode; if (!n.nodeValue.trim()) continue; const el = n.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
      const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
      if (r.width < 2 || r.height < 2 || s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) continue;
      if (el.closest('.vh, .sr-only, [hidden], [aria-hidden=true]') || (root === document.body && el.closest('dialog'))) continue;
      let op = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
      const fg0 = parse(s.color); if (!fg0) continue; const { bg, uncertain } = bgOf(el);
      const fg = over({ ...fg0, a: fg0.a * op }, bg);
      const L1 = lum(fg), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const size = parseFloat(s.fontSize), bold = Number(s.fontWeight) >= 700; const large = size >= 24 || (size >= 18.66 && bold);
      const disabled = !!el.closest('[disabled], [aria-disabled=true], .is-off, .is-disabled') || (el.closest('label') && document.getElementById(el.closest('label').htmlFor || '')?.disabled);
      out.push({ text: n.nodeValue.trim().slice(0, 40), sel: (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '')), ratio: Math.round(ratio * 100) / 100, need: large ? 3 : 4.5, size, bold, fg: `rgb(${Math.round(fg.r)},${Math.round(fg.g)},${Math.round(fg.b)})`, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`, uncertain, disabled, op: Math.round(op * 100) / 100 });
    }
    // contraste de bordes de controles (no texto) 3:1
    return out;
  });
  const contrastDump = {};
  for (const [name, enter, exit] of STATES) {
    const W = `[contraste · ${name}]`;
    try {
      await enter(page); await sleep(800);
      const rows = await measure();
      contrastDump[name] = rows.filter((r) => r.ratio < r.need);
      const groups = new Map();
      for (const r of rows) { if (r.uncertain) continue; const k = `${r.sel}|${r.fg}|${r.bg}|${r.need}|${r.disabled}`; if (!groups.has(k)) groups.set(k, { ...r, n: 0 }); groups.get(k).n++; }
      let unc = rows.filter((r) => r.uncertain).length;
      for (const g of groups.values()) {
        if (g.disabled) { if (g.ratio < g.need) t.note(`${W} control deshabilitado con contraste ${g.ratio}:1 (exento por norma)`, { sel: g.sel, text: g.text }); continue; }
        t.ok(g.ratio >= g.need, `${W} ${g.sel} «${g.text}» ${g.fg} sobre ${g.bg}, ${g.size}px: ${g.ratio}:1 (mínimo ${g.need})`, { n: g.n });
      }
      t.note(`${W} textos medidos ${rows.length}, sobre fondo no uniforme (medidos aparte por imagen): ${unc}`);
      await leave(page, exit);
    } catch (e) { t.note(`${W} no se pudo medir`, String(e).slice(0, 200)); await leave(page, 'esc').catch(() => {}); }
  }
  fs.writeFileSync(path.join(RES, '110-contraste-dump.json'), JSON.stringify(contrastDump, null, 1));
  // elementos sobre el visor 3D: medir por imagen (color dominante = fondo; color más alejado con ≥2 % = texto)
  await page.click('.step-btn[data-step=model]'); await page.click('[data-view=show_dimensions]'); await sleep(1500);
  const overlay = await page.evaluate(() => [...document.querySelectorAll('.labels .dim-label, #view-tools button, #view-tools [role=radio], .help-pill, #help-pill, .pcard-collapse, #pricebox .price-note, #pricebox small, #action-btn, #compare-fab, #save-compare-btn, .viewer-note, .scene-note')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && e.textContent.trim(); }).map((e, i) => { e.dataset.auditIdx = i; const r = e.getBoundingClientRect(); return { i, text: e.textContent.trim().slice(0, 30), sel: e.id ? '#' + e.id : e.className.toString().split(' ')[0], x: r.x, y: r.y, w: r.width, h: r.height, size: parseFloat(getComputedStyle(e).fontSize), bold: Number(getComputedStyle(e).fontWeight) >= 700 }; }));
  const lumRGB = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  for (const o of overlay) {
    try {
      const buf = await page.screenshot({ clip: { x: Math.max(0, o.x), y: Math.max(0, o.y), width: Math.max(2, o.w), height: Math.max(2, o.h) } });
      const hist = await page.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; const m = new Map(); for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 3) + ',' + (d[i + 1] >> 3) + ',' + (d[i + 2] >> 3); m.set(k, (m.get(k) || 0) + 1); } const tot = d.length / 4; return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, n]) => ({ rgb: k.split(',').map((v) => Number(v) * 8 + 4), share: n / tot })); }, buf.toString('base64'));
      const bg = hist[0]; const Lb = lumRGB(...bg.rgb);
      let best = 1, fg = null; for (const h of hist) { if (h.share < 0.012) continue; const L = lumRGB(...h.rgb); const r = (Math.max(L, Lb) + 0.05) / (Math.min(L, Lb) + 0.05); if (r > best) { best = r; fg = h; } }
      const need = o.size >= 24 || (o.size >= 18.66 && o.bold) ? 3 : 4.5;
      t.ok(best >= need, `[contraste por imagen] ${o.sel} «${o.text}» ${o.size}px: ≈${best.toFixed(2)}:1 (mínimo ${need})`, { bg: bg.rgb, fg: fg?.rgb });
    } catch (e) { t.note(`[contraste por imagen] ${o.sel}: no se pudo medir`, String(e).slice(0, 120)); }
  }
  await page.screenshot({ path: path.join(CAP, 'a11y-contraste-visor.png') });
  await ctx.close(); t.save();
}

// ---------- 3. orden de tabulación y foco visible
if (on('tab')) {
  const { ctx, page } = await newPage(browser);
  await open(page, BASE);
  await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement?.blur(); });
  await page.mouse.click(5, 5).catch(() => {});
  const info = () => page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return { body: true }; const r = e.getBoundingClientRect(); const lab = e.tagName === 'INPUT' ? document.querySelector(`label[for="${CSS.escape(e.id)}"]`) : null; const rr = lab ? lab.getBoundingClientRect() : r; const s = getComputedStyle(e); const ls = lab ? getComputedStyle(lab) : null; return { tag: e.tagName.toLowerCase(), id: e.id, cls: typeof e.className === 'string' ? e.className.split(' ')[0] : '', role: e.getAttribute('role'), type: e.type, name: (e.getAttribute('aria-label') || (lab ? lab.textContent : e.textContent) || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 40), x: Math.round(rr.x), y: Math.round(rr.y + window.scrollY), w: Math.round(rr.width), h: Math.round(rr.height), vx: rr.x, vy: rr.y, inView: rr.top >= 0 && rr.bottom <= innerHeight && rr.left >= 0 && rr.right <= innerWidth, tabindex: e.getAttribute('tabindex'), outline: s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineColor, shadow: s.boxShadow.slice(0, 60), labOutline: ls ? ls.outlineStyle + ' ' + ls.outlineWidth + ' ' + ls.outlineColor : null, labShadow: ls ? ls.boxShadow.slice(0, 60) : null, fv: e.matches(':focus-visible'), covered: (() => { const cx = rr.x + rr.width / 2, cy = rr.y + rr.height / 2; const top = document.elementFromPoint(cx, cy); return top && !(e.contains(top) || top.contains(e) || (lab && (lab.contains(top) || top.contains(lab)))) ? (top.id || top.className || top.tagName).toString().slice(0, 30) : null; })() }; });
  const runTab = async (label, max, ctxSel) => {
    const seq = []; const seenKeys = new Set();
    for (let i = 0; i < max; i++) {
      await page.keyboard.press('Tab'); await sleep(120);
      const f = await info();
      if (f.body) { seq.push({ body: true }); if (seq.filter((x) => x.body).length > 2) break; continue; }
      const key = f.tag + '#' + f.id + '|' + f.name + '|' + f.x + ',' + f.y;
      if (seenKeys.has(key)) break; seenKeys.add(key);
      // foco visible: comparar imagen con y sin foco
      let diff = null;
      if (f.w > 0 && f.h > 0) {
        await sleep(200);
        const now = await page.evaluate(() => { const e = document.activeElement; const lab = e.tagName === 'INPUT' ? document.querySelector(`label[for="${CSS.escape(e.id)}"]`) : null; const r = (lab || e).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
        const clip = { x: Math.max(0, now.x - 6), y: Math.max(0, now.y - 6), width: Math.min(1366 - Math.max(0, now.x - 6), now.w + 12), height: Math.min(800 - Math.max(0, now.y - 6), now.h + 12) };
        if (clip.width > 2 && clip.height > 2 && clip.y < 800 && clip.x < 1366) {
          const a = await page.screenshot({ clip });
          await page.evaluate(() => { window.__af = document.activeElement; window.__af.blur(); }); await sleep(120);
          const b = await page.screenshot({ clip });
          await page.evaluate(() => window.__af.focus({ preventScroll: true })); await sleep(60);
          diff = await page.evaluate(async ([A, B]) => { const load = async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; }; const a = await load(A), b = await load(B); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n; }, [a.toString('base64'), b.toString('base64')]);
        }
      }
      seq.push({ ...f, diff });
    }
    return seq;
  };
  const report = (label, seq) => {
    const els = seq.filter((s) => !s.body);
    t.note(`${label}: orden de tabulación (${els.length} paradas)`, els.map((e) => `${e.id ? '#' + e.id : e.tag + '.' + e.cls}«${e.name.slice(0, 18)}»`).join(' › ').slice(0, 1500));
    for (const e of els) {
      const nm = `${e.id ? '#' + e.id : e.tag + '.' + e.cls} «${e.name}»`;
      t.ok(e.w > 0 && e.h > 0, `${label}: ${nm} recibe foco y es visible (no es un control oculto)`, e);
      t.ok(e.name.length > 0, `${label}: ${nm} tiene nombre accesible`, e);
      t.ok(e.inView, `${label}: ${nm} queda dentro de la ventana al recibir foco`, { x: e.vx, y: e.vy, w: e.w, h: e.h });
      t.ok(!e.covered, `${label}: ${nm} no queda tapado por otro elemento al recibir foco`, e.covered);
      t.ok(e.diff === null ? /solid|auto|double/.test(e.outline) || e.shadow !== 'none' : e.diff >= 20, `${label}: ${nm} muestra un indicador de foco visible`, { diffPx: e.diff, outline: e.outline, shadow: e.shadow, labOutline: e.labOutline });
      t.ok(!(Number(e.tabindex) > 0), `${label}: ${nm} no usa tabindex positivo`, e.tabindex);
    }
    return els;
  };
  // página principal, paso 1
  let els = report('[tab · página, paso 1]', await runTab('p1', 90));
  dump.tabPage = els;
  if (els.length) {
    t.ok(/skip/i.test(els[0].name), '[tab] la primera parada es un enlace «Skip to…»', els[0]);
    // orden lógico: bloques principales
    const idx = (re) => els.findIndex((e) => re.test(e.id + ' ' + e.name + ' ' + e.cls));
    const order = { pasos: idx(/step-btn|^Model$|1 Model/i), opciones: idx(/opt-model|TZP-/), siguiente: idx(/step-next|^Next/i) };
    t.ok(order.opciones > -1 && order.siguiente > order.opciones, '[tab] las opciones del paso vienen antes que «Next»', order);
    t.note('[tab] posiciones de bloques', { ...order, visor: idx(/cam-btn|Cameras/i), precio: idx(/price|Price details/i), tabs: idx(/tab-configure|tab-technical/) });
  }
  // el enlace de salto funciona
  await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement?.blur(); }); await page.mouse.click(5, 5).catch(() => {});
  await page.keyboard.press('Tab'); await sleep(200);
  const sk = await info();
  if (/skip/i.test(sk.name || '')) { await page.keyboard.press('Enter'); await sleep(400); await page.keyboard.press('Tab'); await sleep(200); const af = await info(); t.ok(!af.body && !/cam-btn|view|capture|fullscreen|action/i.test(af.id + af.cls), '[tab] «Skip» lleva el foco al contenido (el siguiente Tab cae en el configurador, no en la barra del visor)', af); t.note('[tab] tras Skip + Tab el foco queda en', af); }
  // grupos de radio con flechas y espacio (teclado real)
  await page.click('.step-btn[data-step=rear_unit]'); await sleep(400);
  await page.focus('#opt-rear_unit-tailgate'); await page.keyboard.press('ArrowDown'); await settle(page, 300);
  let s = await page.evaluate(() => ({ ru: window.__kz.selection.rear_unit, total: window.__kz.total, act: document.activeElement.id, live: document.querySelector('#live').textContent.trim() }));
  t.ok(s.ru === 'reloading_auger' && s.total === price({ rear_unit: 'reloading_auger' }).total, '[teclado] flecha abajo en el grupo Rear unit elige la opción siguiente y actualiza el precio', s);
  await page.keyboard.press('ArrowUp'); await settle(page, 300);
  await page.keyboard.press('Tab'); await sleep(200);
  s = await info();
  t.note('[teclado] Tab después del grupo Rear unit cae en', s);
  await page.focus('#opt-shaft_set'); await page.keyboard.press('Space'); await settle(page, 300);
  s = await page.evaluate(() => ({ sh: window.__kz.selection.shaft_set, total: window.__kz.total }));
  t.ok(s.sh === true && s.total === 55500 + 1200, '[teclado] Espacio marca «Shaft set» y suma 1.200', s);
  await page.keyboard.press('Space'); await settle(page, 300);
  // pasos con teclado
  await page.focus('.step-btn[data-step=body]'); await page.keyboard.press('Enter'); await sleep(400);
  s = await page.evaluate(() => ({ step: window.__kz.state().step, act: document.activeElement.id || document.activeElement.className, cur: document.querySelector('.step-btn[aria-current]')?.dataset.step, title: document.querySelector('#step-title')?.textContent.trim() }));
  t.ok(s.step === 2 && s.cur === 'body', '[teclado] Enter sobre un paso lo abre y lo marca como actual (aria-current)', s);
  await page.focus('#step-next'); await page.keyboard.press('Enter'); await sleep(500);
  s = await page.evaluate(() => ({ step: window.__kz.state().step, act: (document.activeElement.id || document.activeElement.tagName), actText: document.activeElement.textContent.trim().slice(0, 40), body: document.activeElement === document.body }));
  t.ok(s.step === 3, '[teclado] Enter en «Next» avanza de paso', s);
  t.ok(!s.body, '[teclado] tras «Next» el foco no se pierde (no vuelve al inicio del documento)', s);
  t.note('[teclado] foco después de «Next»', s);
  // pestañas con flechas
  await page.focus('#tab-configure'); await page.keyboard.press('ArrowRight'); await sleep(400);
  s = await page.evaluate(() => ({ act: document.activeElement.id, sel: document.querySelector('#tab-technical').getAttribute('aria-selected'), pane: !document.querySelector('#pane-technical').hidden }));
  t.ok(s.act === 'tab-technical', '[teclado] flecha derecha pasa de la pestaña Configure a Technical data', s);
  if (!s.pane) { await page.keyboard.press('Enter'); await sleep(300); }
  s = await page.evaluate(() => ({ pane: !document.querySelector('#pane-technical').hidden, sel: document.querySelector('#tab-technical').getAttribute('aria-selected') }));
  t.ok(s.pane && s.sel === 'true', '[teclado] la pestaña Technical data se activa con teclado', s);
  els = report('[tab · Technical data]', await runTab('tech', 30));
  await page.click('#tab-configure');
  // dentro de cada diálogo
  for (const [name, opener, sel] of [['Order', '#quote-button', 'dialog.quote'], ['Summary', '#summary-button', '#summary-modal'], ['Compare', '#compare-fab', '#compare']]) {
    await page.focus(opener); await page.keyboard.press('Enter'); await sleep(700);
    const seq = await runTab(name, 30);
    const inside = await page.evaluate((sel) => !!document.querySelector(sel)?.open, sel);
    if (inside) report(`[tab · diálogo ${name}]`, seq);
    await leave(page, 'esc');
  }
  await page.screenshot({ path: path.join(CAP, 'a11y-foco.png') });
  await ctx.close(); t.save();
}

// ---------- 4. roles, nombres y estructura
if (on('roles')) {
  const { ctx, page } = await newPage(browser);
  await open(page, BASE);
  const r = await page.evaluate(() => {
    const vis = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
    const name = (e) => (e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') || '').split(' ').map((i) => document.getElementById(i)?.textContent || '').join(' ') || (e.labels && [...e.labels].map((l) => l.textContent).join(' ')) || e.textContent || e.getAttribute('title') || e.getAttribute('alt') || '').trim().replace(/\s+/g, ' ');
    const q = (s) => [...document.querySelectorAll(s)];
    return {
      lang: document.documentElement.lang, title: document.title, h1: q('h1').map((h) => h.textContent.trim()), headings: q('h1,h2,h3,h4').filter(vis).map((h) => h.tagName + ' ' + h.textContent.trim().slice(0, 40)),
      landmarks: { main: q('main,[role=main]').length, nav: q('nav,[role=navigation]').map((n) => name(n).slice(0, 30) || '(sin nombre)'), header: q('header,[role=banner]').length, footer: q('footer,[role=contentinfo]').length },
      unnamed: q('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=radio], [role=switch], [role=menuitem], [role=menuitemradio]').filter((e) => !name(e) && !e.closest('.hp')).map((e) => e.outerHTML.slice(0, 120)),
      iconOnly: q('button').filter(vis).filter((b) => !b.textContent.trim()).map((b) => ({ id: b.id, label: b.getAttribute('aria-label'), title: b.title })),
      radios: q('#options input[type=radio]').map((i) => ({ name: i.name, grp: i.closest('[role=radiogroup], fieldset') ? (i.closest('fieldset') ? 'fieldset:' + (i.closest('fieldset').querySelector('legend')?.textContent.trim() || '(sin legend)') : 'radiogroup:' + name(i.closest('[role=radiogroup]')).slice(0, 30)) : null })).reduce((a, x) => { a[x.name] = x.grp; return a; }, {}),
      checks: q('#options input[type=checkbox]').map((i) => ({ id: i.id, name: name(i).slice(0, 60), describedby: i.getAttribute('aria-describedby') })),
      disabledExplained: q('#options input:disabled').map((i) => ({ id: i.id, describedby: i.getAttribute('aria-describedby'), desc: (i.getAttribute('aria-describedby') || '').split(' ').map((d) => document.getElementById(d)?.textContent.trim()).join(' ').slice(0, 80), labelText: document.querySelector(`label[for="${CSS.escape(i.id)}"]`)?.textContent.trim().replace(/\s+/g, ' ').slice(0, 90) })),
      steps: q('.step-btn').map((b) => ({ step: b.dataset.step, current: b.getAttribute('aria-current'), name: name(b).slice(0, 40) })), stepsNav: (() => { const n = document.querySelector('.step-btn')?.closest('nav, [role=navigation], [role=tablist], ol, ul'); return n ? n.tagName + ' ' + (n.getAttribute('aria-label') || '') : null; })(),
      tabs: q('[role=tab]').map((b) => ({ id: b.id, selected: b.getAttribute('aria-selected'), controls: b.getAttribute('aria-controls'), panelOk: !!document.getElementById(b.getAttribute('aria-controls') || '')?.matches('[role=tabpanel]'), inList: !!b.closest('[role=tablist]') })),
      dialogs: q('dialog').map((d) => ({ id: d.id || d.className, labelledby: d.getAttribute('aria-labelledby'), label: d.getAttribute('aria-label'), titleOk: !!(d.getAttribute('aria-label') || document.getElementById(d.getAttribute('aria-labelledby') || '')), closeName: name(d.querySelector('.modal-close, button[value=cancel]') || document.body).slice(0, 20) })),
      live: q('[aria-live], [role=status], [role=alert]').map((e) => ({ id: e.id || e.className.toString().split(' ')[0], live: e.getAttribute('aria-live'), role: e.getAttribute('role'), atomic: e.getAttribute('aria-atomic') })),
      canvas: q('canvas').map((c) => ({ role: c.getAttribute('role'), label: c.getAttribute('aria-label'), tabindex: c.getAttribute('tabindex'), desc: c.getAttribute('aria-describedby'), parentRole: c.parentElement.getAttribute('role'), parentLabel: c.parentElement.getAttribute('aria-label') })),
      toggles: q('#view-tools button, .tb button').filter(vis).map((b) => ({ id: b.id || b.dataset.view || b.dataset.env, name: name(b).slice(0, 30), pressed: b.getAttribute('aria-pressed'), expanded: b.getAttribute('aria-expanded'), haspopup: b.getAttribute('aria-haspopup'), controls: b.getAttribute('aria-controls'), role: b.getAttribute('role'), checked: b.getAttribute('aria-checked') })),
      price: { el: document.querySelector('#price-total')?.tagName, live: document.querySelector('#price-total')?.closest('[aria-live]') ? 'dentro de región viva' : 'no', label: name(document.querySelector('#price-total')?.parentElement || document.body).slice(0, 60) },
      imgs: q('img').map((i) => ({ alt: i.getAttribute('alt'), src: (i.getAttribute('src') || '').slice(0, 30), vis: vis(i) })),
      tables: q('table').map((tb) => ({ caption: tb.querySelector('caption')?.textContent.trim().slice(0, 40) || tb.getAttribute('aria-label') || tb.getAttribute('aria-labelledby'), ths: tb.querySelectorAll('th').length, scope: tb.querySelectorAll('th[scope]').length })),
      meta: { viewport: document.querySelector('meta[name=viewport]')?.content },
      dupIds: (() => { const m = {}; q('[id]').forEach((e) => { m[e.id] = (m[e.id] || 0) + 1; }); return Object.entries(m).filter(([, n]) => n > 1).map(([k]) => k); })(),
    };
  });
  dump.roles = r;
  t.ok(r.lang === 'en', '[estructura] <html lang="en"> (la interfaz está en inglés)', r.lang);
  t.ok(r.title && /kobzarenko/i.test(r.title), '[estructura] la página tiene título que nombra el producto', r.title);
  t.ok(r.h1.length === 1, '[estructura] hay un único h1', r.h1);
  const levels = r.headings.map((h) => Number(h[1])); let jump = null; for (let i = 1; i < levels.length; i++) if (levels[i] - levels[i - 1] > 1) { jump = r.headings[i - 1] + ' → ' + r.headings[i]; break; }
  t.ok(!jump, '[estructura] los títulos no saltan niveles', jump);
  t.note('[estructura] títulos', r.headings);
  t.ok(r.landmarks.main === 1, '[estructura] hay una región principal (main)', r.landmarks);
  t.ok(r.unnamed.length === 0, '[nombres] todos los controles tienen nombre accesible', r.unnamed.slice(0, 6));
  t.ok(r.iconOnly.every((b) => b.label), '[nombres] los botones de solo ícono tienen aria-label', r.iconOnly.filter((b) => !b.label));
  for (const [n, g] of Object.entries(r.radios)) t.ok(!!g && !/sin legend/.test(g) && !/radiogroup:$/.test(g), `[roles] el grupo de opciones «${n}» está agrupado y con nombre`, g);
  for (const d of r.disabledExplained) t.ok(/not available/i.test(d.labelText + ' ' + d.desc), `[roles] la opción deshabilitada ${d.id} explica por qué`, d);
  t.ok(r.steps.filter((s) => s.current).length === 1, '[roles] un solo paso marcado como actual (aria-current)', r.steps);
  t.ok(!!r.stepsNav, '[roles] los pasos están dentro de una navegación/lista con nombre', r.stepsNav);
  for (const tb of r.tabs) t.ok(tb.inList && tb.controls && tb.panelOk && tb.selected !== null, `[roles] pestaña ${tb.id}: tablist + aria-controls + tabpanel + aria-selected`, tb);
  for (const d of r.dialogs) t.ok(d.titleOk, `[roles] diálogo ${d.id}: tiene título accesible`, d);
  t.ok(r.live.some((l) => l.id === 'live' && /polite|assertive/.test(l.live || '') || l.role === 'status'), '[roles] hay una región viva para anunciar cambios de precio', r.live);
  t.ok(r.live.some((l) => /toast/.test(l.id)), '[roles] el aviso (toast) es una región viva', r.live);
  for (const c of r.canvas) t.ok(!!(c.label || c.parentLabel), '[roles] el visor 3D tiene una descripción accesible', c);
  t.note('[roles] visor 3D', r.canvas);
  for (const b of r.toggles) { const stateful = b.pressed !== null || b.expanded !== null || b.checked !== null; if (/dimension|tractor|field|studio|site|cam|more|action|show_/i.test((b.id || '') + b.name)) t.ok(stateful || /action|capture|full/i.test(b.id || ''), `[roles] botón «${b.name}» de la barra del visor expone su estado (pressed/expanded/checked)`, b); }
  t.note('[roles] barra del visor', r.toggles);
  for (const im of r.imgs.filter((i) => i.vis)) t.ok(im.alt !== null, '[nombres] imagen con atributo alt', im);
  for (const tb of r.tables) t.ok(tb.ths > 0, '[roles] tabla con celdas de encabezado', tb);
  t.note('[roles] tablas', r.tables);
  t.ok(r.dupIds.length === 0, '[estructura] no hay ids duplicados', r.dupIds);
  t.ok(!/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/.test(r.meta.viewport || ''), '[estructura] el viewport no bloquea el zoom', r.meta.viewport);
  t.note('[roles] precio', r.price);
  // anuncio del cambio de precio y de reglas
  await page.click('.step-btn[data-step=rear_unit]'); await sleep(300); await page.click('label[for=opt-rear_unit-manure_spreader]'); await sleep(2500);
  const an = await page.evaluate(() => ({ live: document.querySelector('#live').textContent.trim(), toast: document.querySelector('#toast').textContent.trim(), toastRole: document.querySelector('#toast').getAttribute('role'), toastLive: document.querySelector('#toast').getAttribute('aria-live') }));
  t.ok(/70,700/.test(an.live), '[anuncios] el cambio de precio se anuncia en la región viva', an);
  t.ok(/shaft/i.test(an.toast) && (an.toastRole || an.toastLive), '[anuncios] la regla (cardanes obligatorios) se anuncia', an);
  // duración del aviso largo
  await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'beet_reloader', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true, extensions: true, cover: 'platform' })); await settle(page, 600);
  await page.click('.step-btn[data-step=model]'); await sleep(300);
  for (let i = 0; i < 30 && !(await page.evaluate(() => document.querySelector('#toast').hidden)); i++) await sleep(500);
  await page.click('label[for=opt-model-TZP-22]');
  const t0 = Date.now(); let txt = null; let shownAt = null, goneAt = null;
  for (let i = 0; i < 120; i++) { const st = await page.evaluate(() => ({ h: document.querySelector('#toast').hidden, t: document.querySelector('#toast').textContent.trim() })); if (!st.h && shownAt === null) { shownAt = Date.now() - t0; txt = st.t; } if (st.h && shownAt !== null) { goneAt = Date.now() - t0; break; } await sleep(200); }
  const words = (txt || '').split(/\s+/).length; const dur = goneAt !== null ? (goneAt - shownAt) / 1000 : null;
  t.note('[anuncios] aviso al perder opciones por cambio de modelo', { texto: txt, palabras: words, segundosVisible: dur });
  if (txt) { await page.screenshot({ path: path.join(CAP, 'a11y-toast-largo.png') }); t.ok(dur === null || dur >= words / 3.3, `[anuncios] el aviso largo (${words} palabras) queda visible el tiempo suficiente para leerlo (≈${(words / 3.3).toFixed(1)} s a 200 palabras/min); duró ${dur} s`, { dur, words }); const pers = await page.evaluate(() => ({ closeBtn: !!document.querySelector('#toast button'), hoverPause: null })); t.note('[anuncios] el aviso tiene botón para cerrarlo', pers.closeBtn); }
  await ctx.close(); t.save();
}

// ---------- 5. zoom 150 % y 200 % (reflujo)
if (on('zoom')) {
  for (const [name, vw, vh, dpr] of [['150 % de 1366×768', 911, 512, 1.5], ['200 % de 1366×768', 683, 384, 2], ['150 % de 1920×1080', 1280, 720, 1.5], ['400 % de 1280×1024 (reflujo WCAG 1.4.10)', 320, 256, 4]]) {
    const W = `[zoom ${name}]`;
    const { ctx, page, log } = await newPage(browser, { viewport: { width: vw, height: vh }, deviceScaleFactor: dpr });
    try {
      await open(page, BASE);
      const g = async (where) => { const d = await page.evaluate(() => { const de = document.documentElement; const vis = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) } : null; }; return { over: de.scrollWidth - de.clientWidth, vw: innerWidth, vh: innerHeight, price: vis('#price-total'), bar: vis('#bar-total'), canvas: vis('#stage canvas'), next: vis('#step-next'), docH: de.scrollHeight, clipped: [...document.querySelectorAll('button, label, h1, h2, h3, .chip-price, .amt')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && e.scrollWidth > e.clientWidth + 2 && ['hidden', 'clip'].includes(getComputedStyle(e).overflowX) && getComputedStyle(e).textOverflow !== 'ellipsis'; }).map((e) => (e.id || e.textContent.trim().slice(0, 30))).slice(0, 8) }; }); t.ok(d.over <= 0, `${W} ${where}: sin barra de desplazamiento horizontal`, d.over); t.ok(d.clipped.length === 0, `${W} ${where}: sin textos cortados`, d.clipped); return d; };
      let d = await g('inicio');
      t.ok(!!(d.price || d.bar), `${W} el precio está visible`, d);
      t.ok(d.canvas && d.canvas.bottom - d.canvas.top >= Math.min(160, d.vh * 0.35), `${W} el visor 3D conserva un alto útil`, d.canvas);
      const priceInView = (d.price && d.price.top >= 0 && d.price.bottom <= d.vh) || (d.bar && d.bar.top >= 0 && d.bar.bottom <= d.vh);
      t.ok(priceInView, `${W} el precio se ve sin desplazar`, { price: d.price, bar: d.bar, vh: d.vh });
      await page.screenshot({ path: path.join(CAP, `a11y-zoom-${vw}x${vh}-inicio.png`) });
      for (const st of ['rear_unit', 'body', 'running_gear', 'finish']) {
        const b = page.locator(`.step-btn[data-step="${st}"]`); await b.scrollIntoViewIfNeeded(); await b.click(); await sleep(500);
        d = await g(`paso ${st}`);
        const reach = await page.evaluate(() => { const labs = [...document.querySelectorAll('.step-sec:not([hidden]) label[for]')].filter((l) => l.getBoundingClientRect().width > 0); const bad = []; for (const l of labs) { l.scrollIntoView({ block: 'center' }); const r = l.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 20)); if (!e || !(l.contains(e) || e === l)) bad.push(l.htmlFor + ' tapado por ' + (e ? e.id || e.className : 'nada')); } return { n: labs.length, bad }; });
        t.ok(reach.bad.length === 0, `${W} paso ${st}: los ${reach.n} controles se pueden alcanzar y no quedan tapados`, reach.bad);
      }
      await page.screenshot({ path: path.join(CAP, `a11y-zoom-${vw}x${vh}-summary.png`), fullPage: true });
      // diálogos
      for (const [dn, op, sel, btns] of [['Price details', async () => { await page.evaluate(() => window.scrollTo(0, 0)); const b = page.locator('#mbar .bar-price:visible, #pricebox .pcard-main:visible, #price-details-btn:visible').first(); await b.click(); }, '#price-details', ['#details-save-compare', '#details-summary', '#details-quote']], ['Order', async () => { const b = page.locator('#quote-button:visible, #bar-primary:visible').first(); await b.click(); }, 'dialog.quote', ['dialog.quote button[type=submit]', 'dialog.quote button[value=cancel]']], ['Summary', async () => { await page.locator('#summary-button:visible').first().click(); }, '#summary-modal', ['#summary-copy', '#summary-share', '#summary-quote']], ['Compare', async () => { await page.locator('#compare-fab:visible').first().click(); }, '#compare', ['#compare .modal-close']]]) {
        try {
          await op(); await sleep(700);
          const isOpen = await page.evaluate((s) => !!document.querySelector(s)?.open, sel);
          if (!isOpen) { t.note(`${W} diálogo ${dn}: no se pudo abrir con el control visible`); continue; }
          const dd = await page.evaluate(([s, btns]) => { const dl = document.querySelector(s); const card = dl.querySelector('.modal-card') || dl; const r = card.getBoundingClientRect(); const res = []; for (const b of btns) { const e = document.querySelector(b); if (!e || e.getBoundingClientRect().width === 0) continue; e.scrollIntoView({ block: 'nearest' }); const br = e.getBoundingClientRect(); const top = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2); res.push({ b, top: Math.round(br.top), bottom: Math.round(br.bottom), inView: br.top >= 0 && br.bottom <= innerHeight, hit: !!top && (e.contains(top) || e === top) }); } const close = dl.querySelector('.modal-close'); const cr = close?.getBoundingClientRect(); return { card: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], vw: innerWidth, vh: innerHeight, res, closeInView: cr ? cr.top >= 0 && cr.bottom <= innerHeight && cr.left >= 0 && cr.right <= innerWidth : null, over: document.documentElement.scrollWidth - innerWidth }; }, [sel, btns]);
          t.ok(dd.card[0] >= 0 && dd.card[2] <= dd.vw + 1, `${W} diálogo ${dn}: entra a lo ancho`, dd.card);
          for (const b of dd.res) t.ok(b.inView && b.hit, `${W} diálogo ${dn}: el botón ${b.b} se puede ver entero y usar (con scroll si hace falta)`, b);
          if (dd.closeInView !== null) t.ok(dd.closeInView, `${W} diálogo ${dn}: el botón de cerrar está a la vista`, dd);
          await page.screenshot({ path: path.join(CAP, `a11y-zoom-${vw}x${vh}-${dn.replace(/\W/g, '')}.png`) });
          for (let i = 0; i < 2; i++) { if (await page.evaluate(() => !!document.querySelector('dialog[open]'))) { await page.keyboard.press('Escape'); await sleep(350); } }
        } catch (e) { t.note(`${W} diálogo ${dn}: no se pudo probar`, String(e).slice(0, 160)); await page.keyboard.press('Escape').catch(() => {}); }
      }
      t.ok(log.pageerror.length === 0 && log.console.filter((c) => c.type === 'error').length === 0, `${W} sin errores`, { pe: log.pageerror.slice(0, 2), c: log.console.slice(0, 2) });
    } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e).slice(0, 300)); }
    await ctx.close(); t.save();
  }
  // tamaño de letra del navegador agrandado (200 % de texto) — ¿usa unidades relativas?
  {
    const W = '[texto del navegador al 200 %]';
    const { ctx, page } = await newPage(browser);
    try {
      await open(page, BASE);
      const before = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#step-title') || document.body).fontSize));
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); await sleep(800);
      const after = await page.evaluate(() => ({ fs: parseFloat(getComputedStyle(document.querySelector('#step-title') || document.body).fontSize), over: document.documentElement.scrollWidth - innerWidth }));
      t.note(`${W} (simulado subiendo el tamaño base del documento): título de paso ${before}px → ${after.fs}px; desborde ${after.over}px`, { escala: after.fs / before });
      await page.screenshot({ path: path.join(CAP, 'a11y-texto-200.png') });
    } catch (e) { t.note(`${W} no se pudo probar`, String(e).slice(0, 160)); }
    await ctx.close();
  }
}
fs.writeFileSync(path.join(RES, '110-a11y-dump.json'), JSON.stringify(dump, null, 1));
await browser.close();
t.save();
