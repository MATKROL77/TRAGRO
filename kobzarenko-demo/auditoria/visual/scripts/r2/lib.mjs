// Ronda 2 — utilidades comunes (caja negra sobre el sitio publicado).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire('/home/user/tragro/kobzarenko-demo/package.json')('playwright');

export const V = 'v=7963232be7';
export const BASE = 'https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?' + V;
export const OUT = '/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/r2';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch() {
  return chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
}
export async function open(browser, { w = 1440, h = 900, quality = 'high', url = BASE, touch = false, dpr = 1, helpSeen = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch, acceptDownloads: true });
  await ctx.addInitScript(([q, hs]) => {
    try {
      if (q) localStorage.setItem('kobzarenko-tzp-quality', q);
      if (hs) localStorage.setItem('kobzarenko-tzp-help-seen', '1');
    } catch {}
  }, [quality, helpSeen]);
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error') logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await ready(page);
  return { ctx, page, logs };
}
export async function ready(page, timeout = 240000) {
  await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout });
}
export async function hideUI(page) {
  await page.evaluate(() => {
    if (document.getElementById('audit-hide')) return;
    const st = document.createElement('style');
    st.id = 'audit-hide';
    st.textContent = `* { visibility: hidden !important; } canvas { visibility: visible !important; }`;
    document.head.appendChild(st);
  });
}
export async function showUI(page) { await page.evaluate(() => document.getElementById('audit-hide')?.remove()); }
export async function set(page, cfg, wait = 1500) { await page.evaluate((c) => window.__kz.set(c), cfg); await sleep(wait); }
export async function look(page, pos, tgt, wait = 900) { await page.evaluate(([p, t]) => window.__kz.look(p, t), [pos, tgt]); await sleep(wait); }
export async function shot(page, name, opts = {}) {
  const file = path.join(OUT, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, type: 'jpeg', quality: 85, ...opts });
  return file;
}
export function log(file, obj) {
  const f = path.join(OUT, file);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.appendFileSync(f, JSON.stringify(obj) + '\n');
}
// Hoja de contacto con etiquetas (nombre de archivo sin extensión).
export function sheet(files, outName, { tile = '4x', geom = '720x450+4+4', label = true } = {}) {
  const out = path.join(OUT, outName);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const args = [];
  for (const f of files) { if (label) args.push('-label', path.basename(f).replace(/\.jpg$/, '')); args.push(f); }
  args.push('-tile', tile, '-geometry', geom, '-background', '#222', '-fill', 'white', '-pointsize', '18', '-quality', '82', out);
  execFileSync('montage', args, { stdio: 'inherit' });
  return out;
}
