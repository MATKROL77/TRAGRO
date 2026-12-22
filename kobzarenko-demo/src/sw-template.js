/* Service worker del demo Kobzarenko ATLANT TZP (generado en build). */
const VERSION = '__VERSION__';
const CACHE = `kobzarenko-tzp-${VERSION}`;
// Los chunks opcionales de la librería del PDF (HTML/SVG a PDF) no se usan: no se precachean.
const PRECACHE = __PRECACHE__.filter((u) => !/\/(html2canvas|purify\.es|index\.es)[-.]/.test(u));
/** Medios del 3D (cielo, entorno y texturas): nombres estables servidos aparte del build. */
const isMedia = (pathname) => pathname.startsWith('/env/') || pathname.startsWith('/tex/');

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kobzarenko-tzp-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Después del primer render la página manda la lista de medios del tier activo: quedan en caché sin
// bloquear la carga, y la segunda visita abre sin red con el mismo cielo y las mismas texturas.
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'precache-media' || !Array.isArray(data.urls)) return;
  const urls = data.urls.filter((u) => typeof u === 'string' && isMedia(u)).slice(0, 24);
  event.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(urls.map(async (u) => {
      if (await c.match(u)) return;
      const res = await fetch(u, { credentials: 'same-origin' });
      if (res.ok) await c.put(u, res);
    }))).catch(() => undefined),
  );
});

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // network-only

  if (req.mode === 'navigate') {
    // Red primero (index.html no-cache); sin red, el shell precacheado.
    event.respondWith(
      Promise.race([fetch(req), timeout(3500)])
        .then((res) => {
          if (res.ok) caches.open(CACHE).then((c) => c.put('/', res.clone()));
          return res;
        })
        .catch(() => caches.match('/', { cacheName: CACHE }).then((r) => r || caches.match(req))),
    );
    return;
  }

  if (url.pathname.endsWith('.json')) {
    // stale-while-revalidate
    event.respondWith(
      caches.open(CACHE).then(async (c) => {
        const cached = await c.match(req);
        const network = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => cached);
        return cached || network;
      }),
    );
    return;
  }

  // Assets con hash y medios del 3D: cache primero.
  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      if (res.ok && (url.pathname.startsWith('/assets/') || isMedia(url.pathname))) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    })),
  );
});
