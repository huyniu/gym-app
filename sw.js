// Network-first for app code; cache-first for immutable media (images/fonts) so the app loads fast on weak gym Wi-Fi.
importScripts('data.js'); // for EX_DB / exSlug: pre-cache every exercise image so demos work offline
const CACHE = 'gymlog-v49';
const JS = ['core', 'ai', 'workout', 'coach', 'food', 'quick', 'body', 'vault', 'days', 'views', 'extra', 'main'].map(f => `./js/${f}.js`);
const CORE = ['./', './index.html', './data.js', './css/app.css', ...JS, './lib/zxing.min.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './fonts/inter-latin.woff2', './fonts/inter-vi.woff2', './fonts/grotesk-latin.woff2', './fonts/grotesk-vi.woff2'];
const MEDIA = [
  ...EX_DB.filter(([n]) => !NO_IMG.includes(n)).flatMap(([n]) => [0, 1].map(k => `./img/ex/${exSlug(n)}-${k}.jpg`)),
  ...Object.keys(DISH_SRC).map(n => `./img/food/${foodSlug(n)}.jpg`),
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
    await Promise.allSettled(MEDIA.map(u => c.add(new Request(u, { cache: 'reload' }))));
  }));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== POSE_CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

// The pose model and its runtime (~20 MB, pinned version) are kept across app updates so they download only once.
const POSE_CACHE = 'gymlog-pose-1';
const isPose = u => u.startsWith('https://cdn.jsdelivr.net/npm/@mediapipe/') || u.startsWith('https://storage.googleapis.com/mediapipe-models/');
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET' && isPose(e.request.url)) {
    e.respondWith(caches.open(POSE_CACHE).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok || res.type === 'opaque') c.put(e.request, res.clone());
      return res;
    }))));
    return;
  }
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  const path = new URL(e.request.url).pathname;
  const isMedia = path.includes('/img/') || path.includes('/fonts/') || /\.(jpg|jpeg|png|woff2)$/i.test(path);
  if (isMedia) {
    e.respondWith(
      caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      }))
    );
    return;
  }
  // App code always revalidates with the server (GitHub Pages lets browsers cache files for 10 min).
  const code = /(\.html|\.js|\.css|\.webmanifest|\/)$/.test(path);
  e.respondWith(
    (code ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request))
      .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
