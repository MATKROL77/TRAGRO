// Ronda 5 — ayuda de gestos en celular apaisado: captura natural (calidad baja para que el primer cuadro no demore la captura) y captura con la ayuda sostenida por CSS de auditoría (solo para ver su lugar junto al equipo).
import { launch, shot, sleep, log, sheet, BASE } from './lib.mjs';
const D = '04-ayuda'; const b = await launch(); const f = [];
try {
  for (const [w, h, rep] of [[568, 320, 1], [844, 390, 1], [568, 320, 2], [844, 390, 2], [390, 844, 1]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await ctx.addInitScript(() => { try { localStorage.setItem('kobzarenko-tzp-quality', 'low'); } catch {} });
    const page = await ctx.newPage(); const logs = []; page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); }); page.on('pageerror', (e) => logs.push(e.message));
    const t0 = Date.now(); await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const st = () => page.evaluate(() => { const p = document.getElementById('help-pill') || document.querySelector('.help-pill'); const cs = p ? getComputedStyle(p) : null; const rect = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(Math.round); }; return { scene: document.documentElement.dataset.scene || '', op: cs ? cs.opacity : null, vis: cs ? cs.visibility : null, pill: rect(p), action: rect(document.getElementById('action-btn')), compare: rect(document.getElementById('compare-fab')), canvas: rect(document.querySelector('canvas')), bar: rect(document.getElementById('cam-btn')), pe: cs ? cs.pointerEvents : null, lh: cs ? cs.lineHeight : null, pad: cs ? cs.padding : null, textH: p ? (() => { const r = document.createRange(); r.selectNodeContents(p); return r.getClientRects().length; })() : null }; });
    let s; while (Date.now() - t0 < 90000) { s = await st(); if (s.scene === 'ready') break; await sleep(100); }
    const tReady = Date.now() - t0; const a = await shot(page, `${D}/nat-${w}x${h}-${rep}.jpg`); const tShot = Date.now() - t0; const s2 = await st(); f.push(a);
    console.log('L', w + 'x' + h, rep, 'listo', tReady, 'ms; captura natural terminada a los', tShot, 'ms; al listo:', JSON.stringify(s), '| después de la captura: opacidad', s2.op, s2.vis);
    let tHide = null; while (Date.now() - t0 < tReady + 20000) { const q = await st(); if (q.vis === 'hidden' || q.op === '0') { tHide = Date.now() - t0; break; } await sleep(150); }
    await page.evaluate(() => { const st = document.createElement('style'); st.id = 'audit-help'; st.textContent = '#help-pill, .help-pill { opacity: 1 !important; visibility: visible !important; }'; document.head.appendChild(st); }); await sleep(1500);
    f.push(await shot(page, `${D}/sost-${w}x${h}-${rep}.jpg`)); const fr = await page.evaluate(() => window.__kz.frame());
    log(`${D}/log4.jsonl`, { w, h, rep, tReady, tShot, tHide, s, frame: fr }); console.log('L', w + 'x' + h, rep, 'la ayuda se oculta sola a los', tHide, 'ms (', tHide !== null ? tHide - tReady : null, 'ms después de listo) | errores consola', logs.length);
    await ctx.close(); }
  sheet(f.filter((x) => x.includes('568x320')), `${D}/_sheet-ayuda3-568.jpg`, { tile: '2x', geom: '568x320+3+3' }); sheet(f.filter((x) => x.includes('844x390')), `${D}/_sheet-ayuda3-844.jpg`, { tile: '2x', geom: '844x390+3+3' }); sheet(f.filter((x) => x.includes('390x844')), `${D}/_sheet-ayuda3-390.jpg`, { tile: '2x', geom: '390x844+3+3' });
} finally { await b.close(); console.log('FIN08'); }
