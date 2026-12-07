const L = require('./lib'); const fs = require('fs');
(async () => {
  const b = await L.launch(); const t0 = Date.now();
  const { page, log } = await L.open(b);
  console.log('ready ms', Date.now() - t0);
  const info = await page.evaluate(() => ({
    scripts: [...document.scripts].map((s) => s.src).filter(Boolean), links: [...document.querySelectorAll('link[href]')].map((l) => l.rel + ' ' + l.href),
    metas: [...document.querySelectorAll('meta')].map((m) => (m.name || m.httpEquiv || m.getAttribute('property')) + '=' + m.content).slice(0, 30),
    res: performance.getEntriesByType('resource').map((r) => r.name.replace(location.origin, '')),
    fibo: Object.keys(window.__fibo), sel: window.__fibo.selection, total: window.__fibo.total,
    sy: [scrollY, document.documentElement.scrollHeight, innerHeight, document.documentElement.scrollWidth, innerWidth],
    gl: (() => { const c = document.querySelector('canvas'); const g = c && (c.getContext('webgl2') || c.getContext('webgl')); if (!g) return null; const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'ctx'; })(),
  }));
  console.log(JSON.stringify(info, null, 1));
  fs.writeFileSync(L.OUT + '/dom-step1.html', await page.evaluate(() => document.body.outerHTML));
  const tree = await page.evaluate(() => [...document.querySelectorAll('button,a[href],input,select,textarea,[role=tab],[role=button],summary,[tabindex]')].map((e) => { const r = e.getBoundingClientRect(); return `${e.tagName.toLowerCase()}#${e.id}.${String(e.className).replace(/\s+/g, '.')} type=${e.type || ''} name="${(e.getAttribute('aria-label') || e.innerText || e.value || '').replace(/\s+/g, ' ').slice(0, 50)}" ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} ${e.disabled ? 'DIS' : ''} ${e.offsetParent === null && !e.classList.contains('vh') ? 'HID' : ''}`; }));
  fs.writeFileSync(L.OUT + '/interactive-step1.txt', tree.join('\n'));
  console.log(tree.length, 'interactivos');
  await page.screenshot({ path: L.SHOTS + '/recon-1920.png' });
  console.log(JSON.stringify(log));
  await b.close();
})();
