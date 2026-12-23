// Ronda 2 · Celular, reproducción de candidatos: aviso largo cortado, menú More y Technical data en apaisado. Toques reales. 2 pasadas.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, CAP, RES, sleep, Tally, devices } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('28-movil-repro');
const data = {};
const UA = devices['iPhone 13'].userAgent;
const VPS = [
  ['320x568', { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA }],
  ['360x740', { viewport: { width: 360, height: 740 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: devices['Pixel 5'].userAgent }],
  ['iPhone13', { ...devices['iPhone 13'] }],
  ['412x915', { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true, userAgent: devices['Pixel 7'].userAgent }],
  ['apaisado-568x320', { viewport: { width: 568, height: 320 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA }],
  ['apaisado-740x360', { viewport: { width: 740, height: 360 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: devices['Pixel 5'].userAgent }],
];
const save = () => fs.writeFileSync(path.join(RES, '28-movil-repro-datos.json'), JSON.stringify(data, null, 1));
const browser = await launch();
for (const [name, opts] of VPS) {
  for (const pass of [1, 2]) {
    const W = `[${name} p${pass}]`;
    const { ctx, page } = await newPage(browser, opts);
    const tapSel = async (sel) => { const l = page.locator(sel).first(); await l.scrollIntoViewIfNeeded().catch(() => {}); await sleep(150); await l.tap(); };
    try {
      await open(page, BASE); await settle(page, 600);
      await page.evaluate(() => { localStorage.removeItem('kobzarenko-tzp:last-config'); });
      // ---- A. aviso largo ----
      await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'beet_reloader', tyres: '650_55_r26_5', suspension: 'hydraulic', steering_axle: true })); await sleep(900);
      await page.locator('#toast .toast-x').first().tap().catch(() => {});
      await tapSel('.step-btn[data-step="model"]'); await sleep(500);
      const pt = await page.evaluate(() => { const l = document.querySelector('label[for="opt-model-TZP-22"]'); l.scrollIntoView({ block: 'center' }); const b = l.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
      await sleep(300);
      const pt2 = await page.evaluate(() => { const b = document.querySelector('label[for="opt-model-TZP-22"]').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
      await page.touchscreen.tap(pt2.x, pt2.y); await sleep(1200);
      const measure = () => page.evaluate(() => {
        const it = [...document.querySelectorAll('#toast .toast-item')].find((e) => e.getBoundingClientRect().width > 0); if (!it) return null;
        const tx = it.querySelector('.toast-text') || it; const r = it.getBoundingClientRect();
        // líneas (párrafos o nodos de texto) y cuáles se ven de verdad
        const parts = [...tx.children].length ? [...tx.children] : [tx];
        const seen = parts.map((p) => { const b = p.getBoundingClientRect(); const pts = [[b.x + 12, b.y + 4], [b.x + 12, b.bottom - 4]]; const vis = pts.map(([x, y]) => { if (y < 0 || y > innerHeight) return false; const e = document.elementFromPoint(x, y); return !!e && (it.contains(e)); }); return { text: p.innerText.trim().slice(0, 60), y: Math.round(b.y), b: Math.round(b.bottom), topVisible: vis[0], bottomVisible: vis[1] }; });
        const chain = []; let e = it; while (e && e !== document.documentElement) { const cs = getComputedStyle(e); chain.push({ tag: e.tagName + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''), oy: cs.overflowY, sh: e.scrollHeight, ch: e.clientHeight, pos: cs.position, mh: cs.maxHeight }); e = e.parentElement; if (chain.length > 5) break; }
        const st = document.querySelector('#stage').getBoundingClientRect();
        return { item: { y: Math.round(r.y), b: Math.round(r.bottom), h: Math.round(r.height) }, stage: { y: Math.round(st.y), b: Math.round(st.bottom) }, vh: innerHeight, seen, chain, sy: scrollY };
      });
      const m1 = await measure();
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `repro-aviso-largo-${name}.png`) });
      let m2 = null;
      if (m1) {
        const hidden = m1.seen.filter((s) => !s.bottomVisible);
        t.ok(hidden.length === 0, `${W} aviso largo: se ven todas sus líneas (${m1.seen.length - hidden.length}/${m1.seen.length})`, { item: m1.item, stage: m1.stage, vh: m1.vh, hidden });
        // intento de desplazar el aviso con el dedo (arrastre hacia arriba sobre el aviso)
        const cx = 80, y0 = Math.min(m1.item.b, m1.stage.b) - 30, y1 = m1.item.y + 20;
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: y0 }] });
        for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx, y: y0 + (y1 - y0) * i / 8 }] }); await sleep(40); }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(600);
        m2 = await measure();
        if (hidden.length && m2) { const hid2 = m2.seen.filter((s) => !s.bottomVisible); t.ok(hid2.length === 0, `${W} aviso largo: arrastrando con el dedo se llega a leer el final`, { hid2, sy: m2.sy, item: m2.item }); if (pass === 1) await page.screenshot({ path: path.join(CAP, `repro-aviso-largo-${name}-tras-arrastre.png`) }); }
        // ¿las notas por fila explican lo mismo?
        const notes = await page.evaluate(() => [...document.querySelectorAll('.opt-note')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.innerText.trim().slice(0, 120)));
        data[`${name}-p${pass}-aviso`] = { m1, m2, notes };
      } else t.ok(false, `${W} apareció el aviso largo`, null);
      await page.locator('#toast .toast-x').first().tap().catch(() => {}); await sleep(300);
      save();
      // ---- B. menú More ----
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(200);
      const moreVis = await page.locator('#more-btn').isVisible().catch(() => false);
      if (!moreVis) { await page.evaluate(() => { const tb = document.querySelector('#more-btn'); tb && tb.scrollIntoView({ inline: 'center', block: 'nearest' }); }); await sleep(300); }
      await tapSel('#more-btn'); await sleep(500);
      const mm = await page.evaluate(() => { const p = document.querySelector('#more-pop'); if (!p) return null; const r = p.getBoundingClientRect(); const cs = getComputedStyle(p); const items = [...p.querySelectorAll('button,[role=menuitem],[role=menuitemradio],[role=switch],input,label')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => { const b = e.getBoundingClientRect(); const cx = Math.max(1, Math.min(innerWidth - 1, b.x + b.width / 2)), cy = b.y + b.height / 2; const top = cy >= 0 && cy <= innerHeight ? document.elementFromPoint(cx, cy) : null; return { nm: (e.getAttribute('aria-label') || e.innerText || e.id || '').trim().slice(0, 30), x: Math.round(b.x), r: Math.round(b.right), y: Math.round(b.y), b: Math.round(b.bottom), hit: !!top && (e.contains(top) || top.contains(e) || p.contains(top)), topEl: top ? (top.id || top.className || top.tagName).toString().slice(0, 40) : null }; }); return { rect: { x: Math.round(r.x), r: Math.round(r.right), y: Math.round(r.y), b: Math.round(r.bottom) }, oy: cs.overflowY, sh: p.scrollHeight, ch: p.clientHeight, vw: innerWidth, vh: innerHeight, items }; });
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `repro-menu-more-${name}.png`) });
      data[`${name}-p${pass}-more`] = mm;
      if (mm) {
        const out = mm.items.filter((i) => i.x < -1 || i.r > mm.vw + 1 || i.y < -1 || i.b > mm.vh + 1);
        const scrollable = /auto|scroll/.test(mm.oy) && mm.sh > mm.ch;
        t.ok(mm.rect.x >= -1 && mm.rect.r <= mm.vw + 1, `${W} menú More: entra a lo ancho de la pantalla (x ${mm.rect.x}–${mm.rect.r} de ${mm.vw})`, mm.rect);
        t.ok(out.length === 0 || scrollable, `${W} menú More: todas las opciones a la vista o alcanzables con desplazamiento`, { out, oy: mm.oy, sh: mm.sh, ch: mm.ch });
        const covered = mm.items.filter((i) => i.y >= 0 && i.b <= mm.vh && !i.hit);
        t.ok(covered.length === 0, `${W} menú More: ninguna opción tapada por otro control`, covered);
      } else t.ok(false, `${W} menú More abre`, null);
      await page.keyboard.press('Escape'); await sleep(300);
      save();
      // ---- C. Technical data ----
      await tapSel('#tab-technical'); await sleep(600);
      const tech = await page.evaluate(() => { const p = document.querySelector('#pane-technical'); const pr = p.getBoundingClientRect(); const sc = []; let e = p.querySelector('table'); while (e && e !== document.body) { const cs = getComputedStyle(e); sc.push({ tag: e.tagName + (e.id ? '#' + e.id : ''), ox: cs.overflowX, sw: e.scrollWidth, cw: e.clientWidth }); e = e.parentElement; if (sc.length > 6) break; } const st = [...p.querySelectorAll('.status')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), r: Math.round(b.right) }; }); return { vw: innerWidth, pane: { x: Math.round(pr.x), r: Math.round(pr.right) }, sc, statusCut: st.filter((s) => s.r > innerWidth + 1).length, statusN: st.length, sample: st.slice(0, 2) }; });
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `repro-tecnicos-${name}.png`) });
      const canScroll = tech.sc.some((s) => /auto|scroll/.test(s.ox) && s.sw > s.cw + 1);
      // arrastre horizontal real sobre la tabla
      let after = null;
      if (tech.statusCut) {
        const cdp = await ctx.newCDPSession(page); const y = Math.round((await page.evaluate(() => innerHeight)) * 0.6); const x0 = tech.vw - 20, x1 = tech.pane.x + 20;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
        for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y }] }); await sleep(40); }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(600);
        after = await page.evaluate(() => { const p = document.querySelector('#pane-technical'); const st = [...p.querySelectorAll('.status')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.getBoundingClientRect().right); return { cut: st.filter((r) => r > innerWidth + 1).length, n: st.length }; });
        if (pass === 1) await page.screenshot({ path: path.join(CAP, `repro-tecnicos-${name}-tras-arrastre.png`) });
      }
      data[`${name}-p${pass}-tech`] = { tech, canScroll, after };
      t.ok(tech.statusCut === 0, `${W} Technical data: la columna Status entra entera (${tech.statusCut}/${tech.statusN} cortadas)`, { sc: tech.sc, sample: tech.sample, vw: tech.vw });
      if (tech.statusCut) t.ok(after && after.cut === 0, `${W} Technical data: arrastrando de costado se llega a leer Status`, { after, canScroll });
      save();
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
    await ctx.close();
    t.save();
  }
}
await browser.close();
save();
t.save();
