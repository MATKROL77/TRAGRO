// Re-verificación de F-006: 320/360/390/412 con toques reales.
const L = require('./lib');
(async () => {
  const b = await L.launch();
  for (const [w, h] of [[320, 568], [360, 640], [390, 844], [412, 915]]) {
    const { page, context, log } = await L.open(b, { url: L.BASE + '?model=FP2200&inliner_config=10x8&vibrators=8&generator=1', viewport: { width: w, height: h }, ctx: { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } });
    const m = () => page.evaluate(() => { const de = document.documentElement; const st = [...document.querySelectorAll('.step-btn')].map((b) => b.getBoundingClientRect()); const tb = document.querySelector('#fullscreen-btn').getBoundingClientRect(); return { sw: de.scrollWidth, iw: innerWidth, vv: Math.round(visualViewport.width), sx: scrollX, stepsRight: Math.round(Math.max(...st.map((r) => r.right))), stepsLeft: Math.round(Math.min(...st.map((r) => r.left))), fsRight: Math.round(tb.right), step: document.querySelector('#step-title').textContent }; });
    const res = { w, ini: await m(), taps: [] };
    for (let i = 0; i < 5; i++) { const t0 = Date.now(); let ok = true; try { await page.tap('#bar-primary', { timeout: 10000 }); } catch { ok = false; } res.taps.push((ok ? '' : 'FALLA ') + (Date.now() - t0) + 'ms'); await page.waitForTimeout(600); if (i === 2) { res.mid = await m(); await page.screenshot({ path: `${L.SHOTS}/f006-v9c65-${w}-paso4.png` }); } }
    res.fin = await m();
    const t0 = Date.now(); let ok = true; try { await page.tap('.bar-price', { timeout: 10000 }); } catch { ok = false; } res.barPrice = (ok ? '' : 'FALLA ') + (Date.now() - t0) + 'ms'; await page.waitForTimeout(400); res.dlg = await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.id)); await page.keyboard.press('Escape');
    // cada paso alcanzable tocando su número
    const reach = []; for (let i = 0; i < 6; i++) { try { await page.locator('.step-btn').nth(i).tap({ timeout: 8000 }); await page.waitForTimeout(300); reach.push((await page.evaluate(() => document.querySelector('.step-btn[aria-current], .step-btn.is-active, .step-btn[aria-selected="true"]')?.innerText.replace(/\s+/g, ' ') || '?'))); } catch { reach.push('FALLA'); } } res.reach = reach; res.end = await m();
    await page.screenshot({ path: `${L.SHOTS}/f006-v9c65-${w}-paso6.png` }); res.err = [log.pageerror.length, log.bad.length];
    console.log(JSON.stringify(res)); await context.close();
  }
  await b.close();
})().catch((e) => console.log('CRASH', String(e).slice(0, 400)));
