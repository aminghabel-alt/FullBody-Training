'use strict';

const scope = new URL(self.registration.scope);
const shell = new URL('index.html', scope);
const routes = [scope.pathname, shell.pathname];
const cachePrefix = 'FullBody-2.0:' + scope.pathname + ':';
const cacheName = cachePrefix + '5';

function isAppPage(response) {
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return false;
  const url = new URL(response.url);
  return url.origin === scope.origin && routes.includes(url.pathname);
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const response = await fetch(shell.href, {cache:'reload'});
    if (!isAppPage(response)) throw Error('App page unavailable');
    const cache = await caches.open(cacheName);
    await cache.put(shell.href, response);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName).map(key => caches.delete(key)));
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== scope.origin ||
      !routes.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    try {
      const response = await fetch(request, {signal:controller.signal});
      if (isAppPage(response)) {
        try { await cache.put(shell.href, response.clone()); } catch { /* Keep the current online response. */ }
        return response;
      }
      return (await cache.match(shell.href)) || response;
    } catch {
      return (await cache.match(shell.href)) || Response.error();
    } finally {
      clearTimeout(timeout);
    }
  })());
});
