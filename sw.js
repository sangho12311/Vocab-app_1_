// Offline cache. Bump VERSION on every update: the app then shows "새 버전이 있어요".
const VERSION = 'v2';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/db.js', 'js/tts.js',
  'js/core/date.js', 'js/core/srs.js', 'js/core/modes.js', 'js/core/hints.js', 'js/core/grade.js', 'js/core/choices.js',
  'js/core/queue.js', 'js/core/state.js', 'js/core/stats.js', 'js/core/leveltest.js', 'js/core/sentence.js',
  'js/ui/app.js', 'js/ui/home.js', 'js/ui/study.js', 'js/ui/stats.js', 'js/ui/settings.js', 'js/ui/onboarding.js',
  'js/ui/bear.js', 'js/ui/sheet.js', 'js/ui/update.js', 'js/ui/fit.js',
  'data/manifest.json', 'data/levels.json', 'data/leveltest.json',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })));
    const { wordLevels } = await (await fetch('data/manifest.json', { cache: 'reload' })).json();
    await cache.addAll(wordLevels.map((n) => new Request(`data/words-L${n}.json`, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => (await caches.match(e.request, { ignoreSearch: true })) || fetch(e.request))());
});

self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });
