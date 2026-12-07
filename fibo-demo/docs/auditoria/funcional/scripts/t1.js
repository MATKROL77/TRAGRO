const L = require('./lib');
(async () => {
  const b = await L.launch(); const { page } = await L.open(b, { url: L.BASE + '?model=FS1200' });
  await page.locator('.step-btn').nth(3).click(); await page.waitForTimeout(300);
  const st = () => page.evaluate(() => { const s = window.__fibo.selection; const r = document.querySelector('#row-minimix_kit'); return JSON.stringify({ ct: s.conveyor_type, len: s.conveyor_length, dh: s.discharge_height, mm: s.minimix_kit, piv: s.pivoting_conveyor, rowDis: r.classList.contains('is-disabled'), inDis: document.querySelector('#opt-minimix_kit').disabled, note: r.querySelector('.opt-note').textContent, total: window.__fibo.total, toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent, search: location.search }); });
  console.log('ini', await st());
  await page.click('label[for="opt-conveyor_type-fixed_800"]'); await page.waitForTimeout(400); console.log('fixed_800', await st());
  await page.click('#row-minimix_kit', { force: true }); await page.waitForTimeout(400); console.log('clic minimix', await st());
  await page.screenshot({ path: L.SHOTS + '/t1-minimix-fixed.png' });
  await page.click('label[for="opt-conveyor_type-hydraulic_1000"]'); await page.waitForTimeout(300); await page.click('#row-minimix_kit'); await page.waitForTimeout(400); console.log('hyd+minimix', await st());
  await page.click('label[for="opt-conveyor_type-fixed_1000"]'); await page.waitForTimeout(400); console.log('→fixed_1000', await st());
  await page.click('label[for="opt-conveyor_type-hydraulic_1000"]'); await page.waitForTimeout(300); await page.click('#row-minimix_kit'); await page.waitForTimeout(300);
  await page.click('label[for="opt-conveyor_length-6"]'); await page.waitForTimeout(400); console.log('minimix→len6', await st());
  await b.close();
})();
