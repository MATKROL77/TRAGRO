const L = require('./lib'); const { devices } = require('playwright');
(async () => {
  const b = await L.launch(); const { page, log } = await L.open(b, { url: L.BASE + '?model=FP2200&inliner_config=10x8&vibrators=8', ctx: devices['iPhone 13'], viewport: devices['iPhone 13'].viewport });
  const S = async (lab) => console.log(lab, await page.evaluate(() => JSON.stringify({ n: window.__fibo.compareCount(), open: [...document.querySelectorAll('dialog[open]')].map((d) => d.id || d.className), toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent, sw: document.documentElement.scrollWidth, iw: innerWidth })));
  const vis = async (s) => console.log('visible', s, await page.locator(s).first().isVisible().catch(() => 'n/a'));
  for (const s of ['#compare-fab', '#save-compare-btn', '#summary-button', '#quote-button', '#share-button', '.bar-price', '#bar-primary', '#price-details-btn']) await vis(s);
  await page.tap('#compare-fab'); await page.waitForTimeout(600); await S('tap compare (vacío)'); await page.screenshot({ path: L.SHOTS + '/movil-compare-vacio.png' });
  console.log((await page.evaluate(() => document.querySelector('dialog[open]')?.innerText || 'SIN DIALOGO')).slice(0, 400));
  const sa = page.getByRole('button', { name: /Save as A|Save current|Save to compare/ }).first(); if (await sa.isVisible().catch(() => false)) { await sa.tap(); await page.waitForTimeout(700); await S('guardar A desde modal'); }
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.tap('.bar-price'); await page.waitForTimeout(500); await page.screenshot({ path: L.SHOTS + '/movil-price-details.png' }); await page.tap('#details-save-compare'); await page.waitForTimeout(800); await S('save desde Price details');
  if (await page.evaluate(() => !!document.querySelector('dialog[open]'))) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  await page.tap('#compare-fab'); await page.waitForTimeout(600); await S('compare con datos'); await page.screenshot({ path: L.SHOTS + '/movil-compare-datos.png' });
  const geo = await page.evaluate(() => { const d = document.querySelector('#compare'); if (!d) return null; const sc = d.querySelector('.cmp-scroll'); return { card: JSON.stringify(d.querySelector('.modal-card').getBoundingClientRect()), scW: sc?.scrollWidth, clW: sc?.clientWidth, close: JSON.stringify(d.querySelector('.modal-close').getBoundingClientRect()) }; }); console.log(JSON.stringify(geo));
  await page.tap('#compare .modal-close').catch((e) => console.log('no cierra con X', String(e).slice(0, 100))); await page.waitForTimeout(300); await S('cerrado');
  // pasos en móvil con tap: Next hasta el final y summary/quote
  for (let i = 0; i < 5; i++) { await page.tap('#bar-primary'); await page.waitForTimeout(400); } console.log('título final:', await page.textContent('#step-title'), '| barra:', await page.textContent('#bar-primary')); await page.screenshot({ path: L.SHOTS + '/movil-paso6.png', fullPage: false });
  await page.tap('#bar-primary'); await page.waitForTimeout(600); await S('tap barra en paso 6'); await page.screenshot({ path: L.SHOTS + '/movil-paso6-accion.png' });
  console.log(JSON.stringify(log.pageerror), JSON.stringify(log.bad)); await b.close();
})().catch((e) => console.log('CRASH', String(e).slice(0, 500)));
