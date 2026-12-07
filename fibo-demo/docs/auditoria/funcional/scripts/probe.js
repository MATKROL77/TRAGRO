const L = require('./lib');
(async () => {
  const b = await L.launch();
  const { page, log } = await L.open(b);
  const d = await page.evaluate(() => ({ debug: window.__fibo.debug(), plan: window.__fibo.plan(), col: window.__fibo.collisions(), frame: window.__fibo.frame(), pose: window.__fibo.pose() }));
  console.log(JSON.stringify(d).slice(0, 2500));
  // paso 4 DOM
  await page.click('.step-btn >> nth=3'); await page.waitForTimeout(500);
  console.log(await page.evaluate(() => document.querySelector('#options').innerText.slice(0, 3000)));
  console.log(await page.evaluate(() => document.querySelector('#row-discharge_height').outerHTML.slice(0, 1500)));
  console.log(await page.evaluate(() => document.querySelector('#row-aggregate_bypass_conveyor').outerHTML.slice(0, 1500)));
  const t0 = Date.now();
  await page.click('label[for="opt-conveyor_length-14"]');
  for (let i = 0; i < 12; i++) { console.log(Date.now() - t0, await page.evaluate(() => JSON.stringify([window.__fibo.debug()?.rebuilding, window.__fibo.plan()?.conveyor?.length ?? Object.keys(window.__fibo.plan() || {}).slice(0, 8), document.querySelector('#price-total').textContent, location.search]))); await page.waitForTimeout(150); }
  console.log(await page.evaluate(() => document.querySelector('#price-details').outerHTML.slice(0, 2500)));
  console.log(JSON.stringify(log).slice(0, 800));
  await b.close();
})();
