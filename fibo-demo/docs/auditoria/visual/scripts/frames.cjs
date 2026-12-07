// Uso: node frames.cjs <etiqueta> <vw> <vh> [device]  — cámara por paso (6 pasos) en los 8 modelos, con la interfaz visible.
const L = require('./lib.cjs'); const path = require('path');
(async () => {
  const [tag, vw, vh, device = ''] = process.argv.slice(2);
  const OUT = process.env.OUT || '/tmp/claude-0/s/651022363160/scratchpad/cap';
  const { browser, page, build } = await L.open({ vw: +vw, vh: +vh, device: device || null, hideUi: false, query: process.env.QUERY || '' });
  if (device && +vw) await page.setViewportSize({ width: +vw, height: +vh });
  for (const m of (process.env.MODELS || 'FS1200,FS1800,F1200,F1800,F2200,FP1200,FP1800,FP2200').split(',')) {
    await L.setSel(page, { model: m }, { show_vehicle: true });
    const items = [];
    for (let i = 0; i < 6; i++) {
      await page.evaluate((k) => window.__fibo.step(k), i);
      await page.waitForTimeout(2600); await L.settle(page, 500);
      const fr = await page.evaluate(() => JSON.stringify(window.__fibo.frame()));
      const file = path.join(OUT, `frames-${tag}`, `${m}-s${i}.jpg`);
      await page.screenshot({ path: file, type: 'jpeg', quality: 70 });
      items.push({ file, label: `${m} paso ${i}` });
      console.log(tag, m, i, fr.slice(0, 160));
    }
    await L.sheet(browser, items, path.join(OUT, `frames-${tag}-${m}.jpg`), { cols: +vw > +vh ? 3 : 6, tileW: +vw > +vh ? 640 : 320, title: `${tag} ${vw}x${vh} | ${m} | build ${build[0]}` });
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
