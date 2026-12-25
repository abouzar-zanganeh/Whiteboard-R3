// Note: During `vite build`, CACHE_NAME and PRECACHE_ASSETS are automatically
// stamped with the current version, build number, and generated asset bundles.
const CACHE_NAME = 'whiteboard-pwa-v4.12.1-b368';
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/site.webmanifest',
  '/favicon.svg',
  '/pwa-192x192.svg',
  '/VazirComicSansV3.ttf',
];

const BYPASS_PREFIXES = [
  '/api/',
  '/sw.js',
  '/@vite/',
  '/@fs/',
  '/@id/',
  '/@react-refresh',
  '/src/',
  '/node_modules/',
];

function shouldBypass(url) {
  return BYPASS_PREFIXES.some((prefix) => url.pathname === prefix || url.pathname.startsWith(prefix));
}

function isNavigationRequest(request) {
  if (request.mode === 'navigate') return true;
  const accept = request.headers.get('accept') || '';
  return accept.includes('text/html');
}

function isCacheableResponse(response) {
  return Boolean(response && response.status === 200 && response.type === 'basic');
}

// Install Event - Pre-cache essential app shell assets and build bundles
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.all(
        PRECACHE_ASSETS.map((assetUrl) =>
          cache.add(new Request(assetUrl, { cache: 'reload' })).catch((err) => {
            console.warn('SW: Non-fatal pre-cache error for', assetUrl, err);
          })
        )
      );
    })
  );
});

// Listen for skip waiting message from app client (prompt-before-reload flow)
self.addEventListener('message', (event) => {
  if (event.data && (event.data.type === 'SKIP_WAITING' || event.data === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});

// Activate Event - Clean up stale caches from previous versions
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Fetch Event - Network-first for HTML navigations, cache-first for immutable/static assets
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (!url.protocol.startsWith('http')) return;
  if (url.origin !== self.location.origin) return;
  if (shouldBypass(url)) return;

  // HTML / page navigations: always try network first for fresh updates, fall back to cache offline
  if (isNavigationRequest(request)) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((networkResponse) => {
          if (isCacheableResponse(networkResponse)) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put('/index.html', responseClone);
            });
          }
          return networkResponse;
        })
        .catch(async () => {
          const cachedExact = await caches.match(request);
          if (cachedExact) return cachedExact;
          const cachedShell = await caches.match('/index.html');
          if (cachedShell) return cachedShell;
          const cachedRoot = await caches.match('/');
          return cachedRoot || Response.error();
        })
    );
    return;
  }

  // Hashed Vite bundles (/assets/*): immutable cache-first for instant & offline loads
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(request).then((networkResponse) => {
          if (isCacheableResponse(networkResponse)) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // Other same-origin static assets (fonts, icons, manifest, pdfjs): stale-while-revalidate
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (isCacheableResponse(networkResponse)) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});
