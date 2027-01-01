// Download garage assets once per browser, using exact versioned URLs.
const CACHE = 'khaneqeshlaq-garage-assets-v1';
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin ||
      !url.href.startsWith(self.registration.scope) ||
      !/\/(models\/(peugeot_206|saipa_shahin)\.glb|images\/(saipa-rear-badge\.svg|shahin-rear-(wordmark|plate)\.webp))$/.test(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE).catch(() => null);
    const saved = await cache?.match(event.request).catch(() => null);
    if (saved) return saved;
    const response = await fetch(event.request);
    if (cache && response.status === 200) {
      // Keep the worker alive until the entire response has been saved.
      pending = cache.put(event.request, response.clone()).catch(() => {});
    }
    return response;
  })().finally(() => commit(pending)));
  let pending;
  let commit;
  event.waitUntil(new Promise(resolve => { commit = resolve; }));
});
