// Uso: node resheet.cjs <caso> <grupo> — rearma las láminas de un caso ya capturado.
const L = require('./lib.cjs'); const S = require('./shots.cjs'); const fs = require('fs'); const path = require('path'); const { chromium } = require('playwright');
(async () => {
  const [id, g] = process.argv.slice(2); const OUT = process.env.OUT || '/tmp/claude-0/s/651022363160/scratchpad/cap';
  const { build, P } = JSON.parse(fs.readFileSync(path.join(OUT, id, 'plan.json')));
  const items = S[g](P).filter((s) => fs.existsSync(path.join(OUT, id, s.n + '.jpg'))).map((s) => ({ file: path.join(OUT, id, s.n + '.jpg'), label: `${s.n} ${L.fmtLook(s.pos, s.tgt)}` }));
  const browser = await chromium.launch(); const per = g === 'orbit' ? 8 : 9, cols = g === 'orbit' ? 4 : 3;
  for (let i = 0; i < items.length; i += per) await L.sheet(browser, items.slice(i, i + per), path.join(OUT, `${id}-${g}-${Math.floor(i / per) + 1}.jpg`), { cols, tileW: g === 'orbit' ? 480 : 640, title: `${id} | ${g} | build ${build[0]}` });
  await browser.close();
})();
