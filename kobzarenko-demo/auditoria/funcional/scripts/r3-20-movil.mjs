// Ronda 3 · Celular: aviso largo con «Show all» (F-102), menús de la barra (F-103, P-035), Technical data apaisado (F-111), hotspots y Productivity. Toques reales. 2 pasadas.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, sleep, Tally, devices } from './r3-lib.mjs';
import { settle } from './r3-verify.mjs';
const t = new Tally('20-movil'); const data = {};
const UA = devices['iPhone 13'].userAgent; const UAA = devices['Pixel 5'].userAgent;
const VPS = [
  ['320x568', { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA }],
  ['390x844', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UA }],
  ['568x320', { viewport: { width: 568, height: 320 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA }],
  ['640x360', { viewport: { width: 640, height: 360 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UAA }],
  ['360x740', { viewport: { width: 360, height: 740 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UAA }],
  ['740x360', { viewport: { width: 740, height: 360 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UAA }],
];
const save = () => fs.writeFileSync(path.join(RES, '20-movil-datos.json'), JSON.stringify(data, null, 1));
const browser = await launch();
const popInfo = (page, popSel) => page.evaluate((popSel) => {
  const p = document.querySelector(popSel); if (!p || p.hidden || p.getBoundingClientRect().width === 0) return null;
  const r = p.getBoundingClientRect(); const cs = getComputedStyle(p); const st = document.querySelector('#stage').getBoundingClientRect();
  const items = [...p.querySelectorAll('button,[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=switch],[role=radio],a')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => { const b = e.getBoundingClientRect(); const cx = b.x + b.width / 2, cy = b.y + b.height / 2; const top = cx >= 0 && cx <= innerWidth && cy >= 0 && cy <= innerHeight ? document.elementFromPoint(cx, cy) : null; return { nm: (e.innerText || e.getAttribute('aria-label') || e.id || '').trim().replace(/\s+/g, ' ').slice(0, 30), id: e.id, dc: e.dataset.camera || null, x: Math.round(b.x), r: Math.round(b.right), y: Math.round(b.y), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height), hit: !!top && (e.contains(top) || top.contains(e)), topEl: top ? (top.id || top.className || top.tagName).toString().slice(0, 40) : null, cut: e.scrollWidth > e.clientWidth + 1 }; });
  return { rect: { x: Math.round(r.x), r: Math.round(r.right), y: Math.round(r.y), b: Math.round(r.bottom) }, stage: { x: Math.round(st.x), r: Math.round(st.right), y: Math.round(st.y), b: Math.round(st.bottom) }, oy: cs.overflowY, sh: p.scrollHeight, ch: p.clientHeight, vw: innerWidth, vh: innerHeight, items };
}, popSel);
function checkPop(W, name, m) {
  if (!m) { t.ok(false, `${W} ${name}: abre`, null); return; }
  t.ok(m.rect.x >= -1 && m.rect.r <= m.vw + 1 && m.rect.y >= -1 && m.rect.b <= m.vh + 1, `${W} ${name}: entra en la pantalla`, m.rect);
  t.ok(m.rect.x >= m.stage.x - 1 && m.rect.r <= m.stage.r + 1 && m.rect.y >= m.stage.y - 1 && m.rect.b <= m.stage.b + 1, `${W} ${name}: no se sale del visor`, { pop: m.rect, visor: m.stage });
  t.ok(m.sh <= m.ch + 1, `${W} ${name}: muestra todo sin desplazamiento interno`, { sh: m.sh, ch: m.ch });
  const out = m.items.filter((i) => i.x < -1 || i.r > m.vw + 1 || i.y < -1 || i.b > m.vh + 1);
  t.ok(out.length === 0, `${W} ${name}: todos los ítems dentro de la pantalla`, out);
  const covered = m.items.filter((i) => !i.hit);
  t.ok(covered.length === 0, `${W} ${name}: ningún ítem tapado (todos tocables en su centro)`, covered);
  const small = m.items.filter((i) => i.h < 40 || i.w < 40);
  t.ok(small.length === 0, `${W} ${name}: ítems de al menos 40 px`, small.map((i) => [i.nm, i.w, i.h]));
  const cut = m.items.filter((i) => i.cut);
  t.ok(cut.length === 0, `${W} ${name}: ningún texto cortado`, cut.map((i) => i.nm));
}
for (const [name, opts] of VPS) {
  for (const pass of [1, 2]) {
    const W = `[${name} p${pass}]`;
    const { ctx, page } = await newPage(browser, opts);
    const tapSel = async (sel) => { const l = page.locator(sel).first(); await l.scrollIntoViewIfNeeded().catch(() => {}); await sleep(150); await l.tap({ timeout: 8000 }); };
    const sec = async (nm, fn) => { try { await fn(); } catch (e) { t.ok(false, `${W} ${nm}: excepción`, String(e).slice(0, 300)); } save(); };
    try { await open(page, BASE); await settle(page, 600); await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:last-config'); }); } catch (e) { t.ok(false, `${W} carga`, String(e).slice(0, 200)); await ctx.close(); continue; }
    // ---- A. aviso largo con «Show all» ----
    await sec('aviso largo', async () => {
      await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'beet_reloader', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true })); await sleep(900);
      await page.locator('#toast .toast-x').first().tap({ timeout: 2000 }).catch(() => {});
      await tapSel('.step-btn[data-step="model"]').catch(async () => { await page.evaluate(() => window.__kz.step(0)); }); await sleep(500);
      await page.evaluate(() => document.querySelector('label[for="opt-model-TZP-22"]').scrollIntoView({ block: 'center' })); await sleep(350);
      const pt = await page.evaluate(() => { const b = document.querySelector('label[for="opt-model-TZP-22"]').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
      await page.touchscreen.tap(pt.x, pt.y); await sleep(1300);
      const m = await page.evaluate(() => {
        const it = [...document.querySelectorAll('#toast .toast-item')].find((e) => e.getBoundingClientRect().width > 0); if (!it) return null;
        const r = it.getBoundingClientRect(); const st = document.querySelector('#stage').getBoundingClientRect(); const tx = it.querySelector('.toast-text') || it;
        const els = [...it.querySelectorAll('*')].filter((e) => e.children.length === 0 && e.innerText && e.innerText.trim()).map((e) => { const b = e.getBoundingClientRect(); const pts = [[b.x + Math.min(10, b.width / 2), b.y + 3], [b.x + Math.min(10, b.width / 2), b.bottom - 3]]; const vis = pts.map(([x, y]) => { if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) return false; const el = document.elementFromPoint(x, y); return !!el && it.contains(el); }); return { cls: e.className.toString().slice(0, 20), tag: e.tagName, text: e.innerText.trim().slice(0, 70), y: Math.round(b.y), b: Math.round(b.bottom), vis }; });
        const more = it.querySelector('.toast-more'); const mb = more?.getBoundingClientRect();
        return { item: { x: Math.round(r.x), r: Math.round(r.right), y: Math.round(r.y), b: Math.round(r.bottom) }, stage: { y: Math.round(st.y), b: Math.round(st.bottom) }, vw: innerWidth, vh: innerHeight, text: tx.innerText.trim(), els, more: more ? { text: more.innerText.trim(), w: Math.round(mb.width), h: Math.round(mb.height), y: Math.round(mb.y), b: Math.round(mb.bottom) } : null, clip: tx.scrollHeight > tx.clientHeight + 1 };
      });
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `f102-aviso-${name}.png`) });
      data[`${name}-p${pass}-aviso`] = m;
      if (!m) { t.ok(false, `${W} aviso largo: aparece`, null); return; }
      t.ok(m.item.x >= -1 && m.item.r <= m.vw + 1 && m.item.y >= m.stage.y - 1 && m.item.b <= Math.min(m.vh, m.stage.b) + 1, `${W} aviso largo: entra entero en el visor`, { item: m.item, stage: m.stage });
      const hid = m.els.filter((e) => !e.vis[0] || !e.vis[1]);
      t.ok(hid.length === 0, `${W} aviso largo: todo su texto y botones a la vista`, hid);
      t.ok(!m.clip, `${W} aviso largo: el texto no queda recortado dentro del aviso`, m.text.slice(0, 120));
      const lost = ['Beet reloader', '650/55', 'Hydraulic', 'steering'].filter((k) => new RegExp(k, 'i').test(m.text));
      if (m.more) {
        t.ok(m.more.h >= 40 || m.more.w >= 44, `${W} aviso largo: «${m.more.text}» tocable`, m.more);
        await page.locator('#toast .toast-more').first().tap(); await sleep(700);
        const d = await page.evaluate(() => { const d = document.querySelector('dialog#notice-all'); if (!d || !d.open) return null; const r = d.getBoundingClientRect(); const sc = [...d.querySelectorAll('*'), d].find((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1); return { text: d.innerText.trim(), rect: [Math.round(r.x), Math.round(r.y), Math.round(r.right), Math.round(r.bottom)], vw: innerWidth, vh: innerHeight, scroll: sc ? { sh: sc.scrollHeight, ch: sc.clientHeight, tab: sc.getAttribute('tabindex') } : null, focus: document.activeElement.tagName + '.' + document.activeElement.className.toString().slice(0, 30), label: d.getAttribute('aria-labelledby') || d.getAttribute('aria-label') }; });
        if (pass === 1) await page.screenshot({ path: path.join(CAP, `f102-show-all-${name}.png`) });
        data[`${name}-p${pass}-showall`] = d;
        t.ok(!!d, `${W} «Show all» abre el diálogo con todo el aviso`, d);
        if (d) {
          const all = ['Beet reloader', '650/55', 'ydraulic', 'teering'].filter((k) => d.text.includes(k));
          t.ok(all.length === 4, `${W} «Show all»: nombra las 4 opciones perdidas`, { all, text: d.text.slice(0, 400) });
          t.ok(d.rect[0] >= -1 && d.rect[2] <= d.vw + 1 && d.rect[1] >= -1 && d.rect[3] <= d.vh + 1, `${W} «Show all»: el diálogo entra en la pantalla`, d.rect);
          t.ok(!!d.label, `${W} «Show all»: el diálogo tiene nombre accesible`, d.label);
          const closeBtn = page.locator('dialog#notice-all button').first(); await closeBtn.tap(); await sleep(500);
          t.ok(await page.evaluate(() => { const d = document.querySelector('dialog#notice-all'); return !d || !d.open; }), `${W} «Show all»: se cierra con su botón`);
        }
      } else {
        t.ok(lost.length === 4, `${W} aviso largo sin «Show all»: nombra las 4 opciones perdidas`, { lost, text: m.text });
      }
      await page.locator('#toast .toast-x').first().tap({ timeout: 2000 }).catch(() => {}); await sleep(300);
    });
    // ---- B. menús de la barra ----
    await sec('menús', async () => {
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(250);
      const bar = await page.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); return { stage: [Math.round(st.x), Math.round(st.y), Math.round(st.right), Math.round(st.bottom)], btns: [...document.querySelectorAll('.tb-btn, .seg-btn')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => { const b = e.getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { nm: (e.getAttribute('aria-label') || e.innerText || e.id).trim().slice(0, 20), x: Math.round(b.x), r: Math.round(b.right), y: Math.round(b.y), b: Math.round(b.bottom), hit: !!top && (e.contains(top) || top.contains(e)), cut: e.scrollWidth > e.clientWidth + 1 }; }), vw: innerWidth, vh: innerHeight }; });
      data[`${name}-p${pass}-barra`] = bar;
      const off = bar.btns.filter((b) => b.x < -1 || b.r > bar.vw + 1 || b.b > bar.vh + 1 || !b.hit);
      t.ok(off.length === 0, `${W} barra del visor: todos los botones dentro de la pantalla y tocables`, off);
      const ov = []; for (let i = 0; i < bar.btns.length; i++) for (let j = i + 1; j < bar.btns.length; j++) { const a = bar.btns[i], b = bar.btns[j]; if (a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1) ov.push([a.nm, b.nm]); }
      t.ok(ov.length === 0, `${W} barra del visor: sin botones encimados`, ov);
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `barra-${name}.png`) });
      // Cameras
      await tapSel('#cam-btn'); await sleep(500);
      const cm = await popInfo(page, '#cam-pop'); data[`${name}-p${pass}-cam`] = cm;
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `f103-menu-camaras-${name}.png`) });
      checkPop(W, 'menú Cameras', cm);
      if (cm) {
        const cams = cm.items.filter((i) => i.dc);
        t.eq(cams.length, 7, `${W} menú Cameras: se ven las 7 cámaras`);
        const cols = new Set(cams.map((c) => c.x)).size; t.ok(cols === 3 || cm.vw > 500, `${W} menú Cameras: en tres columnas`, { cols, xs: [...new Set(cams.map((c) => c.x))] });
        // tocar cada cámara de verdad
        for (const c of cams) {
          if (!(await page.evaluate(() => { const p = document.querySelector('#cam-pop'); return p && !p.hidden && p.getBoundingClientRect().width > 0; }))) { await tapSel('#cam-btn'); await sleep(400); }
          await page.locator(`#cam-pop [data-camera="${c.dc}"]`).tap({ timeout: 5000 }); await sleep(900);
          const fr = await page.evaluate(() => window.__kz.frame()); t.eq(fr.preset, c.dc, `${W} menú Cameras: tocar «${c.nm}» cambia la cámara`);
        }
      }
      await page.keyboard.press('Escape'); await sleep(300);
      if (await page.evaluate(() => { const p = document.querySelector('#cam-pop'); return p && !p.hidden && p.getBoundingClientRect().width > 0; })) { await page.touchscreen.tap(5, 5); await sleep(300); }
      // More
      await tapSel('#more-btn'); await sleep(500);
      const mm = await popInfo(page, '#more-pop'); data[`${name}-p${pass}-more`] = mm;
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `f103-menu-more-${name}.png`) });
      checkPop(W, 'menú More', mm);
      if (mm) {
        // Key features dentro de ··· en visor angosto
        const hs = await page.evaluate(() => { const b = document.querySelector('#hotspots-btn'); const r = b.getBoundingClientRect(); return { inPop: !!b.closest('#more-pop'), shown: r.width > 0, other: [...document.querySelectorAll('#more-pop [data-view="show_hotspots"], #more-pop button')].filter((e) => /key features/i.test(e.innerText || e.getAttribute('aria-label') || '')).map((e) => e.id || e.className.toString()) }; });
        data[`${name}-p${pass}-hsbtn`] = hs;
        const kf = page.locator('#more-pop >> text=/Key features/i').first();
        if (await kf.count()) { await kf.tap(); await sleep(900); const on = await page.evaluate(() => (typeof window.__kz.hotspotsOn === 'function' ? window.__kz.hotspotsOn() : window.__kz.hotspotsOn)); t.eq(on, true, `${W} menú More: tocar «Key features» enciende los puntos`); }
        else if (hs.shown) { await tapSel('#hotspots-btn'); await sleep(900); const on = await page.evaluate(() => (typeof window.__kz.hotspotsOn === 'function' ? window.__kz.hotspotsOn() : window.__kz.hotspotsOn)); t.eq(on, true, `${W} barra: tocar «Key features» enciende los puntos`); }
        else t.ok(false, `${W} «Key features» es alcanzable (barra o menú ···)`, hs);
      }
      await page.keyboard.press('Escape'); await sleep(300);
      if (await page.evaluate(() => { const p = document.querySelector('#more-pop'); return p && !p.hidden && p.getBoundingClientRect().width > 0; })) { await page.touchscreen.tap(5, 5); await sleep(300); }
    });
    // ---- C. hotspots en celular ----
    await sec('hotspots', async () => {
      await page.locator('[data-camera="overview"]').first().evaluate(() => window.__kz.camera('overview')).catch(() => {}); await sleep(900);
      const hs = await page.evaluate(() => [...document.querySelectorAll('.hotspot')].map((e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { k: e.dataset.hotspot, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), shown: b.width > 0 && cs.visibility !== 'hidden' && cs.opacity !== '0' && !e.hidden, hit: !!top && (e.contains(top) || top.contains(e)), topEl: top ? (top.id || top.className || top.tagName).toString().slice(0, 30) : null }; }));
      data[`${name}-p${pass}-hotspots`] = hs;
      const vis = hs.filter((h) => h.shown);
      t.ok(vis.length >= 3, `${W} hotspots: se ven al menos 3 de 5 puntos en la vista general`, hs);
      let opened = 0;
      for (const h of vis.filter((x) => x.hit)) {
        await page.locator(`.hotspot[data-hotspot="${h.k}"]`).tap({ timeout: 4000 }).catch(() => {}); await sleep(600);
        const card = await page.evaluate(() => { const c = document.querySelector('#hotspot-card'); if (!c || c.hidden) return null; const r = c.getBoundingClientRect(); if (r.width === 0) return null; const st = document.querySelector('#stage').getBoundingClientRect(); return { text: c.innerText.trim().slice(0, 200), rect: [Math.round(r.x), Math.round(r.y), Math.round(r.right), Math.round(r.bottom)], vw: innerWidth, vh: innerHeight, stage: [Math.round(st.y), Math.round(st.bottom)], cut: c.scrollHeight > c.clientHeight + 1 && !/auto|scroll/.test(getComputedStyle(c).overflowY) }; });
        if (card) { opened++; t.ok(card.rect[0] >= -1 && card.rect[2] <= card.vw + 1 && card.rect[1] >= -1 && card.rect[3] <= card.vh + 1, `${W} hotspot «${h.k}»: la ficha entra en la pantalla`, card); t.ok(card.text.length > 30 && !card.cut, `${W} hotspot «${h.k}»: la ficha tiene texto y no se corta`, card.text); if (pass === 1 && opened === 1) await page.screenshot({ path: path.join(CAP, `hotspot-ficha-${name}.png`) });
          const x = page.locator('#hotspot-card button').first(); if (await x.count()) { await x.tap().catch(() => {}); await sleep(300); } }
        else t.ok(false, `${W} hotspot «${h.k}»: tocar abre la ficha`, h);
      }
      t.ok(opened >= 1, `${W} hotspots: al menos una ficha se abrió con el dedo`, { opened, hs });
      await page.keyboard.press('h').catch(() => {}); await sleep(300);
      await page.evaluate(() => { if ((typeof window.__kz.hotspotsOn === 'function' ? window.__kz.hotspotsOn() : window.__kz.hotspotsOn)) window.__kz.view && 0; });
    });
    // ---- D. Technical data y Productivity ----
    await sec('pestañas', async () => {
      await tapSel('#tab-technical'); await sleep(600);
      const tech = await page.evaluate(() => { const p = document.querySelector('#pane-technical'); const st = [...p.querySelectorAll('.status')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), r: Math.round(b.right) }; }); const sc = [...p.querySelectorAll('*'), p].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1).map((e) => ({ tag: e.tagName + '.' + e.className.toString().slice(0, 20), sw: e.scrollWidth, cw: e.clientWidth })); return { vw: innerWidth, statusCut: st.filter((s) => s.r > innerWidth + 1).length, statusN: st.length, sc, docOverflow: document.documentElement.scrollWidth - innerWidth }; });
      data[`${name}-p${pass}-tech`] = tech; if (pass === 1) await page.screenshot({ path: path.join(CAP, `f111-tecnicos-${name}.png`) });
      t.ok(tech.statusCut === 0, `${W} Technical data: la columna Status entra entera (${tech.statusCut}/${tech.statusN} cortadas)`, tech);
      await tapSel('#tab-productivity'); await sleep(600);
      const prod = await page.evaluate(() => { const p = document.querySelector('#pane-productivity'); const out = [...p.querySelectorAll('*')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > innerWidth + 1 || b.x < -1); }).slice(0, 5).map((e) => e.tagName + '.' + e.className.toString().slice(0, 20)); const ins = [...p.querySelectorAll('input[type=range]')].map((e) => { const b = e.getBoundingClientRect(); return { id: e.id, w: Math.round(b.width), h: Math.round(b.height) }; }); return { out, ins, docOverflow: document.documentElement.scrollWidth - innerWidth, shown: p.getBoundingClientRect().width > 0 }; });
      data[`${name}-p${pass}-prod`] = prod; if (pass === 1) await page.screenshot({ path: path.join(CAP, `productivity-${name}.png`) });
      t.ok(prod.shown && prod.out.length === 0 && prod.docOverflow <= 1, `${W} Productivity: nada se sale de la pantalla a lo ancho`, prod);
      await tapSel('#tab-configure'); await sleep(300);
    });
    await ctx.close(); t.save();
  }
}
await browser.close(); save(); t.save();
