// Ronda 3 — sondeo: API del gancho, duración de la secuencia, puntos de interés, vista inicial.
import { launch, open, shot, sleep, log } from './lib.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const b = await launch();
try {
  const t0 = Date.now();
  const { page, logs } = await open(b);
  console.log('load ms', Date.now() - t0);
  await sleep(2500);
  await shot(page, '00-probe/inicial-1440.jpg');
  const info = await page.evaluate(() => {
    const k = window.__kz; const o = {};
    o.keys = Object.keys(k); o.action = k.action ? Object.keys(k.action) : null;
    try { o.sel = k.selection; o.total = k.total; } catch (e) { o.selErr = String(e); }
    try { o.dur = k.action.duration; o.astate = k.action.state; } catch {}
    try { o.plan = k.plan(); } catch (e) { o.planErr = String(e); }
    try { o.hot = k.hotspots(); } catch (e) { o.hotErr = String(e); }
    try { o.frame = k.frame(); } catch {}
    try { o.debug = k.debug(); } catch {}
    try { o.coll = k.collisions(); } catch {}
    try { o.pose = k.pose(); } catch {}
    o.cams = [...document.querySelectorAll('[data-camera]')].map((e) => e.dataset.camera);
    o.btns = [...document.querySelectorAll('button[id]')].map((e) => e.id + ':' + (e.textContent || '').trim().slice(0, 24));
    return o;
  });
  console.log(JSON.stringify(info, null, 1).slice(0, 6000));
  log('00-probe/log.jsonl', info);
  // etapas de la secuencia por tiempo (tailgate por defecto)
  const D = info.dur || 21.3;
  const stages = [];
  for (let t = 0; t <= D + 0.01; t += 0.5) {
    const s = await page.evaluate((t) => { window.__kz.action.seek(t); return { t, hud: (document.querySelector('#action-hud')?.innerText || '').replace(/\n/g, ' | '), pose: window.__kz.pose() }; }, t);
    stages.push(s);
  }
  let last = '';
  for (const s of stages) { const p = (s.pose || []).map((v) => +v.toFixed(1)).join(','); if (s.hud !== last) { console.log(s.t, s.hud); last = s.hud; } }
  log('00-probe/log.jsonl', { stages });
  await page.evaluate(() => window.__kz.action.stop());
  console.log('console errors', logs.length, logs.slice(0, 5));
} finally { await b.close(); console.log('FIN00'); }
