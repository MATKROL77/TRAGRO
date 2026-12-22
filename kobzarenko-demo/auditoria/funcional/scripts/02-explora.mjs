// Exploración guiada con clics reales para aprender el comportamiento (no cuenta verificaciones).
import path from 'node:path';
import { launch, newPage, open, BASE, CAP, sleep } from './lib.mjs';
const browser = await launch();
const { ctx, page, log } = await newPage(browser);
await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
await open(page);
const snap = async (label) => {
  const s = await page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const txt = (s) => q(s)?.textContent.trim().replace(/\s+/g, ' ');
    return {
      url: location.href, state: window.__kz.state(), sel: window.__kz.selection, price: txt('#price-total'), dt: q('#price-total')?.dataset.total,
      lines: [...document.querySelectorAll('#price-lines li')].map((li) => ({ k: li.dataset.line, t: li.textContent.trim().replace(/\s+/g, ' ') })),
      toast: q('#toast')?.hidden ? null : txt('#toast'), live: txt('#live'),
      notes: [...document.querySelectorAll('.opt-note')].filter((n) => !n.hidden).map((n) => n.id + ': ' + n.textContent.trim()),
      disabled: [...document.querySelectorAll('#options input:disabled')].map((i) => i.id),
      rowsHidden: [...document.querySelectorAll('[id^=row-]')].filter((r) => r.hidden || getComputedStyle(r).display === 'none').map((r) => r.id),
      step: txt('.step-kicker') + ' | ' + txt('#step-title'), next: txt('#step-next'), col: window.__kz.collisions(),
      dialogs: [...document.querySelectorAll('dialog')].map((d) => d.id + '/' + d.className + (d.open ? ' OPEN' : '')),
      active: document.activeElement?.id || document.activeElement?.tagName,
    };
  });
  console.log('---', label, '\n', JSON.stringify(s));
};
await snap('inicio');
await page.click('#step-next'); await sleep(1500); await snap('paso rear');
await page.click('label[for=opt-rear_unit-manure_spreader]'); await sleep(2500); await snap('spreader');
await page.click('label[for=opt-shaft_set]').catch((e) => console.log('click shaft falla', e.message.slice(0, 100))); await sleep(1500); await snap('click shaft con spreader');
await page.click('label[for=opt-rear_unit-beet_clamp]'); await sleep(2500); await snap('beet_clamp');
await page.click('label[for=opt-rear_unit-tailgate]'); await sleep(2500); await snap('tailgate');
await page.click('[data-step=model]'); await sleep(1000);
await page.click('label[for=opt-model-TZP-22]'); await sleep(3000); await snap('TZP-22');
await page.click('[data-step=rear_unit]'); await sleep(1000);
console.log(await page.evaluate(() => document.querySelector('[data-step-sec=rear_unit]').innerText));
await page.click('label[for=opt-rear_unit-beet_clamp]', { force: true }).catch((e) => console.log('click deshab', e.message.slice(0, 100))); await sleep(1500); await snap('TZP-22 clic beet_clamp deshabilitado');
await page.click('[data-step=running_gear]'); await sleep(1000);
console.log(await page.evaluate(() => document.querySelector('[data-step-sec=running_gear]').innerText));
await page.screenshot({ path: path.join(CAP, 'explora-tzp22-running.png') });
await page.click('[data-step=finish]'); await sleep(1000); await snap('finish');
console.log(await page.evaluate(() => document.querySelector('[data-step-sec=finish]').innerText));
// Copy summary
await page.click('#summary button'); await sleep(800);
console.log('CLIP summary:\n' + await page.evaluate(() => navigator.clipboard.readText()));
await snap('tras copy');
// Share
await page.click('#share-button'); await sleep(1200); await snap('share');
const dlg = await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.outerHTML.replace(/<svg.*?<\/svg>/gs, '<svg/>')));
console.log('SHARE DLG', dlg.join('\n').slice(0, 4000));
await page.screenshot({ path: path.join(CAP, 'explora-share.png') });
await page.keyboard.press('Escape'); await sleep(500);
// Summary button
await page.click('#summary-button'); await sleep(1200); await snap('summary btn');
console.log('SUMMARY DLG', (await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.outerHTML.replace(/<svg.*?<\/svg>/gs, '<svg/>')))).join('\n').slice(0, 5000));
await page.keyboard.press('Escape'); await sleep(500);
// Order
await page.click('#quote-button'); await sleep(1500); await snap('order');
console.log('ORDER DLG', (await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.outerHTML.replace(/<svg.*?<\/svg>/gs, '<svg/>')))).join('\n').slice(0, 9000));
await page.screenshot({ path: path.join(CAP, 'explora-order.png') });
await page.keyboard.press('Escape'); await sleep(500);
// Compare
await page.click('#compare-fab'); await sleep(1200); await snap('compare');
console.log('COMPARE', (await page.evaluate(() => document.querySelector('#compare')?.outerHTML.replace(/<svg.*?<\/svg>/gs, '<svg/>'))) ?.slice(0, 6000));
await page.screenshot({ path: path.join(CAP, 'explora-compare-vacio.png') });
await page.keyboard.press('Escape'); await sleep(500);
// Credits
await page.click('#more-btn'); await sleep(500); await page.click('#credits-btn'); await sleep(1000);
console.log('CREDITS', (await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.outerHTML.replace(/<svg.*?<\/svg>/gs, '<svg/>')))).join('\n').slice(0, 5000));
await page.keyboard.press('Escape');
console.log('LS', await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))));
console.log('log', JSON.stringify({ ...log, console: log.console.filter((c) => !/GPU stall/.test(c.text)) }));
await browser.close();
