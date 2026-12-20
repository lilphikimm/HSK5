const CACHE_NAME = 'hsk5-pwa-v7';

const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './exam.js',
  './data/hsk5-vi.js',
  './manifest.json',
  './icons/icon.svg',
  './icons/favicon-32.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // KhÃ´ng cache file náº·ng: audio, Ä‘á» thi PDF, raw-exams (trÃ¡nh Ä‘áº§y bá»™ nhá»› Ä‘iá»‡n thoáº¡i)
  if (/\/(audio|raw-exams)\//.test(url.pathname) || /\/data\/exams\//.test(url.pathname)) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (!res || res.status !== 200 || res.type !== 'basic') return res;
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        return res;
      });
    })
  );
});
