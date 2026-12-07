// Tamaños: recorre pasos y modales en cada viewport; detecta desborde, elementos tapados/cortados, áreas táctiles chicas.
const L = require('./lib'); const fs = require('fs'); const { devices } = require('playwright');
const V = [
  ['1920x1080', { viewport: { width: 1920, height: 1080 } }], ['1920x925', { viewport: { width: 1920, height: 925 } }], ['1366x768', { viewport: { width: 1366, height: 768 } }], ['1280x720', { viewport: { width: 1280, height: 720 } }], ['2560x1440', { viewport: { width: 2560, height: 1440 } }],
  ['win125', { viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1.25 }], ['win150', { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 }], ['zoom80', { viewport: { width: 2400, height: 1350 }, deviceScaleFactor: 0.8 }], ['zoom150-1366', { viewport: { width: 911, height: 512 }, deviceScaleFactor: 1.5 }],
  ['ipad-v', { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true }], ['ipad-h', { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true }],
  ['iphone13', devices['iPhone 13']], ['iphone13-land', devices['iPhone 13 landscape']], ['iphoneSE', { viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }], ['w320', { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }], ['se-land', { viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }], ['pixel7', devices['Pixel 7']],
];
const only = process.argv.slice(2);
(async () => {
  const b = await L.launch(); const out = {};
  for (const [name, ctx] of V) {
    if (only.length && !only.includes(name)) continue;
    const issues = []; const touch = !!ctx.hasTouch; const desktop = !touch;
    let o; try { o = await L.open(b, { url: L.BASE + '?model=FP2200&inliner_config=10x8&vibrators=8&generator=1', viewport: ctx.viewport, ctx }); } catch (e) { out[name] = ['NO CARGA ' + String(e.message).split('\n')[0]]; console.log(name, out[name]); continue; }
    const { page, log, context } = o;
    const audit = async (label, shot) => {
      const r = await page.evaluate(({ desktop, touch }) => {
        const iss = []; const de = document.documentElement; const dlg = document.querySelector('dialog[open]');
        if (de.scrollWidth > innerWidth + 1) iss.push(`desborde horizontal ${de.scrollWidth}>${innerWidth}`);
        if (desktop && (scrollY !== 0 || de.scrollHeight > innerHeight + 1)) iss.push(`salto de página sy=${scrollY} sh=${de.scrollHeight} ih=${innerHeight}`);
        const root = dlg || document.body;
        const els = [...root.querySelectorAll('button, a[href], label.opt-card, label.model-card, label.check-card, input[type=range], input[type=text], input[type=email], input[type=tel], textarea, [role=tab]')].filter((e) => { if (e.disabled) return false; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none' || !e.offsetParent) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
        for (const e of els) {
          if (!dlg && e.closest('dialog')) continue; if (e.classList.contains('skip')) continue;
          const r = e.getBoundingClientRect(); const name = (e.id ? '#' + e.id : '') + '.' + String(e.className).split(' ')[0] + ' "' + (e.getAttribute('aria-label') || e.innerText || '').replace(/\s+/g, ' ').slice(0, 30) + '"';
          // dentro de un contenedor desplazable: solo mirar si está en el área visible del contenedor
          let sc = e.parentElement, clipped = false; while (sc && sc !== document.body) { const s = getComputedStyle(sc); if (/(auto|scroll)/.test(s.overflowY + s.overflowX)) { const c = sc.getBoundingClientRect(); if (r.bottom <= c.top + 2 || r.top >= c.bottom - 2 || r.right <= c.left + 2 || r.left >= c.right - 2) clipped = true; break; } sc = sc.parentElement; }
          if (clipped) continue;
          if (r.right > innerWidth + 1 || r.left < -1) iss.push(`cortado horizontal ${name} x=${Math.round(r.left)}..${Math.round(r.right)}`);
          if (!sc || sc === document.body) { if (r.bottom > innerHeight + 1 && (desktop || dlg)) iss.push(`cortado abajo ${name} bottom=${Math.round(r.bottom)}>${innerHeight}`); }
          const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), cy = r.top + r.height / 2;
          if (cy >= 0 && cy < innerHeight) { const top = document.elementFromPoint(cx, cy); if (top && top !== e && !e.contains(top) && !top.contains(e) && !(top.closest('label') && top.closest('label') === e)) iss.push(`tapado ${name} por ${top.tagName.toLowerCase()}${top.id ? '#' + top.id : ''}.${String(top.className).split(' ')[0]}`); }
          if (touch && (r.width < 40 || r.height < 40)) iss.push(`táctil chico ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
        const bt = document.body.innerText.match(/undefined|NaN|\[object Object\]/); if (bt) iss.push('texto ' + bt[0]);
        return iss;
      }, { desktop, touch });
      for (const i of r) issues.push(`${label}: ${i}`);
      if (shot || r.some((x) => !/táctil/.test(x))) await page.screenshot({ path: `${L.SHOTS}/layout-${name}-${label.replace(/\W+/g, '_')}.png` });
    };
    const act = async (sel) => { try { const l = page.locator(sel).first(); if (!(await l.isVisible())) return false; if (touch) await l.tap({ timeout: 4000 }); else await l.click({ timeout: 4000 }); await page.waitForTimeout(350); return true; } catch (e) { issues.push(`no se pudo accionar ${sel}: ${String(e.message).split('\n')[0].slice(0, 120)}`); return false; } };
    await audit('paso1', true);
    for (let i = 1; i < 6; i++) { const next = (await page.locator('#step-next').isVisible()) ? '#step-next' : '#bar-primary'; await act(next); const c = await page.evaluate(() => document.querySelector('#step-title')?.textContent); await audit('paso' + (i + 1), i === 3 || i === 5); if (i === 5) issues.push('INFO título paso 6: ' + c); }
    if (await act('#tab-technical')) { await audit('technical', false); await act('#tab-configure'); }
    for (const [btn, lab] of [['#price-details-btn', 'pricedetails'], ['.bar-price', 'pricedetails-bar'], ['#summary-button', 'summary'], ['#quote-button', 'quote'], ['#share-button', 'share'], ['#compare-fab', 'compare'], ['#cam-btn', 'cameras'], ['#more-btn', 'more']]) {
      if (await act(btn)) { await audit(lab, ['compare', 'quote'].includes(lab)); await page.keyboard.press('Escape'); await page.waitForTimeout(250); if (await page.evaluate(() => !!document.querySelector('dialog[open]'))) { issues.push(`${lab}: Escape no cerró`); await page.evaluate(() => document.querySelector('dialog[open]').close()); } }
      else if (!['.bar-price', '#price-details-btn', '#summary-button', '#quote-button'].includes(btn)) issues.push(`INFO ${btn} no visible`);
    }
    const errs = log.console.filter((x) => !/Service Worker|GPU stall|GL Driver/.test(x)); if (errs.length || log.pageerror.length || log.bad.length) issues.push('consola/red: ' + JSON.stringify([errs, log.pageerror, log.bad]).slice(0, 300));
    out[name] = issues; console.log(name, issues.length); fs.writeFileSync(`${L.OUT}/sizes.json`, JSON.stringify(out, null, 1)); await context.close();
  }
  await b.close();
})().catch((e) => { console.error('CRASH', String(e).slice(0, 500)); process.exit(1); });
