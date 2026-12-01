/**
 * "Tu marca": el lateral que mira la cámara tiene que verse del color de la muestra RAL.
 * En Estudio, Exterior y Ruta se entra al paso "Tu marca", se espera a que la imagen quede quieta
 * (y refinada) y se mide el color promedio de un parche del lateral de la caja en la captura real
 * de la página. Se compara contra el sRGB del RAL con ΔE (CIEDE2000 y CIE76). Objetivo: ΔE < 10.
 * Deja las capturas con el parche marcado en docs/capturas/marca/.
 */
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, launch, openApp, setUi, sleep, settle, Report } = require('./lib.cjs');

const DIR = path.join(ROOT, 'docs', 'capturas', 'marca');

function srgbToLab(r, g, b) {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const Y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
function de76(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
function de2000([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h = (a, b) => { const x = Math.atan2(b, a) / rad; return x < 0 ? x + 360 : x; };
  const h1p = h(a1p, b1), h2p = h(a2p, b2);
  const dLp = L2 - L1, dCp = C2p - C1p;
  let dhp = h2p - h1p; if (C1p * C2p === 0) dhp = 0; else if (dhp > 180) dhp -= 360; else if (dhp < -180) dhp += 360;
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  const Lm = (L1 + L2) / 2, Cmp = (C1p + C2p) / 2;
  let hm = h1p + h2p; if (C1p * C2p !== 0) { if (Math.abs(h1p - h2p) > 180) hm += h1p + h2p < 360 ? 360 : -360; hm /= 2; }
  const T = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad);
  const dTh = 30 * Math.exp(-(((hm - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cmp ** 7 / (Cmp ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2), Sc = 1 + 0.045 * Cmp, Sh = 1 + 0.015 * Cmp * T;
  const Rt = -Math.sin(2 * dTh * rad) * Rc;
  return Math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh));
}
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Promedio del parche (CSS px) en la captura PNG de la página, leída en el navegador. */
async function patchColor(page, png, cx, cy, half) {
  const url = 'data:image/png;base64,' + png.toString('base64');
  return page.evaluate(async ([u, x, y, hh, dpr]) => {
    const img = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(Math.round((x - hh) * dpr), Math.round((y - hh) * dpr), Math.round(2 * hh * dpr), Math.round(2 * hh * dpr)).data;
    let r = 0, gg = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4;
    return [r / n, gg / n, b / n];
  }, [url, cx, cy, half, await page.evaluate(() => devicePixelRatio)]);
}

async function run() {
  const report = new Report('color');
  fs.mkdirSync(DIR, { recursive: true });
  const browser = await launch();
  const { page, errors } = await openApp(browser, { url: '/?tipo=tolva', fast: false });
  await setUi(page, { hotspots: false });
  const ral = await page.evaluate(() => window.__store.getState().config.colores.caja);
  const colores = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'config', 'colores.json'), 'utf8')).colores;
  const hex = colores.find((c) => c.codigo === ral)?.hex;
  const target = hexRgb(hex || '#BB1E10');
  const labT = srgbToLab(...target);
  report.data.ral = { codigo: ral, hex: hex || '#BB1E10' };
  for (const env of ['estudio', 'exterior', 'ruta']) {
    await setUi(page, { env, tractor: env !== 'estudio', paso: 'tipo' });
    await page.waitForFunction((e) => !window.__store.getState().ui.cargandoEntorno && window.__store.getState().ui.env === e, env, { timeout: 120000 });
    await sleep(1500);
    await setUi(page, { paso: 'personalizacion' });
    // Cámara del paso, camión detenido (en la ruta) y refinado.
    await sleep(4000);
    if (env === 'ruta') await page.waitForFunction(() => window.__store.getState().ui.vehiculo === 'DETENIDO', null, { timeout: 60000 });
    await settle(page, 15000);
    const png = await page.screenshot();
    // Parche: centro del lateral de la caja, un poco por debajo del medio (fuera del logo y de los reflejos del borde superior).
    const p = await page.evaluate(() => window.__viewer.anchorPx('caja', [0.8, -0.25, 0.03]));
    const half = 14;
    const rgb = await patchColor(page, png, p.x, p.y, half);
    const lab = srgbToLab(...rgb);
    const d00 = de2000(labT, lab);
    const d76 = de76(labT, lab);
    const file = path.join(DIR, `marca-${env}.png`);
    fs.writeFileSync(file, png);
    // Marca del parche en una copia.
    await page.evaluate(([x, y, h]) => { const d = document.createElement('div'); d.id = '__parche'; d.style.cssText = `position:fixed;left:${x - h}px;top:${y - h}px;width:${2 * h}px;height:${2 * h}px;outline:2px solid #00e0ff;z-index:9999;pointer-events:none`; document.body.appendChild(d); }, [p.x, p.y, half]);
    await page.screenshot({ path: path.join(DIR, `marca-${env}-parche.png`) });
    await page.evaluate(() => document.getElementById('__parche')?.remove());
    report.data[env] = { rgb: rgb.map((v) => Math.round(v)), lab: lab.map((v) => +v.toFixed(1)), de2000: +d00.toFixed(2), de76: +d76.toFixed(2), visible: p.visible };
    report.ok(`Tu marca en ${env}: ΔE00 ${d00.toFixed(1)} (ΔE76 ${d76.toFixed(1)})`, d00 < 10 && p.visible, `parche rgb(${rgb.map((v) => Math.round(v)).join(', ')}) vs ${hex}`);
  }
  report.ok('sin errores de consola', errors.length === 0, errors.slice(0, 2).join(' | '));
  await browser.close();
  report.save();
  return report;
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.failed ? 1 : 0));
