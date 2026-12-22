// Versioned, scope-relative PWA cache (custom domain and project subpath).
const CACHE_NAME = 'grynakibelek-pwa-v2';
const CACHE_PREFIX = 'grynakibelek-pwa-';
const root = new URL(self.registration.scope);
const localURL = path => new URL(path, root).href;
const shell = ['index.html', 'manifest.json', 'challenge-bridge.js'].map(localURL);
const optional = ['icon-192.png', 'style.css', ...Array.from({ length: 18 }, (_, i) => `gra${i + 1}.html`)].map(localURL);
const allowedCDNs = new Set([
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
  'https://cdn.tailwindcss.com/'
]);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(shell);
    await Promise.allSettled(optional.map(url => cache.add(url)));
    // No aggressive skipWaiting: let existing game tabs finish on their current version.
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const local = url.origin === root.origin && url.href.startsWith(root.href);
  const knownCDN = allowedCDNs.has(url.href);
  if (!local && !knownCDN) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request);
      if (response.ok || (knownCDN && response.type === 'opaque')) {
        try { await cache.put(request, response.clone()); } catch (error) {
          // Quota problems must not prevent successful online navigation.
        }
      }
      return response;
    } catch (error) {
      const cached = await cache.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate') {
        if (url.pathname === root.pathname || url.href === localURL('index.html')) {
          const index = await cache.match(localURL('index.html'));
          if (index) return index;
        }
        // Do not pretend that an uncached game is the portal homepage.
        return new Response('<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Brak połączenia</title><body><h1>Gra nie jest dostępna offline</h1><p>Połącz się z internetem i spróbuj ponownie.</p><a href="' + localURL('index.html') + '">Wróć do katalogu</a></body></html>', {
          status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }
      // Never return HTML in place of a missing script, stylesheet or image.
      return new Response('Brak połączenia', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
