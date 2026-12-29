// Najpierw sieć, żeby zawsze była nowa wersja. Bez sieci ostatnio zapisana.
const PAMIEC = 'gry-imprezowe-22';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('gry-imprezowe-') && k !== PAMIEC).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || new URL(q.url).origin !== location.origin) return;
  e.respondWith(fetch(q, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(PAMIEC).then(c => c.put(q, k))); } return r; }).catch(async b => (await caches.match(q, { ignoreSearch: true })) || Promise.reject(b)));
});
