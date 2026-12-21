'use strict';

const cachePrefix = 'etempah-offline-';
const cacheName = cachePrefix + 'v1';
const offlinePage = new URL('offline.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.add(
    new Request(offlinePage,{cache:'reload'})
  )));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName)
      .map(key => caches.delete(key))
  )));
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  // Limit the offline fallback to the eTempah screens. Auth helpers use live requests.
  const pages = ['','index.html','portal.html','admin.html'];
  if (url.origin !== self.location.origin ||
      !pages.some(page => url.pathname === new URL(page,self.registration.scope).pathname)) return;

  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(offlinePage) || Response.error();
  }));
});
