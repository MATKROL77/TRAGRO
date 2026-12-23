// Visor, comprobaciones por imagen que __kz.debug() no permite: tractor oculto (¿queda algo del tractor o el cardán flotando?), 2 pasadas.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, urlFor, CAP, RES, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('55-visor-extra');
const browser = await launch();
for (const pass of [1, 2]) {
  const W = `[pasada ${pass}]`;
  const { ctx, page, log } = await newPage(browser);
  try {
    await open(page, urlFor({ model: 'TZP-27', rear_unit: 'reloading_auger' }));
    const shot = async (name) => { const p = path.join(CAP, name); await page.locator('#stage canvas').screenshot({ path: p }); return fs.readFileSync(p).toString('base64'); };
    const diffRegion = (a, b) => page.evaluate(async ([A, B]) => { const load = async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return { d: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }; }; const a = await load(A), b = await load(B); let n = 0; const bb = [1e9, 1e9, -1, -1]; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = (y * a.w + x) * 4; if (Math.abs(a.d[i] - b.d[i]) + Math.abs(a.d[i + 1] - b.d[i + 1]) + Math.abs(a.d[i + 2] - b.d[i + 2]) > 45) { n++; bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y); } } return { n, pct: n / (a.w * a.h), bb, w: a.w, h: a.h }; }, [a, b]);
    // cámara de enganche, con tractor
    await page.click('#cam-btn'); await sleep(300); await page.click('#cam-pop [data-camera=hitch]'); await sleep(3000);
    const withT = await shot(`visor-enganche-con-tractor-${pass}.png`);
    const st0 = await page.evaluate(() => ({ pressed: document.querySelector('[data-view=show_vehicle]').getAttribute('aria-pressed'), plan: window.__kz.plan().tractor, col: window.__kz.collisions() }));
    await page.click('[data-view=show_vehicle]'); await sleep(3000);
    const noT = await shot(`visor-enganche-sin-tractor-${pass}.png`);
    const st1 = await page.evaluate(() => ({ pressed: document.querySelector('[data-view=show_vehicle]').getAttribute('aria-pressed'), plan: window.__kz.plan().tractor, col: window.__kz.collisions(), dbg: { tractor: window.__kz.debug().tractor?.slice(0, 3), shaft: window.__kz.debug().shaft } }));
    const d = await diffRegion(withT, noT);
    t.ok(st0.pressed === 'true' && st1.pressed === 'false', `${W} el botón Tractor cambia de estado`, { st0: st0.pressed, st1: st1.pressed });
    t.ok(d.pct > 0.03, `${W} al ocultar el tractor la imagen de la cámara de enganche cambia de forma apreciable (${(d.pct * 100).toFixed(1)} % de los píxeles)`, d);
    t.ok(st1.col.length === 0, `${W} sin tractor: collisions() vacío`, st1.col);
    t.note(`${W} estado según el gancho de prueba (plan().tractor y debug)`, { con: st0.plan, sin: st1.plan, dbg: st1.dbg });
    // vista general sin tractor
    await page.click('#cam-btn'); await sleep(300); await page.click('#cam-pop [data-camera=overview]'); await sleep(3000);
    await page.screenshot({ path: path.join(CAP, `visor-general-sin-tractor-sinfin-${pass}.png`) });
    // volver a mostrarlo
    await page.click('[data-view=show_vehicle]'); await sleep(3000);
    await page.click('#cam-btn'); await sleep(300); await page.click('#cam-pop [data-camera=hitch]'); await sleep(3000);
    const back = await shot(`visor-enganche-con-tractor-otra-vez-${pass}.png`);
    const d2 = await diffRegion(withT, back);
    t.ok(d2.pct < 0.02, `${W} al volver a mostrar el tractor la imagen es la misma que al principio (${(d2.pct * 100).toFixed(2)} % distinto)`, d2);
    // el estado de Tractor/Dimensions/Studio ¿se conserva al recargar o viaja en el link?
    await page.click('[data-view=show_vehicle]'); await page.click('[data-view=show_dimensions]'); await page.click('[data-env=studio]'); await sleep(2500);
    const href = page.url();
    await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout: 150000 }); await sleep(800);
    const after = await page.evaluate(() => ({ tractor: document.querySelector('[data-view=show_vehicle]').getAttribute('aria-pressed'), dims: document.querySelector('[data-view=show_dimensions]').getAttribute('aria-pressed'), studio: document.querySelector('[data-env=studio]').getAttribute('aria-checked') || document.querySelector('[data-env=studio]').getAttribute('aria-pressed'), q: location.search }));
    t.note(`${W} tras recargar con Tractor oculto + Dimensions + Studio`, { href, after });
    const errs = log.console.filter((c) => c.type === 'error');
    t.ok(errs.length === 0 && log.pageerror.length === 0, `${W} consola sin errores`, { errs: errs.slice(0, 3), pe: log.pageerror.slice(0, 3) });
  } catch (e) { t.ok(false, `${W} EXCEPCIÓN`, String(e.stack || e).slice(0, 400)); }
  await ctx.close(); t.save();
}
await browser.close();
t.save();
