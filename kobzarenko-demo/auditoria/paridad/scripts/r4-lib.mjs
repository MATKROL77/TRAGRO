import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');
export const SITES = {
  kz: 'https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=a9d46d984e',
  pier: 'https://piersanti-configurador.matiascolimodio.workers.dev/',
  semi: 'https://configurador-semirremolques.matiascolimodio.workers.dev/',
  fibo: 'https://fibo-collect-demo.matiascolimodio.workers.dev/',
};
export const OUT = '/home/user/tragro/kobzarenko-demo/auditoria/paridad/capturas';
export const VP = { d: { width: 1440, height: 900 }, w: { width: 1280, height: 800 }, m: { width: 390, height: 844 }, s: { width: 360, height: 740 }, l: { width: 844, height: 390 } };
export async function launch() {
  return chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
}
export async function ctx(browser, vp, extra = {}) {
  const mobile = vp === 'm' || vp === 'l' || vp === 's';
  return browser.newContext({ viewport: VP[vp], deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile, locale: 'en-US', acceptDownloads: true, ...extra });
}
// References: nothing but GET/HEAD ever leaves the browser. KZ: POST /api/* is faked.
export async function guard(page, site) {
  await page.route('**/*', (route) => {
    const req = route.request();
    const m = req.method();
    if (m === 'GET' || m === 'HEAD') return route.continue();
    if (site === 'kz' && /\/api\//.test(req.url())) {
      const st = process.env.API_STATUS || '200';
      console.log('INTERCEPTED', m, req.url(), 'body=', (req.postData() || '').slice(0, 900), '-> fake', st);
      if (st === 'net') return route.abort('internetdisconnected');
      const n = Number(st);
      if (n === 200) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, reference: 'KZ-AUDIT-0002', ref: 'KZ-AUDIT-0002', id: 'KZ-AUDIT-0002' }) });
      const err = n === 429 ? 'rate_limited' : n === 400 ? 'invalid' : 'server_error';
      return route.fulfill({ status: n, contentType: 'application/json', body: JSON.stringify({ ok: false, error: err }) });
    }
    console.log('BLOCKED', m, req.url());
    return route.abort();
  });
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function shot(page, name, opts = {}) {
  const path = `${OUT}/${name}.jpg`;
  await page.screenshot({ path, type: 'jpeg', quality: 82, ...opts });
  return path;
}
export async function dump(page) {
  return page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
    const out = [];
    for (const el of document.querySelectorAll('button, a[href], [role=button], [role=tab], [role=radio], [role=checkbox], [role=switch], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], input, select, summary, [role=slider]')) {
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect();
      out.push({ t: el.tagName.toLowerCase(), id: el.id || undefined, role: el.getAttribute('role') || undefined, type: el.getAttribute('type') || undefined, label: (el.getAttribute('aria-label') || el.getAttribute('title') || '').slice(0, 60) || undefined, text: (el.innerText || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 70) || undefined, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) });
    }
    return out;
  });
}
export async function text(page, sel = 'body') {
  return page.evaluate((s) => (document.querySelector(s)?.innerText || '').replace(/\n{2,}/g, '\n'), sel);
}
