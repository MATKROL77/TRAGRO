// Carga en frío: tiempos y pesos transferidos. Solo lectura. node perf.mjs <site> <vp>
import { launch, ctx, guard, SITES, sleep } from './r3-lib.mjs';
const [site, vp = 'd'] = process.argv.slice(2);
const b = await launch(); const c = await ctx(b, vp); const p = await c.newPage(); await guard(p, site);
const cdp = await c.newCDPSession(p); await cdp.send('Network.enable');
const res = new Map(); let tFirstCanvas = null;
cdp.on('Network.responseReceived', (e) => res.set(e.requestId, { url: e.response.url, type: e.type, mime: e.response.mimeType, enc: (e.response.headers['content-encoding'] || e.response.headers['Content-Encoding'] || ''), t: Date.now() }));
cdp.on('Network.loadingFinished', (e) => { const r = res.get(e.requestId); if (r) r.size = e.encodedDataLength; });
const t0 = Date.now();
await p.goto(SITES[site], { waitUntil: 'domcontentloaded', timeout: 120000 });
const tDom = Date.now() - t0; let tReady = null;
for (let i = 0; i < 240; i++) {
  const s = await p.evaluate(() => ({ scene: document.documentElement.dataset.scene, canvas: !!document.querySelector('canvas'), loading: /Preparando|Loading 3D view|Building your/.test([...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden' && Number(getComputedStyle(e).opacity) > 0.05).map((e) => e.textContent).join('|')) }));
  if (s.canvas && tFirstCanvas === null) tFirstCanvas = Date.now() - t0;
  if (s.scene === 'ready' || ((site === 'semi' || site === 'pier') && s.canvas && !s.loading)) { tReady = Date.now() - t0; break; }
  await sleep(500);
}
await sleep(8000);
const paint = await p.evaluate(() => Object.fromEntries(performance.getEntriesByType('paint').map((e) => [e.name, Math.round(e.startTime)])));
const all = [...res.values()].filter((r) => r.size != null);
const sum = (f) => all.filter(f).reduce((a, r) => a + r.size, 0);
const js = all.filter((r) => /javascript/.test(r.mime) || /\.m?js(\?|$)/.test(r.url));
console.log(JSON.stringify({ site, vp, tDom, tFirstCanvas, tReady, paint, requests: all.length, totalKB: Math.round(sum(() => true) / 1024), jsKB: Math.round(js.reduce((a, r) => a + r.size, 0) / 1024), imgKB: Math.round(sum((r) => /image|ktx|hdr|octet|model|font/.test(r.mime) || /\.(ktx2|hdr|glb|bin|webp|jpg|png|woff2)(\?|$)/.test(r.url)) / 1024) }, null, 1));
console.log(all.sort((a, b2) => b2.size - a.size).slice(0, 22).map((r) => `${String(Math.round(r.size / 1024)).padStart(6)} KB  +${String(r.t - t0).padStart(6)} ms  ${r.enc.padEnd(5)} ${r.url.replace(/^https:\/\/[^/]+/, '').slice(0, 90)}`).join('\n'));
console.log('JS en orden de llegada:\n' + js.sort((a, b2) => a.t - b2.t).map((r) => `${String(Math.round(r.size / 1024)).padStart(6)} KB  +${String(r.t - t0).padStart(6)} ms ${r.url.replace(/^https:\/\/[^/]+/, '').slice(0, 80)}`).join('\n'));
const sw = await p.evaluate(async () => { try { const r = await navigator.serviceWorker.getRegistrations(); return r.map((x) => x.active?.scriptURL || x.installing?.scriptURL || 'pending'); } catch (e) { return String(e); } });
console.log('SW', JSON.stringify(sw));
if (site === 'kz') console.log('DEBUG', JSON.stringify(await p.evaluate(() => { try { return window.__kz.debug(); } catch (e) { return String(e); } })).slice(0, 1500));
if (site === 'fibo') console.log('DEBUG', JSON.stringify(await p.evaluate(() => { try { return window.__fibo.debug(); } catch (e) { return String(e); } })).slice(0, 1500));
await b.close();
