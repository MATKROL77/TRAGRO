// Modales y menús: abren con Enter/Espacio, el foco entra, Tab no se escapa, Escape cierra, el foco vuelve al botón que abrió.
import path from 'node:path';
import { launch, newPage, open, urlFor, CAP, sleep, Tally, devices } from './r2-lib.mjs';
const t = new Tally('20-modales');
const browser = await launch();

const ae = (page) => page.evaluate(() => { const a = document.activeElement; return { id: a?.id || '', tag: a?.tagName, text: (a?.getAttribute('aria-label') || a?.textContent || '').trim().slice(0, 40), cls: a?.className?.toString().slice(0, 60) }; });
const dstate = (page, sel) => page.evaluate((s) => {
  const d = document.querySelector(s); if (!d) return { exists: false };
  const a = document.activeElement;
  const foc = [...d.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].filter((e) => !e.disabled && e.tabIndex >= 0 && e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden');
  const lb = d.getAttribute('aria-labelledby');
  return { exists: true, open: d.open, modal: d.matches(':modal'), inside: d.contains(a), focusables: foc.length, title: lb ? document.getElementById(lb)?.textContent.trim() : d.getAttribute('aria-label'), activeId: a?.id || a?.tagName,
    rect: (() => { const r = (d.querySelector('.modal-card, form') || d).getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight }; })() };
}, sel);

async function modal(page, W, name, openerSel, dlgSel, { before, returnTo, key = 'Enter' } = {}) {
  const L = (s) => `${W} ${name}: ${s}`;
  try {
    if (before) await before();
    await page.keyboard.press('Tab'); // modalidad teclado
    await page.locator(openerSel).focus();
    let a = await ae(page);
    await page.keyboard.press(key); await sleep(700);
    let d = await dstate(page, dlgSel);
    if (!t.ok(d.exists && d.open, L(`abre con ${key}`), d)) return;
    t.ok(d.modal, L('es modal de verdad (el fondo queda inerte)'), d);
    t.ok(d.inside, L('el foco entra al diálogo'), d);
    t.ok(!!d.title, L('tiene nombre accesible (título)'), d);
    t.ok(d.rect.x >= 0 && d.rect.y >= 0 && d.rect.x + d.rect.w <= d.rect.vw + 1 && d.rect.y + d.rect.h <= d.rect.vh + 1, L('cabe entero en la ventana'), d.rect);
    const seq = [];
    let escaped = false;
    for (let i = 0; i < d.focusables + 3; i++) { await page.keyboard.press('Tab'); const s = await dstate(page, dlgSel); seq.push(s.activeId); if (!s.inside && s.activeId !== 'BODY') escaped = true; }
    t.ok(!escaped, L(`Tab ×${d.focusables + 3} no llega a la página de atrás (solo pasa por la barra del navegador)`), seq);
    t.ok(new Set(seq).size >= Math.min(d.focusables, 1), L('Tab recorre los controles'), seq);
    escaped = false; const seq2 = [];
    for (let i = 0; i < d.focusables + 2; i++) { await page.keyboard.press('Shift+Tab'); const s = await dstate(page, dlgSel); seq2.push(s.activeId); if (!s.inside && s.activeId !== 'BODY') escaped = true; }
    t.ok(!escaped, L('Shift+Tab no llega a la página de atrás'), seq2);
    await page.screenshot({ path: path.join(CAP, `modal-${W.replace(/\W/g, '')}-${name.replace(/\W+/g, '_')}.png`) });
    await page.keyboard.press('Escape'); await sleep(500);
    d = await dstate(page, dlgSel);
    t.ok(!d.open, L('Escape cierra'), d);
    a = await ae(page);
    const want = (returnTo || [openerSel]).map((s) => s.replace('#', ''));
    t.ok(want.includes(a.id), L(`el foco vuelve a ${want.join(' o ')}`), a);
    // botón de cierre con clic
    if (before) await before();
    await page.locator(openerSel).focus(); await page.keyboard.press(' '); await sleep(600);
    d = await dstate(page, dlgSel);
    t.ok(d.open, L('abre con Espacio'), d);
    const closeSel = `${dlgSel} .modal-close, ${dlgSel} button[value=cancel]`;
    const hasClose = await page.locator(closeSel).first().isVisible().catch(() => false);
    if (t.ok(hasClose, L('tiene botón de cierre visible'))) {
      await page.locator(closeSel).first().click(); await sleep(500);
      d = await dstate(page, dlgSel);
      t.ok(!d.open, L('el botón de cierre cierra'), d);
      a = await ae(page);
      t.ok(want.includes(a.id), L(`tras cerrar con el botón, el foco vuelve a ${want.join(' o ')}`), a);
    } else { await page.keyboard.press('Escape'); await sleep(300); }
    // clic en el fondo
    if (before) await before();
    await page.locator(openerSel).click(); await sleep(600);
    d = await dstate(page, dlgSel);
    if (d.open) {
      const pt = d.rect.x > 40 ? { x: 5, y: d.rect.vh - 5 } : { x: d.rect.vw - 5, y: 5 };
      if (d.rect.w < d.rect.vw - 30 || d.rect.h < d.rect.vh - 30) {
        await page.mouse.click(d.rect.x + d.rect.w + 15 < d.rect.vw ? d.rect.x + d.rect.w + 15 : 5, d.rect.y + d.rect.h + 15 < d.rect.vh ? d.rect.y + d.rect.h + 15 : 5); await sleep(500);
        const d2 = await dstate(page, dlgSel);
        t.note(L(`clic fuera del diálogo → ${d2.open ? 'sigue abierto' : 'cierra'}`));
        if (d2.open) { await page.keyboard.press('Escape'); await sleep(300); }
      } else { await page.keyboard.press('Escape'); await sleep(300); }
    } else t.ok(false, L('abre con clic de mouse'), d);
  } catch (e) { t.ok(false, L('EXCEPCIÓN'), String(e).slice(0, 300)); await page.keyboard.press('Escape').catch(() => {}); }
}

async function popover(page, W, name, btnSel, popSel) {
  const L = (s) => `${W} menú ${name}: ${s}`;
  await page.locator(btnSel).focus(); await page.keyboard.press('Enter'); await sleep(400);
  let s = await page.evaluate(([b, p]) => ({ hidden: document.querySelector(p).hidden, exp: document.querySelector(b).getAttribute('aria-expanded'), inside: document.querySelector(p).contains(document.activeElement), act: document.activeElement.id || document.activeElement.textContent.trim().slice(0, 20) }), [btnSel, popSel]);
  t.ok(!s.hidden && s.exp === 'true', L('abre con Enter y aria-expanded=true'), s);
  t.ok(s.inside, L('el foco entra al menú'), s);
  await page.keyboard.press('Escape'); await sleep(400);
  s = await page.evaluate(([b, p]) => ({ hidden: document.querySelector(p).hidden, exp: document.querySelector(b).getAttribute('aria-expanded'), act: document.activeElement.id }), [btnSel, popSel]);
  t.ok(s.hidden && s.exp === 'false', L('Escape lo cierra'), s);
  t.ok('#' + s.act === btnSel, L('el foco vuelve al botón'), s);
  // Tab fuera del menú lo cierra o al menos no deja el foco perdido
  await page.locator(btnSel).focus(); await page.keyboard.press('Enter'); await sleep(300);
  for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
  s = await page.evaluate(([b, p]) => ({ hidden: document.querySelector(p).hidden, inside: document.querySelector(p).contains(document.activeElement), act: document.activeElement.id || document.activeElement.tagName }), [btnSel, popSel]);
  t.ok(s.hidden || s.inside, L('al salir con Tab el menú no queda abierto sin foco'), s);
  await page.keyboard.press('Escape'); await sleep(200);
  // clic fuera lo cierra
  await page.locator(btnSel).click(); await sleep(300);
  await page.mouse.click(500, 300); await sleep(400);
  s = await page.evaluate(([b, p]) => ({ hidden: document.querySelector(p).hidden }), [btnSel, popSel]);
  t.ok(s.hidden, L('clic fuera lo cierra'), s);
}

for (const [W, ctxOpts] of [['[1366×800]', { viewport: { width: 1366, height: 800 } }], ['[1366×768]', { viewport: { width: 1366, height: 768 } }], ['[1024×600]', { viewport: { width: 1024, height: 600 } }], ['[911×512 = 1366×768 al 150 %]', { viewport: { width: 911, height: 512 } }]]) {
  const { ctx, page, log } = await newPage(browser, ctxOpts);
  await open(page, urlFor({ model: 'TZP-39', rear_unit: 'beet_reloader', extensions: 1, cover: 'platform', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: 1 }));
  await modal(page, W, 'Price details', '#price-details-btn', '#price-details');
  await modal(page, W, 'Summary', '#summary-button', '#summary-modal');
  await modal(page, W, 'Order', '#quote-button', 'dialog.quote');
  await modal(page, W, 'Compare', '#compare-fab', '#compare');
  await modal(page, W, 'Share', '#share-button', '#share-modal');
  await modal(page, W, 'Credits', '#credits-btn', '#credits-modal', { before: async () => { for (let i = 0; i < 2; i++) { await page.keyboard.press('Escape'); await sleep(150); } if (await page.evaluate(() => document.querySelector('#more-pop').hidden)) { await page.click('#more-btn'); await sleep(300); } }, returnTo: ['#credits-btn', '#more-btn'] });
  await popover(page, W, 'Cameras', '#cam-btn', '#cam-pop');
  await popover(page, W, 'More', '#more-btn', '#more-pop');
  // Botones del pie visibles o alcanzables con scroll dentro del diálogo
  for (const [name, opener, dlg, btns] of [['Price details', '#price-details-btn', '#price-details', ['#details-save-compare', '#details-summary', '#details-quote']], ['Summary', '#summary-button', '#summary-modal', ['#summary-copy', '#summary-share', '#summary-quote']], ['Order', '#quote-button', 'dialog.quote', ['dialog.quote button[type=submit]', 'dialog.quote button[value=cancel]']], ['Share', '#share-button', '#share-modal', ['#share-copy']]]) {
    await page.click(opener); await sleep(600);
    for (const b of btns) {
      const r = await page.evaluate(async (sel) => {
        const e = document.querySelector(sel); const inView = () => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; };
        const first = inView(); const r0 = e.getBoundingClientRect();
        if (!first) { e.scrollIntoView({ block: 'nearest' }); await new Promise((r) => setTimeout(r, 200)); }
        const after = inView(); const r1 = e.getBoundingClientRect();
        const top = document.elementFromPoint(Math.min(innerWidth - 1, r1.left + r1.width / 2), Math.min(innerHeight - 1, Math.max(0, r1.top + r1.height / 2)));
        return { first, after, top0: Math.round(r0.top), bottom0: Math.round(r0.bottom), vh: innerHeight, hit: top === e || e.contains(top) };
      }, b);
      t.ok(r.first || r.after, `${W} ${name}: el botón ${b} se puede ver (directo o con scroll)`, r);
      t.ok(r.first, `${W} ${name}: el botón ${b} está a la vista al abrir`, r);
    }
    await page.keyboard.press('Escape'); await sleep(300);
  }
  // Encadenados
  const chain = async (name, opener, dlg1, inner, dlg2) => {
    const L = (s) => `${W} cadena ${name}: ${s}`;
    try {
      await page.locator(opener).focus(); await page.keyboard.press('Enter'); await sleep(600);
      await page.locator(inner).focus(); await page.keyboard.press('Enter'); await sleep(800);
      const s2 = await dstate(page, dlg2); const s1 = await dstate(page, dlg1);
      t.ok(s2.open && s2.inside, L('el segundo diálogo abre y recibe el foco'), s2);
      t.ok(!s1.open || s2.modal, L('no quedan dos diálogos compitiendo'), { s1open: s1.open });
      await page.keyboard.press('Escape'); await sleep(600);
      const s2b = await dstate(page, dlg2); const s1b = await dstate(page, dlg1);
      const a = await ae(page);
      t.ok(!s2b.open, L('Escape cierra el segundo'), s2b);
      t.ok(a.tag !== 'BODY' && (s1b.open ? s1b.inside : true), L('tras Escape el foco no queda perdido (no en <body>)'), { a, firstOpen: s1b.open });
      t.note(L(`tras Escape: primer diálogo ${s1b.open ? 'abierto' : 'cerrado'}, foco en`), a);
      for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await sleep(250); }
      const open2 = await page.evaluate(() => [...document.querySelectorAll('dialog')].filter((d) => d.open).length);
      t.ok(open2 === 0, L('Escape repetido deja todo cerrado'), open2);
    } catch (e) { t.ok(false, L('EXCEPCIÓN'), String(e).slice(0, 300)); }
  };
  await chain('Price details → Summary', '#price-details-btn', '#price-details', '#details-summary', '#summary-modal');
  await chain('Price details → Order', '#price-details-btn', '#price-details', '#details-quote', 'dialog.quote');
  await chain('Summary → Order', '#summary-button', '#summary-modal', '#summary-quote', 'dialog.quote');
  await chain('Summary → Share', '#summary-button', '#summary-modal', '#summary-share', '#share-modal');
  // el fondo no se desplaza ni se puede tocar con un modal abierto
  await page.click('#summary-button'); await sleep(500);
  const inert = await page.evaluate(() => { const el = document.elementFromPoint(1100, 400); return { tag: el?.tagName, inDialog: !!el?.closest('dialog') }; });
  await page.mouse.click(W.includes('1366') ? 1250 : 950, 300); await sleep(400);
  const st = await page.evaluate(() => ({ open: document.querySelector('#summary-modal').open, sel: window.__kz.selection.model, step: window.__kz.state().step }));
  t.ok(st.sel === 'TZP-39', `${W} con modal abierto, un clic sobre el panel no cambia la configuración`, st);
  await page.keyboard.press('Escape');
  const errs = log.console.filter((c) => c.type === 'error');
  t.ok(errs.length === 0, `${W} consola sin errores`, errs.slice(0, 5));
  t.ok(log.pageerror.length === 0, `${W} sin excepciones JS`, log.pageerror.slice(0, 5));
  await ctx.close();
  t.save();
}
await browser.close();
t.save();
