import { launch, open, set, look, shot, sleep, hideUI, log } from './lib.mjs';
const b = await launch();
try {
  const { page, logs } = await open(b);
  console.log('views', JSON.stringify(await page.evaluate(() => { try { return typeof window.__kz.views === 'function' ? window.__kz.views() : window.__kz.views; } catch (e) { return String(e); } })).slice(0, 1500));
  console.log('rowNotes', JSON.stringify(await page.evaluate(() => { try { return typeof window.__kz.rowNotes === 'function' ? window.__kz.rowNotes() : window.__kz.rowNotes; } catch (e) { return String(e); } })).slice(0, 800));
  console.log('number', JSON.stringify(await page.evaluate(() => { try { return typeof window.__kz.number === 'function' ? window.__kz.number() : window.__kz.number; } catch (e) { return String(e); } })));
  // tools HTML
  console.log('tools', await page.evaluate(() => document.querySelector('#view-tools')?.outerHTML.replace(/<svg.*?<\/svg>/gs, '').slice(0, 3000)));
  // action probing
  for (const ru of ['tailgate', 'reloading_auger', 'manure_spreader']) {
    await set(page, { model: 'TZP-39', rear_unit: ru });
    const dur = await page.evaluate(() => window.__kz.action.duration);
    console.log('==', ru, 'dur', dur);
    for (let t = 0; t <= dur + 0.01; t += 1.5) {
      await page.evaluate((t) => window.__kz.action.seek(t), t);
      await sleep(700);
      const s = await page.evaluate(() => ({ st: window.__kz.action.state, ph: window.__kz.action.phase, t: window.__kz.action.time, pose: window.__kz.pose().map((v) => +v.toFixed(2)), hud: document.querySelector('#action-hud')?.innerText.replace(/\n/g, ' | '), plan: window.__kz.plan().pile }));
      console.log(JSON.stringify(s));
      if (ru === 'reloading_auger') await shot(page, `00-probe/act-auger-t${String(t * 10).padStart(3, '0')}.jpg`);
    }
    await page.evaluate(() => window.__kz.action.stop());
    await sleep(500);
  }
  console.log(logs.slice(0, 10));
} finally { await b.close(); }
