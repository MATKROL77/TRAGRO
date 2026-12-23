// Technical data contra el JSON: modelo por modelo, fila por fila (valor, unidad y marca publicado/estimado).
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, urlFor, CAP, RES, CFG, MODELS, valueAllowed, optionApplies, sleep, Tally } from './r2-lib.mjs';
import { settle, badText } from './r2-verify.mjs';
const t = new Tally('90-tech');
const n = (x) => x.toLocaleString('en-IE');
const mm = (m) => n(Math.round(m * 1000));
const S = CFG.shared;
const dump = {};
const browser = await launch();
const { page, log } = await newPage(browser);

async function rows() {
  return page.evaluate(() => {
    const txt = (e) => (e ? e.textContent.trim().replace(/\s+/g, ' ') : null);
    const pane = document.querySelector('#pane-technical');
    return {
      visible: !pane.hidden && pane.getBoundingClientRect().height > 0,
      rows: [...pane.querySelectorAll('tr[data-row]')].map((tr) => ({ k: tr.dataset.row, label: txt(tr.querySelector('th')), value: txt(tr.querySelector('td')), status: txt(tr.querySelector('.status')), cls: tr.querySelector('.status')?.className })),
      unloading: txt(pane.querySelector('[data-row=unloading]')), included: [...pane.querySelectorAll('.tech-included li')].map(txt), foot: txt(pane.querySelector('.tech-foot')), text: pane.innerText,
      legend: [...pane.querySelectorAll('.status')].map((s) => s.className + '|' + s.textContent.trim() + '|' + (s.getAttribute('title') || '')).filter((v, i, a) => a.indexOf(v) === i),
      overflow: pane.scrollWidth - pane.clientWidth, docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
}
const PUB = /^Published$/i;
const NOTPUB = /estimat|assum/i;

for (const model of MODELS) {
  const M = CFG.models.find((m) => m.id === model);
  const W = `[${model}]`;
  await open(page, urlFor({ model }));
  await page.click('#tab-technical'); await sleep(600);
  let r = await rows();
  dump[model] = { base: r.rows, unloading: r.unloading, included: r.included, legend: r.legend };
  t.ok(r.visible, `${W} la pestaña Technical data se abre con clic`);
  const get = (k) => r.rows.find((x) => x.k === k);
  const row = (k, value, statusRe, what) => {
    const x = get(k);
    if (!t.ok(!!x, `${W} fila ${k} presente`)) return;
    t.ok(x.value === value, `${W} ${k}: valor ${what || ''}`, { got: x.value, expected: value });
    t.ok(statusRe.test(x.status || ''), `${W} ${k}: marca ${statusRe}`, { got: x.status });
  };
  row('gross', `${n(M.gross_kg)} kg`, PUB);
  row('own', `${n(M.own_kg)} kg`, PUB);
  row('payload', `${n(M.payload_kg)} kg`, PUB);
  if (M.homologation) row('homologation', `${M.homologation.gross} / ${M.homologation.payload} kg`, PUB);
  else t.ok(!get('homologation') || /^(—|–|-|not published|n\/a)/i.test(get('homologation').value), `${W} homologación: sin dato publicado → fila ausente o «no publicado»`, get('homologation'));
  row('volume', `${M.volume_m3} m³`, PUB);
  row('volume_ext', `${M.volume_ext_m3} m³`, PUB);
  row('dims', `${mm(M.length_m)} × ${mm(M.width_m)} × ${mm(M.height_m)} mm`, PUB);
  row('body', `${mm(M.body.length_m)} × ${mm(M.body.width_m)} × ${mm(M.body.height_m)} mm`, PUB);
  row('sheet', `floor ${S.sheet_mm.floor} · sides ${S.sheet_mm.sides} · sliding wall ${S.sheet_mm.sliding_wall} · tailgate ${S.sheet_mm.tailgate} mm`, PUB);
  { const x = get('axles'); t.ok(x && x.value.startsWith(String(M.axles)), `${W} axles: empieza con ${M.axles}`, x); }
  row('axle_spacing', `${mm(M.axle_spacing_m.value)} mm`, M.axle_spacing_m.status === 'publicado' ? PUB : NOTPUB, `(${M.axle_spacing_m.status})`);
  { const x = get('steering'); if (M.steering_std) row('steering', M.steering_std, PUB); else t.ok(!x || !/1st and 3rd/i.test(x.value), `${W} steering: no afirma «1st and 3rd» (solo publicado para TZP-39)`, x); }
  { const x = get('suspension'); if (M.suspension_std) t.ok(x && /Leaf springs with reaction rods/.test(x.value) && PUB.test(x.status), `${W} suspension de serie publicada`, x); else if (x) t.ok(!PUB.test(x.status) || !/ADR/.test(x.value), `${W} suspension: sin dato publicado para este modelo → no debe figurar como «Published»`, x); else t.ok(true, `${W} suspension: fila ausente (sin dato)`); }
  row('tyres', `${S.tyres['560_60_r22_5'].label} (${S.tyres['560_60_r22_5'].load})`, PUB);
  row('oil', `≈ ${M.oil_l} l`, PUB);
  row('tractor', `${M.tractor_hp[0]}–${M.tractor_hp[1]} hp`, PUB);
  row('rear_unit', 'Standard tailgate', PUB);
  row('low_building', `${S.low_building_m.value} m`, PUB);
  { const x = get('paint'); t.ok(x && x.value.includes('RAL 6003') && x.value.includes('RAL 7016') && PUB.test(x.status), `${W} paint: RAL 6003 / RAL 7016 publicado`, x); }
  t.ok(r.unloading && r.unloading.startsWith(S.how_it_works.text), `${W} texto de descarga = JSON`, r.unloading?.slice(0, 80));
  t.ok(JSON.stringify(r.included) === JSON.stringify(S.included.map((i) => i.label)), `${W} equipamiento de serie = JSON (9 ítems, mismo orden)`, r.included);
  t.ok(r.overflow <= 0 && r.docOverflow <= 0, `${W} tabla sin desborde horizontal`, { o: r.overflow, d: r.docOverflow });
  t.ok(badText(r.text).length === 0, `${W} sin undefined/NaN/null/claves crudas`, badText(r.text));
  const known = ['gross', 'own', 'payload', 'homologation', 'volume', 'volume_ext', 'dims', 'body', 'sheet', 'axles', 'axle_spacing', 'steering', 'suspension', 'tyres', 'oil', 'tractor', 'rear_unit', 'low_building', 'paint'];
  t.ok(r.rows.every((x) => known.includes(x.k)) && !r.rows.some((x) => /dim/.test(x.k) && x.k !== 'dims'), `${W} sin filas desconocidas (ni «as configured» en el remolque de serie)`, r.rows.filter((x) => !known.includes(x.k)));
  t.ok(r.rows.every((x) => x.status && x.value), `${W} todas las filas tienen valor y marca`, r.rows.filter((x) => !x.status || !x.value));
  await page.screenshot({ path: path.join(CAP, `tech-${model}.png`), fullPage: false });

  // Variantes (estado preparado con __kz.set; la tabla sigue abierta)
  const variants = [];
  for (const ty of Object.keys(S.tyres)) if (valueAllowed('tyres', ty, model) && ty !== '560_60_r22_5') variants.push({ tyres: ty });
  for (const ru of CFG.options.find((o) => o.id === 'rear_unit').values.map((v) => v.id)) if (valueAllowed('rear_unit', ru, model) && ru !== 'tailgate') variants.push({ rear_unit: ru });
  variants.push({ extensions: true });
  if (optionApplies('suspension', model)) variants.push({ suspension: 'hydraulic' });
  if (optionApplies('steering_axle', model)) variants.push({ steering_axle: true });
  dump[model].variants = {};
  for (const v of variants) {
    await page.evaluate((v) => window.__kz.set(v), { model, rear_unit: 'tailgate', shaft_set: false, extensions: false, cover: 'none', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false, ...v });
    await settle(page, 300);
    r = await rows();
    const key = JSON.stringify(v);
    const diff = r.rows.filter((x) => { const b = dump[model].base.find((y) => y.k === x.k); return !b || b.value !== x.value || b.status !== x.status; });
    dump[model].variants[key] = diff;
    const g = (k) => r.rows.find((x) => x.k === k);
    if (v.tyres) {
      const T = S.tyres[v.tyres];
      t.ok(g('tyres').value === (T.load ? `${T.label} (${T.load})` : T.label) || g('tyres').value.startsWith(T.label), `${W} ${key}: fila tyres nombra ${T.label}`, g('tyres'));
      if (T.load) t.ok(g('tyres').value.includes(T.load), `${W} ${key}: fila tyres trae la carga publicada «${T.load}»`, g('tyres'));
      else t.ok(!/kg|\bt\b/.test(g('tyres').value.replace(T.label, '')), `${W} ${key}: 850/40 sin carga publicada → no inventa carga`, g('tyres'));
      const conf = r.rows.find((x) => /dim/.test(x.k) && x.k !== 'dims');
      const b0 = dump[model].base.find((y) => y.k === 'dims');
      t.ok(g('dims').value === b0.value && PUB.test(g('dims').status), `${W} ${key}: la fila del remolque de serie no cambia y sigue «Published»`, g('dims'));
      t.ok(!!conf && NOTPUB.test(conf.status || ''), `${W} ${key}: fila «as configured» presente y marcada estimada`, conf);
      const std = S.tyres['560_60_r22_5'];
      const want = `${mm(M.length_m)} × ${mm(M.width_m + (T.width_m - std.width_m))} × ${mm(M.height_m + (T.diameter_m - std.diameter_m))} mm`;
      t.ok(!!conf && conf.value.replace(/\s*\(est\.\)/, '') === want, `${W} ${key}: «as configured» = ${want}`, conf);
    }
    if (v.rear_unit) {
      const lab = CFG.options.find((o) => o.id === 'rear_unit').values.find((x) => x.id === v.rear_unit).label;
      t.ok(g('rear_unit').value.startsWith(lab), `${W} ${key}: fila rear_unit = ${lab}`, g('rear_unit'));
    }
    if (v.extensions) {
      const conf = r.rows.find((x) => /dim/.test(x.k) && x.k !== 'dims');
      const b0 = dump[model].base.find((y) => y.k === 'dims');
      t.ok(g('dims').value === b0.value && PUB.test(g('dims').status), `${W} extensiones: la fila del remolque de serie no cambia`, g('dims'));
      const want = `${mm(M.length_m)} × ${mm(M.width_m)} × ${mm(M.height_m + S.extensions_height_m.value)} mm`;
      t.ok(!!conf && NOTPUB.test(conf.status || '') && conf.value.replace(/\s*\(est\.\)/, '') === want, `${W} extensiones: «as configured» = ${want}, estimada`, conf);
    }
    if (v.suspension) t.ok(/hydraulic/i.test(g('suspension').value), `${W} suspensión hidráulica en la tabla`, g('suspension'));
    if (v.steering_axle) t.ok(g('steering') && /steer/i.test(g('steering').value) && g('steering').value !== (dump[model].base.find((y) => y.k === 'steering')?.value), `${W} eje direccional: la fila steering cambia`, g('steering'));
    t.ok(badText(r.text).length === 0, `${W} ${key}: sin textos rotos`, badText(r.text));
  }
}
const errs = log.console.filter((c) => c.type === 'error');
t.ok(errs.length === 0, 'consola sin errores', errs.slice(0, 5));
t.ok(log.bad.length === 0, 'red sin 4xx/5xx', log.bad.slice(0, 5));
await browser.close();
fs.writeFileSync(path.join(RES, '90-tech-dump.json'), JSON.stringify(dump, null, 1));
t.save();
