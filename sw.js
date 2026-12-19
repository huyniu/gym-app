// Network-first for app code; cache-first for immutable media (images/fonts) so the app loads fast on weak gym Wi-Fi.
importScripts('data.js'); // for EX_DB / exSlug: pre-cache every exercise image so demos work offline
const CACHE = 'gymlog-v55';
const JS = ['core', 'ai', 'workout', 'coach', 'food', 'quick', 'body', 'vault', 'days', 'views', 'extra', 'extra2', 'cloud', 'main', 'motion', 'wow'].map(f => `./js/${f}.js`);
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

// The pose model and its runtime (~20 MB) and three.js for the 3D map (pinned versions) are kept across app updates so they download only once.
const POSE_CACHE = 'gymlog-pose-1';
const isPose = u => u.startsWith('https://cdn.jsdelivr.net/npm/@mediapipe/') || u.startsWith('https://cdn.jsdelivr.net/npm/three@') || u.startsWith('https://storage.googleapis.com/mediapipe-models/');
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

// Web Push from the Gym Log server: reminders, rest timer while locked, friends' workouts and cheers.
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch (err) { m = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(m.title || 'Gym Log', {
    body: m.body || '', tag: m.tag || undefined, renotify: !!m.tag, icon: './icon-192.png', badge: './icon-192.png', data: { url: m.url || './' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const w = list.find(c => c.url.startsWith(self.registration.scope));
    if (w) return w.focus().then(c => (url.includes('#') && c.navigate ? c.navigate(url) : c));
    return self.clients.openWindow(url);
  }));
});
