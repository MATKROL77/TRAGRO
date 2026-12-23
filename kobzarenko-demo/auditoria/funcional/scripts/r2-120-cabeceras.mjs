// Cabeceras y privacidad: X-Robots-Tag, robots.txt, meta robots, cookies, almacenamiento, pedidos a terceros, emails personales o datos de otras marcas en la página/HTML/recursos.
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, open, BASE, ORIGIN, V, CAP, RES, CFG, sleep, Tally } from './r2-lib.mjs';
import { settle } from './r2-verify.mjs';
const t = new Tally('120-cabeceras');
const browser = await launch();
const { ctx, page, log } = await newPage(browser);
const resources = new Map();
page.on('response', async (r) => { try { const u = r.url(); if (!u.startsWith(ORIGIN) || resources.has(u)) return; const h = r.headers(); let body = null; const ct = h['content-type'] || ''; if (/javascript|css|html|json|text|xml|svg/.test(ct)) body = await r.text().catch(() => null); resources.set(u, { status: r.status(), headers: h, ct, body, size: body ? body.length : Number(h['content-length'] || 0) }); } catch {} });
try {
  await open(page, BASE);
  // sesión completa para que se pidan todos los recursos
  await page.click('.step-btn[data-step=rear_unit]'); await page.click('label[for=opt-rear_unit-beet_reloader]'); await settle(page, 500);
  await page.click('label[for=opt-rear_unit-manure_spreader_discs]'); await settle(page, 500);
  await page.click('[data-env=studio]').catch(() => {}); await sleep(2500);
  await page.click('[data-env=site]').catch(() => {}); await sleep(1500);
  await page.click('[data-view=show_vehicle]').catch(() => {}); await sleep(1500);
  await page.click('#more-btn'); await sleep(300); await page.click('#more-pop [data-quality=high]'); await sleep(4000);
  await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready', null, { timeout: 180000 }).catch(() => {});
  await page.keyboard.press('Escape');
  await page.click('#action-btn'); await sleep(4000); await page.click('#action-btn'); await sleep(800);
  await page.click('#tab-technical'); await sleep(500); await page.click('#tab-configure');
  await page.click('#save-compare-btn'); await sleep(800); await page.keyboard.press('Escape');
  await page.click('#quote-button'); await sleep(600); await page.keyboard.press('Escape');
  await page.click('#more-btn'); await sleep(300); await page.click('#credits-btn'); await sleep(600);
  const credits = await page.evaluate(() => document.querySelector('#credits-modal').innerText);
  await page.screenshot({ path: path.join(CAP, 'priv-creditos.png') });
  await page.keyboard.press('Escape');

  // ---- cabeceras del documento
  const rq = ctx.request;
  const get = async (p, opts = {}) => { const r = await rq.fetch(ORIGIN + p, { maxRedirects: 0, ...opts }); return { status: r.status(), h: r.headers(), body: await r.text().catch(() => '') }; };
  const doc = await get('/?v=' + V);
  t.ok(doc.status === 200, 'GET /: 200', doc.status);
  t.ok(/noindex/i.test(doc.h['x-robots-tag'] || ''), 'GET /: cabecera X-Robots-Tag con noindex', doc.h['x-robots-tag']);
  t.ok(/nofollow/i.test(doc.h['x-robots-tag'] || ''), 'GET /: X-Robots-Tag con nofollow', doc.h['x-robots-tag']);
  const metaRobots = (doc.body.match(/<meta[^>]+name=["']robots["'][^>]*>/i) || [''])[0];
  t.ok(/noindex/i.test(metaRobots), 'HTML: <meta name="robots"> con noindex', metaRobots);
  t.ok(/text\/html/.test(doc.h['content-type'] || '') && /utf-8/i.test(doc.h['content-type'] || ''), 'GET /: content-type text/html; charset=utf-8', doc.h['content-type']);
  t.ok((doc.h['x-content-type-options'] || '') === 'nosniff', 'GET /: X-Content-Type-Options: nosniff', doc.h['x-content-type-options']);
  t.ok(!!doc.h['referrer-policy'], 'GET /: Referrer-Policy presente', doc.h['referrer-policy']);
  t.ok(!doc.h['set-cookie'], 'GET /: no envía Set-Cookie', doc.h['set-cookie']);
  t.ok(/no-cache|no-store|max-age=0|must-revalidate/.test(doc.h['cache-control'] || ''), 'GET /: el HTML no queda cacheado sin revalidar (una versión nueva se ve al recargar)', doc.h['cache-control']);
  const sec = { csp: doc.h['content-security-policy'] || null, xfo: doc.h['x-frame-options'] || null, hsts: doc.h['strict-transport-security'] || null, perm: doc.h['permissions-policy'] || null, coop: doc.h['cross-origin-opener-policy'] || null, server: doc.h['server'] || null, powered: doc.h['x-powered-by'] || null };
  t.note('cabeceras de seguridad del documento', sec);
  t.ok(!!sec.csp, 'GET /: tiene Content-Security-Policy (defensa extra ante inyección de contenido)', sec.csp);
  t.ok(!!sec.xfo || /frame-ancestors/.test(sec.csp || ''), 'GET /: impide que otro sitio la incruste en un marco (X-Frame-Options o frame-ancestors)', { xfo: sec.xfo });
  t.ok(!sec.powered, 'GET /: no delata tecnología con X-Powered-By', sec.powered);
  // robots.txt
  const rb = await get('/robots.txt');
  t.ok(rb.status === 200 && /text\/plain/.test(rb.h['content-type'] || ''), 'robots.txt: 200 text/plain', { s: rb.status, ct: rb.h['content-type'] });
  t.ok(/User-agent:\s*\*/i.test(rb.body) && /^Disallow:\s*\/\s*$/im.test(rb.body), 'robots.txt: «User-agent: *» + «Disallow: /»', rb.body);
  t.ok(!/^Allow:/im.test(rb.body) && !/sitemap/i.test(rb.body), 'robots.txt: sin Allow ni Sitemap', rb.body);
  // X-Robots-Tag en todos los recursos
  for (const [u, r] of resources) { const p = u.replace(ORIGIN, '').slice(0, 70); t.ok(/noindex/i.test(r.headers['x-robots-tag'] || ''), `recurso ${p}: X-Robots-Tag noindex`, r.headers['x-robots-tag']); t.ok(r.status < 400, `recurso ${p}: sin error (${r.status})`, r.status); t.ok(!r.headers['set-cookie'], `recurso ${p}: sin Set-Cookie`, r.headers['set-cookie']); }
  t.note('recursos pedidos al propio sitio', [...resources.entries()].map(([u, r]) => `${u.replace(ORIGIN, '')} · ${r.ct.split(';')[0]} · ${r.headers['cache-control'] || '-'} · ${r.headers['content-encoding'] || 'sin comprimir'}`));
  const assets = [...resources.entries()].filter(([u]) => /\/assets\//.test(u));
  for (const [u, r] of assets) t.ok(/immutable|max-age=\d{5,}/.test(r.headers['cache-control'] || ''), `recurso ${u.replace(ORIGIN, '').slice(0, 60)}: caché larga (nombre con hash)`, r.headers['cache-control']);
  for (const [u, r] of assets.filter(([, r]) => /javascript|css/.test(r.ct))) t.ok((r.headers['x-content-type-options'] || '') === 'nosniff', `recurso ${u.replace(ORIGIN, '').slice(0, 60)}: nosniff`, r.headers['x-content-type-options']);
  // API
  const apiGet = await get('/api/quote');
  t.ok(apiGet.status === 405, 'GET /api/quote: 405 (solo acepta POST)', apiGet.status);
  t.ok(/noindex/i.test(apiGet.h['x-robots-tag'] || ''), '/api/quote: X-Robots-Tag noindex', apiGet.h['x-robots-tag']);
  t.ok(!apiGet.h['access-control-allow-origin'] || apiGet.h['access-control-allow-origin'] === ORIGIN, '/api/quote: no abre CORS a cualquier origen', apiGet.h['access-control-allow-origin']);
  const opt = await get('/api/quote', { method: 'OPTIONS', headers: { Origin: 'https://example.org', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' } });
  t.ok(opt.h['access-control-allow-origin'] !== '*' && opt.h['access-control-allow-origin'] !== 'https://example.org', 'OPTIONS /api/quote desde otro origen: no autoriza el envío entre sitios', { s: opt.status, acao: opt.h['access-control-allow-origin'] });
  // mapas de código y archivos que no deberían estar
  const jsMain = [...resources.keys()].filter((u) => /\.js$/.test(u));
  for (const u of jsMain.slice(0, 6)) { const m = await get(u.replace(ORIGIN, '') + '.map'); t.ok(m.status === 404 || !/"sources"/.test(m.body), `${u.replace(ORIGIN, '').slice(0, 50)}.map: no se publica el mapa de código fuente`, m.status); }
  for (const p of ['/.git/config', '/.git/HEAD', '/package.json', '/wrangler.toml', '/wrangler.jsonc', '/.dev.vars', '/.env', '/README.md', '/docs/kobzarenko/SUPUESTOS.md', '/kobzarenko-tzp-config.json', '/src/main.js', '/node_modules/three/package.json', '/api/quotes', '/api/quote/list', '/api/admin']) {
    const r = await get(p);
    const isApp = r.status === 200 && /<!doctype html>/i.test(r.body.slice(0, 200));
    t.ok(r.status === 404 || r.status === 405 || isApp, `GET ${p}: no expone archivos internos (${r.status}${isApp ? ', devuelve la página' : ''})`, { s: r.status, body: r.body.slice(0, 100) });
  }
  const nf = await get('/pagina-que-no-existe');
  t.note('ruta inexistente', { status: nf.status, devuelveLaApp: /<!doctype html>/i.test(nf.body.slice(0, 100)) });
  t.ok(nf.status === 404 || /noindex/i.test(nf.h['x-robots-tag'] || ''), 'ruta inexistente: 404 o, si devuelve la app, sigue con noindex', nf.status);
  const http = await rq.fetch(ORIGIN.replace('https://', 'http://') + '/', { maxRedirects: 0 }).then((r) => ({ s: r.status(), loc: r.headers()['location'] })).catch((e) => ({ err: String(e).slice(0, 100) }));
  t.note('acceso por http:// (sin cifrar)', http);

  // ---- cookies y almacenamiento
  const cookies = await ctx.cookies();
  t.ok(cookies.length === 0, 'no deja cookies tras una sesión completa', cookies.map((c) => c.name));
  const store = await page.evaluate(async () => ({ ls: Object.keys(localStorage), ss: Object.keys(sessionStorage), idb: indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : null, caches: 'caches' in window ? await caches.keys() : null, sw: 'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : null, docCookie: document.cookie }));
  const known = ['kobzarenko-tzp-quality', 'kobzarenko-tzp:compare:v1', 'kobzarenko-tzp:last-config', 'kobzarenko-tzp-help-seen'];
  t.ok(store.ls.every((k) => known.includes(k)), 'localStorage: solo las claves propias de la demo', store.ls);
  t.ok(store.ss.length === 0 && (!store.idb || store.idb.length === 0) && store.docCookie === '', 'sin sessionStorage, IndexedDB ni cookies de documento', store);
  t.note('almacenamiento del navegador', store);
  const lsContent = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k).slice(0, 160)])));
  t.ok(!/audit@|@example|AUDIT TEST|Audit Test/i.test(JSON.stringify(lsContent)), 'localStorage no guarda datos personales del formulario', lsContent);
  // tras abrir el formulario y escribir, ¿se guarda algo personal?
  await page.click('#quote-button'); await sleep(500); await page.fill('#q-name', 'Audit Test'); await page.fill('#q-email', 'audit@example.com'); await page.keyboard.press('Escape'); await sleep(400);
  const ls2 = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]))) + JSON.stringify(Object.keys(sessionStorage)));
  t.ok(!/audit@example\.com|Audit Test/.test(ls2), 'lo tipeado en el formulario no se guarda en el almacenamiento del navegador', ls2.slice(0, 200));

  // ---- terceros
  t.ok(log.third.length === 0, 'ningún pedido a otros dominios en toda la sesión (fuentes, analítica, CDN)', [...new Set(log.third)].slice(0, 8));
  const htmlExt = [...doc.body.matchAll(/(?:src|href|action)=["'](https?:)?\/\/([^"'/]+)/gi)].map((m) => m[2]).filter((h) => !ORIGIN.includes(h));
  t.ok(htmlExt.length === 0, 'HTML: no referencia recursos de otros dominios', htmlExt);
  const preconnect = [...doc.body.matchAll(/<link[^>]+rel=["'](?:preconnect|dns-prefetch|prefetch)["'][^>]*>/gi)].map((m) => m[0]);
  t.ok(preconnect.length === 0, 'HTML: sin preconnect/dns-prefetch a terceros', preconnect);
  const extLinks = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => ({ href: a.href, text: a.textContent.trim().slice(0, 40), rel: a.rel, target: a.target })).filter((a) => !a.href.startsWith(location.origin) && !a.href.startsWith('#')));
  t.note('enlaces salientes en la página', extLinks);
  for (const a of extLinks.filter((x) => x.target === '_blank')) t.ok(/noopener|noreferrer/.test(a.rel), `enlace externo «${a.text}»: rel noopener/noreferrer`, a);

  // ---- datos personales y otras marcas en HTML y recursos de texto
  const texts = [['HTML', doc.body], ...[...resources.entries()].filter(([, r]) => r.body).map(([u, r]) => [u.replace(ORIGIN, ''), r.body])];
  const visible = await page.evaluate(() => document.body.innerText + '\n' + [...document.querySelectorAll('dialog')].map((d) => d.textContent).join('\n'));
  texts.push(['texto visible de la página y diálogos', visible + '\n' + credits]);
  const emailRe = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
  const okEmail = (e) => /@(example\.(com|org|net)|kobzarenko\.|w3\.org|threejs\.org|mrdoob)/i.test(e) || /^(?:\d|[a-z]+@\d)/i.test(e) || /\.(png|jpg|js|css|svg)$/i.test(e);
  const brands = ['Fibo', 'FiBo', 'Tragro', 'semirremolque', 'Colimodio', 'Anthropic', 'Claude', 'Fliegl', 'Krampe', 'Joskin', 'Annaburger', 'Hawe', 'Bergmann', 'Strautmann', 'Pronar', 'Metal-Fach', 'Brochard', 'Kröger', 'Krone', 'Schmitz', 'Kögel', 'Randon', 'Helvética', 'Hermann', 'Ombu', 'Ombú', 'John Deere', 'Fendt', 'Claas', 'New Holland', 'Case IH', 'Massey', 'Valtra', 'Deutz', 'Kubota', 'JCB', 'Michelin', 'Trelleborg', 'Alliance', 'Nokian', 'Vredestein', 'BKT', 'Mitas', 'Firestone', 'Continental', 'lorem ipsum', 'TODO', 'FIXME', 'localhost', '127.0.0.1', 'workers.dev', 'matiascolimodio', 'gmail.com', 'hotmail', 'outlook.com', 'WhatsApp', 'wa.me', 'password', 'secret', 'api_key', 'apikey', 'Bearer ', 'sk-', 'resend', 'mailgun', 'sendgrid'];
  const hits = {};
  for (const [name, body] of texts) {
    const emails = [...new Set(body.match(emailRe) || [])].filter((e) => !okEmail(e));
    t.ok(emails.length === 0, `${name.slice(0, 60)}: sin direcciones de email de personas`, emails.slice(0, 8));
    const phones = [...new Set((body.match(/(?:\+\d{1,3}[\s-]?)\(?\d{2,4}\)?[\s-]\d{3,4}[\s-]\d{3,4}/g) || []))];
    t.ok(phones.length === 0, `${name.slice(0, 60)}: sin teléfonos`, phones.slice(0, 5));
    for (const b of brands) { const re = new RegExp(b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/^([A-Za-z])/, '\\b$1'), b === b.toLowerCase() || b === 'TODO' || b === 'FIXME' || b === 'BKT' || b === 'JCB' || b === 'sk-' ? 'g' : 'gi'); const m = body.match(re); if (m) { const i = body.search(re); (hits[b] ||= []).push({ en: name.slice(0, 60), n: m.length, ctx: body.slice(Math.max(0, i - 50), i + 70).replace(/\s+/g, ' ') }); } }
  }
  t.note('menciones de otras marcas / palabras sensibles en HTML, recursos y texto visible', hits);
  const visHits = Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, v.filter((x) => /texto visible|HTML/.test(x.en))]).filter(([, v]) => v.length));
  const otherMakers = ['Fibo', 'FiBo', 'Tragro', 'semirremolque', 'Colimodio', 'Anthropic', 'Claude', 'Fliegl', 'Krampe', 'Joskin', 'Annaburger', 'Hawe', 'Bergmann', 'Strautmann', 'Pronar', 'Metal-Fach', 'Brochard', 'Kröger', 'Krone', 'Schmitz', 'Kögel', 'Randon', 'Helvética', 'Hermann', 'Ombu', 'Ombú', 'lorem ipsum', 'TODO', 'FIXME', 'localhost', 'matiascolimodio', 'gmail.com', 'hotmail', 'WhatsApp'];
  for (const b of otherMakers) t.ok(!visHits[b], `texto visible y HTML: no aparece «${b}»`, visHits[b]);
  for (const b of ['John Deere', 'Fendt', 'Claas', 'New Holland', 'Case IH', 'Massey', 'Valtra', 'Deutz', 'Kubota', 'JCB', 'Michelin', 'Trelleborg', 'Nokian', 'Vredestein', 'BKT', 'Mitas', 'Firestone']) t.ok(!hits[b], `ningún recurso menciona la marca de terceros «${b}» (tractor/neumáticos genéricos)`, hits[b]);
  for (const b of ['password', 'secret', 'api_key', 'apikey', 'Bearer ', 'resend', 'mailgun', 'sendgrid']) t.ok(!hits[b] || hits[b].every((h) => /three|addons/.test(h.en)), `recursos propios: sin rastros de credenciales o proveedores («${b}»)`, hits[b]);
  // metadatos del HTML
  const head = { title: (doc.body.match(/<title>([^<]*)<\/title>/i) || [])[1], desc: (doc.body.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i) || [])[1], og: [...doc.body.matchAll(/<meta[^>]+property=["']og:[^>]+>/gi)].map((m) => m[0].slice(0, 120)), canonical: (doc.body.match(/<link[^>]+rel=["']canonical["'][^>]*>/i) || [])[0], manifest: (doc.body.match(/<link[^>]+rel=["']manifest["'][^>]*>/i) || [])[0], generator: (doc.body.match(/<meta[^>]+name=["']generator["'][^>]*>/i) || [])[0], comments: [...doc.body.matchAll(/<!--([\s\S]*?)-->/g)].map((m) => m[1].trim().slice(0, 100)), icon: (doc.body.match(/<link[^>]+rel=["'](?:shortcut )?icon["'][^>]*>/i) || [''])[0].slice(0, 120), theme: (doc.body.match(/<meta[^>]+name=["']theme-color["'][^>]*>/i) || [])[0] };
  t.note('metadatos del HTML', head);
  t.ok(head.comments.length === 0, 'HTML: sin comentarios internos', head.comments);
  t.ok(!head.generator, 'HTML: sin meta generator', head.generator);
  t.ok(!!head.icon, 'HTML: tiene ícono de pestaña (no dispara un 404 de favicon)', head.icon);
  t.ok(/demo|not an official|unofficial|independent|estimat|indicative|approx/i.test(visible + credits), 'la página aclara que es una demo / que los precios son orientativos', (visible.match(/[^.\n]*(demo|indicative|estimat)[^.\n]*/i) || [''])[0].slice(0, 160));
  t.note('texto del diálogo Credits', credits.replace(/\s+/g, ' ').slice(0, 900));
  // peso
  const total = [...resources.values()].reduce((a, r) => a + (Number(r.headers['content-length']) || r.size || 0), 0);
  t.note('recursos propios pedidos', { n: resources.size, bytesAprox: total });
  const errs = log.console.filter((c) => c.type === 'error');
  t.ok(errs.length === 0 && log.pageerror.length === 0, 'sesión completa: consola sin errores', { errs: errs.slice(0, 3), pe: log.pageerror.slice(0, 3) });
  const warns = log.console.filter((c) => c.type === 'warning');
  t.note('advertencias de consola en la sesión', [...new Set(warns.map((w) => w.text.slice(0, 160)))].slice(0, 10));
} catch (e) { t.ok(false, 'EXCEPCIÓN del script', String(e.stack || e).slice(0, 600)); }
await browser.close();
t.save();
