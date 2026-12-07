const L = require('./lib');
(async () => {
  const r = L.rng(20261207); const sels = []; for (let i = 0; i <= 263; i++) sels.push(L.randomSelection(r));
  const b = await L.launch(); const { page } = await L.open(b);
  for (let rep = 0; rep < 1; rep++) {
    for (let i = 0; i < 262; i++) await page.evaluate((s) => window.__fibo.set(s), sels[i]);  // estado acumulado como en la prueba
    await page.waitForTimeout(1500);
    await page.evaluate((s) => window.__fibo.set(s), sels[262]); await page.waitForTimeout(2500);
    console.log('rep', rep, '#262', await page.evaluate(() => [document.querySelector('#price-total').textContent, window.__fibo.total, document.querySelector('#bar-total')?.textContent].join(' | ')));
    await page.evaluate((s) => window.__fibo.set(s), sels[263]);
    for (const ms of [300, 700, 1500, 3000, 6000]) { await page.waitForTimeout(ms === 300 ? 300 : ms - (ms === 700 ? 300 : ms === 1500 ? 700 : ms === 3000 ? 1500 : 3000)); console.log('  +' + ms, await page.evaluate(() => [document.querySelector('#price-total').textContent, window.__fibo.total, document.querySelector('.price-total-row .amt').textContent].join(' | '))); }
    if (rep === 0) await page.screenshot({ path: L.SHOTS + '/random-set263-precio.png' });
  }
  await b.close();
})().catch((e) => console.log('CRASH', String(e).slice(0, 400)));
