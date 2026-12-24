// Ronda 4 — sonda: carga, botones, claves del gancho.
import { launch, open, shot, sleep, log } from './lib.mjs';
const b = await launch();
try {
  const t0 = Date.now(); const { page, logs } = await open(b); console.log('lista en ms', Date.now() - t0);
  const info = await page.evaluate(() => ({ kz: Object.keys(window.__kz), action: Object.keys(window.__kz.action), btns: [...document.querySelectorAll('button[id]')].map((e) => e.id + ':' + (e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 18)), env: [...document.querySelectorAll('[data-env]')].map((e) => e.dataset.env + '=' + e.getAttribute('aria-pressed')), cams: [...document.querySelectorAll('[data-camera]')].map((e) => e.dataset.camera), coll: window.__kz.collisions(), dur: (() => { const d = window.__kz.action.duration; return typeof d === 'function' ? d() : d; })(), dbg: Object.keys(window.__kz.debug()) }));
  console.log(JSON.stringify(info)); await shot(page, '00-probe/inicial.jpg'); console.log('errores consola', logs.length, logs.slice(0, 3));
} finally { await b.close(); console.log('FIN00'); }
