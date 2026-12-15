const cacheName = 'blank-public-v1';
const files = ['offline.html', 'images/app-192.png', 'images/app-512.png', 'images/favicon.svg'];
const urls = files.map((path) => new URL(path, self.registration.scope).href);
self.addEventListener('install', (event) =>
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(urls))),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('blank-public-') && k !== cacheName).map((k) => caches.delete(k)),
        ),
      ),
  ),
);
self.addEventListener('fetch', (event) => {
  const r = event.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin || r.headers.has('Authorization'))
    return;
  if (r.mode === 'navigate') {
    event.respondWith(fetch(r).catch(() => caches.open(cacheName).then((cache) => cache.match(urls[0]))));
  } else if (urls.includes(r.url)) {
    event.respondWith(caches.open(cacheName).then(async (cache) => (await cache.match(r.url)) || fetch(r)));
  }
});
