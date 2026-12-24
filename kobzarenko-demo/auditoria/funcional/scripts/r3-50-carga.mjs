// Ronda 3 · Carga con fallas simuladas con page.route: módulo 3D, cielo y texturas con 404; nunca una carga infinita.
// Uso: node r3-50-carga.mjs recon | node r3-50-carga.mjs run
import fs from 'node:fs'; import path from 'node:path';
import { launch, newPage, open, BASE, ORIGIN, CAP, RES, urlFor, sleep, Tally } from './r3-lib.mjs';
const mode = process.argv[2] || 'run'; const only = process.argv[3] || 'all';
const t = new Tally('50-carga-' + mode + (only === 'all' ? '' : '-' + only)); const data = {};
const save = () => fs.writeFileSync(path.join(RES, t.name + '-datos.json'), JSON.stringify(data, null, 1));
const browser = await launch();
const fresh = async (extra = {}) => { const o = await newPage(browser, { viewport: { width: 1366, height: 800 }, serviceWorkers: 'block', ...extra }); return o; };
const stateOf = (page) => page.evaluate(() => { const vis = (e) => { if (!e) return false; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return !e.hidden && b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; }; const q = (s) => document.querySelector(s); const tx = (e) => (vis(e) ? e.innerText.trim().replace(/\s+/g, ' ').slice(0, 300) : null); return { scene: document.documentElement.dataset.scene, kz: !!window.__kz, issue: tx(q('#load-issue')), retry: vis(q('#load-retry')), media: tx(q('#media-notice')), mediaBtns: vis(q('#media-notice')) ? [...q('#media-notice').querySelectorAll('button')].map((b) => b.innerText.trim() || b.getAttribute('aria-label')) : [], bootFail: tx(q('#boot-fail')), loader: tx(q('#loader, .loader, #loading, .loading, #boot')), loaderImg: [...document.querySelectorAll('#loader img, .loader img, #boot img, #loading img')].map((i) => ({ src: i.currentSrc.split('/').pop(), w: i.naturalWidth })), busy: document.querySelector('[aria-busy="true"]')?.id || null, price: q('#price-total')?.innerText.trim() || null, focus: document.activeElement.id || document.activeElement.tagName, roleIssue: q('#load-issue')?.getAttribute('role'), roleMedia: q('#media-notice')?.getAttribute('role') }; });

if (mode === 'recon') {
  const { ctx, page } = await fresh(); const reqs = [];
  page.on('response', async (r) => { const rq = r.request(); let size = null; try { size = Number(r.headers()['content-length']) || null; } catch {} reqs.push({ url: r.url().replace(ORIGIN, ''), type: rq.resourceType(), status: r.status(), size, at: Date.now() }); });
  const t0 = Date.now(); await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  const early = []; for (let i = 0; i < 12; i++) { await sleep(250); early.push({ at: Date.now() - t0, ...(await stateOf(page).catch(() => ({}))) }); if (i === 1) await page.screenshot({ path: path.join(CAP, 'carga-pantalla-inicial.png') }); }
  await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 120000 }).catch(() => {});
  await sleep(3000); data.readyMs = Date.now() - t0; data.reqs = reqs.map((r) => ({ ...r, at: r.at - t0 })); data.early = early; data.final = await stateOf(page);
  // calidad alta: ¿pide más texturas?
  const n0 = reqs.length; await page.click('#more-btn'); await sleep(300); await page.click('#more-pop >> text=/^High$/').catch(() => {}); await sleep(6000); data.high = reqs.slice(n0).map((r) => r.url);
  await page.keyboard.press('Escape'); await page.click('.seg-btn:has-text("Studio")').catch(() => {}); await sleep(4000); data.studio = reqs.slice(n0).map((r) => r.url);
  console.log(JSON.stringify(data.reqs.map((r) => `${r.at} ${r.status} ${r.type} ${r.size} ${r.url}`), null, 1)); console.log('early', JSON.stringify(early.slice(0, 4))); console.log('high', data.high, 'studio', data.studio);
  save(); await ctx.close(); await browser.close(); process.exit(0);
}

const PAT = JSON.parse(fs.readFileSync(path.join(RES, '50-patrones.json'), 'utf8'));
const sec = async (name, fn) => { if (only !== 'all' && !only.split(',').includes(name)) return; console.log('--', name); try { await fn(); } catch (e) { t.ok(false, `${name}: el guion no pudo terminar`, String(e.stack || e).slice(0, 400)); } save(); };
const match = (url, pats) => pats.some((p) => new RegExp(p).test(url));
// espera hasta que aparezca algo definitivo: escena lista, mensaje de falla o aviso; devuelve la línea de tiempo
async function watch(page, ms, stopWhen) { const t0 = Date.now(); const tl = []; let last = ''; while (Date.now() - t0 < ms) { const s = await stateOf(page).catch(() => null); if (s) { const k = JSON.stringify([s.scene, s.issue, s.retry, s.media, s.bootFail, s.loader]); if (k !== last) { last = k; tl.push({ at: Math.round((Date.now() - t0) / 100) / 10, ...s }); } if (stopWhen(s)) break; } await sleep(400); } return tl; }

for (const [name, pats, kind] of [['modulo3d', PAT.module3d, 'module'], ['three', PAT.three, 'module'], ['cielo', PAT.sky, 'media'], ['texturas', PAT.textures, 'media'], ['cielo+texturas', [...PAT.sky, ...PAT.textures], 'media']]) {
  await sec(name, async () => {
    for (let rep = 0; rep < 2; rep++) {
      const { ctx, page, log } = await fresh(); const W = `Carga con ${name} en 404 (pasada ${rep + 1})`;
      let failing = true; const hits = [];
      await page.route('**/*', (route) => { const u = route.request().url(); if (failing && match(u, pats)) { hits.push(u.replace(ORIGIN, '')); return route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' }); } return route.continue(); });
      const t0 = Date.now(); await page.goto(urlFor({ model: 'TZP-35', rear_unit: 'reloading_auger' }), { waitUntil: 'domcontentloaded' });
      const tl = await watch(page, 150000, (s) => (kind === 'module' ? (!!s.issue && s.retry) || !!s.bootFail : (!!s.media || (s.scene === 'ready' && Date.now() - t0 > 60000))));
      const s1 = tl[tl.length - 1] || {}; data[`${name}-${rep}`] = { hits: [...new Set(hits)].slice(0, 12), nHits: hits.length, tl };
      await page.screenshot({ path: path.join(CAP, `carga-${name}-404-${rep}.png`) });
      t.ok(hits.length > 0, `${W}: la falla simulada alcanzó al recurso`, hits.slice(0, 3));
      t.ok(hits.length > 1 || kind !== 'module', `${W}: hay reintentos antes de avisar (${hits.length} pedidos)`, hits.length);
      if (kind === 'module') {
        t.ok(!!s1.issue && s1.retry, `${W}: aparece el mensaje con «Retry» (a los ${s1.at} s)`, s1);
        t.ok(s1.at <= 90, `${W}: el mensaje aparece en un tiempo razonable (${s1.at} s), no queda cargando para siempre`, s1.at);
        t.ok(!!s1.issue && s1.issue.length > 30 && !/undefined|null|\[object/.test(s1.issue), `${W}: el mensaje explica qué pasó`, s1.issue);
        // el resto de la página sigue sirviendo: precio y pasos
        const ui = await page.evaluate(() => ({ price: document.querySelector('#price-total')?.innerText.trim(), steps: document.querySelectorAll('.step-btn').length, order: !!document.querySelector('#quote-button') && document.querySelector('#quote-button').getBoundingClientRect().width > 0 }));
        t.note(`${W}: estado del resto de la página mientras el 3D no carga`, ui);
        // Retry con la falla todavía activa: vuelve a avisar, no queda colgado
        const nBefore = hits.length; await page.click('#load-retry'); let hid = false; for (let i = 0; i < 20; i++) { await sleep(250); const s = await stateOf(page); if (!s.retry) { hid = true; break; } } const tl2 = await watch(page, 120000, (s) => (!!s.issue && s.retry) || s.scene === 'ready'); t.ok(hits.length > nBefore, `${W}: Retry vuelve a pedir el módulo`, hits.length - nBefore); t.note(`${W}: tras tocar Retry el mensaje ${hid ? 'se oculta mientras reintenta' : 'sigue a la vista mientras reintenta'}`, tl2.map((x) => [x.at, x.issue && x.issue.slice(0, 50), x.retry, x.loader && x.loader.slice(0, 40)]));
        await sleep(1500); const sA = await stateOf(page); data[`${name}-${rep}`].retryFalla = { tl2, sA };
        t.ok(!!sA.issue && sA.retry || sA.scene === 'ready', `${W}: Retry con la falla activa vuelve a mostrar el mensaje (no queda cargando)`, sA);
        // se arregla la red y Retry carga
        failing = false; if (sA.retry) await page.click('#load-retry');
        const ok = await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout: 150000 }).then(() => true).catch(() => false);
        const sB = await stateOf(page); data[`${name}-${rep}`].retryOk = sB;
        t.ok(ok, `${W}: con la red sana, «Retry» carga el 3D sin recargar la página`, sB);
        t.ok(!sB.issue, `${W}: al cargar, el mensaje de falla desaparece`, sB.issue);
        if (ok) { const st = await page.evaluate(() => ({ total: window.__kz.total, sel: window.__kz.selection.model + '|' + window.__kz.selection.rear_unit })); t.ok(st.total > 0 && st.sel === 'TZP-35|reloading_auger', `${W}: tras Retry la configuración del link sigue puesta`, st); await page.screenshot({ path: path.join(CAP, `carga-${name}-tras-retry-${rep}.png`) }); }
      } else {
        t.ok(s1.scene === 'ready', `${W}: el 3D igual queda listo (escena «${s1.scene}»), no hay carga infinita`, s1);
        t.ok(!!s1.media, `${W}: aparece el aviso de medios (a los ${s1.at} s)`, s1);
        t.ok(!s1.media || (s1.mediaBtns.some((b) => /retry/i.test(b))), `${W}: el aviso trae «Retry»`, s1.mediaBtns);
        t.ok(!s1.media || s1.media.length > 25, `${W}: el aviso explica qué falta`, s1.media);
        const kzOk = await page.evaluate(() => { try { return { total: window.__kz.total, col: window.__kz.collisions().length }; } catch (e) { return String(e); } }); t.ok(kzOk && kzOk.total > 0, `${W}: el configurador sigue usable (precio ${kzOk && kzOk.total})`, kzOk);
        // sigue funcionando: cambiar una opción con clic
        await page.click('.step-btn[data-step="rear_unit"]').catch(() => {}); await sleep(400); await page.click('label[for="opt-rear_unit-tailgate"]').catch(() => {}); await sleep(1500);
        t.eq(await page.evaluate(() => window.__kz.selection.rear_unit), 'tailgate', `${W}: se puede seguir configurando`);
        if (s1.media) {
          const n0 = hits.length; await page.click('#media-notice button:has-text("Retry")').catch(() => {}); await sleep(6000); const sA = await stateOf(page); data[`${name}-${rep}`].retryFalla = { sA, newHits: hits.length - n0 };
          t.ok(hits.length > n0, `${W}: Retry con la falla activa vuelve a pedir los archivos`, hits.length - n0);
          t.ok(!!sA.media && sA.scene === 'ready', `${W}: Retry con la falla activa vuelve a avisar y no rompe nada`, sA);
          failing = false; await page.click('#media-notice button:has-text("Retry")').catch(() => {}); let gone = false; for (let i = 0; i < 60; i++) { await sleep(1000); const s = await stateOf(page); if (!s.media) { gone = true; break; } }
          const sB = await stateOf(page); data[`${name}-${rep}`].retryOk = sB; t.ok(gone && sB.scene === 'ready', `${W}: con la red sana, Retry trae los medios y el aviso se va`, sB);
          await page.screenshot({ path: path.join(CAP, `carga-${name}-tras-retry-${rep}.png`) });
        }
      }
      const errs = log.pageerror; t.ok(errs.length === 0, `${W}: sin errores de JavaScript sin atrapar`, errs.slice(0, 3));
      await ctx.close();
    }
  });
}
// carga normal: pantalla de carga con imagen del modelo
await sec('normal', async () => {
  for (const model of ['TZP-39', 'TZP-22']) {
    const { ctx, page } = await fresh();
    await page.route('**/*', async (route) => { const u = route.request().url(); if (match(u, PAT.module3d)) await sleep(4000); return route.continue(); });
    await page.goto(urlFor({ model }), { waitUntil: 'domcontentloaded' }); await sleep(2500);
    const s = await page.evaluate(() => { const imgs = [...document.images].filter((i) => { const b = i.getBoundingClientRect(); return b.width > 80 && b.height > 50; }).map((i) => ({ src: i.currentSrc.split('/').pop().slice(0, 60), alt: i.alt, w: i.naturalWidth, bw: Math.round(i.getBoundingClientRect().width), inStage: !!i.closest('#stage, #viewer, .viewer') })); return { scene: document.documentElement.dataset.scene, imgs, text: (document.querySelector('#stage, #viewer')?.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 200) }; });
    data['normal-' + model] = s; await page.screenshot({ path: path.join(CAP, `carga-pantalla-${model}.png`) });
    t.ok(s.scene !== 'ready', `Carga normal ${model}: se alcanzó a ver la pantalla de carga`, s.scene);
    t.ok(s.imgs.some((i) => i.w > 0), `Carga normal ${model}: la pantalla de carga muestra una imagen del equipo`, s.imgs);
    const ok = await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 150000 }).then(() => true).catch(() => false); t.ok(ok, `Carga normal ${model}: termina de cargar`);
    await ctx.close();
  }
});
save(); t.save(); await browser.close();
