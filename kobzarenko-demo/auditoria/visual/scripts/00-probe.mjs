// Sonda inicial: carga, tiempos, API del gancho, estructura del DOM.
import { launch, open, shot, sleep } from './lib.mjs';
const b = await launch();
const t0 = Date.now();
const { page, logs } = await open(b);
console.log('ready ms', Date.now() - t0);
await sleep(3000);
await shot(page, '00-probe/default-1440.jpg');
const info = await page.evaluate(() => {
  const kz = window.__kz;
  const c = document.querySelector('canvas');
  const r = c.getBoundingClientRect();
  return {
    keys: Object.keys(kz),
    actionKeys: kz.action ? Object.getOwnPropertyNames(Object.getPrototypeOf(kz.action)).concat(Object.keys(kz.action)) : null,
    state: kz.state(), selection: kz.selection, total: kz.total,
    pose: kz.pose(), plan: kz.plan(), collisions: kz.collisions(), frame: kz.frame(),
    debug: (() => { try { return kz.debug(); } catch (e) { return String(e); } })(),
    canvas: { x: r.x, y: r.y, w: r.width, h: r.height, cw: c.width, ch: c.height, count: document.querySelectorAll('canvas').length },
    bodyChildren: [...document.body.children].map((e) => `${e.tagName}#${e.id}.${e.className}`),
    viewTools: document.querySelector('#view-tools')?.innerText,
    steps: [...document.querySelectorAll('[data-step]')].map((e) => e.dataset.step + ':' + e.innerText.replace(/\s+/g, ' ').slice(0, 40)),
    dataset: { ...document.documentElement.dataset },
  };
});
console.log(JSON.stringify(info, null, 1).slice(0, 9000));
console.log('LOGS', logs.slice(0, 20));
await b.close();
