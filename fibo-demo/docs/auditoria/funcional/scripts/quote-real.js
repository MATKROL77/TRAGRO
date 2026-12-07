// UN envío real de cotización (AUDIT TEST). No ejecutar más de una vez por ronda.
const L = require('./lib');
(async () => {
  const b = await L.launch(); const { page, log } = await L.open(b, { url: L.BASE + '?model=F1800&vibrators=2&silo_size=57&generator=1' });
  const posts = []; page.on('response', async (r) => { if (/api\/quote/.test(r.url())) posts.push({ status: r.status(), body: (await r.text().catch(() => '')).slice(0, 300), req: r.request().postData()?.slice(0, 1500) }); });
  await page.click('#quote-button'); await page.waitForTimeout(400);
  await page.fill('#q-name', 'Audit Test'); await page.fill('#q-company', 'AUDIT TEST'); await page.fill('#q-email', 'audit@example.com'); await page.fill('#q-country', 'Argentina'); await page.fill('#q-message', 'Functional audit round 1 - please ignore'); await page.check('#q-consent');
  await page.locator('dialog.quote button[type=submit]').dblclick(); await page.waitForTimeout(6000);
  console.log(JSON.stringify({ total: await page.evaluate(() => window.__fibo.total), posts, status: await page.evaluate(() => document.querySelector('dialog.quote .quote-status')?.textContent), open: await page.evaluate(() => !!document.querySelector('dialog.quote[open]')), btns: await page.evaluate(() => [...document.querySelectorAll('dialog.quote button')].filter((x) => x.offsetParent).map((x) => x.innerText + (x.disabled ? '[dis]' : ''))) }, null, 1));
  await page.screenshot({ path: L.SHOTS + '/flujos-quote-real-exito.png' }); console.log(JSON.stringify(log.bad), JSON.stringify(log.pageerror)); await b.close();
})().catch((e) => console.log('CRASH', String(e).slice(0, 400)));
