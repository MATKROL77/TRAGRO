const L = require('./lib');
(async () => {
  const b = await L.launch();
  const { page, log } = await L.open(b, { url: L.BASE + '?model=FP2200&inliner_config=10x8&vibrators=3&generator=1', ctx: { permissions: ['clipboard-read', 'clipboard-write'] } });
  const dump = async (label, sel, n = 1800) => console.log(`\n### ${label}\n` + await page.evaluate(([s, n]) => { const e = document.querySelector(s); return e ? e.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/ (class|style|d|aria-hidden|focusable|viewBox)="[^"]*"/g, (m) => m.startsWith(' class') ? m : '').slice(0, n) : 'NO ' + s; }, [sel, n]));
  console.log('dialogs', await page.evaluate(() => [...document.querySelectorAll('dialog')].map((d) => d.id + '.' + d.className)));
  await page.click('#save-compare-btn'); await page.waitForTimeout(300); console.log('toast', await page.textContent('#toast'));
  await page.click('#compare-fab'); await page.waitForTimeout(500);
  const open = await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.id)); console.log('open', open);
  await dump('compare', 'dialog[open]', 6000); await page.screenshot({ path: L.SHOTS + '/recon-compare.png' }); await page.keyboard.press('Escape');
  await page.click('#quote-button'); await page.waitForTimeout(400); await dump('quote', 'dialog[open]', 5000); await page.screenshot({ path: L.SHOTS + '/recon-quote.png' }); await page.keyboard.press('Escape');
  await page.click('#summary-button'); await page.waitForTimeout(400); await dump('summary', 'dialog[open]', 3000); console.log(await page.evaluate(() => document.querySelector('dialog[open]')?.innerText.slice(0, 2500))); await page.keyboard.press('Escape');
  await page.click('#share-button'); await page.waitForTimeout(400); console.log('share toast', await page.textContent('#toast'), '| clip', await page.evaluate(() => navigator.clipboard.readText()), '| open', await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.id)));
  await page.click('#tab-technical'); await page.waitForTimeout(300); console.log('\n### tech\n' + await page.evaluate(() => document.querySelector('#pane-technical').innerText));
  console.log(JSON.stringify(log).slice(0, 600));
  await b.close();
})();
