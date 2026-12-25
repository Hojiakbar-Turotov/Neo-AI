const SHELL_CACHE = 'neo-ai-shell-v4';
const PACK_PREFIX = 'neo-ai-pack-';

const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/neo.css',
  './js/neo-app.js',
  './js/neo-store.js',
  './js/neo-offline.js',
  './js/neo-cert.js',
  './data/catalog.json',
  './data/videos_catalog.json',
  './data/audio_manifest.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && !k.startsWith(PACK_PREFIX))
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache Admin, Serverless API, or downloadable portable ZIPs
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin') || url.pathname.startsWith('/downloads/')) {
    return;
  }

  // Network-first for JSON catalogs, /nodirbek, and /jahongir tests so fresh updates arrive online, cached offline
  if (
    url.pathname.endsWith('/catalog.json') ||
    url.pathname.endsWith('/videos_catalog.json') ||
    url.pathname === '/nodirbek' ||
    url.pathname.startsWith('/nodirbek/') ||
    url.pathname === '/jahongir' ||
    url.pathname.startsWith('/jahongir/')
  ) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(event.request, clone));
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const clone = response.clone();
        caches.open(SHELL_CACHE).then((cache) => cache.put(event.request, clone));
        return response;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
