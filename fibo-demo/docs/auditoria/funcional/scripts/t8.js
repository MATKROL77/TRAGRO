const L = require('./lib');
(async () => {
  const b = await L.launch();
  for (const [w, h] of [[320, 568], [360, 640]]) {
    const { page, context } = await L.open(b, { url: L.BASE + '?model=FP2200&inliner_config=10x8&vibrators=8&generator=1', viewport: { width: w, height: h }, ctx: { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } });
    const st = async (lab) => console.log(w, lab, await page.evaluate(() => JSON.stringify({ sx: scrollX, sy: scrollY, sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth, iw: innerWidth, vv: visualViewport.width, tb: (() => { const t = document.querySelector('.tb'); const r = t.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), t.scrollWidth, t.clientWidth, getComputedStyle(t).overflowX]; })(), fsb: Math.round(document.querySelector('#fullscreen-btn').getBoundingClientRect().right), wide: [...document.querySelectorAll('body *')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 2 && !e.closest('.steps, .tb, .cmp-scroll, [class*=scroll]')).slice(0, 6).map((e) => e.tagName + '.' + String(e.className).split(' ')[0] + ':' + Math.round(e.getBoundingClientRect().right)), step: document.querySelector('#step-title').textContent })));
    await st('inicio'); await page.screenshot({ path: `${L.SHOTS}/movil-${w}-paso1.png` });
    for (let i = 0; i < 3; i++) { try { await page.tap('#bar-primary', { timeout: 8000 }); } catch (e) { console.log(w, 'tap bar-primary falla:', String(e.message).split('\n').slice(0, 6).join(' ').slice(0, 400)); } await page.waitForTimeout(500); }
    await st('tras 3 Next'); await page.screenshot({ path: `${L.SHOTS}/movil-${w}-paso4.png` });
    try { await page.tap('.bar-price', { timeout: 8000 }); await page.waitForTimeout(500); await page.screenshot({ path: `${L.SHOTS}/movil-${w}-price-details.png` }); await st('price details'); await page.keyboard.press('Escape'); } catch (e) { console.log(w, 'tap bar-price falla:', String(e.message).split('\n').slice(0, 6).join(' ').slice(0, 400)); }
    await context.close();
  }
  await b.close();
})().catch((e) => console.log('CRASH', String(e).slice(0, 400)));
