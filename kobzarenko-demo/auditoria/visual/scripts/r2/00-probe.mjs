import { launch, open, set, look, shot, sleep, hideUI, log } from './lib.mjs';
const t0 = Date.now();
const b = await launch();
try {
  const { page, logs } = await open(b);
  console.log('ready ms', Date.now() - t0);
  const info = await page.evaluate(() => ({
    keys: Object.keys(window.__kz), sel: window.__kz.selection, total: window.__kz.total, state: window.__kz.state(),
    plan: window.__kz.plan(), pose: window.__kz.pose(), frame: window.__kz.frame(), debug: window.__kz.debug(), coll: window.__kz.collisions(),
    action: { state: window.__kz.action.state, phase: window.__kz.action.phase, time: window.__kz.action.time, duration: window.__kz.action.duration },
    canvas: (() => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { w: c.width, h: c.height, r: [r.x, r.y, r.width, r.height] }; })(),
    quality: [...document.querySelectorAll('[data-quality]')].map((e) => e.dataset.quality + ':' + e.textContent.trim()),
    cams: [...document.querySelectorAll('[data-camera]')].map((e) => e.dataset.camera),
  }));
  console.log(JSON.stringify(info, null, 1));
  await shot(page, '00-probe/default-ui.jpg');
  let t = Date.now();
  await set(page, { model: 'TZP-27', rear_unit: 'beet_reloader' });
  console.log('set ms', Date.now() - t);
  t = Date.now();
  await look(page, [-12, 3, -9], [-4, 2, 0]);
  await shot(page, '00-probe/27-reloader-ui.jpg');
  console.log('look+shot ms', Date.now() - t);
  await hideUI(page);
  t = Date.now();
  await look(page, [-12, 3, 9], [-4, 2, 0], 500);
  await shot(page, '00-probe/27-reloader-noui.jpg');
  console.log('look+shot(500) ms', Date.now() - t);
  console.log('plan27', JSON.stringify(await page.evaluate(() => window.__kz.plan())));
  console.log(logs.slice(0, 10));
} finally { await b.close(); }
