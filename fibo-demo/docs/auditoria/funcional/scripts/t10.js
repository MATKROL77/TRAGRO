const L = require('./lib');
(async () => {
  const b = await L.launch();
  const { page } = await L.open(b, { url: L.BASE + '?model=FP2200&inliner_config=10x8', viewport: { width: 360, height: 640 }, ctx: { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } });
  const box = () => page.evaluate(() => { const e = document.querySelector('#bar-primary'); const r = e.getBoundingClientRect(); const s = getComputedStyle(e); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [r.x.toFixed(2), r.y.toFixed(2), r.width.toFixed(2), r.height.toFixed(2), s.animationName, s.transform.slice(0, 40), s.opacity, top === e || e.contains(top) ? 'encima' : 'tapado por ' + top?.tagName + '.' + top?.className, document.getAnimations().filter((a) => a.playState === 'running').map((a) => (a.animationName || a.transitionProperty) + '@' + (a.effect?.target?.id || a.effect?.target?.className)).slice(0, 5).join(',')].join(' | '); });
  for (let i = 0; i < 6; i++) { console.log(i * 400 + 'ms', await box()); await page.waitForTimeout(400); }
  const r = await page.locator('#bar-primary').boundingBox(); await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(700);
  console.log('toque crudo → paso:', await page.textContent('#step-title'));
  for (let i = 0; i < 4; i++) { console.log('tras toque ' + i * 500 + 'ms', await box()); await page.waitForTimeout(500); }
  await b.close();
})().catch((e) => console.log('CRASH', String(e).slice(0, 400)));
