// Lectura del estado visible de la página y comparación contra el oráculo.
import { CFG, MODELS, OPTS, price, normalize, valueAllowed, optionApplies, wheels, money, parseMoney, sleep } from './r7-lib.mjs';

export const PTO = ['reloading_auger', 'manure_spreader', 'manure_spreader_discs'];
const optById = (id) => CFG.options.find((o) => o.id === id);
export const valueLabel = (optId, v) => optById(optId).values.find((x) => x.id === v)?.label;

export async function settle(page, extra = 500) {
  await sleep(350);
  await page.waitForFunction(() => {
    const pill = document.querySelector('.rebuild-pill');
    return document.documentElement.dataset.scene === 'ready' && (!pill || pill.hidden);
  }, null, { timeout: 90000 }).catch(() => {});
  await sleep(extra);
}

export async function read(page) {
  return page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const txt = (e) => (e ? e.textContent.trim().replace(/\s+/g, ' ') : null);
    const shown = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const inputs = [...document.querySelectorAll('#options input')].map((i) => {
      const lab = document.querySelector(`label[for="${CSS.escape(i.id)}"]`);
      const row = i.closest('[id^=row-]');
      return { id: i.id, type: i.type, name: i.name, value: i.value, checked: i.checked, disabled: i.disabled, chip: txt(lab?.querySelector('.chip-price')), from: txt(lab?.querySelector('.from')), label: txt(lab?.querySelector('b, .check-title')), off: lab?.classList.contains('is-off') || false,
        rowHidden: row ? (row.hidden || getComputedStyle(row).display === 'none') : false, labShown: shown(lab) };
    });
    const de = document.documentElement;
    return {
      href: location.href, query: location.search, state: window.__kz.state(), sel: { ...window.__kz.selection }, kzTotal: window.__kz.total,
      priceText: txt(q('#price-total')), dataTotal: q('#price-total')?.dataset.total, barText: txt(q('#bar-total')), barData: q('#bar-total')?.dataset.total,
      lines: [...document.querySelectorAll('#price-lines li')].map((li) => ({ k: li.dataset.line, label: txt(li.querySelector('span')), amt: txt(li.querySelector('.amt')), cls: li.className })),
      detailsTotal: txt(q('#price-details .price-total-row .amt')),
      inputs, notes: [...document.querySelectorAll('.opt-note')].filter((n) => !n.hidden && n.textContent.trim()).map((n) => ({ id: n.id, text: txt(n), shown: shown(n) })),
      toast: (() => { const it = [...document.querySelectorAll('#toast .toast-item')].filter(shown); return it.length ? it.map((e) => txt(e.querySelector('.toast-text') || e)).join(' || ') : null; })(), toastBoxes: [...document.querySelectorAll('#toast .toast-item')].filter(shown).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }), live: txt(q('#live')),
      overflowX: de.scrollWidth - de.clientWidth, scrollX: window.scrollX, scrollY: window.scrollY, bodyOverflowX: document.body.scrollWidth - document.body.clientWidth,
      bodyText: document.body.innerText, attrText: [...document.querySelectorAll('[aria-label],[title],[alt],[placeholder]')].map((e) => [e.getAttribute('aria-label'), e.getAttribute('title'), e.getAttribute('alt'), e.getAttribute('placeholder')].filter(Boolean).join(' | ')).join('\n'),
      collisions: (() => { try { return window.__kz.collisions(); } catch (e) { return 'ERR ' + e; } })(),
      kpi: Object.fromEntries([...document.querySelectorAll('[data-kpi]')].map((e) => [e.dataset.kpi, txt(e)])),
      summary: Object.fromEntries([...document.querySelectorAll('#summary [data-key]')].map((e) => [e.dataset.key, txt(e)])), sumLines: [...document.querySelectorAll('#summary .price-lines li')].map((li) => ({ cls: li.className, label: txt(li.querySelector('span')), amt: txt(li.querySelector('.amt')) })), number: (typeof window.__kz.number === 'function' ? window.__kz.number() : window.__kz.number), pricesHidden: (typeof window.__kz.pricesHidden === 'function' ? window.__kz.pricesHidden() : window.__kz.pricesHidden), htmlPrices: document.documentElement.dataset.prices,
      tech: Object.fromEntries([...document.querySelectorAll('#pane-technical [data-row]')].map((e) => [e.dataset.row, { value: txt(e.querySelector('td') || e), status: txt(e.querySelector('.status')), cls: e.querySelector('.status')?.className }])),
      stepKicker: txt(q('.step-kicker')), stepTitle: txt(q('#step-title')), nextText: txt(q('#step-next')), prevDisabled: q('#step-prev')?.disabled,
      current: q('.step-btn[aria-current]')?.dataset.step, sceneState: de.dataset.scene,
    };
  });
}

const RAW_KEY = /\b[a-z0-9]+(?:_[a-z0-9]+)+\b/g;
export function badText(text) {
  const hits = [];
  for (const re of [/\bundefined\b/g, /\bNaN\b/g, /\bnull\b/g, /\[object [A-Za-z]+\]/g, RAW_KEY, /\{\{.*?\}\}/g, /\$\{.*?\}/g]) {
    const m = text.match(re); if (m) hits.push(...m);
  }
  return [...new Set(hits)];
}

const LINE_KEY = { model: 'base' };
/** Compara el estado leído `d` con la selección esperada `expRaw`. Devuelve nº de verificaciones hechas (via t). */
export function check(t, d, expRaw, where, { mobile = false } = {}) {
  const P = price(expRaw);
  const exp = P.selection;
  const L = (s) => `${where} · ${s}`;
  // selección
  for (const k of Object.keys(exp)) t.ok(d.sel[k] === exp[k], L(`selección ${k}`), { got: d.sel[k], expected: exp[k] });
  // precio visible = data-total = __kz.total = oráculo
  t.ok(parseMoney(d.priceText) === P.total, L('precio visible = oráculo'), { got: d.priceText, expected: P.total });
  t.ok(d.priceText === money(P.total), L('formato del precio (en-IE, EUR)'), { got: d.priceText, expected: money(P.total) });
  t.ok(d.dataTotal === d.priceText, L('data-total = precio visible'), { dataTotal: d.dataTotal, price: d.priceText });
  t.ok(d.kzTotal === P.total, L('__kz.total = oráculo'), { got: d.kzTotal, expected: P.total });
  t.ok(parseMoney(d.barText) === P.total && d.barData === d.barText, L('barra móvil (#bar-total) = oráculo'), { got: d.barText, data: d.barData, expected: P.total });
  // desglose
  const sum = d.lines.reduce((a, l) => a + (parseMoney(l.amt) || 0), 0);
  t.ok(sum === P.total, L('suma de líneas del desglose = total'), { sum, expected: P.total, lines: d.lines });
  t.ok(parseMoney(d.detailsTotal) === P.total, L('total del desglose = oráculo'), { got: d.detailsTotal, expected: P.total });
  const gotLines = d.lines.map((l) => `${l.k}:${parseMoney(l.amt)}`).sort().join(',');
  const expLines = P.lines.map((l) => `${LINE_KEY[l.id] || l.id}:${l.amount}`).sort().join(',');
  t.ok(gotLines === expLines, L('líneas del desglose = oráculo (clave e importe)'), { got: gotLines, expected: expLines });
  for (const l of d.lines) {
    const id = l.k === 'base' ? 'model' : l.k;
    const o = optById(id); if (!o) { t.ok(false, L(`línea desconocida ${l.k}`), l); continue; }
    const want = o.type === 'boolean' ? o.label : (id === 'model' ? CFG.models.find((m) => m.id === exp.model).name : valueLabel(id, exp[id]));
    t.ok(l.label && l.label.includes(want), L(`texto de línea ${l.k} nombra «${want}»`), { got: l.label });
  }
  // disponibilidad y chips de precio
  const PR = CFG.pricing.options;
  for (const i of d.inputs) {
    const m = i.id.match(/^opt-([a-z_]+?)(?:-(.+))?$/); if (!m) continue;
    let optId = m[1], val = m[2];
    if (i.name === 'model' || i.id.startsWith('opt-model-')) {
      t.ok(i.checked === (i.value === exp.model), L(`radio modelo ${i.value} marcado`), { checked: i.checked });
      t.ok(!i.disabled, L(`modelo ${i.value} habilitado`));
      t.ok(parseMoney(i.from) === CFG.pricing.models[i.value].base, L(`tarjeta ${i.value}: «from» = base del JSON`), { got: i.from });
      continue;
    }
    if (i.type === 'radio') { optId = i.name; val = i.value; }
    const o = optById(optId); if (!o) { t.ok(false, L(`control sin opción en el JSON: ${i.id}`)); continue; }
    if (o.type === 'boolean') {
      const applies = optionApplies(optId, exp.model);
      const forced = optId === 'shaft_set' && PTO.includes(exp.rear_unit);
      t.ok(i.checked === !!exp[optId], L(`casilla ${optId} marcada=${!!exp[optId]}`), { checked: i.checked });
      t.ok(i.disabled === (!applies || forced), L(`casilla ${optId} deshabilitada=${!applies || forced}`), { disabled: i.disabled });
      if (!applies) {
        const note = d.notes.find((n) => n.id === `opt-${optId}-note`);
        t.ok(i.rowHidden || (note && /not available|only on|not offered/i.test(note.text)) || /not available|only on|not offered/i.test(i.chip || ''), L(`${optId} no disponible: explica por qué`), { chip: i.chip, note });
      } else {
        const p = optId === 'extensions' ? PR.extensions.by_model[exp.model] : PR[optId].price;
        t.ok(parseMoney(i.chip) === p && /^\+€/.test(i.chip || ''), L(`chip de precio ${optId} = +${p}`), { chip: i.chip });
        if (forced) { const note = d.notes.find((n) => n.id === 'opt-shaft_set-note'); t.ok(!!note && /PTO|included/i.test(note.text), L('shaft_set forzado: explica por qué'), { note }); }
      }
    } else {
      const applies = optionApplies(optId, exp.model);
      let allowed = valueAllowed(optId, val, exp.model);
      if (!applies && optId === 'suspension' && val === 'leaf') { // ronda 2: la fila se muestra con lo de serie marcado
        t.ok(i.rowHidden || (i.checked && !i.disabled), L('suspensión no opcional: «Leaf springs» marcado y habilitado (o fila oculta)'), { checked: i.checked, disabled: i.disabled, rowHidden: i.rowHidden });
        continue;
      }
      if (applies) t.ok(i.checked === (exp[optId] === val), L(`radio ${optId}=${val} marcado`), { checked: i.checked, exp: exp[optId] });
      t.ok(i.disabled === !allowed, L(`radio ${optId}=${val} deshabilitado=${!allowed}`), { disabled: i.disabled });
      if (!allowed) {
        const note = d.notes.find((n) => n.id === `opt-${optId}-note`);
        t.ok(i.rowHidden || /not available|only on|not offered/i.test(i.chip || '') || (note && /not available|only on|not offered/i.test(note.text)), L(`${optId}=${val} no disponible: explica por qué`), { chip: i.chip, note, rowHidden: i.rowHidden });
      } else {
        let p;
        if (optId === 'rear_unit') p = PR.rear_unit.values[val];
        else if (optId === 'cover') p = PR.cover.values_by_model[exp.model][val];
        else if (optId === 'tyres') p = PR.tyres.values[val] * wheels(exp.model);
        else if (optId === 'suspension') p = PR.suspension.values[val];
        if (p === 0) t.ok(/standard|included|no extra/i.test(i.chip || ''), L(`chip ${optId}=${val} indica de serie`), { chip: i.chip });
        else t.ok(parseMoney(i.chip.split('·')[0]) === p && /^\+€/.test(i.chip), L(`chip de precio ${optId}=${val} = +${p}`), { chip: i.chip });
        if (optId === 'tyres' && p) t.ok(new RegExp(`${wheels(exp.model)} wheels`).test(i.chip), L(`chip cubiertas nombra ${wheels(exp.model)} ruedas`), { chip: i.chip });
        t.ok(i.label === valueLabel(optId, val), L(`etiqueta ${optId}=${val} = JSON`), { got: i.label, expected: valueLabel(optId, val) });
      }
    }
  }
  // KPIs y resumen
  const M = CFG.models.find((m) => m.id === exp.model);
  const vol = exp.extensions ? M.volume_ext_m3 : M.volume_m3;
  t.ok(d.kpi.payload === `${M.payload_kg / 1000} t`, L('KPI payload'), { got: d.kpi.payload, expected: `${M.payload_kg / 1000} t` });
  t.ok(d.kpi.volume === `${vol} m³`, L('KPI volumen (con/sin suplementos)'), { got: d.kpi.volume, expected: `${vol} m³` });
  t.ok(d.kpi.tractor === `${M.tractor_hp[0]}–${M.tractor_hp[1]} hp`, L('KPI tractor'), { got: d.kpi.tractor });
  t.ok(d.summary.model === M.name, L('resumen: modelo'), { got: d.summary.model });
  t.ok(d.summary.rear_unit === valueLabel('rear_unit', exp.rear_unit), L('resumen: equipo trasero'), { got: d.summary.rear_unit });
  t.ok(d.summary.tyres === valueLabel('tyres', exp.tyres), L('resumen: cubiertas'), { got: d.summary.tyres });
  t.ok(parseMoney(d.summary.total) === P.total, L('resumen: total'), { got: d.summary.total });
  t.ok(d.summary.payload === `${M.payload_kg.toLocaleString('en-IE')} kg`, L('resumen: carga'), { got: d.summary.payload });
  t.ok(d.summary.volume === `${vol} m³`, L('resumen: volumen'), { got: d.summary.volume, expected: `${vol} m³` });
  t.ok(d.summary.axles === `${M.axles} axles`, L('resumen: ejes'), { got: d.summary.axles });
  t.ok(d.summary.tractor === `${M.tractor_hp[0]}–${M.tractor_hp[1]} hp`, L('resumen: tractor'), { got: d.summary.tractor });
  // Resumen (paso 5): el desglose agrupado nombra cada extra y suma el total
  const extras = [];
  if (exp.rear_unit !== 'tailgate') extras.push(valueLabel('rear_unit', exp.rear_unit));
  if (exp.shaft_set) extras.push(optById('shaft_set').label);
  if (exp.extensions) extras.push(optById('extensions').label);
  if (exp.cover !== 'none') extras.push(valueLabel('cover', exp.cover));
  if (exp.tyres !== '560_60_r22_5') extras.push(valueLabel('tyres', exp.tyres));
  if (optionApplies('suspension', exp.model) && exp.suspension !== 'leaf') extras.push(valueLabel('suspension', exp.suspension));
  if (optionApplies('steering_axle', exp.model) && exp.steering_axle) extras.push(optById('steering_axle').label);
  const sOpt = d.sumLines.filter((l) => /\boption\b/.test(l.cls));
  const sBase = d.sumLines.filter((l) => /\bbase\b/.test(l.cls));
  t.ok(sOpt.length === extras.length, L(`resumen: ${extras.length} líneas de extras`), { got: sOpt.map((l) => l.label), expected: extras });
  for (const e of extras) t.ok(sOpt.some((l) => (l.label || '').includes(e)), L(`resumen: el desglose nombra «${e}»`), sOpt.map((l) => l.label));
  const sSum = [...sBase, ...sOpt].reduce((a, l) => a + (parseMoney(l.amt) || 0), 0);
  t.ok(sSum === P.total, L('resumen: base + extras = total'), { sSum, expected: P.total });
  for (const g of d.sumLines.filter((l) => /grp-head/.test(l.cls))) {
    if (/No extras/i.test(g.amt || '')) continue;
    const m = (g.amt || '').match(/^(\d+) extras? · (€[\d,]+)$/);
    t.ok(!!m, L(`resumen: cabecera de grupo «${g.label}» bien formada`), g);
  }
  t.ok(/^KZ-[0-9A-Z]{7}$/.test(d.summary.number || '') && d.summary.number === d.number, L('resumen: número KZ-… bien formado e igual a __kz.number'), { got: d.summary.number, kz: d.number });
  t.ok(/^\d{1,2} [A-Z][a-z]+ \d{4}$/.test(d.summary.date || ''), L('resumen: fecha legible'), { got: d.summary.date });
  // URL refleja la selección
  const qp = Object.fromEntries(new URLSearchParams(d.query));
  const fromUrl = {};
  for (const [k, v] of Object.entries(qp)) { const o = optById(k); if (!o) continue; fromUrl[k] = o.type === 'boolean' ? ['1', 'true'].includes(v) : v; }
  const nu = normalize(fromUrl);
  t.ok(JSON.stringify(nu) === JSON.stringify(exp), L('URL refleja la selección'), { query: d.query, expected: exp });
  t.ok(d.state.total === P.total, L('__kz.state().total'), { got: d.state.total });
  // higiene
  t.ok(d.overflowX <= 0 && d.scrollX === 0, L('sin desborde horizontal'), { overflowX: d.overflowX, scrollX: d.scrollX });
  if (!mobile) t.ok(d.scrollY === 0, L('sin salto de página (scrollY=0)'), { scrollY: d.scrollY });
  const bad = badText(d.bodyText + '\n' + d.attrText);
  t.ok(bad.length === 0, L('sin undefined/NaN/null/claves crudas en textos'), bad);
  t.ok(Array.isArray(d.collisions) && d.collisions.length === 0, L('__kz.collisions() vacío'), d.collisions);
  t.ok(d.sceneState === 'ready', L('escena lista'), d.sceneState);
  return P;
}
