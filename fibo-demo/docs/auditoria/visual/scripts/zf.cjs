// Z-fighting: dos capturas del mismo punto con la cámara corrida 2 cm; informa la fracción de píxeles que cambia mucho.
const L = require('./lib.cjs'); const path = require('path'); const fs = require('fs');
(async () => {
  const OUT = (process.env.OUT || '/tmp/claude-0/s/651022363160/scratchpad/cap') + '/zf';
  const { browser, page, build } = await L.open({ vw: 1280, vh: 800, query: process.env.QUERY || '' });
  await L.setSel(page, { model: process.argv[2] || 'F1200' }, { show_vehicle: true });
  const P = await L.plan(page); const v = P.vehicle, k = P.kiosk, s = P.silo, t = P.tank, [x0, x1, z0, z1] = P.info.yard;
  const pts = [['carril-cebrado', [v.x + 2.5, 1.2, v.z - 2], [v.x, 0, v.z]], ['carril-flecha', [v.x + 2, 1.5, z0 + 6], [v.x, 0, z0 + 3]], ['cordon-losa', [P.conveyor.laneEdgeX - 1.5, 0.8, v.z + 5], [P.conveyor.laneEdgeX, 0, v.z + 3]], ['losa-borde', [x0 + 3, 1.0, 0], [P.plantBox.xMin - 2.5, 0, 2]], ['kiosco-base', [k.x + 1.6, 0.7, k.z + 1.6], [k.x, 0.1, k.z]], ['silo-pata', [s.x + 2.4, 0.6, s.z + 2.4], [s.x + 0.8, 0.05, s.z + 0.8]], ['tanque-pie', [t.x - 2.5, 0.7, t.z - 2.2], [t.x, 0.1, t.z]], ['mancha-arena', [P.plantBox.xMax + 3, 1.5, P.plantBox.zMax - 1], [P.plantBox.xMax, 0, P.plantBox.zMax - 2]], ['logo-tolva', [P.plantBox.xMax + 3, 2.6, P.plantBox.zMax - 1.5], [P.plantBox.xMax, 2.3, P.plantBox.zMax - 1.5]], ['logo-silo', [s.x + 6, 9, s.z + 6], [s.x, 9.5, s.z]], ['rejilla', [v.x + 1.5, 0.9, v.z - 5], [v.x, 0, v.z - 4]], ['porton', [v.x + 3, 1.6, z0 + 4], [v.x, 0.8, z0]], ['estacionamiento', [x1 + 6, 3, z0 - 8], [x1 + 12, 0, z0 - 14]], ['pasto-calle', [x0 - 10, 3, z0 - 10], [x0 - 20, 0, z0 - 20]]];
  const items = [];
  for (const [n, pos, tgt] of pts) {
    const bufs = [];
    for (const d of [0, 0.02]) { await L.look(page, [pos[0] + d, pos[1] + d, pos[2]], tgt, 500); const f = path.join(OUT, `${n}-${d ? 'b' : 'a'}.jpg`); await L.shot(page, f, 85); bufs.push(f); items.push({ file: f, label: `${n} ${d ? '+2cm' : ''} ${L.fmtLook(pos, tgt)}` }); }
    const diff = await page.evaluate(async ([a, b]) => { const ld = (s) => new Promise((r) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = 320; c.height = 200; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 320, 200); r(x.getImageData(0, 0, 320, 200).data); }; i.src = s; }); const A = await ld(a), B = await ld(b); let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 90) n++; return n / (A.length / 4); }, bufs.map((f) => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64')));
    console.log(n, 'cambio fuerte', (diff * 100).toFixed(2) + '%');
  }
  for (let i = 0; i < items.length; i += 8) await L.sheet(browser, items.slice(i, i + 8), path.join(OUT, `../zf-${process.argv[2] || 'F1200'}-${i / 8 + 1}.jpg`), { cols: 4, tileW: 480, title: `z-fighting ${process.argv[2] || 'F1200'} | build ${build[0]}` });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
