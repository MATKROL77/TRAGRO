// Robustez B: storage bloqueado / lleno / con basura; chunk JS con 404; prefers-reduced-motion; pérdida de contexto WebGL; offline; red lenta.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, ORIGIN, urlFor, CAP, RES, CFG, price, parseMoney, sleep, Tally } from './r2-lib.mjs';
import { settle, read, check, badText } from './r2-verify.mjs';
const part = process.argv[2] || 'all';
const t = new Tally('60b-robustez' + (part === 'all' ? '' : '-' + part));
const browser = await launch();
const usable = async (page, W, { scene = true } = {}) => {
  // el configurador sigue sirviendo: elegir modelo y opción con clics reales, precio = oráculo
  try {
    await page.click('.step-btn[data-step=model]'); await sleep(300);
    await page.click('label[for=opt-model-TZP-27]'); await sleep(scene ? 1500 : 600);
    await page.click('.step-btn[data-step=rear_unit]'); await sleep(300);
    await page.click('label[for=opt-rear_unit-manure_spreader]'); await sleep(scene ? 1500 : 600);
    const P = price({ model: 'TZP-27', rear_unit: 'manure_spreader' });
    const d = await page.evaluate(() => ({ price: document.querySelector('#price-total').textContent.trim(), bar: document.querySelector('#bar-total').textContent.trim(), lines: [...document.querySelectorAll('#price-lines .amt')].map((e) => e.textContent.trim()), toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), kz: window.__kz ? window.__kz.total : 'sin __kz', text: document.body.innerText }));
    t.ok(parseMoney(d.price) === P.total, `${W}: se puede configurar y el precio es correcto (${P.total})`, d.price);
    t.ok(d.lines.reduce((a, x) => a + parseMoney(x), 0) === P.total, `${W}: el desglose suma`, d.lines);
    t.ok(badText(d.text).length === 0, `${W}: sin textos rotos`, badText(d.text));
    return d;
  } catch (e) { t.ok(false, `${W}: el configurador no responde`, String(e).slice(0, 300)); return null; }
};
const logOk = (log, W, { allowNet = false } = {}) => {
  const errs = log.console.filter((c) => c.type === 'error' && !(allowNet && /Failed to load resource|net::ERR|404|WebGL|context/i.test(c.text)));
  t.ok(log.pageerror.length === 0, `${W}: sin excepciones JS sin atrapar`, log.pageerror.slice(0, 4));
  t.ok(errs.length === 0, `${W}: consola sin errores`, errs.slice(0, 4));
};

// ---------- 1. localStorage bloqueado (lanza SecurityError al tocarlo)
if (part === 'all' || part === 'storage') {
  for (const [name, init] of [
    ['storage bloqueado (getter lanza SecurityError)', () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); }, configurable: true }); Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); }, configurable: true }); }],
    ['storage bloqueado (métodos lanzan)', () => { for (const m of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) Storage.prototype[m] = function () { throw new DOMException('denied', 'SecurityError'); }; }],
    ['storage lleno (setItem lanza QuotaExceededError)', () => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; }],
    ['storage ausente (localStorage = undefined)', () => { Object.defineProperty(window, 'localStorage', { value: undefined, configurable: true }); }],
  ]) {
    const W = `[${name}]`;
    const { ctx, page, log } = await newPage(browser, {}, { quality: null, seenHelp: false });
    let alerts = 0; page.on('dialog', async (d) => { alerts++; await d.dismiss(); });
    await ctx.addInitScript(init);
    try {
      await open(page, BASE, { timeout: 180000 });
      t.ok(true, `${W}: la página carga y el 3D queda listo`);
      const d0 = await read(page).catch((e) => ({ err: String(e) }));
      t.ok(d0.kzTotal === 55500, `${W}: arranca en la configuración de serie (55.500)`, d0.kzTotal ?? d0.err);
      await usable(page, W);
      // guardar para comparar: debe avisar si no puede guardar
      await page.click('#save-compare-btn'); await sleep(900);
      const sv = await page.evaluate(() => ({ toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), n: typeof window.__kz.compareCount === 'function' ? window.__kz.compareCount() : window.__kz.compareCount, fab: document.querySelector('#compare-fab').textContent.trim(), dlg: [...document.querySelectorAll('dialog')].filter((d) => d.open).map((d) => d.id) }));
      t.ok(!!sv.toast || sv.dlg.length > 0, `${W}: «Save to compare» da alguna respuesta`, sv);
      t.note(`${W}: Save to compare`, sv);
      for (const _ of [0, 1]) { await page.keyboard.press('Escape'); await sleep(200); }
      // recargar: ¿dice haber guardado algo que no persiste?
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout: 180000 });
      const after = await page.evaluate(() => ({ n: typeof window.__kz.compareCount === 'function' ? window.__kz.compareCount() : window.__kz.compareCount, fab: document.querySelector('#compare-fab').textContent.trim() }));
      if (/saved as/i.test(sv.toast || '')) t.ok(after.n >= 1, `${W}: dijo «Saved as Configuration A» → tras recargar sigue guardada (si no, el aviso fue falso)`, { sv, after });
      // calidad gráfica
      await page.click('#more-btn'); await sleep(300); await page.click('#more-pop [data-quality=low]'); await sleep(2500);
      await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 150000 });
      t.ok((await page.evaluate(() => window.__kz.debug().tier[0])) === 'low', `${W}: cambiar la calidad funciona en la sesión`);
      await page.keyboard.press('Escape');
      t.ok(alerts === 0, `${W}: sin diálogos del navegador`, alerts);
      logOk(log, W);
      await page.screenshot({ path: path.join(CAP, `rob-${name.split(' (')[0].replace(/\W+/g, '_')}-${name.includes('getter') ? 'a' : name.includes('métodos') ? 'b' : 'c'}.png`) });
    } catch (e) { t.ok(false, `${W}: la página NO carga`, String(e).slice(0, 300)); await page.screenshot({ path: path.join(CAP, `rob-storage-EXC-${Date.now()}.png`) }).catch(() => {}); t.note(`${W}: errores`, { pe: log.pageerror.slice(0, 3), c: log.console.slice(0, 3) }); }
    await ctx.close();
    t.save();
  }

  // ---------- 2. basura en las claves
  const junk = [
    ['null', 'null'], ['llave rota', '{'], ['lista vacía', '[]'], ['número', '42'], ['texto', 'hola'], ['vacío', ''], ['objeto vacío', '{}'],
    ['versión futura', '{"v":99,"query":"?model=TZP-22","step":2}'], ['query con script', '{"v":1,"query":"?model=<script>alert(1)</script>&cover=<img src=x onerror=alert(1)>","step":1}'],
    ['paso fuera de rango', '{"v":1,"query":"?model=TZP-46","step":99}'], ['paso negativo', '{"v":1,"query":"?model=TZP-46","step":-3}'], ['paso no numérico', '{"v":1,"query":"?model=TZP-46","step":"<b>x</b>"}'],
    ['query no texto', '{"v":1,"query":{"model":"TZP-22"},"step":1}'], ['opción inválida para el modelo', '{"v":1,"query":"?model=TZP-22&rear_unit=beet_reloader&tyres=710_50_r26_5&suspension=hydraulic","step":3}'],
    ['200 KB de basura', 'Z'.repeat(200000)], ['proto', '{"__proto__":{"polluted":true},"v":1,"query":"?model=TZP-27","step":0}'],
  ];
  const cmpJunk = [
    ['null', 'null'], ['llave rota', '{"A":'], ['lista', '[1,2,3]'], ['texto', 'x'], ['A null', '{"A":null,"B":null}'], ['A sin campos', '{"A":{}}'], ['A con tipos mal', '{"A":{"slot":5,"name":7,"query":9,"savedAt":"x","thumb":3}}'],
    ['nombre y miniatura con HTML', '{"A":{"slot":"A","name":"<img src=x onerror=alert(1)>","query":"?model=TZP-22","savedAt":1,"thumb":"javascript:alert(1)"},"B":{"slot":"B","name":"<script>alert(1)</script>","query":"?model=<svg onload=alert(1)>","savedAt":2,"thumb":"\\" onerror=\\"alert(1)"}}'],
    ['config inválida para el modelo', '{"A":{"slot":"A","name":"A","query":"?model=TZP-22&rear_unit=beet_reloader&tyres=710_50_r26_5","savedAt":1,"thumb":""}}'],
    ['ranura C', '{"C":{"slot":"C","name":"C","query":"?model=TZP-46","savedAt":1},"A":{"slot":"Z","name":"Z","query":"","savedAt":1}}'],
    ['300 KB', '{"A":{"slot":"A","name":"' + 'N'.repeat(300000) + '","query":"","savedAt":1,"thumb":""}}'],
  ];
  const { ctx, page, log } = await newPage(browser);
  let alerts = 0; page.on('dialog', async (d) => { alerts++; await d.dismiss(); });
  await open(page, BASE);
  for (const [key, list] of [['kobzarenko-tzp:last-config', junk], ['kobzarenko-tzp:compare:v1', cmpJunk], ['kobzarenko-tzp-quality', [['inventada', 'ultra'], ['vacía', ''], ['HTML', '<b>high</b>'], ['json', '{"q":"high"}'], ['mayúsculas', 'HIGH']]], ['kobzarenko-tzp-help-seen', [['basura', '{{'], ['cero', '0'], ['false', 'false']]]]) {
    for (const [name, val] of list) {
      const W = `[${key.replace('kobzarenko-tzp', '').replace(/^[:-]/, '')} = ${name}]`;
      try {
        log.pageerror.length = 0; log.console.length = 0; log.bad.length = 0; log.failed.length = 0;
        await page.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem('kobzarenko-tzp-quality', 'low'); localStorage.setItem('kobzarenko-tzp-help-seen', '1'); localStorage.setItem(k, v); }, [key, val]);
        await page.goto(BASE, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout: 150000 });
        await sleep(500);
        const d = await read(page);
        const P = price(d.sel);
        t.ok(true, `${W}: carga y el 3D queda listo`);
        t.ok(JSON.stringify(P.selection) === JSON.stringify(d.sel) && d.kzTotal === P.total && parseMoney(d.priceText) === P.total, `${W}: configuración válida y precio = oráculo`, { sel: d.sel, total: d.kzTotal });
        t.ok(d.state.step >= 0 && d.state.step <= 4 && !!d.current, `${W}: paso dentro de rango`, d.state);
        t.ok(alerts === 0, `${W}: nada se ejecuta`, alerts);
        t.ok(badText(d.bodyText).length === 0 && d.overflowX <= 0, `${W}: sin textos rotos ni desborde`, { bad: badText(d.bodyText), o: d.overflowX });
        if (key.includes('compare')) {
          await page.click('#compare-fab'); await sleep(900);
          const c = await page.evaluate(() => { const dl = document.querySelector('#compare'); return { open: dl.open, text: dl.innerText.slice(0, 600), imgs: dl.querySelectorAll('img[src="x"],img[onerror],svg[onload]').length, badSrc: [...dl.querySelectorAll('img')].filter((i) => !/^data:image\//.test(i.getAttribute('src') || '')).map((i) => (i.getAttribute('src') || '').slice(0, 40)), cols: [...dl.querySelectorAll('thead th[data-col]')].map((th) => th.dataset.col + ':' + (th.querySelector('.cmpx-total')?.textContent || '')), over: document.documentElement.scrollWidth - innerWidth, n: typeof window.__kz.compareCount === 'function' ? window.__kz.compareCount() : window.__kz.compareCount }; });
          t.ok(c.open, `${W}: el comparador abre`, c);
          t.ok(c.imgs === 0 && alerts === 0, `${W}: el comparador no inserta HTML guardado`, c);
          t.ok(c.badSrc.length === 0, `${W}: las miniaturas solo usan imágenes data:image`, c.badSrc);
          t.ok(badText(c.text.replace(/N{50,}/, '')).length === 0 && c.over <= 0, `${W}: comparador sin textos rotos ni desborde`, { bad: badText(c.text.replace(/N{50,}/, '')), over: c.over });
          t.note(`${W}: columnas`, c.cols);
          if (name === 'config inválida para el modelo') { const tot = c.cols.find((x) => x.startsWith('A:')); t.ok(tot && parseMoney(tot) === 32000, `${W}: A se muestra normalizada (TZP-22 de serie, 32.000)`, c.cols); }
          if (name.includes('HTML')) await page.screenshot({ path: path.join(CAP, 'rob-compare-basura-html.png') });
          await page.keyboard.press('Escape'); await sleep(300);
        }
        if (key.includes('quality')) t.note(`${W}: nivel usado`, await page.evaluate(() => window.__kz.debug().tier));
        if (key.includes('last-config')) t.note(`${W}: abre en`, { sel: d.sel.model, step: d.state.step, query: d.query, toast: d.toast });
        logOk(log, W);
      } catch (e) { t.ok(false, `${W}: NO carga`, String(e).slice(0, 300)); await page.screenshot({ path: path.join(CAP, `rob-junk-EXC-${Date.now()}.png`) }).catch(() => {}); }
    }
    t.save();
  }
  // last-config legítimo: ¿restaura?
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('kobzarenko-tzp-quality', 'low'); localStorage.setItem('kobzarenko-tzp:last-config', JSON.stringify({ v: 1, query: '?model=TZP-46&rear_unit=beet_clamp&extensions=1', step: 2 })); });
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout: 150000 }); await sleep(500);
  let r = await page.evaluate(() => ({ sel: window.__kz.selection.model, total: window.__kz.total, step: window.__kz.state().step, toast: document.querySelector('#toast').hidden ? null : document.querySelector('#toast').textContent.trim(), href: location.href }));
  t.ok(r.sel === 'TZP-46' && r.total === 66000 + 16000 + 2500, 'última configuración guardada: se restaura al volver sin parámetros', r);
  t.note('restauración de la última configuración: paso y aviso', r);
  // un link explícito gana sobre la última configuración
  await page.goto(urlFor({ model: 'TZP-22' }), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout: 150000 }); await sleep(400);
  r = await page.evaluate(() => ({ sel: { ...window.__kz.selection }, total: window.__kz.total }));
  t.ok(r.sel.model === 'TZP-22' && r.total === 32000 && r.sel.rear_unit === 'tailgate' && !r.sel.extensions, 'un link compartido manda sobre la última configuración guardada (no mezcla opciones)', r);
  await ctx.close();
  t.save();
}

// ---------- 3. chunk JS con 404
if (part === 'all' || part === 'chunk') {
  for (const [name, pattern] of [['scene-entry', /\/assets\/scene-entry-[^/]+\.js/], ['three', /\/assets\/three-(?!addons)[^/]+\.js/], ['three-addons', /\/assets\/three-addons-[^/]+\.js/], ['todas las texturas e imágenes del 3D', /\.(hdr|exr|jpg|jpeg|png|webp|ktx2|glb|bin)(\?|$)/]]) {
    const W = `[404 en ${name}]`;
    const { ctx, page, log } = await newPage(browser);
    let blocked = 0;
    await page.route('**/*', (route) => { if (pattern.test(route.request().url())) { blocked++; return route.fulfill({ status: 404, contentType: 'text/plain', body: 'Not found' }); } return route.continue(); });
    try {
      await page.goto(BASE, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!document.querySelector('#price-total')?.textContent.trim(), null, { timeout: 60000 });
      const t0 = Date.now();
      await page.waitForFunction(() => ['ready', 'error', 'failed', 'unavailable'].includes(document.documentElement.dataset.scene) || !document.querySelector('.gpu-panel')?.hidden, null, { timeout: 60000 }).catch(() => {});
      await sleep(2500);
      const s = await page.evaluate(() => { const gp = document.querySelector('.gpu-panel'); const ph = document.querySelector('#placeholder'); const vis = (e) => e && !e.hidden && e.getBoundingClientRect().height > 0 && !e.classList.contains('is-hidden'); return { scene: document.documentElement.dataset.scene, panel: vis(gp) ? gp.innerText.trim() : null, placeholder: vis(ph) ? ph.innerText.trim() : null, poster: !document.querySelector('.gpu-poster')?.hidden, kz: !!window.__kz, price: document.querySelector('#price-total').textContent.trim(), toolsDisabled: [...document.querySelectorAll('#view-tools button')].filter((b) => b.disabled || b.getAttribute('aria-disabled') === 'true').length, tools: document.querySelectorAll('#view-tools button').length, viewerText: document.querySelector('#viewer').innerText.slice(0, 400) }; });
      t.note(`${W}: estado (bloqueados ${blocked})`, s);
      if (blocked === 0) { t.note(`${W}: no hubo pedidos que coincidan — caso no aplicable`); await ctx.close(); continue; }
      await page.screenshot({ path: path.join(CAP, `rob-404-${name.split(' ')[0]}.png`) });
      if (s.scene === 'ready') { t.ok(true, `${W}: el 3D igual queda listo (recurso no esencial)`); }
      else {
        t.ok(!!s.panel || (!!s.placeholder && !/loading/i.test(s.placeholder)), `${W}: el visor explica que el 3D no pudo cargar (no queda cargando para siempre)`, s);
        t.ok(!s.placeholder || !/loading/i.test(s.placeholder), `${W}: no sigue diciendo «Loading 3D view…»`, s.placeholder);
        t.ok(!s.panel || /reload|try again|retry|refresh/i.test(s.panel), `${W}: el mensaje ofrece reintentar`, s.panel);
      }
      await usable(page, W, { scene: false });
      // pedido sigue disponible
      await page.click('#quote-button'); await sleep(600);
      t.ok(await page.evaluate(() => !!document.querySelector('dialog.quote')?.open), `${W}: se puede abrir el pedido sin 3D`);
      await page.keyboard.press('Escape');
      logOk(log, W, { allowNet: true });
    } catch (e) { t.ok(false, `${W}: la página queda inutilizable`, String(e).slice(0, 300)); await page.screenshot({ path: path.join(CAP, `rob-404-${name.split(' ')[0]}-EXC.png`) }).catch(() => {}); }
    await ctx.close();
    t.save();
  }
  // script principal con 404
  {
    const W = '[404 en el script principal]';
    const { ctx, page, log } = await newPage(browser);
    const html = await (await ctx.request.get(BASE)).text();
    const main = (html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/) || [])[1];
    const css = (html.match(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/) || [])[1];
    t.note(`${W}: recursos`, { main, css, noscript: /<noscript/i.test(html) });
    if (main) {
      await page.route('**' + main, (route) => route.fulfill({ status: 404, body: 'Not found' }));
      await page.goto(BASE, { waitUntil: 'load' }); await sleep(3000);
      const s = await page.evaluate(() => ({ text: document.body.innerText.trim().slice(0, 300), price: document.querySelector('#price-total')?.textContent, hasMsg: /reload|try again|javascript|could not|error/i.test(document.body.innerText) }));
      t.ok(s.hasMsg, `${W}: la página muestra algún mensaje de error o de recarga (no queda en blanco o cargando)`, s);
      await page.screenshot({ path: path.join(CAP, 'rob-404-main.png') });
    }
    // sin JavaScript
    const c2 = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1366, height: 800 } });
    const p2 = await c2.newPage();
    await p2.goto(BASE, { waitUntil: 'load' }); await sleep(800);
    const ns = await p2.evaluate(() => ({ text: document.body.innerText.trim().slice(0, 300) })).catch(() => ({ text: '(no se pudo leer)' }));
    const nsText = await p2.locator('body').innerText().catch(() => '');
    t.ok(/javascript/i.test(nsText), '[sin JavaScript]: avisa que hace falta JavaScript', nsText.slice(0, 200));
    await p2.screenshot({ path: path.join(CAP, 'rob-sin-js.png') });
    await c2.close(); await ctx.close();
    t.save();
  }
}

// ---------- 4. prefers-reduced-motion
if (part === 'all' || part === 'motion') {
  const W = '[prefers-reduced-motion]';
  const { ctx, page, log } = await newPage(browser, { reducedMotion: 'reduce' });
  try {
    await open(page, BASE);
    const p0 = await page.evaluate(() => window.__kz.pose()); await sleep(2500); const p1 = await page.evaluate(() => window.__kz.pose());
    t.ok(Math.hypot(p0[0] - p1[0], p0[1] - p1[1], p0[2] - p1[2]) < 0.02, `${W}: la escena no se mueve sola`, { p0, p1 });
    const anim = await page.evaluate(() => { const out = []; for (const e of document.querySelectorAll('*')) { const s = getComputedStyle(e); const d = Math.max(...s.transitionDuration.split(',').map(parseFloat)); const a = Math.max(...s.animationDuration.split(',').map(parseFloat)); const inf = s.animationIterationCount.includes('infinite') && s.animationName !== 'none' && e.getBoundingClientRect().width > 0; if (d > 0.2 || (a > 0.2 && s.animationName !== 'none') ) out.push({ el: (e.id ? '#' + e.id : e.className.toString().split(' ')[0] || e.tagName), tr: d, an: a, name: s.animationName, inf }); } return out.slice(0, 15); });
    t.ok(anim.filter((a) => a.inf).length === 0, `${W}: sin animaciones CSS infinitas visibles`, anim.filter((a) => a.inf));
    t.note(`${W}: transiciones/animaciones CSS de más de 0,2 s que siguen activas`, anim);
    // cámara: salto en vez de travelling
    await page.click('#cam-btn'); await sleep(200); await page.click('#cam-pop [data-camera=rear]'); await sleep(350);
    const pa = await page.evaluate(() => window.__kz.pose()); await sleep(2500); const pb = await page.evaluate(() => window.__kz.pose());
    t.ok(Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]) < 0.3, `${W}: el cambio de cámara es inmediato (sin travelling largo)`, { pa, pb });
    // giro automático
    await page.click('#more-btn'); await sleep(300);
    const sw = await page.evaluate(() => { const b = document.querySelector('#more-pop [data-view=auto_rotate]'); return b ? { existe: true, visible: b.getBoundingClientRect().width > 0, checked: b.getAttribute('aria-checked'), dis: b.disabled || b.getAttribute('aria-disabled') } : { existe: false, items: [...document.querySelectorAll('#more-pop button')].map((x) => x.textContent.trim()) }; });
    t.ok(!sw.existe || !sw.visible || sw.checked === 'false' || sw.dis, `${W}: el giro automático no está encendido (apagado, deshabilitado o no ofrecido)`, sw);
    t.note(`${W}: interruptor de giro automático`, sw);
    await page.keyboard.press('Escape');
    // secuencia
    await page.click('#action-btn'); await sleep(3000);
    const a = await page.evaluate(() => ({ state: window.__kz.action.state, phase: window.__kz.action.phase, time: window.__kz.action.time, hud: document.querySelector('#action-hud').hidden ? null : document.querySelector('#action-hud').innerText.trim(), live: document.querySelector('#action-live').textContent.trim(), col: window.__kz.collisions() }));
    t.note(`${W}: «See it in action» a los 3 s`, a);
    t.ok(a.col.length === 0, `${W}: secuencia sin piezas cruzadas`, a.col);
    t.ok(a.state === 'playing' || /reduced|motion|still|steps/i.test((a.hud || '') + a.live) || a.state === 'idle', `${W}: la secuencia responde (corre, o explica que se muestra sin movimiento)`, a);
    await page.screenshot({ path: path.join(CAP, 'rob-reduced-motion-action.png') });
    if (a.state === 'playing') { await page.click('#action-btn'); await sleep(800); }
    await usable(page, W);
    logOk(log, W);
  } catch (e) { t.ok(false, `${W}: EXCEPCIÓN`, String(e).slice(0, 300)); }
  await ctx.close(); t.save();
}

// ---------- 5. pérdida de contexto WebGL
if (part === 'all' || part === 'gl') {
  const W = '[pérdida de contexto WebGL]';
  const { ctx, page, log } = await newPage(browser);
  try {
    await open(page, urlFor({ model: 'TZP-46', rear_unit: 'beet_clamp' }));
    await page.addInitScript(() => {});
    const lost = await page.evaluate(() => { const c = document.querySelector('#stage canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl'); if (!gl) return 'sin contexto'; const ext = gl.getExtension('WEBGL_lose_context'); if (!ext) return 'sin extensión'; window.__lose = ext; ext.loseContext(); return 'ok'; });
    if (lost !== 'ok') t.note(`NO SE PUDO PROBAR ${W}: ${lost}`);
    else {
      await sleep(2500);
      let s = await page.evaluate(() => { const gp = document.querySelector('.gpu-panel'); return { scene: document.documentElement.dataset.scene, panel: gp && !gp.hidden ? gp.innerText.trim() : null, poster: !document.querySelector('.gpu-poster').hidden, gpu: window.__kz.debug().gpu, price: document.querySelector('#price-total').textContent.trim() }; });
      t.note(`${W}: 2,5 s después de perder el contexto`, s);
      t.ok(!!s.panel || s.poster || s.scene === 'ready', `${W}: el visor avisa o se recupera (no queda negro sin explicación)`, s);
      await page.screenshot({ path: path.join(CAP, 'rob-context-lost.png') });
      // el configurador sigue andando mientras tanto
      await usable(page, W, { scene: false });
      await page.evaluate(() => { try { window.__lose.restoreContext(); } catch {} });
      await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && window.__kz.debug().gpu.some((x) => x === 'contextLost:false'), null, { timeout: 60000 }).catch(() => {});
      await sleep(3000);
      s = await page.evaluate(() => { const gp = document.querySelector('.gpu-panel'); return { scene: document.documentElement.dataset.scene, panel: gp && !gp.hidden ? gp.innerText.trim() : null, poster: !document.querySelector('.gpu-poster').hidden, gpu: window.__kz.debug().gpu, state: window.__kz.debug().state, col: window.__kz.collisions(), sel: window.__kz.selection.model + '/' + window.__kz.selection.rear_unit }; });
      t.ok(s.scene === 'ready' && !s.panel && !s.poster, `${W}: al volver el contexto el 3D se recupera solo`, s);
      t.ok(s.state.includes('model:TZP-27') && s.state.includes('rear:manure_spreader'), `${W}: el 3D recuperado muestra la configuración actual (la cambiada mientras estaba caído)`, s.state);
      t.ok(s.col.length === 0, `${W}: collisions() vacío tras recuperar`, s.col);
      // imagen no negra
      const b = await page.locator('#stage canvas').screenshot();
      const stats = await page.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = 120; c.height = 90; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 120, 90); const d = x.getImageData(0, 0, 120, 90).data; const set = new Set(); for (let i = 0; i < d.length; i += 4) set.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return set.size; }, b.toString('base64'));
      t.ok(stats > 30, `${W}: la imagen recuperada no está negra ni vacía`, stats);
      await page.screenshot({ path: path.join(CAP, 'rob-context-restored.png') });
      // segunda pérdida seguida
      await page.evaluate(() => { const c = document.querySelector('#stage canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl'); const e = gl && gl.getExtension('WEBGL_lose_context'); if (e) { e.loseContext(); setTimeout(() => e.restoreContext(), 600); } }); await sleep(6000);
      s = await page.evaluate(() => ({ scene: document.documentElement.dataset.scene, gpu: window.__kz.debug().gpu, panel: !document.querySelector('.gpu-panel').hidden }));
      t.ok(s.scene === 'ready' && !s.panel, `${W}: segunda pérdida y recuperación seguidas`, s);
    }
    logOk(log, W, { allowNet: true });
  } catch (e) { t.ok(false, `${W}: EXCEPCIÓN`, String(e).slice(0, 300)); }
  await ctx.close(); t.save();
}

// ---------- 6. offline
if (part === 'all' || part === 'net') {
  {
    const W = '[offline]';
    const { ctx, page, log } = await newPage(browser);
    try {
      await open(page, BASE);
      const sw = await page.evaluate(async () => ('serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : -1));
      t.note(`${W}: service workers registrados`, sw);
      // se corta la red durante la sesión
      await ctx.setOffline(true);
      await usable(page, `${W} sin red a mitad de sesión`);
      await page.click('#cam-btn'); await sleep(200); await page.click('#cam-pop [data-camera=side]'); await sleep(1500);
      t.ok((await page.evaluate(() => window.__kz.collisions())).length === 0 && (await page.evaluate(() => document.documentElement.dataset.scene)) === 'ready', `${W} sin red a mitad de sesión: el 3D sigue respondiendo`);
      // pedido sin red (real, sin interceptar: no sale nada porque no hay red)
      await page.click('#quote-button'); await sleep(500);
      await page.fill('#q-name', 'Audit Test'); await page.fill('#q-company', 'AUDIT TEST'); await page.fill('#q-email', 'audit@example.com'); await page.fill('#q-country', 'Argentina'); await page.check('#q-consent');
      await page.click('dialog.quote button[type=submit]'); await sleep(2500);
      const q = await page.evaluate(() => ({ status: document.querySelector('dialog.quote .quote-status').textContent.trim(), name: document.querySelector('#q-name').value, online: navigator.onLine }));
      t.ok(!!q.status && !/thank you/i.test(q.status) && /connection|offline|network|try again|could not/i.test(q.status), `${W}: pedir sin conexión avisa el problema`, q);
      t.ok(q.name === 'Audit Test', `${W}: pedir sin conexión no borra los datos`, q);
      await page.screenshot({ path: path.join(CAP, 'rob-offline-pedido.png') });
      await page.keyboard.press('Escape');
      // segunda visita sin red
      let navErr = null;
      await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch((e) => { navErr = String(e).slice(0, 120); });
      const second = await page.evaluate(() => ({ title: document.title, hasApp: !!document.querySelector('#price-total'), text: document.body ? document.body.innerText.slice(0, 120) : '' })).catch(() => ({ hasApp: false }));
      t.ok(second.hasApp, `${W}: segunda visita sin conexión abre la demo (desde caché)`, { navErr, second });
      t.note(`${W}: segunda visita sin conexión`, { navErr, second });
      await ctx.setOffline(false);
      // vuelve la red: recargar funciona
      await page.goto(BASE, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 150000 });
      t.ok(true, `${W}: al volver la conexión la página carga normal`);
    } catch (e) { t.ok(false, `${W}: EXCEPCIÓN`, String(e).slice(0, 300)); }
    await ctx.close(); t.save();
  }
  // ---------- 7. red lenta
  {
    const W = '[red lenta: 400 kbit/s, 400 ms]';
    const { ctx, page, log } = await newPage(browser, {}, { quality: null, seenHelp: false });
    try {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 400 * 1024 / 8, uploadThroughput: 200 * 1024 / 8 });
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      const t0 = Date.now();
      await page.goto(BASE, { waitUntil: 'commit' });
      await page.waitForFunction(() => !!document.querySelector('#price-total')?.textContent.trim(), null, { timeout: 120000 });
      const tUi = Date.now() - t0;
      const early = await page.evaluate(() => { const ph = document.querySelector('#placeholder'); const lb = document.querySelector('#load-bar'); return { scene: document.documentElement.dataset.scene, placeholder: ph && !ph.classList.contains('is-hidden') ? ph.innerText.trim() : null, now: lb?.getAttribute('aria-valuenow'), price: document.querySelector('#price-total').textContent.trim() }; });
      await page.screenshot({ path: path.join(CAP, 'rob-red-lenta-cargando.png') });
      t.ok(early.scene === 'ready' || !!early.placeholder, `${W}: mientras baja el 3D se ve un cartel de carga`, early);
      // se puede configurar antes de que el 3D esté listo
      let interacted = false;
      if (early.scene !== 'ready') {
        await page.click('label[for=opt-model-TZP-46]').catch(() => {}); await sleep(600);
        const p = await page.evaluate(() => document.querySelector('#price-total').textContent.trim());
        interacted = parseMoney(p) === 66000;
        t.ok(interacted, `${W}: se puede elegir modelo y ver el precio antes de que el 3D termine de cargar`, p);
      }
      const prog = [];
      const t1 = Date.now();
      while (Date.now() - t1 < 240000) { const s = await page.evaluate(() => ({ scene: document.documentElement.dataset.scene, now: document.querySelector('#load-bar')?.getAttribute('aria-valuenow') })); prog.push(Number(s.now)); if (s.scene === 'ready') break; await sleep(1000); }
      const tReady = Date.now() - t0;
      const fin = await page.evaluate(() => ({ scene: document.documentElement.dataset.scene, model: window.__kz?.selection.model, state: window.__kz?.debug().state, col: window.__kz?.collisions() }));
      t.ok(fin.scene === 'ready', `${W}: el 3D termina de cargar (UI a los ${(tUi / 1000).toFixed(1)} s, 3D a los ${(tReady / 1000).toFixed(1)} s)`, fin);
      t.ok(new Set(prog.filter((x) => !Number.isNaN(x))).size >= 3, `${W}: la barra de carga avanza (no queda fija)`, [...new Set(prog)].slice(0, 20));
      if (interacted) t.ok(fin.model === 'TZP-46' && fin.state.includes('model:TZP-46'), `${W}: el 3D aparece ya con el modelo elegido durante la carga`, fin);
      t.ok(Array.isArray(fin.col) && fin.col.length === 0, `${W}: collisions() vacío`, fin.col);
      t.note(`${W}: tiempos`, { uiMs: tUi, readyMs: tReady, progreso: [...new Set(prog)] });
      const weight = await page.evaluate(() => performance.getEntriesByType('resource').reduce((a, r) => a + (r.transferSize || 0), 0) + (performance.getEntriesByType('navigation')[0]?.transferSize || 0));
      t.note(`${W}: peso total transferido (bytes)`, weight);
      logOk(log, W);
    } catch (e) { t.ok(false, `${W}: EXCEPCIÓN`, String(e).slice(0, 300)); await page.screenshot({ path: path.join(CAP, 'rob-red-lenta-EXC.png') }).catch(() => {}); }
    await ctx.close(); t.save();
  }
}
await browser.close();
t.save();
