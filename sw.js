const CACHE_NAME = 'pashto-buddy-v9';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './extras.js',
  './tutor.js',
  './manifest.json',
  './assets/favicon.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/hero.jpg',
  './assets/tutor/greeting.jpg',
  './assets/tutor/family.jpg',
  './assets/tutor/tea_food.jpg',
  './assets/tutor/bazaar.jpg',
  './assets/tutor/nature.jpg',
  './assets/tutor/school.jpg',
  './assets/tutor/home.jpg',
  './assets/tutor/poetry.jpg',
  './assets/tutor/latifa.jpg',
  './assets/tutor/gulnawaz.jpg',
  './data/alphabet.json',
  './data/vocab.json',
  './data/stages.json',
  './data/sentences.json',
  './data/grammar.json',
  './data/dialogues.json',
  './data/poetry.json',
  './data/stories.json',
  './data/verbs.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Bypass Service Worker for media Range requests so iOS Safari <audio> always receives 206 properly
  if (req.headers.has('range')) return;

  // Audio & data files: cache-first for instant zero-delay offline playback!
  if (url.pathname.includes('/audio/') || url.pathname.includes('/audio_male/') || url.pathname.includes('/assets/') || url.pathname.includes('/data/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // App shell: network-first with cache fallback so updates arrive cleanly
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((c) => c || caches.match('./index.html')))
  );
});
