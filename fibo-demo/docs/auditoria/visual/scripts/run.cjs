// Uso: node run.cjs <caso> '<json sel>' '<json view>' <grupos: orbit,person,top,subsystems,yard> [filtro-regex] [vw] [vh]
// Deja capturas en $OUT/<caso>/ y láminas de contacto <caso>-<grupo>-N.jpg con el look() de cada toma.
const L = require('./lib.cjs'); const S = require('./shots.cjs'); const fs = require('fs'); const path = require('path');
(async () => {
  const [id, selJ = '{}', viewJ = '{}', groups = 'orbit', filt = '', vw = '1280', vh = '800'] = process.argv.slice(2);
  const OUT = process.env.OUT || '/tmp/claude-0/s/651022363160/scratchpad/cap';
  const { browser, page, errors, build } = await L.open({ vw: +vw, vh: +vh, query: process.env.QUERY || '' });
  await L.setSel(page, JSON.parse(selJ), JSON.parse(viewJ));
  // -ppNN: pose fija de la pivotante (NN % del giro, vehículo apartado como en la animación) para poder mirarla quieta.
  const pp = (id.match(/-pp(\d+)/) || [])[1];
  if (pp) {
    await page.waitForFunction(() => !window.__fibo.pivotAnimating(), null, { timeout: 120000, polling: 300 });
    await page.evaluate((v) => { const s = window.__fiboScene; s.rig.setPivot(v); s.vehOffset = s.vehicleClearance(); s.placeDynamic(); s.renderer.shadowMap.needsUpdate = true; }, +pp / 100);
  }
  const P = await L.plan(page);
  fs.mkdirSync(path.join(OUT, id), { recursive: true });
  fs.writeFileSync(path.join(OUT, id, 'plan.json'), JSON.stringify({ build, P }, null, 1));
  console.log(id, 'build', build.join(' '), 'collisions', JSON.stringify(P.collisions));
  const re = filt ? new RegExp(filt) : null;
  for (const g of groups.split(',')) {
    let list = S[g](P); if (re) list = list.filter((s) => re.test(s.n));
    const items = [];
    for (const s of list) {
      await L.look(page, s.pos, s.tgt);
      const file = path.join(OUT, id, `${s.n}.jpg`);
      await L.shot(page, file);
      items.push({ file, label: `${s.n} ${L.fmtLook(s.pos, s.tgt)}` });
    }
    const per = g === 'orbit' ? 8 : 9, cols = g === 'orbit' ? 4 : 3;
    for (let i = 0; i < items.length; i += per) await L.sheet(browser, items.slice(i, i + per), path.join(OUT, `${id}-${g}-${Math.floor(i / per) + 1}.jpg`), { cols, tileW: g === 'orbit' ? 480 : 640, title: `${id} | ${g} | build ${build[0]} | sel ${selJ}` });
  }
  if (errors.length) console.log('console errors:', errors.slice(0, 5));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
