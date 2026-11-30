#!/usr/bin/env node
/**
 * Respaldo sin WebGL: abre cada máquina con WebGL deshabilitado y captura la página (escritorio y 390 px).
 *   node tools/report/fallback-shot.mjs --url http://localhost:4173/ --out docs/capturas/sin-webgl
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d);
const base = opt('url', 'http://localhost:4173/');
const out = opt('out', 'docs/capturas/sin-webgl');
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'] });
for (const [slug, q] of [['sembradora', ''], ['cabezal', '?maquina=cabezal'], ['pulverizadora', '?maquina=pulverizadora'], ['tolva', '?maquina=tolva'], ['mixer', '?maquina=mixer']]) {
  for (const mobile of [false, true]) {
    const ctx = await b.newContext(mobile ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(base + q);
    await page.waitForSelector('.nowebgl', { timeout: 60000 });
    await page.waitForTimeout(1500);
    const price = await page.locator('.bb-amount').first().innerText();
    const name = `${slug}-${mobile ? 'movil' : 'escritorio'}`;
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(`✓ ${name} · precio ${price}${errs.length ? ' · errores: ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }
}
await b.close();
