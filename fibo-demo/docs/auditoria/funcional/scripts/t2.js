const L = require('./lib');
(async () => {
  const b = await L.launch(); const { page, log } = await L.open(b, { url: L.BASE + '?model=F1200&vibrators=4&bulk_bag_splitters=4&moisture_probes=4&hopper_cover=pvc_manual&hopper_extended_sides=1' });
  const st = async (lab) => console.log(lab, await page.evaluate(() => { const s = window.__fibo.selection; return JSON.stringify({ m: s.model, vib: s.vibrators, bbs: s.bulk_bag_splitters, mp: s.moisture_probes, hc: s.hopper_cover, ext: s.hopper_extended_sides, byp: s.aggregate_bypass_conveyor, inl: s.inliner_config, app: s.fs_application, total: window.__fibo.total, toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent, live: document.querySelector('#live').textContent }); }));
  await st('F1200 rica');
  for (const m of ['FS1200', 'FP1200', 'F1200']) { await page.click(`label[for="opt-model-${m}"]`); await page.waitForTimeout(900); await st('→' + m); }
  await page.screenshot({ path: L.SHOTS + '/t2-cambio-modelo.png' });
  await page.evaluate(() => window.__fibo.set({ model: 'FP2200', inliner_config: '10x8', vibrators: 8, aggregate_bypass_conveyor: true, hopper_cover: 'automated' })); await page.waitForTimeout(300); await st('FP2200 rica');
  await page.click('label[for="opt-inliner_config-15x3"]'); await page.waitForTimeout(900); await st('inliner 10x8→15x3');
  await page.click('label[for="opt-model-F1800"]'); await page.waitForTimeout(900); await st('→F1800');
  // compare Load
  await page.evaluate(() => { localStorage.clear(); }); await page.reload(); await L.ready(page);
  await page.click('#save-compare-btn'); await page.waitForTimeout(600); console.log('toast A:', await page.textContent('#toast'));
  await page.evaluate(() => window.__fibo.set({ model: 'FS1800', generator: true })); await page.click('#save-compare-btn'); await page.waitForTimeout(600); console.log('toast B:', await page.textContent('#toast'));
  await page.evaluate(() => window.__fibo.set({ model: 'F2200' })); await page.waitForTimeout(200);
  await page.click('#compare-fab'); await page.waitForTimeout(400);
  const loads = page.getByRole('button', { name: 'Load this configuration' }); console.log('loads', await loads.count());
  await loads.nth(1).click(); await page.waitForTimeout(600); console.log('tras Load B', await page.evaluate(() => JSON.stringify({ m: window.__fibo.selection.model, gen: window.__fibo.selection.generator, total: window.__fibo.total, open: [...document.querySelectorAll('dialog[open]')].map((d) => d.id), toast: document.querySelector('#toast').textContent, head: [...document.querySelectorAll('#compare thead th')].map((t) => t.innerText.replace(/\s+/g, ' ')) })));
  await page.screenshot({ path: L.SHOTS + '/t2-compare-load.png' });
  // Save as A / Save as B dentro del modal (reemplazo explícito)
  await page.evaluate(() => window.__fibo.set({ model: 'FP1200' })); await page.waitForTimeout(200);
  if (!(await page.evaluate(() => !!document.querySelector('#compare[open]')))) { await page.click('#compare-fab'); await page.waitForTimeout(300); }
  page.on('dialog', (d) => { console.log('native dialog:', d.type(), d.message()); d.accept(); });
  await page.getByRole('button', { name: /Save as A/ }).click(); await page.waitForTimeout(600); console.log('tras Save as A', await page.evaluate(() => JSON.stringify({ n: window.__fibo.compareCount(), toast: document.querySelector('#toast').textContent, head: [...document.querySelectorAll('#compare thead th')].map((t) => t.innerText.replace(/\s+/g, ' ')), dl: [...document.querySelectorAll('dialog[open]')].map((d) => d.id + ':' + d.innerText.slice(0, 150)) })));
  await page.screenshot({ path: L.SHOTS + '/t2-compare-saveA.png' });
  // prebuilt
  await page.click('#cmpx-tab-models'); await page.waitForTimeout(300); console.log((await page.evaluate(() => document.querySelector('#cmpx-panel-models').innerText)).slice(0, 700));
  const res = [];
  for (let i = 0; i < 8; i++) { if (!(await page.evaluate(() => !!document.querySelector('#compare[open]')))) { await page.click('#compare-fab'); await page.waitForTimeout(300); await page.click('#cmpx-tab-models'); await page.waitForTimeout(200); } await page.getByRole('button', { name: /Select this model/ }).nth(i).click(); await page.waitForTimeout(500); res.push(await page.evaluate(() => window.__fibo.selection.model + ':' + window.__fibo.total + ':' + location.search + ':open=' + !!document.querySelector('#compare[open]'))); }
  console.log(res.join('\n')); console.log(JSON.stringify(log).slice(0, 500));
  await b.close();
})().catch((e) => console.log('CRASH', String(e).slice(0, 600)));
