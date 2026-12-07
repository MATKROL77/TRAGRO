const L = require('./lib');
(async () => {
  const b = await L.launch(); const { page, log } = await L.open(b, { url: L.BASE });
  const S = async (lab) => console.log(lab, await page.evaluate(() => JSON.stringify({ m: window.__fibo.selection.model, total: window.__fibo.total, n: window.__fibo.compareCount(), toast: document.querySelector('#toast').hidden ? '(oculto)' : document.querySelector('#toast').textContent, fab: document.querySelector('#compare-fab').innerText, ls: Object.keys(localStorage).map((k) => k + ':' + localStorage.getItem(k).length), head: [...document.querySelectorAll('#compare thead th')].map((t) => t.innerText.replace(/\s+/g, ' ')), open: [...document.querySelectorAll('dialog[open]')].map((d) => d.id) })));
  await S('inicio');
  await page.click('#save-compare-btn'); for (const ms of [200, 600, 1500]) { await page.waitForTimeout(ms); await S('guardar 1 +' + ms); }
  await page.screenshot({ path: L.SHOTS + '/t3-guardar-A.png' });
  await page.click('label[for="opt-model-FS1800"]'); await page.waitForTimeout(800); await page.click('#save-compare-btn'); await page.waitForTimeout(800); await S('guardar 2 (FS1800)');
  await page.click('label[for="opt-model-F2200"]'); await page.waitForTimeout(800); await S('current F2200');
  await page.click('#compare-fab'); await page.waitForTimeout(500); await S('compare abierto');
  const btns = await page.evaluate(() => [...document.querySelectorAll('#compare button')].filter((x) => x.offsetParent).map((x) => { const r = x.getBoundingClientRect(); return (x.getAttribute('aria-label') || x.innerText).trim() + `@${Math.round(r.x)},${Math.round(r.y)} col=${x.closest('[data-col]')?.dataset.col || x.dataset.col || x.dataset.slot || ''} dis=${x.disabled}`; })); console.log(btns.join('\n'));
  const lb = page.getByRole('button', { name: 'Load this configuration' }).nth(1); await lb.scrollIntoViewIfNeeded(); await page.screenshot({ path: L.SHOTS + '/t3-compare-botones.png' }); await lb.click(); await page.waitForTimeout(1000); await S('tras Load B'); await page.screenshot({ path: L.SHOTS + '/t3-tras-load-B.png' });
  await page.getByRole('button', { name: 'Load this configuration' }).nth(0).click(); await page.waitForTimeout(1000); await S('tras Load A');
  console.log(JSON.stringify(log).slice(0, 400)); await b.close();
})().catch((e) => console.log('CRASH', String(e).slice(0, 500)));
