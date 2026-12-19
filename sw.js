// The app opens from this phone's cache and never waits for the network. Each release is one complete cache:
// a new version downloads in the background and takes over when the app is next closed or left (see main.js).
// Bump CACHE on every release, otherwise phones keep the old files.
importScripts('data.js'); // for EX_DB / exSlug: pre-cache every exercise image so demos work offline
const CACHE = 'gymlog-v57';
const JS = ['core', 'ai', 'workout', 'coach', 'food', 'quick', 'body', 'vault', 'days', 'views', 'extra', 'extra2', 'stage', 'cloud', 'main', 'motion', 'wow'].map(f => `./js/${f}.js`);
const CORE = ['./', './index.html', './data.js', './css/app.css', ...JS, './lib/zxing.min.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', ...['barlow-500', 'barlow-700', 'barlowc-700'].flatMap(f => [`./fonts/${f}-latin.woff2`, `./fonts/${f}-vi.woff2`])];
const MEDIA = [
  ...EX_DB.filter(([n]) => !NO_IMG.includes(n)).flatMap(([n]) => [0, 1].map(k => `./img/ex/${exSlug(n)}-${k}.jpg`)),
  ...Object.keys(DISH_SRC).map(n => `./img/food/${foodSlug(n)}.jpg`),
];

const MEDIA_CACHE = 'gymlog-media-1'; // exercise and dish photos survive app updates; bump only if a photo file is replaced
const DEV = self.location.hostname === 'localhost'; // local development always reads the files being edited

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    // Photos already saved by an older version are moved over, not downloaded again.
    try {
      const m = await caches.open(MEDIA_CACHE), old = (await caches.keys()).filter(k => /^gymlog-v\d+$/.test(k) && k !== CACHE);
      const have = new Set((await m.keys()).map(r => r.url));
      for (const k of old) { const c = await caches.open(k); for (const r of await c.keys()) if (r.url.includes('/img/') && !have.has(r.url)) { await m.put(r, await c.match(r)); have.add(r.url); } }
    } catch (err) {}
    await (await caches.open(CACHE)).addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![CACHE, MEDIA_CACHE, POSE_CACHE].includes(k)).map(k => caches.delete(k)))));
  self.clients.claim();
});

// 'update': switch to the downloaded version now. 'media': after the app is on screen, fetch photos still missing so demos work offline.
async function warmMedia() {
  const c = await caches.open(MEDIA_CACHE), have = new Set((await c.keys()).map(r => r.url));
  const todo = MEDIA.map(u => new URL(u, self.registration.scope).href).filter(u => !have.has(u));
  for (let i = 0; i < todo.length; i += 6) await Promise.allSettled(todo.slice(i, i + 6).map(u => c.add(u)));
}
let warming = null;
self.addEventListener('message', e => {
  if (e.data === 'update') self.skipWaiting();
  if (e.data === 'media') e.waitUntil(warming = warming || warmMedia().catch(() => {}).finally(() => { warming = null; }));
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
        if (res.ok) { const copy = res.clone(); caches.open(path.includes('/img/') ? MEDIA_CACHE : CACHE).then(c => c.put(e.request, copy)); }
        return res;
      }))
    );
    return;
  }
  // App code: this version's own cache first. Anything not in it (test pages) comes from the network.
  const net = () => fetch(e.request.url, { cache: 'no-cache' });
  const hit = () => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }));
  e.respondWith(DEV ? net().catch(() => hit().then(r => r || Response.error()))
    : hit().then(r => r || net().catch(err => { if (e.request.mode === 'navigate') return caches.open(CACHE).then(c => c.match('./index.html')); throw err; })));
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
