'use strict';

const scope = new URL(self.registration.scope);
const shell = new URL('index.html', scope).href;
const cachePrefix = 'FullBody-2.0:' + scope.pathname + ':';
const cacheName = cachePrefix + '1';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.add(new Request(shell, {cache:'reload'}));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== scope.origin ||
      ![scope.pathname, new URL(shell).pathname].includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(request);
      if (!response.ok) return (await cache.match(shell)) || response;
      try { await cache.put(shell, response.clone()); } catch { /* Keep the current online response. */ }
      return response;
    } catch {
      return (await cache.match(shell)) || Response.error();
    }
  })());
});
