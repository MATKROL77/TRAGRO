// Librería de capturas de la auditoría visual (caja negra sobre la URL pública).
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const BASE = 'https://piersanti-configurador.matiascolimodio.workers.dev/?v=' + (process.env.V || 'cf3f2b4');
const ROOT = process.env.RONDA ? path.join(__dirname, '..', process.env.RONDA) : path.join(__dirname, '..');
const OUT = path.join(ROOT, 'capturas');
const LOG = path.join(ROOT, 'capturas.jsonl');
fs.mkdirSync(OUT, { recursive: true });
const HIDE = '.price-float,.topbar,.compare-fab,.restored,.hotspot{display:none!important}';

async function open(b, { w = 1920, h = 1080, q = 'high', hideUi = true, hidePanel = true, extra = '' } = {}) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', e => console.log('pageerror', e.message));
  const url = BASE + (q ? '&q=' + q : '') + extra;
  await p.goto(url, { waitUntil: 'networkidle', timeout: 180000 });
  await p.waitForFunction(() => window.__sp && window.__sp.store && window.__sp.store.getState().viewerReady, null, { timeout: 180000 });
  if (hideUi) await p.addStyleTag({ content: HIDE + (hidePanel ? '.side,.bottombar,[class*=bottom-bar],[class*=BottomBar]{display:none!important}' : '') });
  await p.evaluate(() => { window.dispatchEvent(new Event('resize')); window.__sp.ctl.enableDamping = false; });
  await p.evaluate(() => { const s = window.__sp.store.getState(); if (s.autoFocus) s.toggle('autoFocus'); });
  await p.waitForTimeout(2500);
  p._hidePanel = hideUi && hidePanel;
  p._build = await p.evaluate(() => ([...document.scripts].map(s => s.src).find(s => /index-/.test(s)) || '').split('/').pop());
  return p;
}
// Estado: {model, sel:{grupo:opción}, scene, pose, tractor:bool}
async function state(p, st = {}) {
  await p.evaluate((st) => {
    const g = () => window.__sp.store.getState();
    if (st.scene && g().scene !== st.scene) g().setScene(st.scene);
    if (st.model && g().config.model !== st.model) g().setModel(st.model);
    for (const [k, v] of Object.entries(st.sel || {})) g().select(k, v);
    if (st.pose) g().setPoseManual(st.pose);
    if (st.tractor !== undefined && g().showTractor !== st.tractor) g().toggle('showTractor');
    if (g().autoFocus) g().toggle('autoFocus');
  }, st);
  await p.waitForTimeout(st.wait ?? 3500);
}
async function cam(p, pos, tgt) {
  await p.evaluate(([pos, tgt]) => { const sp = window.__sp; sp.runtime.lastInteraction = performance.now() + 1e7; sp.ctl.autoRotate = false; sp.ctl.object.position.set(...pos); sp.ctl.target.set(...tgt); sp.ctl.update(); sp.runtime.invalidate(); }, [pos, tgt]);
}
async function preset(p, name) {
  await p.evaluate((n) => window.__sp.store.getState().requestCam(n, true), name);
  await p.waitForTimeout(2500);
}
async function shot(p, name, meta = {}, settle = 2500) {
  await p.evaluate(() => { window.__sp.runtime.lastInteraction = performance.now() + 1e7; window.__sp.runtime.invalidate(); });
  await p.waitForTimeout(settle);
  const info = await p.evaluate(() => { const sp = window.__sp, s = sp.store.getState(); return { pos: sp.ctl.object.position.toArray().map(v => +v.toFixed(2)), tgt: sp.ctl.target.toArray().map(v => +v.toFixed(2)), fov: sp.ctl.object.fov, model: s.config.model, sel: s.config.selections, scene: s.scene, pose: s.pose, tractor: s.showTractor, quality: s.quality }; });
  const vp = p.viewportSize();
  const file = name + '.jpg';
  if (p._hidePanel) await p.locator('.viewer').screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 80, timeout: 90000 });
  else await p.screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 80, timeout: 90000 });
  const rec = { file, build: p._build, vp: vp.width + 'x' + vp.height, ...info, ...meta };
  fs.appendFileSync(LOG, JSON.stringify(rec) + '\n');
  console.log(file, JSON.stringify(info.pos), JSON.stringify(info.tgt));
  return rec;
}
module.exports = { chromium, open, state, cam, preset, shot, OUT };
