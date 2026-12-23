// Summary (modal y paso 5), Copy summary y Share: contenido correcto y completo contra la selección.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, urlFor, BASE, CAP, RES, CFG, MODELS, price, normalize, valueAllowed, optionApplies, wheels, money, parseMoney, sleep, Tally } from './r2-lib.mjs';
import { settle, valueLabel, badText, PTO } from './r2-verify.mjs';
const t = new Tally('30-summary-share');
const opt = (id) => CFG.options.find((o) => o.id === id);
const S = CFG.shared;
const dump = [];

// configuraciones: por modelo, la de serie, la más cara y una intermedia
const configs = [];
for (const model of MODELS) {
  const best = (k) => opt(k).values.map((v) => v.id).filter((v) => valueAllowed(k, v, model)).sort((a, b) => price({ model, [k]: b }).total - price({ model, [k]: a }).total)[0];
  configs.push({ model });
  configs.push({ model, rear_unit: best('rear_unit'), shaft_set: true, extensions: true, cover: 'platform', tyres: best('tyres'), suspension: 'hydraulic', steering_axle: true });
  configs.push({ model, rear_unit: 'manure_spreader', cover: 'guides', tyres: model === 'TZP-22' ? '850_40_r26_5' : '650_50_r22_5' });
}

function expectedLines(cfg) {
  const P = price(cfg); const s = P.selection; const out = [];
  for (const l of P.lines) {
    if (l.id === 'model') out.push({ label: CFG.models.find((m) => m.id === s.model).name, amount: l.amount });
    else if (opt(l.id).type === 'boolean') out.push({ label: opt(l.id).label, amount: l.amount });
    else out.push({ label: valueLabel(l.id, s[l.id]), amount: l.amount });
  }
  return { P, s, lines: out };
}

const browser = await launch();
const { ctx, page, log } = await newPage(browser);
await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
await open(page);
let n = 0;
for (const cfg of configs) {
  n++;
  const { P, s, lines } = expectedLines(cfg);
  const M = CFG.models.find((m) => m.id === s.model);
  const W = `[${n} ${s.model} €${P.total}]`;
  try {
    await page.evaluate((c) => window.__kz.set(c), { ...CFG.defaults, ...cfg });
    await settle(page, 300);
    const got = await page.evaluate(() => ({ sel: { ...window.__kz.selection }, total: window.__kz.total }));
    t.ok(JSON.stringify(got.sel) === JSON.stringify(s) && got.total === P.total, `${W} estado preparado = oráculo`, got);

    // --- Modal Summary (clic real)
    await page.click('#summary-button'); await sleep(600);
    const sm = await page.evaluate(() => {
      const d = document.querySelector('#summary-modal'); const txt = (e) => e?.textContent.trim().replace(/\s+/g, ' ');
      return { open: d.open, dl: Object.fromEntries([...d.querySelectorAll('dd[data-key]')].map((e) => [e.dataset.key, txt(e)])),
        lis: [...d.querySelectorAll('.price-lines li')].map((li) => ({ cls: li.className, group: li.dataset.group, label: txt(li.querySelector('span')), amt: txt(li.querySelector('.amt')), text: txt(li) })),
        total: txt(d.querySelector('.price-total-row .amt')), text: d.innerText, overflow: d.querySelector('.modal-body').scrollWidth - d.querySelector('.modal-body').clientWidth };
    });
    dump.push({ cfg, summaryModal: sm.text });
    t.ok(sm.open, `${W} Summary abre`);
    t.ok(sm.dl.model === M.name, `${W} Summary: modelo`, sm.dl.model);
    t.ok(sm.dl.rear_unit === valueLabel('rear_unit', s.rear_unit), `${W} Summary: equipo`, sm.dl.rear_unit);
    t.ok(sm.dl.payload === `${M.payload_kg.toLocaleString('en-IE')} kg`, `${W} Summary: carga`, sm.dl.payload);
    t.ok(sm.dl.volume === `${s.extensions ? M.volume_ext_m3 : M.volume_m3} m³`, `${W} Summary: volumen`, sm.dl.volume);
    t.ok(sm.dl.axles === `${M.axles} axles`, `${W} Summary: ejes`, sm.dl.axles);
    t.ok(sm.dl.tyres === valueLabel('tyres', s.tyres), `${W} Summary: cubiertas`, sm.dl.tyres);
    t.ok(sm.dl.tractor === `${M.tractor_hp[0]}–${M.tractor_hp[1]} hp`, `${W} Summary: tractor`, sm.dl.tractor);
    // dimensiones: largo y ancho publicados; alto = publicado (+0,38 con suplementos, + diferencia de diámetro con otra cubierta)
    const dims = (sm.dl.dimensions || '').replace(' m', '').split('×').map((x) => Number(x.trim()));
    const r2 = (x) => Math.round((x + 1e-9) * 100) / 100;
    t.ok(dims[0] === r2(M.length_m), `${W} Summary: largo ${r2(M.length_m)} m (redondeo correcto de ${M.length_m})`, sm.dl.dimensions);
    const hExp = M.height_m + (s.extensions ? S.extensions_height_m.value : 0) + (S.tyres[s.tyres].diameter_m - S.tyres['560_60_r22_5'].diameter_m);
    t.ok(Math.abs(dims[2] - hExp) <= 0.011, `${W} Summary: alto ≈ ${hExp.toFixed(3)} m`, sm.dl.dimensions);
    const wExp = M.width_m + (S.tyres[s.tyres].width_m - S.tyres['560_60_r22_5'].width_m);
    t.ok(Math.abs(dims[1] - wExp) <= 0.051, `${W} Summary: ancho ≈ ${wExp.toFixed(3)} m`, sm.dl.dimensions);
    const items = sm.lis.filter((l) => !/grp-head/.test(l.cls));
    const sumItems = items.reduce((a, l) => a + (parseMoney(l.amt) || 0), 0);
    t.ok(sumItems === P.total, `${W} Summary: las líneas suman el total`, { sumItems, total: P.total, items });
    t.ok(parseMoney(sm.total) === P.total, `${W} Summary: total`, sm.total);
    t.ok(items.length === lines.length, `${W} Summary: ${lines.length} líneas de precio`, items.map((i) => i.text));
    for (const l of lines) t.ok(items.some((i) => i.label.includes(l.label) && parseMoney(i.amt) === l.amount), `${W} Summary: línea «${l.label}» ${l.amount}`, items.map((i) => i.text));
    // subtotales por grupo
    for (const g of sm.lis.filter((l) => /grp-head/.test(l.cls))) {
      const ids = { rear_unit: ['rear_unit', 'shaft_set'], body: ['extensions', 'cover'], running_gear: ['tyres', 'suspension', 'steering_axle'], drive: ['shaft_set'] }[g.group] || [];
      const sub = P.lines.filter((l) => ids.includes(l.id)).reduce((a, l) => a + l.amount, 0);
      const cnt = P.lines.filter((l) => ids.includes(l.id)).length;
      if (sub === 0) t.ok(/no extras/i.test(g.amt), `${W} Summary: grupo ${g.group} sin extras`, g);
      else { t.ok(parseMoney((g.amt.match(/€[\d,]+/) || [''])[0]) === sub, `${W} Summary: subtotal del grupo ${g.group} = ${sub}`, g); t.ok(new RegExp(`^${cnt} extras?\\b`).test(g.amt), `${W} Summary: grupo ${g.group} cuenta ${cnt} extra(s)`, g); }
    }
    t.ok(badText(sm.text).length === 0, `${W} Summary: sin textos rotos`, badText(sm.text));
    t.ok(sm.overflow <= 0, `${W} Summary: sin desborde horizontal`, sm.overflow);
    if (n <= 3 || n % 3 === 2) await page.screenshot({ path: path.join(CAP, `summary-${n}-${s.model}.png`) });

    // --- Copy summary (del modal)
    await page.evaluate(() => navigator.clipboard.writeText('VACIO'));
    await page.click('#summary-copy'); await sleep(500);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    const toast1 = await page.evaluate(() => document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim());
    dump.push({ cfg, clip });
    t.ok(clip !== 'VACIO' && clip.length > 100, `${W} Copy: copia texto al portapapeles`, clip.slice(0, 80));
    t.ok(/copied/i.test(toast1 || ''), `${W} Copy: confirma con un aviso`, toast1);
    t.ok(clip.includes(`Model: ${M.name}`), `${W} Copy: modelo`);
    t.ok(clip.includes(`Rear unit: ${valueLabel('rear_unit', s.rear_unit)}`), `${W} Copy: equipo trasero`);
    t.ok(clip.includes(`Tyres: ${valueLabel('tyres', s.tyres)}`), `${W} Copy: cubiertas`);
    t.ok(clip.includes(`Payload: ${M.payload_kg.toLocaleString('en-IE')} kg`), `${W} Copy: carga`);
    t.ok(clip.includes(`Body volume: ${s.extensions ? M.volume_ext_m3 : M.volume_m3} m³`), `${W} Copy: volumen`);
    t.ok(clip.includes(sm.dl.dimensions), `${W} Copy: dimensiones = las del resumen`);
    for (const l of lines) {
      const re = new RegExp(l.label.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '[^\\n]*' + money(l.amount).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*(\\n|$)');
      t.ok(re.test(clip), `${W} Copy: línea «${l.label}» con ${money(l.amount)}`, clip.split('\n').filter((x) => x.includes(l.label)));
    }
    t.ok(new RegExp(`Indicative total\\s+${money(P.total).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(clip), `${W} Copy: total ${money(P.total)}`);
    const sub = clip.match(/Options subtotal\s+(€[\d,]+)/);
    t.ok(sub && parseMoney(sub[1]) === P.total - P.lines[0].amount, `${W} Copy: subtotal de opciones = total − base`, sub?.[1]);
    t.ok(/excl\. VAT/.test(clip) && /Indicative/.test(clip), `${W} Copy: aclara que el precio es orientativo y sin IVA`);
    t.ok(badText(clip).length === 0, `${W} Copy: sin textos rotos`, badText(clip));
    const hasUrl = /https?:\/\//.test(clip);
    if (n === 1) t.note('Copy summary: ¿incluye el link de la configuración?', hasUrl);

    // --- Share desde el modal
    await page.click('#summary-share'); await sleep(600);
    const sh = await page.evaluate(() => ({ open: document.querySelector('#share-modal').open, val: document.querySelector('#share-url').value, href: location.href, summaryOpen: document.querySelector('#summary-modal').open }));
    t.ok(sh.open, `${W} Share abre desde Summary`, sh);
    const u = new URL(sh.val || 'http://x');
    const fromUrl = {}; for (const [k, v] of u.searchParams) { const o = opt(k); if (o) fromUrl[k] = o.type === 'boolean' ? ['1', 'true'].includes(v) : v; }
    t.ok(u.origin === new URL(BASE).origin && JSON.stringify(normalize(fromUrl)) === JSON.stringify(s), `${W} Share: el link codifica la selección`, sh.val);
    t.ok(sh.val === sh.href, `${W} Share: link = URL de la barra de direcciones`, sh);
    await page.evaluate(() => navigator.clipboard.writeText('VACIO'));
    await page.click('#share-copy'); await sleep(500);
    const clip2 = await page.evaluate(() => navigator.clipboard.readText());
    const toast2 = await page.evaluate(() => document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim());
    t.ok(clip2 === sh.val, `${W} Share: «Copy link» copia exactamente el link mostrado`, { clip2, val: sh.val });
    t.ok(/copied/i.test(toast2 || '') || /copied/i.test(await page.evaluate(() => document.querySelector('#share-copy').textContent)), `${W} Share: confirma la copia`, toast2);
    if (n === 2) await page.screenshot({ path: path.join(CAP, 'share-modal.png') });
    for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await sleep(250); }

    // --- Paso 5 (Summary del panel) y su botón Copy
    await page.click('.step-btn[data-step=finish]'); await sleep(400);
    const st = await page.evaluate(() => ({ text: document.querySelector('#summary').innerText, dl: Object.fromEntries([...document.querySelectorAll('#summary dd[data-key]')].map((e) => [e.dataset.key, e.textContent.trim()])) }));
    t.ok(st.dl.dimensions === sm.dl.dimensions && st.dl.model === sm.dl.model && st.dl.tyres === sm.dl.tyres && parseMoney(st.dl.total) === P.total, `${W} paso 5 coincide con el modal`, st.dl);
    await page.evaluate(() => navigator.clipboard.writeText('VACIO'));
    await page.click('#summary button'); await sleep(400);
    const clip3 = await page.evaluate(() => navigator.clipboard.readText());
    t.ok(clip3 === clip, `${W} «Copy summary» del paso 5 copia lo mismo que el del modal`, clip3.slice(0, 60));
    await page.click('.step-btn[data-step=model]'); await sleep(200);
  } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e).slice(0, 400)); for (let i = 0; i < 3; i++) await page.keyboard.press('Escape').catch(() => {}); }
}
// Portapapeles moderno bloqueado (writeText rechaza): ¿copia igual por otra vía o avisa?
await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
const p2 = await ctx.newPage();
await p2.addInitScript(() => { try { const c = navigator.clipboard; window.__origWrite = c.writeText.bind(c); c.writeText = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); } catch (e) { window.__ovErr = String(e); } });
await open(p2, urlFor({ model: 'TZP-46', extensions: 1 }));
const ov = await p2.evaluate(async () => { let rej = false; try { await navigator.clipboard.writeText('x'); } catch { rej = true; } await window.__origWrite('VACIO'); return { rej, err: window.__ovErr, now: await navigator.clipboard.readText() }; });
t.ok(ov.rej && ov.now === 'VACIO', 'preparación: writeText rechaza en esta página', ov);
await p2.click('#share-button'); await sleep(500); await p2.click('#share-copy'); await sleep(900);
const deny = await p2.evaluate(async () => ({ toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), btn: document.querySelector('#share-copy').textContent.trim(), selected: (() => { const i = document.querySelector('#share-url'); return i.selectionEnd - i.selectionStart === i.value.length; })(), val: document.querySelector('#share-url').value, clip: await navigator.clipboard.readText() }));
const reallyCopied = deny.clip === deny.val;
t.ok(reallyCopied || !/copied/i.test((deny.toast || '') + deny.btn), 'Share con writeText bloqueado: solo dice «copied» si de verdad copió', deny);
t.ok(reallyCopied || deny.selected || /select|manually|press|ctrl/i.test(deny.toast || ''), 'Share con writeText bloqueado: copia por otra vía, o deja el link seleccionado / explica cómo copiarlo', deny);
t.note('Share con writeText bloqueado', deny);
await p2.keyboard.press('Escape');
await p2.evaluate(() => window.__origWrite('VACIO'));
await p2.click('.step-btn[data-step=finish]'); await sleep(300); await p2.click('#summary button'); await sleep(900);
const deny2 = await p2.evaluate(async () => ({ toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), clip: (await navigator.clipboard.readText()).slice(0, 60) }));
t.ok(deny2.clip !== 'VACIO' || (!!deny2.toast && !/^summary copied$/i.test(deny2.toast)), 'Copy summary con writeText bloqueado: copia por otra vía o avisa que no pudo', deny2);
t.note('Copy summary con writeText bloqueado', deny2);
const errs = log.console.filter((c) => c.type === 'error');
t.ok(errs.length === 0, 'consola sin errores', errs.slice(0, 5));
t.ok(log.pageerror.length === 0, 'sin excepciones JS', log.pageerror.slice(0, 5));
await browser.close();
fs.writeFileSync(path.join(RES, '30-dump.json'), JSON.stringify(dump, null, 1));
t.save();
