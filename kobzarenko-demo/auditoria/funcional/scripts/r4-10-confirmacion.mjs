// Ronda 4 · Confirmación corta de los arreglos de la ronda 3. Secciones: f201, puntos (F-202, F-204/P-041, P-040), sinfin (+P-033), teclado, menu.
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, CAP, RES, urlFor, sleep, Tally, MODELS, devices } from './r4-lib.mjs';
const only = process.argv[2] || 'all';
const t = new Tally('10-confirmacion' + (only === 'all' ? '' : '-' + only)); const data = {};
const save = () => fs.writeFileSync(path.join(RES, t.name + '-datos.json'), JSON.stringify(data, null, 1));
const browser = await launch();
const sec = async (name, fn) => { if (only !== 'all' && !only.split(',').includes(name)) return; console.log('--', name); try { await fn(); } catch (e) { t.ok(false, `${name}: el guion no pudo terminar`, String(e.stack || e).slice(0, 500)); } save(); };
const A = (page, k) => page.evaluate((k) => { const v = window.__kz.action[k]; return typeof v === 'function' ? v() : v; }, k);
const UA = devices['iPhone 13'].userAgent;
const cel = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
const pose = (page) => page.evaluate(() => window.__kz.pose().map((x) => Math.round(x * 100) / 100));
const preset = (page) => page.evaluate(() => window.__kz.frame().preset);
const pressed = (page) => page.evaluate(() => [...document.querySelectorAll('#cam-pop [data-camera]')].filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.dataset.camera));
const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
const startSeq = async (page, tap = false) => { if ((await A(page, 'state')) !== 'idle') { await page.evaluate(() => window.__kz.action.stop()); await sleep(500); } await page.evaluate(() => document.activeElement && document.activeElement.blur()); if (tap) await page.locator('#action-btn').tap(); else await page.click('#action-btn'); for (let i = 0; i < 80; i++) { if ((await A(page, 'time')) >= 3) break; await sleep(200); } };
const hot = (page) => page.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); return { stage: [st.x, st.y, st.right, st.bottom].map(Math.round), pts: [...document.querySelectorAll('.hotspot')].map((e) => { const b = e.getBoundingClientRect(); const cx = b.x + b.width / 2, cy = b.y + b.height / 2; const top = document.elementFromPoint(cx, cy); return { k: e.dataset.hotspot, cx: Math.round(cx), cy: Math.round(cy), w: Math.round(b.width), h: Math.round(b.height), op: getComputedStyle(e).opacity, shown: getComputedStyle(e).opacity !== '0' && getComputedStyle(e).visibility !== 'hidden' && !e.hidden && b.width > 0, hit: !!top && (e.contains(top) || top.contains(e)) }; }), kz: window.__kz.hotspots(), subject: window.__kz.frame().subject }; });
const card = (page) => page.evaluate(() => { const c = document.querySelector('#hotspot-card'); if (!c || c.hidden || c.getBoundingClientRect().width === 0) return null; const b = c.getBoundingClientRect(); return { title: c.querySelector('#hotspot-title')?.innerText.trim(), text: c.innerText.trim().replace(/\s+/g, ' ').slice(0, 260), r: [b.x, b.y, b.right, b.bottom].map(Math.round), sh: c.scrollHeight, ch: c.clientHeight, inner: [...c.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)).length, oy: getComputedStyle(c).overflowY, focus: document.activeElement === c || c.contains(document.activeElement) }; });
const TITLES = { front_wall: /front wall/i, floor: /floor/i, rear_unit: /rear unit/i, drawbar: /drawbar/i, running_gear: /running gear/i };

await sec('f201', async () => {
  const { ctx, page, log } = await newPage(browser, { viewport: { width: 1440, height: 900 } }); data.f201 = {};
  await open(page, urlFor({ model: 'TZP-39' })); await sleep(1500);
  const more = async (sel) => { await page.click('#more-btn'); await sleep(300); await page.click(sel); await sleep(200); if (await page.locator('#more-pop').isVisible()) await page.click('#more-btn'); };
  const acts = [
    ['tecla D (cotas)', true, async () => { await page.keyboard.press('d'); }, async () => { await page.keyboard.press('d'); }],
    ['botón Dimensions', true, async () => { await page.click('[data-view="show_dimensions"]'); }, async () => { await page.click('[data-view="show_dimensions"]'); }],
    ['Rotate automatically', true, async () => { await more('#more-pop [data-view="auto_rotate"]'); }, async () => { await more('#more-pop [data-view="auto_rotate"]'); }],
    ['tecla T (tractor)', false, async () => { await page.keyboard.press('t'); }, async () => { await page.keyboard.press('t'); }],
    ['botón Tractor', false, async () => { await page.click('[data-view="show_vehicle"]'); }, async () => { await page.click('[data-view="show_vehicle"]'); }],
    ['calidad High', false, async () => { await more('#more-pop >> text=/^High$/'); }, async () => { await more('#more-pop >> text=/^Low$/'); await sleep(1500); }],
  ];
  for (const [nm, keeps, act, undo] of acts) for (let rep = 1; rep <= 2; rep++) {
    try {
      await startSeq(page); const s0 = { state: await A(page, 'state'), time: await A(page, 'time') }; const p0 = await pose(page);
      await act(); await sleep(2500);
      const s1 = { state: await A(page, 'state'), time: await A(page, 'time'), live: await page.evaluate(() => [...document.querySelectorAll('[aria-live]')].map((e) => e.textContent.trim()).filter(Boolean).join(' | ').slice(0, 160)) }; const p1 = await pose(page);
      const extra = {};
      if (/cotas|Dimensions/.test(nm)) {
        extra.dims = await page.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); const hud = document.querySelector('#action-hud .ah-chip')?.getBoundingClientRect(); const tb = document.querySelector('.toolbar, #toolbar, .viewer-bar')?.getBoundingClientRect(); const ls = [...document.querySelectorAll('.dim-label')].filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).opacity !== '0' && getComputedStyle(e).display !== 'none').map((e) => { const b = e.getBoundingClientRect(); return { t: e.innerText.trim(), r: [b.x, b.y, b.right, b.bottom].map(Math.round) }; }); const hit = (a, b) => b && a[0] < b.right && a[2] > b.left && a[1] < b.bottom && a[3] > b.top; const pairs = []; for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) { const a = ls[i].r, b = ls[j].r; if (a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) pairs.push(ls[i].t + ' / ' + ls[j].t); } return { ls: ls.map((l) => l.t), out: ls.filter((l) => l.r[0] < st.left || l.r[2] > st.right || l.r[1] < st.top || l.r[3] > st.bottom).map((l) => l.t), onHud: ls.filter((l) => hit(l.r, hud)).map((l) => l.t), pairs, dbg: window.__kz.debug().dims }; });
        t.ok(extra.dims.ls.length >= 4, `${nm} (${rep}): con la secuencia en marcha las cotas están a la vista (${extra.dims.ls.join(', ')})`, extra.dims);
        t.ok(extra.dims.out.length === 0 && extra.dims.pairs.length === 0 && extra.dims.onHud.length === 0, `${nm} (${rep}): las cotas quedan dentro del visor, sin encimarse entre sí ni con la leyenda`, extra.dims);
        if (rep === 1) await page.screenshot({ path: path.join(CAP, `f201-${nm.startsWith('tecla') ? 'tecla-D' : 'boton-Dimensions'}-en-marcha.png`) });
      }
      if (/Rotate/.test(nm)) {
        const pa = await pose(page); await sleep(2500); const pb = await pose(page); extra.rot = { p0, pa, pb, sw: await page.evaluate(() => document.querySelector('#more-pop [data-view="auto_rotate"]').getAttribute('aria-checked')), st: await A(page, 'state'), preset: await preset(page) };
        t.ok(extra.rot.sw === 'true', `${nm} (${rep}): el interruptor queda encendido`, extra.rot.sw);
        t.ok(dist(pa.slice(0, 3), pb.slice(0, 3)) > 0.3, `${nm} (${rep}): el giro automático toma la cámara (la cámara se mueve sola con la secuencia en marcha)`, extra.rot);
        t.ok(extra.rot.st === 'playing', `${nm} (${rep}): la secuencia sigue mientras gira`, extra.rot.st);
        if (rep === 1) await page.screenshot({ path: path.join(CAP, 'f201-giro-automatico-en-marcha.png') });
      }
      data.f201[`${nm}#${rep}`] = { s0, s1, extra };
      t.ok(s0.state === 'playing', `${nm} (${rep}): la secuencia estaba en marcha`, s0);
      if (keeps) t.ok(s1.state === 'playing' && s1.time > s0.time + 1, `${nm} (${rep}): NO corta la secuencia (sigue y el tiempo avanza)`, { s0, s1 });
      else t.ok(s1.state === 'idle' && s1.time === 0, `${nm} (${rep}): corta la secuencia (decisión tomada)`, { s0, s1 });
      if (keeps) { // llega al final y Stop sigue funcionando
        if (rep === 2) { for (let i = 0; i < 120; i++) { if ((await A(page, 'state')) === 'done') break; await sleep(500); } t.ok((await A(page, 'state')) === 'done', `${nm}: con eso encendido la secuencia llega al final`, await A(page, 'phase')); }
        else { await page.click('#action-btn'); await sleep(600); t.ok((await A(page, 'state')) === 'idle', `${nm}: Stop la corta igual`, await A(page, 'state')); }
      }
      if ((await A(page, 'state')) !== 'idle') { await page.evaluate(() => window.__kz.action.stop()); await sleep(400); }
      await undo(); await sleep(700);
    } catch (e) { t.ok(false, `${nm} (${rep}): excepción`, String(e).slice(0, 300)); await page.keyboard.press('Escape').catch(() => {}); }
  }
  t.ok(log.pageerror.length === 0, 'f201: sin errores de JavaScript', log.pageerror.slice(0, 3));
  await ctx.close();
});

await sec('puntos', async () => {
  data.puntos = {};
  // F-204 / P-041: 5 puntos en la vista inicial, 7 modelos, escritorio y celular; desde atrás el de la unidad cae sobre la unidad.
  for (const [dev, opts] of [['escritorio', { viewport: { width: 1440, height: 900 } }], ['celular', cel(390, 844)]]) {
    const { ctx, page } = await newPage(browser, opts); const tapc = dev === 'celular';
    await open(page, urlFor({ model: 'TZP-39' })); await sleep(1200);
    if (tapc) { await page.locator('#more-btn').tap(); await sleep(300); await page.locator('#hotspots-switch').tap(); await sleep(300); if (await page.locator('#more-pop').isVisible()) await page.locator('#more-btn').tap(); } else await page.click('#hotspots-btn');
    await sleep(600);
    for (const pass of [1, 2]) for (const model of MODELS) {
      const W = `[${dev} ${model} p${pass}]`;
      await page.evaluate((m) => window.__kz.set({ ...window.__kz.selection, model: m }), model); await sleep(900); await page.evaluate(() => window.__kz.camera('overview')); await sleep(1600);
      const h = await hot(page); const shown = h.pts.filter((p) => p.shown);
      data.puntos[`${dev}|${model}|${pass}`] = h;
      t.ok(shown.length === 5, `${W} vista inicial: se ven los 5 puntos`, h.pts.map((p) => [p.k, p.shown, p.op]));
      t.ok(shown.every((p) => p.cx - 22 >= h.stage[0] && p.cx + 22 <= h.stage[2] && p.cy - 22 >= h.stage[1] && p.cy + 22 <= h.stage[3]), `${W} los puntos caen dentro del visor`, { stage: h.stage, pts: shown.map((p) => [p.k, p.cx, p.cy]) });
      const ru = h.pts.find((p) => p.k === 'rear_unit'); const sx = h.subject;
      t.ok(ru && ru.shown && ru.cx === Math.max(...shown.map((p) => p.cx)) && ru.cx <= sx[2] + 10 && ru.cx >= (sx[0] + sx[2]) / 2 && ru.cy >= sx[1] - 10 && ru.cy <= sx[3] + 10, `${W} el punto de la unidad trasera está sobre el extremo trasero del equipo`, { ru, subject: sx });
      let mn = 1e9, pr = ''; for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) { const d = Math.hypot(shown[i].cx - shown[j].cx, shown[i].cy - shown[j].cy); if (d < mn) { mn = d; pr = shown[i].k + '/' + shown[j].k; } }
      t.ok(mn >= 44, `${W} ningún par de puntos a menos de 44 px entre centros (mínimo ${Math.round(mn)} px, ${pr})`, { mn, pr });
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `f204-vista-inicial-${dev}-${model}.png`) });
      // desde atrás
      if (tapc) { await page.locator('#cam-btn').tap(); await sleep(300); await page.locator('#cam-pop [data-camera="rear"]').tap(); } else { await page.click('#cam-btn'); await sleep(300); await page.click('#cam-pop [data-camera="rear"]'); }
      await sleep(2200); if (await page.locator('#cam-pop').isVisible()) { if (tapc) await page.locator('#cam-btn').tap(); else await page.keyboard.press('Escape'); await sleep(300); }
      const hr = await hot(page); const rr = hr.pts.find((p) => p.k === 'rear_unit');
      t.ok(rr && rr.shown && rr.cx >= hr.subject[0] && rr.cx <= hr.subject[2] && rr.cy >= hr.subject[1] && rr.cy <= hr.subject[3], `${W} desde la cámara Rear unit el punto cae sobre el equipo`, { rr, subject: hr.subject });
      if (pass === 1 && ['TZP-22', 'TZP-39', 'TZP-46'].includes(model)) await page.screenshot({ path: path.join(CAP, `f204-desde-atras-${dev}-${model}.png`) });
    }
    await ctx.close();
  }
  // F-202 y P-040: celular, 4 tamaños, 2 pasadas.
  for (const [w, h] of [[568, 320], [320, 568], [360, 740], [390, 844]]) for (const pass of [1, 2]) {
    const name = `${w}x${h}`; const W = `[${name} p${pass}]`; const { ctx, page } = await newPage(browser, cel(w, h));
    try {
      await open(page, urlFor({})); await sleep(1500);
      await page.locator('#more-btn').tap(); await sleep(300); await page.locator('#hotspots-switch').tap(); await sleep(300); if (await page.locator('#more-pop').isVisible()) await page.locator('#more-btn').tap(); await sleep(900);
      const hs = await hot(page); const shown = hs.pts.filter((p) => p.shown); const pairs = [];
      for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) pairs.push([shown[i].k + '/' + shown[j].k, Math.round(Math.hypot(shown[i].cx - shown[j].cx, shown[i].cy - shown[j].cy))]);
      pairs.sort((a, b) => a[1] - b[1]);
      if (pass === 1) await page.screenshot({ path: path.join(CAP, `f202-puntos-${name}.png`) });
      t.ok(shown.length === 5, `${W} con Key features se ven los 5 puntos`, shown.map((p) => p.k));
      t.ok(pairs[0][1] >= 44, `${W} ningún par de puntos a menos de 44 px entre centros (mínimo ${pairs[0][1]} px, ${pairs[0][0]})`, pairs.slice(0, 4));
      t.ok(shown.every((p) => p.w >= 44 && p.h >= 44 && p.hit), `${W} cada punto mide 44 px o más y recibe el toque en su centro`, shown.map((p) => [p.k, p.w, p.h, p.hit]));
      const res = {};
      for (const p of shown) {
        await page.touchscreen.tap(p.cx, p.cy); await sleep(700); const c = await card(page); res[p.k] = c;
        t.ok(!!c && TITLES[p.k].test(c.title || ''), `${W} tocar «${p.k}» abre su propia ficha (${c ? c.title : 'ninguna'})`, c);
        if (c) {
          const st = hs.stage; const vp = page.viewportSize();
          t.ok(c.r[0] >= 0 && c.r[2] <= vp.width && c.r[1] >= 0 && c.r[3] <= vp.height, `${W} ficha de «${p.k}»: entera dentro de la pantalla`, { r: c.r, vp });
          t.ok(c.sh <= c.ch + 1 && c.inner === 0, `${W} ficha de «${p.k}»: sin desplazamiento interno`, { sh: c.sh, ch: c.ch, inner: c.inner, oy: c.oy });
          t.ok(Math.abs(c.r[3] - st[3]) <= 16 || c.r[3] <= st[3], `${W} ficha de «${p.k}»: al pie del visor (borde inferior de la ficha ${c.r[3]}, del visor ${st[3]})`, { r: c.r, stage: st });
          const sb = await page.evaluate(() => window.__kz.frame().subject); const sh = sb[3] - sb[1]; const cov = Math.max(0, Math.min(sb[3], c.r[3]) - Math.max(sb[1], c.r[1])) / sh; res[p.k].cov = Math.round(cov * 100); res[p.k].subject = sb;
          t.ok(cov <= 0.5, `${W} ficha de «${p.k}»: deja el equipo a la vista (tapa ${Math.round(cov * 100)} % del alto del equipo)`, { sb, r: c.r });
          if (pass === 1 && ['floor', 'rear_unit'].includes(p.k)) await page.screenshot({ path: path.join(CAP, `p040-ficha-${name}-${p.k}.png`) });
          const x = page.locator('#hotspot-card .hs-close'); await x.tap().catch(() => {}); await sleep(400);
          t.ok((await card(page)) === null, `${W} ficha de «${p.k}»: cierra con su botón`, null);
        }
      }
      data.puntos[`cel|${name}|${pass}`] = { hs, pairs, res };
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
    await ctx.close();
  }
});

await sec('sinfin', async () => {
  data.sinfin = {};
  for (const [dev, opts] of [['escritorio', { viewport: { width: 1440, height: 900 } }], ['celular', cel(390, 844)]]) for (const model of ['TZP-22', 'TZP-46']) {
    const { ctx, page, log } = await newPage(browser, opts); const tapc = dev === 'celular'; const W = `[sinfín ${model} ${dev}]`; const rec = {};
    const press = async (sel) => { if (tapc) await page.locator(sel).tap(); else await page.click(sel); };
    try {
      await open(page, urlFor({ model, rear_unit: 'reloading_auger' })); await sleep(1500);
      rec.p0 = await pose(page); rec.pre0 = await preset(page); rec.act0 = await pressed(page);
      for (const rep of [1, 2]) {
        await startSeq(page, tapc); await sleep(1500);
        if (rep === 1) { // P-033 (celular) y leyenda en general
          const hud = await page.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); const f = document.querySelector('#action-hud .ah-facts'); const c = document.querySelector('#action-hud .ah-chip'); const b = f.getBoundingClientRect(), cb = c.getBoundingClientRect(); const cs = getComputedStyle(f); return { text: f.innerText.trim(), main: document.querySelector('#action-hud .ah-main').innerText.trim(), vis: !f.hidden && b.width > 0 && b.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0', r: [b.x, b.y, b.right, b.bottom].map(Math.round), chip: [cb.x, cb.y, cb.right, cb.bottom].map(Math.round), stage: [st.x, st.y, st.right, st.bottom].map(Math.round), clip: f.scrollWidth - f.clientWidth, fs: cs.fontSize }; });
          rec.hud = hud; await page.screenshot({ path: path.join(CAP, `sinfin-${model}-${dev}-en-marcha.png`) });
          t.ok(hud.vis && /500 mm|4\.5 m|6 t\/min/.test(hud.text), `${W} la leyenda muestra la línea de cifras («${hud.text}»)`, hud);
          t.ok(hud.chip[0] >= hud.stage[0] && hud.chip[2] <= hud.stage[2] && hud.r[0] >= hud.chip[0] - 1 && hud.r[2] <= hud.chip[2] + 1 && hud.clip <= 1, `${W} la leyenda entra en el visor y la línea de cifras no se corta`, hud);
        }
        for (let i = 0; i < 160; i++) { if ((await A(page, 'state')) === 'done') break; await sleep(500); } await sleep(1800);
        const e = { state: await A(page, 'state'), pose: await pose(page), preset: await preset(page), act: await pressed(page), btn: await page.evaluate(() => (document.querySelector('#action-btn').getAttribute('aria-label') || document.querySelector('#action-btn').innerText).trim()) }; rec['fin' + rep] = e;
        await page.screenshot({ path: path.join(CAP, `sinfin-${model}-${dev}-fin-${rep}.png`) });
        t.ok(e.state === 'done', `${W} (${rep}) la secuencia llega al final`, e.state);
        t.ok(e.act.length === 0 && e.preset === null, `${W} (${rep}) al terminar ninguna cámara de la lista queda marcada como activa`, { act: e.act, preset: e.preset });
        t.ok(dist(e.pose.slice(0, 3), rec.p0.slice(0, 3)) > 1 && Math.sign(e.pose[2]) !== Math.sign(rec.p0[2]) , `${W} (${rep}) la cámara termina del otro costado del equipo respecto de la vista de partida`, { p0: rec.p0, fin: e.pose });
        t.ok(/again/i.test(e.btn), `${W} (${rep}) el botón dice «Play again»`, e.btn);
        // Play again
        await press('#action-btn'); await sleep(2500); const pa = { state: await A(page, 'state'), time: await A(page, 'time') }; rec['again' + rep] = pa;
        t.ok(pa.state === 'playing' && pa.time > 0.5 && pa.time < 8, `${W} (${rep}) «Play again» arranca de nuevo desde el principio`, pa);
        // cortar: Stop (pasada 1) o Escape (pasada 2)
        if (rep === 1) await press('#action-btn'); else await page.keyboard.press('Escape');
        await sleep(3000); const c = { state: await A(page, 'state'), pose: await pose(page), preset: await preset(page), act: await pressed(page) }; rec['corte' + rep] = c;
        t.ok(c.state === 'idle', `${W} (${rep}) ${rep === 1 ? 'Stop' : 'Escape'} corta la secuencia`, c.state);
        t.ok(dist(c.pose, rec.p0) < 0.3, `${W} (${rep}) al cortar con ${rep === 1 ? 'Stop' : 'Escape'} la cámara vuelve a la vista de partida`, { p0: rec.p0, ahora: c.pose, d: dist(c.pose, rec.p0) });
        t.ok(JSON.stringify(c.act) === JSON.stringify(rec.act0), `${W} (${rep}) la lista de cámaras vuelve a marcar la de partida (${rec.act0.join(',')})`, c.act);
        if (rep === 1) await page.screenshot({ path: path.join(CAP, `sinfin-${model}-${dev}-tras-cortar.png`) });
      }
      // cortar con la secuencia ya terminada: también vuelve
      await startSeq(page, tapc); for (let i = 0; i < 160; i++) { if ((await A(page, 'state')) === 'done') break; await sleep(500); } await sleep(1200);
      await page.keyboard.press('Escape'); await sleep(3000); const z = { state: await A(page, 'state'), pose: await pose(page), act: await pressed(page) }; rec.finEscape = z;
      t.ok(z.state === 'idle' && dist(z.pose, rec.p0) < 0.3, `${W} Escape con la secuencia terminada vuelve a la vista de partida`, { z, p0: rec.p0 });
      t.ok(log.pageerror.length === 0, `${W} sin errores de JavaScript`, log.pageerror.slice(0, 3));
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
    data.sinfin[`${model}|${dev}`] = rec; save(); await ctx.close();
  }
});

await sec('teclado', async () => {
  const { ctx, page, log } = await newPage(browser, { viewport: { width: 1440, height: 900 } }); data.teclado = {};
  await open(page, urlFor({ model: 'TZP-35' })); await sleep(1500);
  const on = () => page.evaluate(() => ({ n: [...document.querySelectorAll('.hotspot')].filter((e) => getComputedStyle(e).opacity !== '0' && e.getBoundingClientRect().width > 0).length, btn: document.querySelector('#hotspots-btn').getAttribute('aria-pressed'), sw: document.querySelector('#hotspots-switch')?.getAttribute('aria-checked'), kz: (() => { const v = window.__kz.hotspotsOn; return typeof v === 'function' ? v() : v; })() }));
  for (const rep of [1, 2]) {
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    const a0 = await on(); await page.keyboard.press('h'); await sleep(700); const a1 = await on(); await page.keyboard.press('h'); await sleep(700); const a2 = await on(); await page.keyboard.press('h'); await sleep(700); const a3 = await on();
    data.teclado['h' + rep] = { a0, a1, a2, a3 };
    t.ok(a0.n === 0 && a1.n === 5 && a1.btn === 'true' && a2.n === 0 && a2.btn === 'false' && a3.n === 5, `Tecla H (${rep}): prende los 5 puntos, los apaga y los vuelve a prender; el botón acompaña`, { a0, a1, a2, a3 });
    // Tab por los puntos
    await page.evaluate(() => document.activeElement && document.activeElement.blur()); const seen = []; const trail = [];
    for (let i = 0; i < 90 && seen.length < 5; i++) { await page.keyboard.press('Tab'); const k = await page.evaluate(() => document.activeElement?.classList.contains('hotspot') ? document.activeElement.dataset.hotspot : null); trail.push(k || await page.evaluate(() => (document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName || '').toString().slice(0, 24))); if (k) seen.push(k); else if (seen.length) break; }
    data.teclado['tab' + rep] = trail;
    t.ok(seen.length === 5 && new Set(seen).size === 5, `Tab (${rep}): recorre los 5 puntos, uno por uno (${seen.join(', ')})`, seen);
    // Enter abre, Escape cierra y devuelve el foco, en cada punto
    for (const k of ['front_wall', 'floor', 'rear_unit', 'drawbar', 'running_gear']) {
      await page.focus(`.hotspot[data-hotspot="${k}"]`); const ring = await page.evaluate(() => { const cs = getComputedStyle(document.activeElement); return cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 || cs.boxShadow !== 'none'; });
      await page.keyboard.press('Enter'); await sleep(600); const c = await card(page); const exp = await page.evaluate((k) => document.querySelector(`.hotspot[data-hotspot="${k}"]`).getAttribute('aria-expanded'), k);
      await page.keyboard.press('Escape'); await sleep(500); const c2 = await card(page); const back = await page.evaluate(() => document.activeElement?.dataset?.hotspot || document.activeElement?.id || document.activeElement?.tagName); const still = await on();
      data.teclado[`${k}#${rep}`] = { c, exp, back, ring };
      t.ok(!!c && TITLES[k].test(c.title || '') && c.focus, `Enter en «${k}» (${rep}): abre su ficha y el foco entra en ella`, c);
      t.ok(c2 === null && back === k && still.n === 5, `Escape en «${k}» (${rep}): cierra la ficha, el foco vuelve al punto y los puntos siguen encendidos`, { c2, back, n: still.n });
      t.ok(ring, `Punto «${k}» (${rep}): el foco se ve`, ring);
      if (rep === 1 && k === 'rear_unit') { await page.keyboard.press('Enter'); await sleep(600); await page.screenshot({ path: path.join(CAP, 'teclado-ficha-rear_unit.png') }); await page.keyboard.press(' '); await sleep(200); await page.keyboard.press('Escape'); await sleep(400); }
    }
    // Espacio también abre
    await page.focus('.hotspot[data-hotspot="floor"]'); await page.keyboard.press(' '); await sleep(600); const cs = await card(page); await page.keyboard.press('Escape'); await sleep(400);
    t.ok(!!cs && /floor/i.test(cs.title || ''), `Espacio en «floor» (${rep}): abre su ficha`, cs);
    // H escribiendo en un campo no actúa
    await page.click('#tab-productivity'); await sleep(500); await page.click('#prod-distance_km'); await page.keyboard.press('h'); await sleep(500); const b1 = await on(); await page.click('#tab-configure'); await sleep(400);
    t.ok(b1.kz === a3.kz && b1.btn === 'true', `Tecla H escribiendo en un campo (${rep}): no cambia los puntos`, b1);
    await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.keyboard.press('h'); await sleep(600); // dejar apagado para la pasada 2
  }
  t.ok(log.pageerror.length === 0, 'teclado: sin errores de JavaScript', log.pageerror.slice(0, 3));
  await ctx.close();
});

await sec('menu', async () => {
  data.menu = {};
  for (const [w, h] of [[568, 320], [320, 568], [360, 740], [390, 844]]) for (const pass of [1, 2]) {
    const name = `${w}x${h}`; const W = `[menú ··· ${name} p${pass}]`; const { ctx, page, log } = await newPage(browser, cel(w, h));
    try {
      await open(page, urlFor({})); await sleep(1500);
      await page.locator('#more-btn').tap(); await sleep(500);
      const m = await page.evaluate(() => { const st = document.querySelector('#stage').getBoundingClientRect(); const p = document.querySelector('#more-pop'); const b = p.getBoundingClientRect(); const items = [...p.querySelectorAll('button')].map((e) => { const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { t: e.innerText.trim() || e.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height), hit: !!top && (e.contains(top) || top.contains(e)), inView: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, clip: e.scrollWidth - e.clientWidth }; }); return { vis: !p.hidden && b.width > 0, pop: [b.x, b.y, b.right, b.bottom].map(Math.round), stage: [st.x, st.y, st.right, st.bottom].map(Math.round), items, scroll: p.scrollHeight - p.clientHeight }; });
      data.menu[`${name}-p${pass}`] = m; if (pass === 1) await page.screenshot({ path: path.join(CAP, `menu-mas-${name}.png`) });
      t.ok(m.vis && m.pop[0] >= m.stage[0] && m.pop[2] <= m.stage[2] && m.pop[1] >= m.stage[1] && m.pop[3] <= m.stage[3], `${W} el menú abre dentro del visor`, { pop: m.pop, stage: m.stage });
      t.ok(m.items.length >= 6 && m.items.every((i) => i.hit && i.inView && i.h >= 44 && i.w >= 44), `${W} todas las opciones (${m.items.map((i) => i.t).join(', ')}) reciben el toque y miden 44 px o más`, m.items);
      t.ok(m.scroll <= 1, `${W} el menú no necesita desplazamiento interno`, m.scroll);
      // interruptores
      const sw = async (sel) => page.evaluate((s) => document.querySelector(s).getAttribute('aria-checked'), sel);
      await page.locator('#hotspots-switch').tap(); await sleep(500); if (!(await page.locator('#more-pop').isVisible())) { await page.locator('#more-btn').tap(); await sleep(300); }
      const k1 = await sw('#hotspots-switch'); const n1 = await page.evaluate(() => window.__kz.hotspots().filter((x) => !x.hidden).length);
      await page.locator('#more-pop [data-view="auto_rotate"]').tap(); await sleep(400); if (!(await page.locator('#more-pop').isVisible())) { await page.locator('#more-btn').tap(); await sleep(300); }
      const r1 = await sw('#more-pop [data-view="auto_rotate"]'); const pa = await pose(page); await sleep(1500); const pb = await pose(page);
      await page.locator('#more-pop [data-view="auto_rotate"]').tap(); await sleep(400); if (!(await page.locator('#more-pop').isVisible())) { await page.locator('#more-btn').tap(); await sleep(300); }
      const r2 = await sw('#more-pop [data-view="auto_rotate"]');
      await page.locator('#hotspots-switch').tap(); await sleep(500); if (!(await page.locator('#more-pop').isVisible())) { await page.locator('#more-btn').tap(); await sleep(300); }
      const k2 = await sw('#hotspots-switch'); const n2 = await page.evaluate(() => window.__kz.hotspots().filter((x) => !x.hidden).length);
      t.ok(k1 === 'true' && n1 === 5 && k2 === 'false' && n2 === 0, `${W} el interruptor Key features prende y apaga los puntos`, { k1, n1, k2, n2 });
      t.ok(r1 === 'true' && dist(pa.slice(0, 3), pb.slice(0, 3)) > 0.05 && r2 === 'false', `${W} el interruptor Rotate automatically prende (la cámara gira) y apaga`, { r1, r2, pa, pb });
      // cerrar tocando afuera o el botón
      if (await page.locator('#more-pop').isVisible()) { await page.locator('#more-btn').tap(); await sleep(400); }
      t.ok(!(await page.locator('#more-pop').isVisible()), `${W} el menú cierra`, null);
      t.ok(log.pageerror.length === 0, `${W} sin errores de JavaScript`, log.pageerror.slice(0, 3));
    } catch (e) { t.ok(false, `${W} excepción`, String(e).slice(0, 300)); }
    await ctx.close();
  }
});

save(); t.save(); await browser.close();
