// Uso: node anim.cjs <caso> '<json sel>' [paso_s] [look-json opcional {pos,tgt}]  — "See it in action" con seek() cada paso_s segundos.
const L = require('./lib.cjs'); const path = require('path');
(async () => {
  const [id, selJ = '{}', step = '1.5', lookJ = ''] = process.argv.slice(2);
  const OUT = process.env.OUT || '/tmp/claude-0/s/651022363160/scratchpad/cap';
  const { browser, page, errors, build } = await L.open({ vw: 1280, vh: 800, query: process.env.QUERY || '' });
  await L.setSel(page, JSON.parse(selJ), { show_vehicle: true });
  await page.evaluate(() => window.__fibo.action.play());
  await page.waitForTimeout(1500);
  const dur = await page.evaluate(() => window.__fibo.action.duration);
  console.log(id, 'build', build[0], 'duration', dur);
  const items = [];
  for (let s = 0; s <= dur + 0.01; s += +step) {
    await page.evaluate((t) => window.__fibo.action.seek(t), Math.min(s, dur - 0.05));
    if (lookJ) { const l = JSON.parse(lookJ); await L.look(page, l.pos, l.tgt, 300); }
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.waitForTimeout(350);
    const st = await page.evaluate(() => ({ ph: window.__fibo.action.phase, t: window.__fibo.action.time, st: window.__fibo.action.state, pose: window.__fibo.pose() }));
    const file = path.join(OUT, id, `t${String(Math.round(s * 10)).padStart(4, '0')}.jpg`);
    await L.shot(page, file);
    items.push({ file, label: `t=${s.toFixed(1)} ${st.ph} ${st.st} real=${(+st.t).toFixed(1)}` });
  }
  await page.evaluate(() => window.__fibo.action.stop());
  await L.settle(page, 800);
  const file = path.join(OUT, id, 'final.jpg'); await L.shot(page, file); items.push({ file, label: 'tras stop()' });
  for (let i = 0; i < items.length; i += 12) await L.sheet(browser, items.slice(i, i + 12), path.join(OUT, `${id}-anim-${Math.floor(i / 12) + 1}.jpg`), { cols: 4, tileW: 480, title: `${id} | action | build ${build[0]} | sel ${selJ}` });
  if (errors.length) console.log('console errors:', errors.slice(0, 5));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
