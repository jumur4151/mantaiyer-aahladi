/* মানতাইয়ের আহ্লাদী — service worker
   এই ফাইলটা দুই জায়গাতেই চলবে:
   - সাইটের গোড়ায় sw.js হিসেবে থাকলে পুরো পেজটাই app হিসেবে বসে (আসল ব্যবস্থা)
   - assets/sw.js হিসেবে থাকলেও ক্ষতি নেই, শুধু scope ছোট থাকে */
var CACHE = 'aahladi-v5';
var IN_ASSETS = /\/assets\/sw\.js$/.test(self.location.pathname);
var BASE = IN_ASSETS ? '../' : './';
var CORE = [
  BASE,
  BASE + 'index.html',
  BASE + 'assets/manifest.webmanifest',
  BASE + 'assets/icon-192.png?v=4',
  BASE + 'assets/icon-512.png?v=4',
  BASE + 'assets/icon-maskable-512.png?v=4',
  BASE + 'assets/icon-180.png?v=4',
  BASE + 'assets/logo.jpg?v=4',
  BASE + 'assets/roses.webp',
  BASE + 'assets/fonts/galada.woff2',
  BASE + 'assets/fonts/chayana-teesta.woff2',
  BASE + 'assets/fonts/hind-siliguri-400.woff2',
  BASE + 'assets/fonts/hind-siliguri-600.woff2',
  BASE + 'assets/fonts/baloo-da-2.woff2',
  BASE + 'assets/fonts/tiro-bangla.woff2'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        return Promise.all(CORE.map(function (url) {
          return cache.add(url).catch(function () { /* একটা ফাইল না পেলে বাকিগুলো চলবে */ });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          return key === CACHE ? null : caches.delete(key);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  /* গান/ভয়েস/ভিডিওর range request-এ হাত দেবো না — সরাসরি নেটওয়ার্ক থেকে যাক */
  if (req.headers.get('range')) return;

  if (req.mode === 'navigate') {
    /* পেজ: আগে নেটওয়ার্ক (নতুন সংস্করণ), না পেলে জমানো কপি */
    event.respondWith(
      fetch(req)
        .then(function (res) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(BASE + 'index.html', copy); });
          return res;
        })
        .catch(function () {
          return caches.match(BASE + 'index.html').then(function (hit) {
            return hit || caches.match(BASE);
          });
        })
    );
    return;
  }

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  /* শুধু ছবি আর ফন্ট জমাবো; বড় মিডিয়া ফাইল জমিয়ে ফোন ভরাবো না */
  if (!/\.(?:png|jpg|jpeg|webp|woff2)$/i.test(url.pathname)) return;

  event.respondWith(
    caches.match(req).then(function (hit) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || network;
    })
  );
});
