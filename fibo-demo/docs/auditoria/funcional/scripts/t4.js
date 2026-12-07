const L = require('./lib');
(async () => {
  const b = await L.launch(); const { page, log } = await L.open(b, { url: L.BASE + '?model=FP1200' });
  await page.evaluate(() => { const c = document.querySelector('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); g.getExtension('WEBGL_lose_context').loseContext(); });
  const t0 = Date.now(); let last = '';
  for (let i = 0; i < 45; i++) { await page.waitForTimeout(2000); const s = await page.evaluate(() => JSON.stringify({ scene: document.documentElement.dataset.scene, gpu: window.__fibo.debug()?.gpu?.slice(0, 3), txt: [...document.querySelectorAll('#stage p, #stage button, #placeholder *')].filter((e) => e.offsetParent && e.children.length === 0).map((e) => e.textContent.trim()).filter(Boolean).slice(0, 4) })); if (s !== last) { console.log(Math.round((Date.now() - t0) / 1000) + 's', s); last = s; } if (/"ready"/.test(s)) break; }
  await page.screenshot({ path: L.SHOTS + '/robustez-webgl-1-perdida-final.png' });
  const rb = page.getByRole('button', { name: /reload 3d/i }); if (await rb.count()) { await rb.first().click(); await page.waitForTimeout(15000); console.log('tras Reload 3D view:', await page.evaluate(() => document.documentElement.dataset.scene)); await page.screenshot({ path: L.SHOTS + '/robustez-webgl-tras-reload.png' }); }
  console.log(JSON.stringify(log.console.filter((x) => !/GPU stall|Service/.test(x))).slice(0, 700)); await b.close();
})().catch((e) => console.log('CRASH', String(e).slice(0, 400)));
