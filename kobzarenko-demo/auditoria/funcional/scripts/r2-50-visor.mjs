// Barra del visor: cámaras, Field/Studio, Dimensions (contra el JSON), Tractor, menú ···, captura PNG, pantalla completa, «See it in action», arrastre/zoom.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { launch, newPage, open, urlFor, CAP, RES, CFG, MODELS, sleep, Tally } from './r2-lib.mjs';
import { settle, badText } from './r2-verify.mjs';
const t = new Tally('50-visor');
const S = CFG.shared;
const part = process.argv[2] || 'all';
const browser = await launch();
const { ctx, page, log } = await newPage(browser, { acceptDownloads: true });
const kz = (expr) => page.evaluate(`(() => { const k = window.__kz; return ${expr}; })()`);
const hash = async () => { const b = await page.locator('#stage canvas').screenshot(); return crypto.createHash('md5').update(b).digest('hex'); };
const pressed = (sel) => page.evaluate((s) => document.querySelector(s)?.getAttribute('aria-pressed'), sel);
const act = () => page.evaluate(() => { const a = window.__kz.action; return { state: a.state, phase: a.phase, time: a.time, duration: a.duration, btn: document.querySelector('#action-btn').getAttribute('aria-label'), pressed: document.querySelector('#action-btn').getAttribute('aria-pressed'), hud: document.querySelector('#action-hud').hidden ? null : document.querySelector('#action-hud .ah-main').textContent.trim(), live: document.querySelector('#action-live').textContent.trim(), col: window.__kz.collisions(), total: window.__kz.total, sel: { ...window.__kz.selection } }; });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

try {
  await open(page);
  await sleep(1500);
  if (part === 'all' || part === 'a') {
    // ---------- Cámaras
    const p0 = await kz('k.pose()');
    const poses = {};
    for (const cam of ['side', 'rear', 'axles', 'hitch', 'overview']) {
      await page.click('#cam-btn'); await sleep(300);
      const vis = await page.evaluate(() => !document.querySelector('#cam-pop').hidden);
      t.ok(vis, `cámaras: el menú abre con clic (${cam})`);
      await page.click(`#cam-pop [data-camera="${cam}"]`); await sleep(2600);
      const p = await kz('k.pose()'); poses[cam] = p;
      const st = await page.evaluate((c) => ({ pressed: document.querySelector(`#cam-pop [data-camera="${c}"]`).getAttribute('aria-pressed'), others: [...document.querySelectorAll('#cam-pop [data-camera]')].filter((b) => b.dataset.camera !== c && b.getAttribute('aria-pressed') === 'true').length, popHidden: document.querySelector('#cam-pop').hidden, frame: window.__kz.frame(), col: window.__kz.collisions() }), cam);
      t.ok(st.pressed === 'true' && st.others === 0, `cámara ${cam}: queda marcada (aria-pressed) y solo ella`, st);
      t.ok(st.popHidden, `cámara ${cam}: el menú se cierra al elegir`, st.popHidden);
      t.ok(p[1] > 0.2, `cámara ${cam}: la cámara queda sobre el suelo (y=${p[1].toFixed(2)})`, p);
      t.ok(st.col.length === 0, `cámara ${cam}: collisions() vacío`, st.col);
      if (cam === 'side') t.note('frame() ejemplo', st.frame);
      await page.screenshot({ path: path.join(CAP, `visor-cam-${cam}.png`) });
    }
    const names = Object.keys(poses);
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) t.ok(dist(poses[names[i]], poses[names[j]]) > 1, `cámaras ${names[i]} y ${names[j]} dan vistas distintas`, { a: poses[names[i]], b: poses[names[j]] });
    t.ok(dist(poses.overview, p0) < 0.6, 'cámara Overview vuelve a la vista inicial', { p0, now: poses.overview });
    t.ok(Math.abs(poses.side[0] - poses.side[3]) < 3 && Math.abs(poses.side[2]) > 8, 'cámara Side mira de costado (perpendicular al largo)', poses.side);
    t.ok(poses.rear[0] < poses.rear[3], 'cámara Rear unit se ubica detrás del remolque (x menor que el objetivo)', poses.rear);
    t.ok(poses.hitch[3] > poses.axles[3], 'cámara Drawbar apunta más adelante que la de ejes', { hitch: poses.hitch, axles: poses.axles });

    // ---------- Field / Studio
    const hField = await hash();
    await page.click('[data-env=studio]'); await sleep(2500);
    const hStudio = await hash();
    t.ok((await pressed('[data-env=studio]')) === 'true' && (await pressed('[data-env=site]')) === 'false', 'Studio: botón marcado y Field desmarcado');
    t.ok(hField !== hStudio, 'Studio: la imagen cambia respecto de Field');
    const dbgS = await kz('k.debug()');
    await page.screenshot({ path: path.join(CAP, 'visor-studio.png') });
    await page.click('[data-env=site]'); await sleep(2500);
    const hField2 = await hash();
    t.ok((await pressed('[data-env=site]')) === 'true', 'Field: botón marcado al volver');
    t.ok(hField2 !== hStudio, 'Field: la imagen vuelve a cambiar');
    const dbgF = await kz('k.debug()');
    t.note('debug ground/horizon en studio vs field', { studio: [dbgS.ground, dbgS.horizon], field: [dbgF.ground, dbgF.horizon] });
    t.ok((await kz('k.collisions()')).length === 0, 'Field/Studio: collisions() vacío');

    // ---------- Tractor
    const hT1 = await hash();
    await page.click('[data-view=show_vehicle]'); await sleep(2500);
    const hT0 = await hash();
    const dT0 = await kz('k.debug()');
    t.ok((await pressed('[data-view=show_vehicle]')) === 'false', 'Tractor off: botón desmarcado');
    t.ok(hT1 !== hT0, 'Tractor off: la imagen cambia');
    t.note('Tractor off: __kz.debug().tractor (las marcas :v/:h del gancho no reflejan el grupo oculto; se verifica por imagen en 55-visor-extra)', dT0.tractor.slice(0, 3));
    t.ok((await kz('k.collisions()')).length === 0, 'Tractor off: collisions() vacío (pie de apoyo)');
    await page.screenshot({ path: path.join(CAP, 'visor-sin-tractor.png') });
    // cardán solo con tractor
    await page.evaluate(() => window.__kz.set({ rear_unit: 'reloading_auger' })); await settle(page, 600);
    const dS0 = await kz('k.debug()');
    t.note('sin tractor, con equipo a toma de fuerza: __kz.debug().shaft (se verifica por imagen en 55-visor-extra)', dS0.shaft);
    await page.click('[data-view=show_vehicle]'); await sleep(2500);
    const dS1 = await kz('k.debug()');
    t.ok((await pressed('[data-view=show_vehicle]')) === 'true' && dS1.tractor.some((x) => /:v$/.test(x)), 'Tractor on: vuelve a verse', dS1.tractor.slice(0, 3));
    t.ok(dS1.shaft && dS1.shaft.some((x) => /:v$/.test(x)), 'con tractor y sinfín, el cardán se ve', dS1.shaft);
    await page.evaluate(() => window.__kz.set({ rear_unit: 'tailgate', shaft_set: false })); await settle(page, 600);
    const dS2 = await kz('k.debug()');
    t.ok(!dS2.shaft || dS2.shaft.every((x) => /:h$/.test(x)), 'sin juego de cardanes, no se dibuja el cardán', dS2.shaft);
  }

  if (part === 'all' || part === 'b') {
    // ---------- Dimensions contra el JSON, por modelo
    await page.click('[data-view=show_dimensions]'); await sleep(1500);
    t.ok((await pressed('[data-view=show_dimensions]')) === 'true', 'Dimensions on: botón marcado');
    const fmt = (x) => String(Math.round((x + 1e-9) * 100) / 100);
    const readDims = () => page.evaluate(() => { const box = document.querySelector('#stage').getBoundingClientRect(); return { shown: getComputedStyle(document.querySelector('.labels')).display !== 'none', labels: [...document.querySelectorAll('.labels .dim-label')].map((e) => { const r = e.getBoundingClientRect(); return { text: e.textContent.trim(), inside: r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom, vis: getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && Number(getComputedStyle(e).opacity) > 0.1, x: Math.round(r.x), y: Math.round(r.y) }; }), plan: window.__kz.plan() }; });
    for (const model of MODELS) {
      const M = CFG.models.find((m) => m.id === model);
      await page.evaluate((m) => window.__kz.set({ model: m, rear_unit: 'tailgate', shaft_set: false, extensions: false, cover: 'none', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false }), model);
      await settle(page, 900);
      let d = await readDims();
      const g = (p) => d.labels.find((l) => l.text.startsWith(p))?.text;
      t.ok(d.shown && d.labels.length >= 4, `[${model}] Dimensions: se ven las 4 cotas`, d.labels.map((l) => l.text));
      t.ok(g('L ') === `L ${fmt(M.length_m)} m`, `[${model}] cota L = ${fmt(M.length_m)} m (publicado ${M.length_m})`, g('L '));
      t.ok(g('W ') === `W ${fmt(M.width_m)} m`, `[${model}] cota W = ${fmt(M.width_m)} m (publicado ${M.width_m})`, g('W '));
      t.ok(g('H ') === `H ${fmt(M.height_m)} m`, `[${model}] cota H = ${fmt(M.height_m)} m (publicado ${M.height_m})`, g('H '));
      t.ok(g('Body ') === `Body ${fmt(M.body.length_m)} m`, `[${model}] cota Body = ${fmt(M.body.length_m)} m`, g('Body '));
      t.ok(d.labels.every((l) => !/est\./.test(l.text)), `[${model}] de serie: ninguna cota marcada como estimada`, d.labels.map((l) => l.text));
      t.ok(Math.abs(d.plan.dims[0] - M.length_m) < 0.002 && Math.abs(d.plan.dims[1] - M.width_m) < 0.002 && Math.abs(d.plan.dims[2] - M.height_m) < 0.002 && Math.abs(d.plan.dims[3] - M.body.length_m) < 0.002, `[${model}] el modelo 3D mide lo publicado (plan().dims)`, d.plan.dims);
      t.ok(d.plan.volume[0] === M.volume_m3, `[${model}] plan().volume = ${M.volume_m3}`, d.plan.volume);
      t.ok(d.labels.every((l) => l.inside), `[${model}] las cotas quedan dentro del visor`, d.labels.filter((l) => !l.inside));
      if (model === 'TZP-22' || model === 'TZP-46') await page.screenshot({ path: path.join(CAP, `visor-dims-${model}.png`) });
      // con suplementos
      await page.evaluate(() => window.__kz.set({ extensions: true })); await settle(page, 700);
      d = await readDims();
      const hx = d.labels.find((l) => l.text.startsWith('H '))?.text;
      t.ok(hx === `H ${fmt(M.height_m + S.extensions_height_m.value)} m (est.)`, `[${model}] con suplementos: H = publicado + 0,38 y marcada (est.)`, hx);
      t.ok(d.plan.volume[0] === M.volume_ext_m3, `[${model}] con suplementos: plan().volume = ${M.volume_ext_m3}`, d.plan.volume);
      t.ok(d.labels.find((l) => l.text.startsWith('L '))?.text === `L ${fmt(M.length_m)} m`, `[${model}] con suplementos: L no cambia ni se marca estimada`, d.labels.map((l) => l.text));
    }
    // con otra cubierta
    await page.evaluate(() => window.__kz.set({ model: 'TZP-39', extensions: false, tyres: '650_55_r26_5' })); await settle(page, 900);
    let d = await readDims();
    const T = S.tyres['650_55_r26_5'], T0 = S.tyres['560_60_r22_5'];
    t.ok(d.labels.find((l) => l.text.startsWith('H '))?.text === `H ${fmt(3.57 + (T.diameter_m - T0.diameter_m))} m (est.)`, 'TZP-39 con 650/55: H sube la diferencia de diámetro y va (est.)', d.labels.map((l) => l.text));
    t.ok(/\(est\.\)/.test(d.labels.find((l) => l.text.startsWith('W '))?.text || ''), 'TZP-39 con 650/55: W marcada (est.)', d.labels.map((l) => l.text));
    await page.screenshot({ path: path.join(CAP, 'visor-dims-TZP-39-650_55.png') });
    await page.evaluate(() => window.__kz.set({ tyres: '560_60_r22_5' })); await settle(page, 600);
    await page.click('[data-view=show_dimensions]'); await sleep(1000);
    d = await readDims();
    t.ok((await pressed('[data-view=show_dimensions]')) === 'false' && (!d.shown || d.labels.every((l) => !l.vis)), 'Dimensions off: las cotas desaparecen', { shown: d.shown, n: d.labels.length });
  }

  if (part === 'all' || part === 'c') {
    // ---------- Menú ···: giro automático y calidad
    await page.click('#more-btn'); await sleep(300);
    const pA = await kz('k.pose()');
    await page.click('#more-pop [data-view=auto_rotate]'); await sleep(3500);
    const pB = await kz('k.pose()');
    const sw = await page.evaluate(() => document.querySelector('#more-pop [data-view=auto_rotate]').getAttribute('aria-checked'));
    t.ok(sw === 'true', 'Rotate automatically: interruptor en on (aria-checked)', sw);
    t.ok(dist(pA, pB) > 0.3, 'Rotate automatically: la cámara gira sola', { pA, pB });
    if (await page.evaluate(() => document.querySelector('#more-pop').hidden)) { await page.click('#more-btn'); await sleep(300); }
    await page.click('#more-pop [data-view=auto_rotate]'); await sleep(800);
    const pC = await kz('k.pose()'); await sleep(2000); const pD = await kz('k.pose()');
    t.ok(dist(pC, pD) < 0.05, 'Rotate automatically off: la cámara se detiene', { pC, pD });
    for (const q of ['high', 'auto', 'low']) {
      if (await page.evaluate(() => document.querySelector('#more-pop').hidden)) { await page.click('#more-btn'); await sleep(300); }
      await page.click(`#more-pop [data-quality="${q}"]`); await sleep(1200);
      await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 150000 });
      await sleep(1500);
      const r = await page.evaluate((q) => ({ ls: localStorage.getItem('kobzarenko-tzp-quality'), checked: document.querySelector(`#more-pop [data-quality="${q}"]`).getAttribute('aria-checked'), others: [...document.querySelectorAll('#more-pop [data-quality]')].filter((b) => b.getAttribute('aria-checked') === 'true').length, tier: window.__kz.debug().tier, col: window.__kz.collisions(), total: window.__kz.total }), q);
      t.ok(r.ls === q, `calidad ${q}: se guarda en localStorage`, r.ls);
      t.ok(r.checked === 'true' && r.others === 1, `calidad ${q}: radio marcado y único`, r);
      t.ok(q === 'auto' || r.tier[0] === q, `calidad ${q}: el motor usa ese nivel`, r.tier);
      t.ok(r.col.length === 0, `calidad ${q}: collisions() vacío`, r.col);
      t.note(`calidad ${q}: tier`, r.tier);
      if (q === 'high') await page.screenshot({ path: path.join(CAP, 'visor-calidad-high.png') });
    }
    await page.keyboard.press('Escape'); await sleep(300);
    // la calidad persiste al recargar
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout: 150000 });
    t.ok((await kz('k.debug().tier[0]')) === 'low', 'la calidad elegida (low) persiste al recargar');

    // ---------- Captura PNG
    await page.evaluate(() => window.__kz.set({ model: 'TZP-46', rear_unit: 'beet_clamp' })); await settle(page, 900);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }).catch(() => null), page.click('#capture-btn')]);
    if (t.ok(!!dl, 'Save image: dispara una descarga')) {
      const name = dl.suggestedFilename(); const p = path.join(CAP, 'descarga-' + name); await dl.saveAs(p);
      const buf = fs.readFileSync(p);
      t.ok(/^kobzarenko-tzp-TZP-46.*\.png$/i.test(name), 'Save image: el nombre del archivo nombra marca y modelo', name);
      t.ok(buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a', 'Save image: es un PNG válido', buf.slice(0, 8).toString('hex'));
      const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
      const cv = await page.evaluate(() => { const c = document.querySelector('#stage canvas'); return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight }; });
      t.ok(w >= cv.cw && h >= cv.ch, `Save image: tamaño ${w}×${h} ≥ visor ${cv.cw}×${cv.ch}`, { w, h, cv });
      const stats = await page.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = 160; c.height = Math.round(160 * img.height / img.width); const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data; const set = new Set(); let dark = 0, transparent = 0, minA = 255; const bb = [1e9, 1e9, -1, -1]; for (let i = 0; i < d.length; i += 4) { set.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); if (d[i] + d[i + 1] + d[i + 2] < 24) dark++; if (d[i + 3] < 250) { transparent++; const px = (i / 4) % c.width, py = Math.floor(i / 4 / c.width); bb[0] = Math.min(bb[0], px); bb[1] = Math.min(bb[1], py); bb[2] = Math.max(bb[2], px); bb[3] = Math.max(bb[3], py); minA = Math.min(minA, d[i + 3]); } } return { colors: set.size, darkPct: dark / (d.length / 4), transparentPct: transparent / (d.length / 4), bboxTransparente: bb.map((v, k) => Math.round(v / (k % 2 ? c.height : c.width) * 100) + '%'), alfaMinimo: minA }; }, buf.toString('base64'));
      t.ok(stats.colors > 40 && stats.darkPct < 0.6, 'Save image: la imagen no está en blanco ni negra', stats);
      t.ok(stats.transparentPct < 0.01, 'Save image: sin fondo transparente', stats);
      t.note('Save image', { name, bytes: buf.length, w, h, stats });
    }
    const tt = await page.evaluate(() => ({ toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), live: document.querySelector('#live').textContent.trim() }));
    t.ok(!!tt.toast || /image|saved|download/i.test(tt.live), 'Save image: confirma al usuario que guardó la imagen (aviso o región viva)', tt);

    // ---------- Pantalla completa
    await page.click('#fullscreen-btn'); await sleep(1200);
    let fs1 = await page.evaluate(() => ({ el: document.fullscreenElement ? (document.fullscreenElement.id || document.fullscreenElement.tagName) : null, pressed: document.querySelector('#fullscreen-btn').getAttribute('aria-pressed'), label: document.querySelector('#fullscreen-btn').getAttribute('aria-label'), enabled: document.fullscreenEnabled }));
    if (fs1.el) {
      t.ok(fs1.pressed === 'true', 'Full screen: entra y el botón queda marcado', fs1);
      t.ok(/exit|leave|close/i.test(fs1.label), 'Full screen: el botón pasa a decir cómo salir', fs1.label);
      const inFs = await page.evaluate(() => { const vis = (s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }; return { price: vis('#price-total'), tools: vis('#view-tools'), action: vis('#action-btn'), w: innerWidth, h: innerHeight, cw: document.querySelector('#stage canvas').clientWidth }; });
      t.ok(inFs.tools, 'Full screen: la barra del visor sigue disponible', inFs);
      t.note('Full screen: qué se ve', inFs);
      await page.screenshot({ path: path.join(CAP, 'visor-fullscreen.png') });
      await page.click('#fullscreen-btn'); await sleep(1000);
      const fs2 = await page.evaluate(() => ({ el: !!document.fullscreenElement, pressed: document.querySelector('#fullscreen-btn').getAttribute('aria-pressed') }));
      t.ok(!fs2.el && fs2.pressed === 'false', 'Full screen: el mismo botón sale', fs2);
      await page.click('#fullscreen-btn'); await sleep(900); await page.keyboard.press('Escape'); await sleep(900);
      const fs3 = await page.evaluate(() => ({ el: !!document.fullscreenElement, pressed: document.querySelector('#fullscreen-btn').getAttribute('aria-pressed') }));
      t.note('Full screen + Escape (en headless Escape no siempre llega al navegador)', fs3);
      if (fs3.el) { await page.evaluate(() => document.exitFullscreen()); await sleep(600); }
      const fs4 = await page.evaluate(() => ({ el: !!document.fullscreenElement, pressed: document.querySelector('#fullscreen-btn').getAttribute('aria-pressed') }));
      t.ok(!fs4.el && fs4.pressed === 'false', 'Full screen: al salir por otra vía el botón se desmarca', fs4);
    } else t.note('NO SE PUDO PROBAR pantalla completa: el navegador sin cabeza no entra en fullscreen', fs1);

    // ---------- Arrastrar, rueda, teclado sobre el visor
    const box = await page.locator('#stage canvas').boundingBox();
    const cx = box.x + box.width * 0.55, cy = box.y + box.height * 0.55;
    const q0 = await kz('k.pose()');
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 160, cy + 10, { steps: 12 }); await page.mouse.up(); await sleep(900);
    const q1 = await kz('k.pose()');
    t.ok(dist(q0, q1) > 0.5, 'arrastrar con el mouse gira la cámara', { q0, q1 });
    const d1 = dist(q1, q1.slice(3));
    await page.mouse.wheel(0, -600); await sleep(900);
    const q2 = await kz('k.pose()'); const d2 = dist(q2, q2.slice(3));
    t.ok(d2 < d1 - 0.3, 'rueda hacia adelante acerca', { d1, d2 });
    for (let i = 0; i < 25; i++) { await page.mouse.wheel(0, -900); await sleep(40); } await sleep(900);
    const q3 = await kz('k.pose()'); const d3 = dist(q3, q3.slice(3));
    t.ok(d3 > 1.5 && q3[1] > 0.1, 'zoom al máximo: la cámara no atraviesa el remolque ni el suelo', { d3, q3 });
    await page.screenshot({ path: path.join(CAP, 'visor-zoom-max.png') });
    for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 900); await sleep(40); } await sleep(900);
    const q4 = await kz('k.pose()'); const d4 = dist(q4, q4.slice(3));
    t.ok(d4 < 80, 'zoom al mínimo: el alejamiento tiene tope', { d4 });
    await page.screenshot({ path: path.join(CAP, 'visor-zoom-min.png') });
    // arrastre vertical extremo: no baja del suelo
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy - 500, { steps: 10 }); await page.mouse.up(); await sleep(700);
    const q5 = await kz('k.pose()');
    t.ok(q5[1] > 0.1, 'arrastre vertical extremo: la cámara no baja del suelo', q5);
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy + 500, { steps: 10 }); await page.mouse.up(); await sleep(700);
    const q5b = await kz('k.pose()');
    t.note('arrastre vertical hacia abajo: pose', q5b);
    t.ok((await page.evaluate(() => window.scrollY)) === 0, 'la rueda sobre el visor no desplaza la página', await page.evaluate(() => window.scrollY));
    // teclado sobre el canvas
    await page.locator('#stage canvas').focus();
    const k0 = await kz('k.pose()');
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft'); await sleep(700);
    const k1 = await kz('k.pose()');
    t.ok(dist(k0, k1) > 0.2, 'teclado: las flechas giran la vista con el visor enfocado', { k0, k1 });
    await page.keyboard.press('+'); await page.keyboard.press('='); await sleep(500);
    const k2 = await kz('k.pose()');
    t.note('teclado: + / = sobre el visor', { moved: dist(k1, k2) > 0.1 });
    // doble clic
    await page.mouse.dblclick(cx, cy); await sleep(1500);
    t.note('doble clic sobre el visor: pose', await kz('k.pose()'));
    // tarjeta de precio: colapsar
    await page.click('.pcard-collapse'); await sleep(500);
    let pc = await page.evaluate(() => ({ exp: document.querySelector('.pcard-collapse').getAttribute('aria-expanded'), moreVis: document.querySelector('#pcard-more').getBoundingClientRect().height > 0, price: document.querySelector('#price-total').getBoundingClientRect().height > 0, label: document.querySelector('.pcard-collapse').getAttribute('aria-label') }));
    t.ok(pc.exp === 'false' && !pc.moreVis && pc.price, 'tarjeta de precio: se colapsa y deja el total a la vista', pc);
    await page.click('.pcard-collapse'); await sleep(500);
    pc = await page.evaluate(() => ({ exp: document.querySelector('.pcard-collapse').getAttribute('aria-expanded'), moreVis: document.querySelector('#pcard-more').getBoundingClientRect().height > 0 }));
    t.ok(pc.exp === 'true' && pc.moreVis, 'tarjeta de precio: se vuelve a desplegar', pc);
    // redimensionar
    await page.setViewportSize({ width: 1024, height: 700 }); await sleep(1500);
    let rs = await page.evaluate(() => { const c = document.querySelector('#stage canvas'); const s = document.querySelector('#stage').getBoundingClientRect(); return { cw: c.clientWidth, ch: c.clientHeight, sw: Math.round(s.width), sh: Math.round(s.height), over: document.documentElement.scrollWidth - innerWidth }; });
    t.ok(Math.abs(rs.cw - rs.sw) <= 2 && Math.abs(rs.ch - rs.sh) <= 2 && rs.over <= 0, 'redimensionar a 1024×700: el visor se ajusta y no desborda', rs);
    await page.setViewportSize({ width: 1366, height: 800 }); await sleep(1200);
  }

  if (part === 'all' || part === 'd') {
    // ---------- See it in action
    await page.evaluate(() => window.__kz.set({ model: 'TZP-39', rear_unit: 'tailgate', shaft_set: false, extensions: false, cover: 'none', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false })); await settle(page, 900);
    await page.evaluate(() => window.__kz.camera('overview')); await sleep(2000);
    const plan0 = await kz('k.plan()'); const pose0 = await kz('k.pose()');
    // 1) correr entera
    await page.click('#action-btn');
    const t0 = Date.now(); const phases = []; const huds = new Set(); const lives = new Set(); let colBad = []; let last;
    while (Date.now() - t0 < 150000) {
      const a = await act(); last = a;
      if (!phases.length || phases[phases.length - 1] !== a.phase) phases.push(a.phase);
      if (a.hud) huds.add(a.hud); if (a.live) lives.add(a.live);
      if (a.col.length) colBad = a.col;
      if (a.state !== 'playing' && Date.now() - t0 > 1500) break;
      if (Math.round((Date.now() - t0) / 1000) === 9 && !fs.existsSync(path.join(CAP, 'visor-action-mitad.png'))) await page.screenshot({ path: path.join(CAP, 'visor-action-mitad.png') });
      await sleep(250);
    }
    const wall = (Date.now() - t0) / 1000;
    t.ok(['idle', 'done'].includes(last.state), `See it in action: termina sola (tardó ${wall.toFixed(1)} s de reloj, duración declarada ${last.duration} s)`, last);
    t.ok(phases.length >= 4, 'See it in action: recorre varias fases', phases);
    t.ok([...huds].some((h) => /Stage 1/i.test(h)) && [...huds].some((h) => /Stage 2/i.test(h)), 'See it in action: el cartel anuncia las dos etapas', [...huds]);
    t.ok([...huds].some((h) => /40 m³/.test(h)), 'See it in action: el cartel nombra el volumen del modelo (40 m³)', [...huds]);
    t.ok(lives.size >= 1 && [...lives].some((l) => /unloading|sequence/i.test(l)), 'See it in action: se anuncia en la región viva', [...lives]);
    t.ok(colBad.length === 0, 'See it in action: collisions() vacío durante toda la secuencia', colBad);
    t.ok(/^(See it in action|Play again)$/.test(last.btn) && last.pressed === 'false', 'See it in action: al terminar el botón deja de decir «Stop» y permite repetir', last);
    const plan1 = await kz('k.plan()');
    t.ok(JSON.stringify(plan1.body) === JSON.stringify(plan0.body) && JSON.stringify(plan1.rear) === JSON.stringify(plan0.rear), 'See it in action: al terminar el remolque vuelve a su forma inicial', { plan0: plan0.body, plan1: plan1.body });
    t.note('See it in action: fases, carteles y anuncios', { phases, huds: [...huds], lives: [...lives], wall, pile: plan1.pile });
    t.ok(badText([...huds, ...lives].join('\n')).length === 0, 'See it in action: textos sin claves crudas', badText([...huds, ...lives].join('\n')));
    // 2) parar a mitad
    await page.click('#action-btn'); await sleep(5000);
    let a = await act();
    t.ok(a.state === 'playing' && a.btn === 'Stop' && a.pressed === 'true', 'en marcha: el botón pasa a «Stop»', a);
    const during = await page.evaluate(() => ({ dis: [...document.querySelectorAll('[aria-disabled=true]')].map((b) => b.id || b.getAttribute('aria-label') || b.textContent.trim().slice(0, 20)), tractor: document.querySelector('[data-view=show_vehicle]').getAttribute('aria-disabled') }));
    t.note('en marcha: controles deshabilitados', during);
    await page.click('#action-btn'); await sleep(1500);
    a = await act();
    t.ok(a.state === 'idle' && a.time === 0 && a.hud === null, 'Stop a mitad: se detiene y vuelve al inicio', a);
    t.ok(JSON.stringify((await kz('k.plan()')).body) === JSON.stringify(plan0.body) && a.col.length === 0, 'Stop a mitad: el remolque queda cerrado, sin piezas cruzadas', a.col);
    await page.screenshot({ path: path.join(CAP, 'visor-action-stop.png') });
    // 3) Escape a mitad
    await page.click('#action-btn'); await sleep(4000);
    await page.keyboard.press('Escape'); await sleep(1500);
    a = await act();
    t.ok(a.state === 'idle', 'Escape a mitad: detiene la secuencia', a);
    const foc = await page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
    t.ok(foc === 'action-btn', 'Escape a mitad: el foco queda en el botón', foc);
    // 4) cambiar de opción a mitad (clic real en el panel)
    await page.click('.step-btn[data-step=rear_unit]'); await sleep(400);
    await page.click('#action-btn'); await sleep(5000);
    await page.click('label[for=opt-rear_unit-manure_spreader]'); await sleep(2500); await settle(page, 500);
    a = await act();
    t.ok(a.sel.rear_unit === 'manure_spreader' && a.total === 70700, 'cambiar de equipo a mitad: la opción se aplica y el precio es 70.700', { sel: a.sel, total: a.total });
    t.ok(a.col.length === 0, 'cambiar de equipo a mitad: collisions() vacío', a.col);
    t.note('cambiar de equipo a mitad: la secuencia queda', { state: a.state, phase: a.phase, time: a.time, btn: a.btn, hud: a.hud });
    await sleep(1500);
    a = await act();
    t.ok((a.state === 'idle' && a.btn === 'See it in action' && a.hud === null) || (a.state === 'playing' && a.btn === 'Stop'), 'cambiar de equipo a mitad: botón y estado coherentes', a);
    await page.screenshot({ path: path.join(CAP, 'visor-action-cambio.png') });
    if (a.state === 'playing') { await page.click('#action-btn'); await sleep(1200); }
    // cambiar de modelo a mitad
    await page.click('#action-btn'); await sleep(4000);
    await page.click('.step-btn[data-step=model]'); await sleep(300);
    await page.click('label[for=opt-model-TZP-22]'); await sleep(3000); await settle(page, 500);
    a = await act();
    t.ok(a.sel.model === 'TZP-22' && a.total === 32000 + 14000 + 1200, 'cambiar de modelo a mitad: se aplica y el precio es correcto', { sel: a.sel, total: a.total });
    t.ok(a.col.length === 0, 'cambiar de modelo a mitad: collisions() vacío', a.col);
    if (a.state === 'playing') { await page.click('#action-btn'); await sleep(1200); }
    // 5) cada equipo trasero: carteles a lo largo de la secuencia (con seek)
    const perUnit = {};
    await page.evaluate(() => window.__kz.set({ model: 'TZP-39' })); await settle(page, 600);
    for (const ru of ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp', 'beet_reloader']) {
      await page.evaluate((r) => window.__kz.set({ rear_unit: r, extensions: r === 'beet_clamp' }), ru); await settle(page, 700);
      await page.click('#action-btn'); await sleep(800);
      const dur = (await act()).duration; const seen = []; let bad = [];
      for (const f of [0.05, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) {
        await page.evaluate((s) => window.__kz.action.seek(s), dur * f); await sleep(700);
        const x = await act(); seen.push(`${x.phase}: ${x.hud}`); if (x.col.length) bad = x.col;
        if (f === 0.6) await page.screenshot({ path: path.join(CAP, `visor-action-${ru}.png`) });
      }
      perUnit[ru] = { dur, seen };
      t.ok(bad.length === 0, `secuencia con ${ru}: collisions() vacío en 7 puntos`, bad);
      t.ok(seen.some((s) => new RegExp(ru === 'beet_clamp' ? '47 m³' : '40 m³').test(s)), `secuencia con ${ru}: nombra el volumen correcto`, seen);
      t.ok(badText(seen.join('\n').replace(/stage\d|idle|open|close|return|[a-z]+:/g, '')).length === 0, `secuencia con ${ru}: carteles sin textos rotos`, seen);
      if ((await act()).state === 'playing') { await page.click('#action-btn'); await sleep(900); }
      const z = await act();
      t.ok(z.state === 'idle' && z.col.length === 0, `secuencia con ${ru}: se puede detener y queda en reposo`, z);
    }
    t.note('secuencia por equipo trasero', perUnit);
    // volumen por modelo en el cartel
    for (const model of MODELS) {
      const M = CFG.models.find((m) => m.id === model);
      await page.evaluate((m) => window.__kz.set({ model: m, rear_unit: 'tailgate', extensions: false }), model); await settle(page, 700);
      await page.click('#action-btn'); await sleep(700);
      await page.evaluate(() => window.__kz.action.seek(5)); await sleep(700);
      const x = await act();
      t.ok(new RegExp(`\\b${M.volume_m3} m³`).test(x.hud || ''), `[${model}] cartel de la secuencia: ${M.volume_m3} m³`, x.hud);
      t.ok(x.col.length === 0, `[${model}] secuencia: collisions() vacío`, x.col);
      await page.click('#action-btn'); await sleep(900);
    }
    // 6) abrir un modal con la secuencia en marcha
    await page.click('#action-btn'); await sleep(2500);
    await page.click('#summary-button'); await sleep(900);
    a = await act();
    t.note('abrir Summary con la secuencia en marcha', { state: a.state, phase: a.phase });
    await page.keyboard.press('Escape'); await sleep(700);
    a = await act();
    t.ok(!(await page.evaluate(() => document.querySelector('#summary-modal').open)), 'con la secuencia en marcha, Escape cierra primero el modal', a.state);
    if (a.state === 'playing') { await page.click('#action-btn'); await sleep(900); }
    // doble clic rápido en el botón
    await page.dblclick('#action-btn'); await sleep(1500);
    a = await act();
    t.ok((a.state === 'idle' && a.btn === 'See it in action') || (a.state === 'playing' && a.btn === 'Stop'), 'doble clic rápido en «See it in action»: estado y botón coherentes', a);
    if (a.state === 'playing') { await page.click('#action-btn'); await sleep(900); }
  }
} catch (e) { t.ok(false, 'EXCEPCIÓN del script', String(e.stack || e).slice(0, 700)); await page.screenshot({ path: path.join(CAP, 'visor-EXC.png') }).catch(() => {}); }
const errs = log.console.filter((c) => c.type === 'error');
t.ok(errs.length === 0, 'consola sin errores', errs.slice(0, 5));
t.ok(log.pageerror.length === 0, 'sin excepciones JS', log.pageerror.slice(0, 5));
t.ok(log.bad.length === 0, 'red sin 4xx/5xx', log.bad.slice(0, 5));
await browser.close();
t.name = '50-visor' + (part === 'all' ? '' : '-' + part);
t.save();
