// Hayes service worker – aplikace funguje i bez internetu.
// PO KAŽDÉ ZMĚNĚ SOUBORŮ ZVYŠ ČÍSLO VERZE (odka-v4 -> odka-v5), jinak telefony uvidí starou verzi.
// Prefix "odka-" zůstává záměrně, aby se staré cache správně mazaly.
const CACHE = 'odka-v7';

const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/app.js',
  './js/logic.js',
  './js/lines.js',
  './js/foods.js',
  './js/intents.js',
  './js/planlog.js',
  './img/painted-day.svg',
  './img/painted-night.svg',
  './img/icon-192.png',
  './img/icon-512.png',
  './img/icon-maskable-512.png',
  './img/apple-touch-icon.png',
];

// Fotky pozadí jsou nepovinné: když je smažeš, aplikace použije malované pozadí a nic se nerozbije.
const PHOTOS = [
  './img/bg-morning.jpg',
  './img/bg-day.jpg',
  './img/bg-afternoon.jpg',
  './img/bg-coast.jpg',
  './img/bg-night.jpg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES).then(() => Promise.all(PHOTOS.map((p) => c.add(p).catch(() => null)))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('odka-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
    }),
  );
});
