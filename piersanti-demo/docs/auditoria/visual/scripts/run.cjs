// Uso: node run.cjs A B C ...  (una sección por vez, un solo navegador)
const L = require('./lib.cjs');
const secs = process.argv.slice(2);
const DEF = { reel: 'orbital', knifeDrive: 'cardan', dividers: 'standard', crossAuger: 'off', heightSensor: 'off', gaugeWheels: 'on', combineBrand: 'caseih' };
const ALLON = { reel: 'camSteel', knifeDrive: 'schumacher', dividers: 'opener', crossAuger: 'on', heightSensor: 'on', gaugeWheels: 'on' };
const ALLOFF = { reel: 'orbital', knifeDrive: 'cardan', dividers: 'standard', crossAuger: 'off', heightSensor: 'off', gaugeWheels: 'off' };
const S = {};
// A — fidelidad con los renders oficiales (DF2140, estudio, sin cosechadora)
S.A = async (b) => {
  const p = await L.open(b);
  await L.state(p, { model: 'df2140', sel: DEF, tractor: false });
  const shots = [
    ['A01-diagonal', [-12, 6.5, 3], [0, 0.5, 1.2]],
    ['A02-frente', [-5, 2.5, 13], [1, 0.7, 1]],
    ['A03-espalda', [-8, 2.5, -9], [1, 0.6, 1]],
    ['A04-escudo-ext', [-9, 1.2, 1.5], [-6.2, 0.6, 1.2]],
    ['A05-escudo-front', [-8, 1.5, 5], [-6, 0.6, 1.5]],
    ['A06-molinete-extremo', [5.5, 2.5, 4.5], [5.8, 1.2, 1.6]],
    ['A07-barra-corte', [-2, 0.8, 4.2], [-2, 0.15, 2.7]],
    ['A08-lonas', [2.5, 4, 4], [2, 0.3, 1.4]],
    ['A09-preembocador', [0, 3.2, 5], [0, 0.6, 0.8]],
    ['A10-espalda-centro', [2, 1.8, -3.5], [0, 0.9, 0]],
    ['A11-espalda-izq-cardan', [-3, 1.5, -3], [-4, 0.9, 0.2]],
    ['A12-rueda-apoyo', [-8, 1.2, -2.5], [-5.8, 0.4, 0.3]],
    ['A13-patines', [-3, 0.25, 4], [-3, 0.1, 1]],
    ['A14-logo', [-8.5, 0.9, 1.3], [-6.2, 0.7, 1.3]],
    ['A15-centro-molinete', [0.5, 2.6, 3.6], [0, 1.2, 1.4]],
    ['A16-escudo-der', [8.5, 1.3, 2.5], [6.2, 0.6, 1.2]],
  ];
  for (const [n, pos, t] of shots) { await L.cam(p, pos, t); await L.shot(p, n); }
  // repetición (2.ª vez) de las tomas clave en una página nueva
  await p.close(); const p2 = await L.open(b);
  await L.state(p2, { model: 'df2140', sel: DEF, tractor: false });
  for (const [n, pos, t] of shots.filter(s => /diagonal|frente|espalda$|rueda|logo|preembocador/.test(s[0]))) { await L.cam(p2, pos, t); await L.shot(p2, n + '-r2'); }
};
// B — órbitas 8 ángulos × 2 alturas
async function orbit(p, pref, R = 17, tgt = [0, 0.7, 0.3]) {
  for (const [hn, y] of [['bajo', 1.6], ['alto', 8]]) for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4; await L.cam(p, [tgt[0] + R * Math.sin(a), y, tgt[2] + R * Math.cos(a)], tgt);
    await L.shot(p, `${pref}-${hn}-${String(i * 45).padStart(3, '0')}`, {}, 1800);
  }
}
S.B = async (b) => { const p = await L.open(b);
  await L.state(p, { model: 'df2140', sel: DEF, tractor: true }); await orbit(p, 'B1-def40-cos', 20, [0, 1, -1.5]); };
S.B2 = async (b) => { const p = await L.open(b);
  await L.state(p, { model: 'df2140', sel: ALLON, tractor: false }); await orbit(p, 'B2-todo-on'); };
S.B3 = async (b) => { const p = await L.open(b);
  await L.state(p, { model: 'df2135', sel: ALLOFF, tractor: false }); await orbit(p, 'B3-todo-off-35'); };
// C — anchos y opciones con geometría
S.C = async (b) => { const p = await L.open(b);
  for (const m of ['df2130', 'df2135', 'df2137', 'df2140', 'df2142', 'df2145']) {
    await L.state(p, { model: m, sel: DEF, tractor: true }); await L.preset(p, 'front34'); await L.shot(p, `C1-${m}-front34`);
    await L.state(p, { tractor: false }); await L.preset(p, 'top'); await L.shot(p, `C1-${m}-top`);
    await L.cam(p, [-9, 2.2, 4], [-5, 0.6, 1.2]); await L.shot(p, `C1-${m}-extremo`);
  }
  await L.state(p, { model: 'df2140', sel: DEF, tractor: false });
  const close = {
    reel: [[[-4.5, 2.8, 5.2], [-5.6, 1.2, 1.6]], [[0.4, 2.4, 4.2], [0, 1.1, 1.6]]],
    dividers: [[[-7.5, 1.3, 5.5], [-6.2, 0.4, 2.6]], [[-8.5, 1.0, 2.6], [-6.2, 0.5, 2.4]]],
    crossAuger: [[[1.5, 3, 3.5], [0, 1, 0.4]], [[-2.8, 2.6, 2.2], [-1, 0.9, 0.5]]],
    heightSensor: [[[-3.5, 0.8, 4.4], [-4.2, 0.15, 2.6]], [[-2, 0.4, 5], [-3, 0.1, 2.7]]],
    knifeDrive: [[[-8, 1.4, 0.5], [-6, 0.5, 1.6]], [[-7.6, 0.9, 4], [-6, 0.3, 2.2]]],
  };
  const opts = { reel: ['orbital', 'cam', 'camSteel'], dividers: ['standard', 'opener', 'verticalKnife'], crossAuger: ['off', 'on'], heightSensor: ['off', 'on'], knifeDrive: ['cardan', 'schumacher'] };
  for (const [g, vals] of Object.entries(opts)) for (const v of vals) {
    await L.state(p, { sel: { ...DEF, [g]: v } });
    for (const [k, [pos, t]] of close[g].entries()) { await L.cam(p, pos, t); await L.shot(p, `C2-${g}-${v}-${k}`); }
  }
  for (const v of ['off', 'on']) { await L.state(p, { model: 'df2135', sel: { ...DEF, gaugeWheels: v } });
    await L.cam(p, [-7.8, 1.2, -2.5], [-5.2, 0.4, 0.3]); await L.shot(p, `C2-gaugeWheels35-${v}-0`);
    await L.cam(p, [-5.3, 0.3, -3.5], [-5.3, 0.3, 0.5]); await L.shot(p, `C2-gaugeWheels35-${v}-1`); }
};
// D — acople: 6 marcas, detalle del acople, cardán, multiacople; cosechadora con 30 y 45 pies
S.D = async (b) => { const p = await L.open(b);
  for (const br of ['caseih', 'deere', 'nh', 'claas', 'mf', 'vassalli']) {
    await L.state(p, { model: 'df2140', sel: { ...DEF, combineBrand: br }, tractor: true });
    await L.cam(p, [4.2, 1.4, -2.4], [0, 1.0, -0.4]); await L.shot(p, `D1-${br}-acople-lat`);
    await L.cam(p, [0.8, 2.2, -6.5], [0, 1.0, -0.2]); await L.shot(p, `D1-${br}-acople-atras`);
    await L.preset(p, 'coupling'); await L.shot(p, `D1-${br}-detalle-acople`, {}, 4000);
    await L.preset(p, 'front34');
    await L.cam(p, [3.2, 0.9, -0.2], [0, 0.9, -0.3]); await L.shot(p, `D1-${br}-boca-alt`);
  }
  await L.state(p, { sel: { ...DEF, combineBrand: 'caseih' } });
  await L.cam(p, [-2.6, 1.3, -2.2], [-0.9, 0.8, -0.3]); await L.shot(p, 'D2-cardan-lateral-izq');
  await L.cam(p, [2.6, 1.3, -2.2], [0.9, 0.8, -0.3]); await L.shot(p, 'D2-cardan-lateral-der');
  await L.cam(p, [1.6, 1.8, -2.6], [0.4, 1.1, -0.3]); await L.shot(p, 'D2-multiacople');
  for (const m of ['df2130', 'df2145']) { await L.state(p, { model: m, sel: DEF, tractor: true });
    await L.cam(p, [14, 4, -10], [0, 1.6, -3]); await L.shot(p, `D3-${m}-cos-trasera`);
    await L.cam(p, [16, 1.6, 1], [0, 1.6, -3]); await L.shot(p, `D3-${m}-cos-lateral`);
    await L.cam(p, [-12, 5, 14], [0, 1.4, -1]); await L.shot(p, `D3-${m}-cos-front`);
    await L.cam(p, [5, 0.25, -3], [2, 0.6, -3.5]); await L.shot(p, `D3-${m}-ruedas-piso`);
    await L.cam(p, [-6, 4.5, -8], [-1, 3, -4]); await L.shot(p, `D3-${m}-tolva-sinfin`);
  }
};
// E — z-fighting: pares a 2 cm
S.E = async (b) => { const p = await L.open(b);
  await L.state(p, { model: 'df2140', sel: DEF, tractor: true });
  const spots = [['escudo', [-8.2, 1.0, 2.0], [-6.2, 0.6, 1.4]], ['espalda', [-1.5, 1.4, -2.2], [-2.5, 0.8, 0.1]], ['lona', [1.8, 1.8, 3.4], [2.6, 0.3, 1.6]], ['mascara', [2.2, 1.2, -1.6], [0, 0.9, -0.2]], ['cabina', [5, 3.5, -1], [1.2, 3, -3]]];
  for (const [n, pos, t] of spots) for (let k = 0; k < 2; k++) { await L.cam(p, [pos[0] + k * 0.02, pos[1], pos[2] + k * 0.02], t); await L.shot(p, `E-${n}-${k}`); }
};
// F — escenas
S.F = async (b) => { const p = await L.open(b);
  await L.state(p, { scene: 'field', model: 'df2140', sel: DEF, tractor: true, wait: 6000 });
  await L.preset(p, 'ground');
  for (let i = 0; i < 6; i++) { await L.shot(p, `F1-campo-ground-t${i}`, {}, 1500); }
  const fc = [['F2-campo-molinete', [-4, 2.2, 6], [-3, 1, 1.6]], ['F2-campo-lonas', [3, 4, 4.5], [2.2, 0.4, 1.2]], ['F2-campo-barra', [-2, 0.7, 5], [-2, 0.2, 2.7]], ['F2-campo-rastrojo-atras', [4, 3, -14], [0, 0.6, -6]], ['F2-campo-general', [-14, 6, 14], [0, 1, -1]], ['F2-campo-cos-lado', [10, 2, -3], [0, 1.2, -2]]];
  for (const [n, pos, t] of fc) { await L.cam(p, pos, t); await L.shot(p, n); await L.shot(p, n + '-b', {}, 1500); }
  await L.state(p, { scene: 'road', wait: 6000 });
  for (const pr of ['front34', 'side', 'top']) { await L.preset(p, pr); await L.shot(p, `F3-ruta-${pr}`, {}, 4000); }
  const pos = await p.evaluate(() => { const B = new window.__sp.THREE.Box3().setFromObject(window.__sp.runtime.model.root || window.__sp.scene); return [B.min.toArray(), B.max.toArray()]; }).catch(e => String(e));
  console.log('bbox ruta', JSON.stringify(pos));
};
// G — encuadres con la interfaz visible en 3 tamaños
S.G = async (b) => {
  for (const [w, h] of [[1440, 900], [1024, 768], [390, 844]]) {
    const p = await L.open(b, { w, h, hidePanel: false, hideUi: false });
    await L.state(p, { model: 'df2140', sel: DEF, tractor: true });
    for (const pr of ['front34', 'front', 'coupling', 'belts', 'side', 'top']) { await L.preset(p, pr); await L.shot(p, `G-${w}x${h}-${pr}`, {}, 4000); }
    await p.close();
  }
};
// H — calidad baja vs alta, misma cámara
S.H = async (b) => {
  for (const q of ['low', 'high']) { const p = await L.open(b, { q });
    await L.state(p, { model: 'df2140', sel: DEF, tractor: true });
    await L.cam(p, [-12, 6.5, 8], [0, 1, -0.5]); await L.shot(p, `H-${q}-general`);
    await L.cam(p, [-8.2, 1.1, 2.4], [-6.2, 0.6, 1.3]); await L.shot(p, `H-${q}-escudo`);
    await L.cam(p, [4, 2.2, -2.2], [1.5, 1.6, -3]); await L.shot(p, `H-${q}-cos-rueda`);
    await p.close(); }
};

// X — investigaciones puntuales (fantasmas en el piso, rueda/cardán, preembocador, encuadres tipo render)
S.X = async (b) => { const p = await L.open(b);
  for (const t of [false, true]) { await L.state(p, { model: 'df2140', sel: DEF, tractor: t });
    await L.cam(p, [0.01, 22, -4], [0, 0, -4]); await L.shot(p, `X1-piso-cenital-cos-${t ? 'on' : 'off'}`);
    await L.cam(p, [-9, 2.2, -12], [0, 0, -3]); await L.shot(p, `X1-piso-rasante-cos-${t ? 'on' : 'off'}`); }
  await L.state(p, { tractor: false });
  await L.cam(p, [-5.3, 3.2, -0.9], [-5.3, 0.3, -0.45]); await L.shot(p, 'X2-rueda-cenital');
  await L.cam(p, [-4.0, 0.7, -1.9], [-5.3, 0.45, -0.4]); await L.shot(p, 'X2-rueda-atras');
  await L.cam(p, [-5.3, 0.6, -2.6], [-5.3, 0.45, -0.2]); await L.shot(p, 'X2-rueda-eje');
  await L.cam(p, [0, 3.4, 2.2], [0, 0.4, 0.5]); await L.shot(p, 'X3-preembocador-cenital');
  await L.cam(p, [0.9, 1.3, 2.4], [0, 0.6, 0.3]); await L.shot(p, 'X3-preembocador-bajo');
  const R = [['X4-diagonal', [-13.5, 7.5, 4.5], [1.2, 0, 0.9]], ['X4-frente', [-6.5, 3.2, 16], [0.8, 0.6, 1.2]], ['X4-espalda', [-10, 3.4, -10.5], [0.5, 0.5, 1.4]]];
  for (const [n, pos, t] of R) { await L.cam(p, pos, t); await L.shot(p, n); }
};

// Y — ¿dónde aparecen el sensor de altura y el mando Schumacher? (pares on/off desde 3 vistas)
S.Y = async (b) => { const p = await L.open(b);
  const V = [['frente-bajo', [0, 1.2, 9], [0, 0.4, 1.5]], ['izq', [-9.5, 2.2, 3.5], [-5, 0.5, 1.2]], ['der', [9.5, 2.2, 3.5], [5, 0.5, 1.2]]];
  for (const [g, a, c] of [['heightSensor', 'off', 'on'], ['knifeDrive', 'cardan', 'schumacher']]) for (const v of [a, c]) {
    await L.state(p, { model: 'df2140', sel: { ...DEF, [g]: v }, tractor: false });
    for (const [n, pos, t] of V) { await L.cam(p, pos, t); await L.shot(p, `Y-${g}-${v}-${n}`); } }
};

// Z — (ronda 2) cámaras de acople por fuera de la cosechadora + cenitales de Campo
S.Z = async (b) => { const p = await L.open(b);
  for (const br of ['caseih', 'deere', 'claas', 'mf', 'vassalli']) {
    await L.state(p, { model: 'df2140', sel: { ...DEF, combineBrand: br }, tractor: true });
    await L.cam(p, [6.0, 1.6, -0.9], [0, 1.0, -0.4]); await L.shot(p, `Z1-${br}-acople-lat-fuera`);
    await L.cam(p, [2.4, 4.4, -2.6], [0, 1.0, -0.2]); await L.shot(p, `Z1-${br}-acople-arriba`);
    await L.preset(p, 'coupling');
    await L.cam(p, [5.5, 1.3, -1.5], [0, 0.9, -1.4]); await L.shot(p, `Z1-${br}-hueco-lat`, {}, 4000);
    await L.cam(p, [0.6, 1.2, -6.0], [0, 1.0, 0.2]); await L.shot(p, `Z1-${br}-hueco-mascara`, {}, 3000);
    await L.preset(p, 'front34');
  }
  await L.state(p, { sel: { ...DEF, combineBrand: 'caseih' } });
  await L.cam(p, [3.0, 2.6, -1.2], [0.4, 1.1, -0.3]); await L.shot(p, 'Z2-multiacople');
  await L.cam(p, [-5.5, 1.4, -1.0], [-0.9, 0.9, -0.3]); await L.shot(p, 'Z2-cardan-lateral-izq');
  await L.cam(p, [5.5, 1.4, -1.0], [0.9, 0.9, -0.3]); await L.shot(p, 'Z2-cardan-lateral-der');
  await L.state(p, { scene: 'field', wait: 6000 });
  await L.cam(p, [0.01, 13, 3], [0, 0, 0.6]); await L.shot(p, 'Z3-campo-cenital-0', {}, 3000); await L.shot(p, 'Z3-campo-cenital-1', {}, 1500);
  await L.cam(p, [-3.5, 5, 2.8], [-3.5, 0.2, 1.2]); await L.shot(p, 'Z3-campo-lonas-cenital-0', {}, 3000); await L.shot(p, 'Z3-campo-lonas-cenital-1', {}, 1500);
  await L.cam(p, [4, 6, -12], [0, 0.3, -7]); await L.shot(p, 'Z3-campo-hilera-paja');
};

S.Z3 = async (b) => { const p = await L.open(b);
  await L.state(p, { model: 'df2140', sel: DEF, tractor: true });
  await L.cam(p, [-5.5, 1.4, -1.0], [-0.9, 0.9, -0.3]); await L.shot(p, 'Z2-cardan-lateral-izq');
  await L.cam(p, [5.5, 1.4, -1.0], [0.9, 0.9, -0.3]); await L.shot(p, 'Z2-cardan-lateral-der');
  await L.state(p, { scene: 'field', wait: 6000 });
  await L.cam(p, [0.01, 13, 3], [0, 0, 0.6]); await L.shot(p, 'Z3-campo-cenital-0', {}, 3000); await L.shot(p, 'Z3-campo-cenital-1', {}, 1500);
  await L.cam(p, [-3.5, 5, 2.8], [-3.5, 0.2, 1.2]); await L.shot(p, 'Z3-campo-lonas-cenital-0', {}, 3000); await L.shot(p, 'Z3-campo-lonas-cenital-1', {}, 1500);
  await L.cam(p, [4, 6, -12], [0, 0.3, -7]); await L.shot(p, 'Z3-campo-hilera-paja');
};
(async () => { const b = await L.chromium.launch();
  for (const s of secs) { const t = Date.now(); console.log('== sección', s); try { await S[s](b); } catch (e) { console.log('ERROR', s, e.message); } for (const c of b.contexts()) await c.close().catch(() => {}); console.log('== fin', s, Math.round((Date.now() - t) / 1000) + ' s'); }
  await b.close(); })();
