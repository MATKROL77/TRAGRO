#!/usr/bin/env node
/**
 * Benchmark de carga (sin caché): cuándo arranca y termina cada pedido de red y las marcas de performance
 * de la app (js-ready, manifest, lod2-visible, lod0-visible, interactive).
 *
 *   node bench/load.mjs --url https://surco-configurador.matiascolimodio.workers.dev --runs 3 --label despues
 *   node bench/load.mjs --url http://localhost:4173 --profile mobile --runs 1 --verbose
 *
 * Perfiles: desktop (1920×1080, sin limitación) y mobile (390×844, CPU 4× más lenta como `npm run bench`, y red
 * "Fast 4G" de Chrome: 9 Mbps de bajada, 1,5 Mbps de subida, 60 ms de latencia). Resultado: bench/load-<etiqueta>.json
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] ?? true : d);
const URL_ = opt('url', 'https://surco-configurador.matiascolimodio.workers.dev');
const RUNS = Number(opt('runs', 3));
const PROFILES = opt('profile', 'desktop,mobile').split(',');
const LABEL = opt('label', 'run');
const QUERY = opt('query', '');
const VERBOSE = args.includes('--verbose');
const MARKS = ['js-ready', 'manifest', 'lod2-visible', 'lod0-visible', 'interactive'];

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const out = { url: URL_, query: QUERY, date: new Date().toISOString(), runs: [] };
for (const profile of PROFILES) {
  for (let r = 0; r < RUNS; r++) {
    const ctx = await b.newContext(profile === 'mobile' ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' } : { viewport: { width: 1920, height: 1080 } });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    if (profile === 'mobile') {
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: (9 * 1000 * 1000) / 8, uploadThroughput: (1.5 * 1000 * 1000) / 8 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    const reqs = new Map();
    let t0 = 0;
    cdp.on('Network.requestWillBeSent', (e) => {
      if (!t0) t0 = e.timestamp;
      reqs.set(e.requestId, { url: e.request.url.replace(URL_, ''), start: (e.timestamp - t0) * 1000 });
    });
    cdp.on('Network.loadingFinished', (e) => {
      const q = reqs.get(e.requestId);
      if (q) Object.assign(q, { end: (e.timestamp - t0) * 1000, bytes: e.encodedDataLength });
    });
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    // medición derivada (sirve también con builds sin marcas): estado de la app cada 30 ms
    await page.addInitScript(() => {
      const D = (window.__load = {});
      let v0 = -1;
      const tick = () => {
        const now = performance.now();
        const sp = window.__sp;
        if (sp && D.js === undefined) D.js = now;
        const st = sp?.glb?.getState?.();
        const rt = sp?.runtime;
        if (rt?.model && D.anyModel === undefined) D.anyModel = now;
        if (st?.stage === 'lod2' && D.lod2Stage === undefined) { D.lod2Stage = now; v0 = rt?.modelVersion ?? 0; }
        if (D.lod2Stage !== undefined && D.lod2Visible === undefined && (rt?.modelVersion ?? 0) > v0) D.lod2Visible = now;
        if (st?.stage === 'full' && D.fullStage === undefined) { D.fullStage = now; v0 = rt?.modelVersion ?? 0; D.v0full = v0; }
        if (D.fullStage !== undefined && D.lod0Visible === undefined && (rt?.modelVersion ?? 0) > D.v0full) D.lod0Visible = now;
        if (sp?.store?.getState().viewerReady && D.ready === undefined) D.ready = now;
        if (D.lod0Visible === undefined) setTimeout(tick, 30);
      };
      tick();
    });
    await page.goto(`${URL_}/${QUERY}`, { waitUntil: 'commit' });
    let marks = {};
    try {
      await page.waitForFunction(() => performance.getEntriesByName('lod0-visible').length || window.__load?.lod0Visible !== undefined, null, { timeout: 150000, polling: 200 });
    } catch {
      /* se registra lo que haya */
    }
    await page.waitForTimeout(500);
    marks = await page.evaluate((names) => Object.fromEntries(names.map((n) => [n, Math.round(performance.getEntriesByName(n)[0]?.startTime ?? -1)])), MARKS);
    const derived = await page.evaluate(() => {
      const D = window.__load ?? {};
      const man = performance.getEntriesByType('resource').find((e) => e.name.includes('manifest.json'));
      const r = (x) => (x === undefined ? -1 : Math.round(x));
      return { 'js-ready': r(D.js), manifest: r(man?.responseEnd), 'first-model': r(D.anyModel), 'lod2-visible': r(D.lod2Visible), 'lod0-visible': r(D.lod0Visible), interactive: r(D.ready) };
    });
    const navStart = await page.evaluate(() => performance.timeOrigin);
    const list = [...reqs.values()].sort((a, b) => a.start - b.start);
    const run = { profile, run: r + 1, marks, derived, errors: errs, requests: list.map((q) => ({ url: q.url.slice(0, 90), start: Math.round(q.start), end: Math.round(q.end ?? -1), kb: Math.round((q.bytes ?? 0) / 1024) })) };
    out.runs.push(run);
    console.log(`${profile} #${r + 1}: marcas ${MARKS.map((m) => `${m} ${marks[m]}`).join(' · ')}`);
    console.log(`   medido: ${Object.entries(derived).map(([k, v]) => `${k} ${v}`).join(' · ')}${errs.length ? ' · errores: ' + errs.join('|') : ''}`);
    if (VERBOSE) for (const q of run.requests) console.log(`   ${String(q.start).padStart(6)} → ${String(q.end).padStart(6)} ms  ${String(q.kb).padStart(5)} KB  ${q.url}`);
    void navStart;
    await ctx.close();
  }
}
await b.close();
writeFileSync(`bench/load-${LABEL}.json`, JSON.stringify(out, null, 1));
