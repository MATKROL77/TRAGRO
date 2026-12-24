// Ronda 5 · P-040 por modelo: en 360×740 y 390×844, 7 modelos con compuerta, ficha de cada punto contra los puntos a la vista. 2 pasadas.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally, MODELS, devices } from './r5-lib.mjs';
const t = new Tally('13-p040-modelos'); const out = {}; const browser = await launch(); const UA = devices['iPhone 13'].userAgent;
const cel = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
const pts = (page) => page.evaluate(() => [...document.querySelectorAll('.hotspot')].map((e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); const dot = [...e.querySelectorAll('*')].map((x) => x.getBoundingClientRect()).filter((r) => r.width > 4).sort((a, c) => c.width - a.width)[0]; return { k: e.dataset.hotspot, r: [b.left, b.top, b.right, b.bottom].map(Math.round), cx: Math.round(b.x + b.width / 2), cy: Math.round(b.y + b.height / 2), dot: dot ? [dot.left, dot.top, dot.right, dot.bottom].map(Math.round) : null, bg: cs.backgroundImage.slice(0, 40), shown: cs.opacity !== '0' && cs.visibility !== 'hidden' && b.width > 0 }; }).filter((p) => p.shown));
const card = (page) => page.evaluate(() => { const c = document.querySelector('#hotspot-card'); if (!c || c.hidden || c.getBoundingClientRect().width === 0) return null; const b = c.getBoundingClientRect(); return { r: [b.left, b.top, b.right, b.bottom].map(Math.round), sh: c.scrollHeight, ch: c.clientHeight }; });
for (const [w, h] of [[360, 740], [390, 844]]) for (const pass of [1, 2]) {
  const name = `${w}x${h}`; const { ctx, page } = await newPage(browser, cel(w, h));
  try {
    await open(page, urlFor({ model: 'TZP-22' })); await sleep(1500);
    await page.locator('#more-btn').tap(); await sleep(300); await page.locator('#hotspots-switch').tap(); await sleep(300); if (await page.locator('#more-pop').isVisible()) await page.locator('#more-btn').tap(); await sleep(900);
    for (const model of MODELS) {
      await page.evaluate((m) => window.__kz.set({ ...window.__kz.selection, model: m, rear_unit: 'tailgate' }), model); await sleep(1600);
      const p0 = await pts(page); const res = {};
      for (const p of p0) {
        await page.touchscreen.tap(p.cx, p.cy); await sleep(650); const c = await card(page); const now = await pts(page); if (!c) { t.ok(false, `[${name} ${model} «${p.k}» p${pass}] abre su ficha`, null); continue; }
        const tap = now.filter((q) => q.r[0] < c.r[2] - 1 && q.r[2] > c.r[0] + 1 && q.r[1] < c.r[3] - 1 && q.r[3] > c.r[1] + 1).map((q) => ({ k: q.k, px: q.r[3] - c.r[1], dotPx: q.dot ? Math.max(0, q.dot[3] - c.r[1]) : null, dotH: q.dot ? q.dot[3] - q.dot[1] : null }));
        res[p.k] = { card: c.r, h: c.r[3] - c.r[1], tap, scroll: c.sh - c.ch };
        t.ok(tap.length === 0, `[${name} ${model} «${p.k}» p${pass}] la ficha (${c.r[3] - c.r[1]} px) no tapa ningún punto${tap.length ? ' — tapa: ' + tap.map((x) => `${x.k} ${x.px} px`).join(', ') : ''}`, { card: c.r, tap });
        t.ok(c.sh <= c.ch + 1, `[${name} ${model} «${p.k}» p${pass}] sin desplazamiento interno`, c);
        if (pass === 1 && p.k === 'floor' && ['TZP-22', 'TZP-46'].includes(model)) await page.screenshot({ path: path.join(CAP, `p040-modelos-${name}-${model}-floor.png`) });
        await page.locator('#hotspot-card .hs-close').tap().catch(() => {}); await sleep(350);
      }
      out[`${name}|${model}|${pass}`] = { n: p0.length, dot: p0[0]?.dot, box: p0[0]?.r, res };
    }
  } catch (e) { t.ok(false, `[${name} p${pass}] excepción`, String(e).slice(0, 300)); }
  await ctx.close(); fs.writeFileSync(path.join(RES, '13-p040-modelos-datos.json'), JSON.stringify(out, null, 1));
}
t.save(); await browser.close();
