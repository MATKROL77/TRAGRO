// Ronda 3 — ¿el botón Field responde después de Studio + cámara Inside? Clic real, con el mensaje de error si falla.
import { launch, open, set, shot, sleep, log, sheet } from './lib.mjs';
import { DEF } from './common.mjs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const b = await launch();
try {
  const { page } = await open(b); const f = [];
  const st = () => page.evaluate(() => ({ pressed: [...document.querySelectorAll('[data-env]')].map((e) => [e.dataset.env, e.getAttribute('aria-pressed') ?? e.getAttribute('aria-checked') ?? e.className, e.disabled]), dbg: (() => { const d = window.__kz.debug(); return { tier: d.tier, env: d.env ?? d.environment ?? d.scene ?? null, keys: Object.keys(d) }; })(), menu: !!document.querySelector('[data-camera=inside]')?.offsetParent }));
  const click = async (sel) => { try { await page.locator(sel).click({ timeout: 6000 }); return 'click'; } catch (e) { return 'FALLO ' + String(e).replace(/\s+/g, ' ').slice(0, 420); } };
  await set(page, { model: 'TZP-35', ...DEF, cover: 'platform' }, 2200);
  const R = [];
  for (const [what, sel] of [['studio', '[data-env=studio]'], ['cam', '#cam-btn'], ['inside', '[data-camera=inside]'], ['field', '[data-env=site]'], ['cam', '#cam-btn'], ['overview', '[data-camera=overview]'], ['studio', '[data-env=studio]'], ['field', '[data-env=site]']]) {
    const how = await click(sel); await sleep(what === 'cam' ? 500 : 2200); const s = await st(); R.push({ what, how, pressed: s.pressed, menu: s.menu });
    if (what !== 'cam') f.push(await shot(page, `06-followups/G-${R.length}-${what}.jpg`, { clip: CLIP }));
    console.log(what, how, JSON.stringify(s.pressed), s.menu);
  }
  log('06-followups/log.jsonl', { sec: 'G', R });
  sheet(f, '06-followups/_sheet-G-field-studio.jpg', { tile: '6x', geom: '510x420+3+3' });
} finally { await b.close(); console.log('FIN10'); }
