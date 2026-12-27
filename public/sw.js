// Lets the game open without a connection. Pages come from the network first, hashed files from the cache first.
const C = 'potluck-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== C).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname === '/healthz') return;
  const keep = async (r) => { if (r.ok) (await caches.open(C)).put(e.request, r.clone()); return r; };
  e.respondWith(u.pathname.startsWith('/assets/')
    ? caches.match(e.request).then((r) => r || fetch(e.request).then(keep))
    : fetch(e.request).then(keep).catch(() => caches.match(e.request).then((r) => r || Response.error())));
});
