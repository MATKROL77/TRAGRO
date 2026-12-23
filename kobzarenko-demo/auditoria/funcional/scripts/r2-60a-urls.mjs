// Robustez A: URLs inválidas. La página debe abrir, quedar en una configuración válida, con precio = oráculo, sin ejecutar nada inyectado.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, ORIGIN, V, CAP, RES, CFG, MODELS, price, normalize, valueAllowed, optionApplies, parseMoney, sleep, Tally } from './r2-lib.mjs';
import { read, badText } from './r2-verify.mjs';
const t = new Tally('60a-urls');
const big = 'A'.repeat(5000);
// [nombre, query cruda, selección esperada por el JSON (o null = solo coherencia)]
const cases = [
  ['modelo inexistente', 'model=TZP-99', {}],
  ['modelo en minúsculas', 'model=tzp-39', {}],
  ['modelo vacío', 'model=', {}],
  ['modelo con espacio final', 'model=TZP-22%20', null],
  ['TZP-22 + cinta remolachera (check del JSON: 32.000)', 'model=TZP-22&rear_unit=beet_clamp', { model: 'TZP-22' }],
  ['TZP-22 + cargador de remolacha', 'model=TZP-22&rear_unit=beet_reloader', { model: 'TZP-22' }],
  ['TZP-22 + esparcidor con discos (+cardanes)', 'model=TZP-22&rear_unit=manure_spreader_discs&shaft_set=1', { model: 'TZP-22' }],
  ['TZP-46 + cargador de remolacha', 'model=TZP-46&rear_unit=beet_reloader', { model: 'TZP-46' }],
  ['TZP-35 + cargador de remolacha', 'model=TZP-35&rear_unit=beet_reloader', { model: 'TZP-35' }],
  ['TZP-46 + discos Grazioli', 'model=TZP-46&rear_unit=manure_spreader_discs', { model: 'TZP-46' }],
  ['TZP-22 + 650/50', 'model=TZP-22&tyres=650_50_r22_5', { model: 'TZP-22' }],
  ['TZP-46 + 850/40', 'model=TZP-46&tyres=850_40_r26_5', { model: 'TZP-46' }],
  ['TZP-39 + 710/50', 'model=TZP-39&tyres=710_50_r26_5', {}],
  ['TZP-27-3 + 850/40', 'model=TZP-27-3&tyres=850_40_r26_5', { model: 'TZP-27-3' }],
  ['TZP-22 + suspensión hidráulica', 'model=TZP-22&suspension=hydraulic', { model: 'TZP-22' }],
  ['TZP-46 + eje direccional', 'model=TZP-46&steering_axle=1', { model: 'TZP-46' }],
  ['TZP-22 + todo lo que no admite', 'model=TZP-22&steering_axle=1&suspension=hydraulic&tyres=710_50_r26_5&rear_unit=beet_clamp&extensions=1', { model: 'TZP-22', extensions: true }],
  ['esparcidor con shaft_set=0 (la regla lo fuerza: 70.700)', 'rear_unit=manure_spreader&shaft_set=0', { rear_unit: 'manure_spreader', shaft_set: true }],
  ['sinfín sin shaft_set', 'rear_unit=reloading_auger', { rear_unit: 'reloading_auger', shaft_set: true }],
  ['equipo inexistente', 'rear_unit=crane', {}],
  ['booleano yes', 'extensions=yes', null],
  ['booleano TRUE', 'extensions=TRUE', null],
  ['booleano true', 'extensions=true', null],
  ['booleano 2', 'extensions=2', null],
  ['booleano -1', 'extensions=-1', null],
  ['booleano vacío', 'extensions=', { }],
  ['booleano 0', 'extensions=0&steering_axle=false', {}],
  ['<script> en cover', 'cover=%3Cscript%3Ealert(1)%3C%2Fscript%3E', {}],
  ['<img onerror> en model', 'model=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E', {}],
  ['"> <script> en rear_unit', 'rear_unit=%22%3E%3Cscript%3Ealert(1)%3C%2Fscript%3E', {}],
  ['javascript: en tyres', 'tyres=javascript:alert(1)', {}],
  ['5.000 caracteres en cover', `cover=${big}`, {}],
  ['5.000 caracteres en parámetro desconocido', `foo=${big}`, {}],
  ['5.000 caracteres en model', `model=${big}`, {}],
  ['model repetido', 'model=TZP-22&model=TZP-46', null],
  ['tyres repetido', 'tyres=650_50_r22_5&tyres=650_55_r26_5', null],
  ['extensions repetido 1 y 0', 'extensions=1&extensions=0', null],
  ['etiqueta en vez de id', 'tyres=560%2F60%20R22.5&cover=Awning', {}],
  ['byte nulo', 'cover=platform%00', null],
  ['model[]', 'model%5B%5D=TZP-22', {}],
  ['__proto__ y constructor', '__proto__=x&constructor=y&toString=z&model=TZP-27', { model: 'TZP-27' }],
  ['porcentaje mal formado', 'model=%E0%A4%A&cover=%', {}],
  ['unicode y emoji', 'model=TZP-39&cover=%F0%9F%9A%9C&rear_unit=%D0%BF%D1%80%D0%B8%D1%87%D1%96%D0%BF', {}],
  ['válida completa con mayúsculas en clave', 'MODEL=TZP-22&Extensions=1', {}],
  ['hash con script', 'model=TZP-27#%3Cscript%3Ealert(1)%3C/script%3E', { model: 'TZP-27' }],
  ['step fuera de rango', 'step=99&model=TZP-35', { model: 'TZP-35' }],
];
const browser = await launch();
const { ctx, page, log } = await newPage(browser);
let dialogs = 0; page.on('dialog', async (d) => { dialogs++; await d.dismiss().catch(() => {}); });
const outcome = [];
let i = 0;
for (const [name, q, expRaw] of cases) {
  i++;
  const W = `[URL ${i}: ${name}]`;
  const url = `${ORIGIN}/?v=${V}&${q}`;
  try {
    log.console.length = 0; log.pageerror.length = 0; log.bad.length = 0; dialogs = 0;
    await page.evaluate(() => { try { localStorage.removeItem('kobzarenko-tzp:last-config'); } catch {} }).catch(() => {});
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    t.ok(resp.status() === 200, `${W} responde 200`, resp.status());
    await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout: 150000 });
    await sleep(600);
    const d = await read(page);
    const P = price(d.sel);
    // coherencia interna: lo elegido es válido para el modelo y el precio es el del oráculo
    t.ok(JSON.stringify(P.selection) === JSON.stringify(d.sel), `${W} la selección resultante es válida para el modelo`, d.sel);
    t.ok(d.kzTotal === P.total && parseMoney(d.priceText) === P.total, `${W} precio = oráculo de la selección resultante`, { got: d.priceText, exp: P.total });
    const sum = d.lines.reduce((a, l) => a + (parseMoney(l.amt) || 0), 0);
    t.ok(sum === P.total, `${W} desglose suma el total`, { sum, total: P.total });
    if (expRaw) {
      const E = price(expRaw);
      t.ok(JSON.stringify(E.selection) === JSON.stringify(d.sel), `${W} queda en la configuración esperada`, { got: d.sel, exp: E.selection });
      t.ok(d.kzTotal === E.total, `${W} total esperado ${E.total}`, d.kzTotal);
    }
    t.ok(dialogs === 0, `${W} no ejecuta código inyectado (sin alert)`, dialogs);
    const inj = await page.evaluate(() => ({ scripts: [...document.querySelectorAll('script')].filter((s) => !s.src && /alert\(1\)/.test(s.textContent)).length, imgs: document.querySelectorAll('img[onerror], img[src="x"]').length, raw: /<script>alert|onerror=alert/.test(document.body.innerHTML) }));
    t.ok(inj.scripts === 0 && inj.imgs === 0 && !inj.raw, `${W} nada inyectado en el DOM`, inj);
    t.ok(badText(d.bodyText).length === 0, `${W} sin undefined/NaN/null/claves crudas`, badText(d.bodyText));
    t.ok(!d.bodyText.includes('AAAAAAAAAAAAAAAAAAAA'), `${W} no muestra el texto basura`, null);
    t.ok(d.overflowX <= 0, `${W} sin desborde horizontal`, d.overflowX);
    t.ok(Array.isArray(d.collisions) && d.collisions.length === 0, `${W} collisions() vacío`, d.collisions);
    t.ok(log.pageerror.length === 0, `${W} sin excepciones JS`, log.pageerror.slice(0, 3));
    const errs = log.console.filter((c) => c.type === 'error');
    t.ok(errs.length === 0, `${W} consola sin errores`, errs.slice(0, 3));
    t.ok(log.bad.length === 0, `${W} red sin 4xx/5xx`, log.bad.slice(0, 3));
    t.ok(d.href.length < 400, `${W} la URL queda limpia (sin arrastrar la basura)`, d.href.slice(0, 200));
    outcome.push({ name, q: q.slice(0, 120), sel: d.sel, total: d.kzTotal, toast: d.toast, live: d.live, href: d.href.slice(0, 200) });
  } catch (e) { t.ok(false, `${W} EXCEPCIÓN / no carga`, String(e).slice(0, 300)); outcome.push({ name, q: q.slice(0, 120), error: String(e).slice(0, 200) }); await page.screenshot({ path: path.join(CAP, `url-${i}-EXC.png`) }).catch(() => {}); }
  if (i % 10 === 0) t.save({ outcome });
}
// Rutas inexistentes y API con GET
for (const p of ['/no-existe', '/assets/no-existe.js', '/api/quote', '/api/', '/.env', '/admin', '/index.html', '/robots.txt', '/favicon.ico', '/sitemap.xml']) {
  const r = await ctx.request.get(ORIGIN + p, { maxRedirects: 0 }).catch((e) => ({ status: () => 'ERR ' + e.message.slice(0, 60), headers: () => ({}), text: async () => '' }));
  const body = (await r.text()).slice(0, 300);
  t.note(`GET ${p}`, { status: r.status(), ct: r.headers()['content-type'], robots: r.headers()['x-robots-tag'], body: body.replace(/\s+/g, ' ').slice(0, 160) });
  t.ok(typeof r.status() === 'number' && r.status() < 500, `GET ${p}: sin 5xx`, r.status());
  t.ok(!/at .*\(.*:\d+:\d+\)|stack|Exception|wrangler|D1_ERROR|SQLITE/i.test(body), `GET ${p}: sin trazas ni detalles internos`, body.slice(0, 200));
}
await browser.close();
t.save({ outcome });
