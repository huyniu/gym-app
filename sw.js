// Network-first with cache fallback: always gets updates when online, works offline at the gym.
importScripts('data.js'); // for EX_DB / exSlug: pre-cache every exercise image so demos work offline
const CACHE = 'gymlog-v45';
const JS = ['core', 'ai', 'workout', 'coach', 'food', 'quick', 'body', 'vault', 'days', 'views', 'main'].map(f => `./js/${f}.js`);
const ASSETS = ['./', './index.html', './data.js', './css/app.css', ...JS, './lib/zxing.min.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './fonts/inter-latin.woff2', './fonts/inter-vi.woff2', './fonts/grotesk-latin.woff2', './fonts/grotesk-vi.woff2',
  ...EX_DB.filter(([n]) => !NO_IMG.includes(n)).flatMap(([n]) => [0, 1].map(k => `./img/ex/${exSlug(n)}-${k}.jpg`)),
  ...Object.keys(DISH_SRC).map(n => `./img/food/${foodSlug(n)}.jpg`)];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  // App code always revalidates with the server (GitHub Pages lets browsers cache files for 10 min).
  const code = /(\.html|\.js|\.css|\.webmanifest|\/)$/.test(new URL(e.request.url).pathname);
  e.respondWith(
    (code ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request))
      .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
