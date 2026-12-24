// Ronda 5 — ayuda de gestos: ¿cuánto tiempo se ve de verdad? Serie de capturas del visor desde la carga, con la opacidad propia y la de sus contenedores.
import { launch, shot, sleep, log, sheet, BASE } from './lib.mjs';
const D = '04-ayuda'; const b = await launch();
try {
  for (const [w, h, touch, rep] of [[844, 390, true, 1], [568, 320, true, 1], [390, 844, true, 1], [1440, 900, false, 1], [844, 390, true, 2], [568, 320, true, 2]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript(() => { try { localStorage.setItem('kobzarenko-tzp-quality', 'high'); } catch {} });
    const page = await ctx.newPage(); const logs = []; page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); }); page.on('pageerror', (e) => logs.push(e.message));
    const t0 = Date.now(); await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const probe = () => page.evaluate(() => { const p = document.getElementById('help-pill') || document.querySelector('.help-pill'); if (!p) return { scene: document.documentElement.dataset.scene || '', pill: null }; const cs = getComputedStyle(p); const r = p.getBoundingClientRect(); let eff = 1; const chain = []; for (let e = p; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); eff *= Number(s.opacity); if (Number(s.opacity) < 1 || s.visibility === 'hidden' || s.display === 'none') chain.push((e.id || e.className || e.tagName) + ':' + s.opacity + ':' + s.visibility + ':' + s.display); } const cx = r.x + r.width / 2, cy = r.y + r.height / 2; const top = document.elementFromPoint(cx, cy); return { scene: document.documentElement.dataset.scene || '', pill: { rect: [r.x, r.y, r.right, r.bottom].map(Math.round), own: cs.opacity, eff: Math.round(eff * 100) / 100, vis: cs.visibility, disp: cs.display, hidden: p.hidden, z: cs.zIndex, pos: cs.position, anim: cs.animationName, trans: cs.transitionDuration, parent: (p.parentElement.id || p.parentElement.className), chain, top: top ? (top.id || top.className || top.tagName) : null }, canvas: (() => { const cv = document.querySelector('canvas'); if (!cv) return null; const c = cv.getBoundingClientRect(); return [c.x, c.y, c.right, c.bottom].map(Math.round); })() }; });
    const f = []; const tl = []; let tReady = null; let n = 0;
    while (Date.now() - t0 < 70000) { const p = await probe(); const t = Date.now() - t0; if (p.scene === 'ready' && tReady === null) tReady = t; tl.push([t, p.scene, p.pill ? [p.pill.own, p.pill.eff, p.pill.vis, p.pill.disp, p.pill.hidden, p.pill.top] : null]);
      if (p.pill && n === 0) console.log('J', w + 'x' + h, rep, 'ayuda:', JSON.stringify(p.pill));
      if (p.canvas && (p.scene === 'ready' || (p.pill && p.pill.disp !== 'none' && !p.pill.hidden))) { const c = p.canvas; const name = `${D}/diag-${w}x${h}-${rep}-${String(n).padStart(2, '0')}-t${t}.jpg`; f.push(await shot(page, name, { clip: { x: c[0], y: c[1], width: Math.min(c[2] - c[0], w), height: Math.min(c[3] - c[1], Math.max(120, Math.min(h - c[1], 330))) } })); n++; }
      if (tReady !== null && t - tReady > 14000) break; await sleep(250); }
    log(`${D}/log3.jsonl`, { w, h, rep, tReady, tl }); const ch = tl.filter((x, i) => i === 0 || JSON.stringify(x.slice(1)) !== JSON.stringify(tl[i - 1].slice(1)));
    console.log('J', w + 'x' + h, rep, 'listo en', tReady, 'ms | capturas', n, '| cambios', JSON.stringify(ch), '| errores consola', logs.length);
    sheet(f.slice(0, 16), `${D}/_sheet-diag-${w}x${h}-${rep}.jpg`, { tile: '4x', geom: `${Math.min(w, 490)}x${Math.min(330, h)}+3+3` }); await ctx.close(); }
} finally { await b.close(); console.log('FIN06'); }
