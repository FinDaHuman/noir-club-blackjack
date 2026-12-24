const CACHE = 'noir-club-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const refresh = () =>
    fetch(request).then((response) => {
      if (response.ok && response.status === 200) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
      }
      return response;
    });
  // Pages prefer the network so a new release appears immediately; files prefer the cache.
  if (request.mode === 'navigate')
    event.respondWith(
      refresh().catch(
        async () =>
          (await caches.match(self.registration.scope, { ignoreVary: true })) || Response.error(),
      ),
    );
  else
    event.respondWith(
      caches.match(request, { ignoreVary: true }).then((hit) => {
        const fresh = refresh();
        if (hit) fresh.catch(() => {});
        return hit || fresh;
      }),
    );
});
