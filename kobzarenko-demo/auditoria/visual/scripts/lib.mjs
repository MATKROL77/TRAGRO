// Utilidades comunes de la auditoría visual (solo lectura del sitio publicado).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire('/home/user/tragro/kobzarenko-demo/package.json')('playwright');

export const BASE = 'https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=2f749dfeef';
export const OUT = '/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch() {
  return chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
}

// Abre la página con la calidad pedida y espera a que la escena esté lista.
export async function open(browser, { w = 1440, h = 900, quality = 'high', url = BASE, touch = false, dpr = 1, helpSeen = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch });
  await ctx.addInitScript(([q, hs]) => {
    try {
      localStorage.setItem('kobzarenko-tzp-quality', q);
      if (hs) localStorage.setItem('kobzarenko-tzp-help-seen', '1');
    } catch {}
  }, [quality, helpSeen]);
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await ready(page);
  return { ctx, page, logs };
}

export async function ready(page, timeout = 180000) {
  await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout });
}

export const HIDE_UI_CSS = `
  body > *:not(canvas):not(:has(canvas)) { visibility: hidden !important; }
`;

// Oculta toda la interfaz y deja solo el lienzo 3D a pantalla completa.
export async function hideUI(page) {
  await page.evaluate(() => {
    const c = document.querySelector('canvas');
    if (!c) return;
    const st = document.createElement('style');
    st.id = 'audit-hide';
    st.textContent = `
      * { visibility: hidden !important; }
      canvas { visibility: visible !important; }
    `;
    document.head.appendChild(st);
  });
}
export async function showUI(page) {
  await page.evaluate(() => document.getElementById('audit-hide')?.remove());
}

export async function set(page, cfg, wait = 1500) {
  await page.evaluate((c) => window.__kz.set(c), cfg);
  await sleep(wait);
}
export async function look(page, pos, tgt, wait = 900) {
  await page.evaluate(([p, t]) => window.__kz.look(p, t), [pos, tgt]);
  await sleep(wait);
}
export async function shot(page, name, opts = {}) {
  const file = path.join(OUT, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, type: 'jpeg', quality: 85, ...opts });
  return file;
}
// Captura solo el lienzo 3D (sin la interfaz).
export async function canvasShot(page, name) {
  const file = path.join(OUT, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const c = page.locator('canvas').first();
  await c.screenshot({ path: file, type: 'jpeg', quality: 85 });
  return file;
}
export function log(file, obj) {
  fs.appendFileSync(path.join(OUT, file), JSON.stringify(obj) + '\n');
}
