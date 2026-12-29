const CACHE = 'noir-club-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  // The network decides what page a visitor gets. The page itself saves the offline copy, once
  // all of its files are stored (see src/browser.ts).
  if (request.mode === 'navigate' || request.url === self.registration.scope) {
    if (request.mode === 'navigate')
      event.respondWith(
        fetch(request).catch(
          async () =>
            (await caches.match(self.registration.scope, { ignoreVary: true })) || Response.error(),
        ),
      );
    return;
  }
  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((hit) => {
      const fresh = fetch(request).then((response) => {
        if (response.status === 200) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
        }
        return response;
      });
      if (hit) fresh.catch(() => {});
      return hit || fresh;
    }),
  );
});
