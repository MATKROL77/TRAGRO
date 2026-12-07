const L = require('./lib');
(async () => {
  const b = await L.launch(); const { page } = await L.open(b);
  await page.locator('.step-btn').nth(3).click(); await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__gaps = []; let last = performance.now(); const tick = () => { const n = performance.now(); if (n - last > 250) window.__gaps.push(Math.round(n - last)); last = n; setTimeout(tick, 16); }; tick(); });
  for (const id of ['opt-conveyor_type-fixed_800', 'opt-conveyor_length-6', 'opt-conveyor_type-hydraulic_1000', 'opt-conveyor_length-14', 'opt-pivoting_conveyor', 'opt-minimix_kit', 'opt-silo_size-57', 'opt-big_bag_silo']) {
    await page.evaluate(() => { window.__gaps.length = 0; }); const t0 = Date.now(); let err = '';
    try { await page.click(`label[for="${id}"]`, { timeout: 20000 }); } catch (e) { err = String(e.message).split('\n')[0]; }
    const tClick = Date.now() - t0; await page.waitForTimeout(3000);
    console.log(id, 'clic en', tClick, 'ms', err, '| bloqueos del hilo principal >250 ms:', JSON.stringify(await page.evaluate(() => window.__gaps)));
  }
  await b.close();
})().catch((e) => console.log('CRASH', String(e).slice(0, 400)));
