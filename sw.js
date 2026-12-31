/* মানতাইয়ের আহ্লাদী — service worker
   এই ফাইলটা দুই জায়গাতেই চলবে:
   - সাইটের গোড়ায় sw.js হিসেবে থাকলে পুরো পেজটাই app হিসেবে বসে (আসল ব্যবস্থা)
   - assets/sw.js হিসেবে থাকলেও ক্ষতি নেই, শুধু scope ছোট থাকে

   নতুন version upload-এর সময় তিন জায়গায় সংখ্যা একসঙ্গে বাড়াতে হবে:
   এখানে CACHE, index.html-এর app-version, আর assets/version.json।
   তাহলেই app-এ ঢুকলে update notification আসবে, Update চাপলে
   নতুন version চালু হবে — reinstall লাগবে না। */
var CACHE = 'aahladi-v6';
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
  /* নতুন version নামিয়ে জমা রাখো, কিন্তু নিজে থেকে চালু হয়ো না —
     পেজে update notification আসবে, Update চাপলেই চালু হবে।
     (প্রথমবার বসানোর সময় পুরনো কেউ নেই বলে এমনিতেই চালু হয়ে যায়।) */
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(CORE.map(function (url) {
        /* HTTP cache-এর পুরনো কপি নয়, সার্ভার থেকে টাটকা ফাইল নামাও */
        return fetch(url, { cache: 'no-store' }).then(function (res) {
          if (res && res.ok) return cache.put(url, res);
        }).catch(function () { /* একটা ফাইল না পেলে বাকিগুলো চলবে */ });
      }));
    })
  );
});

/* পেজে Update বাটন চাপলে এই বার্তা আসে — তখনই নতুন version চালু হয় */
self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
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
    /* পেজ: জমানো কপিটাই চলবে, যাতে নতুন version এলে আগে
       update notification আসে আর Update চাপলেই বদলায়।
       জমানো কপি না থাকলে নেটওয়ার্ক থেকে নামিয়ে জমা রাখো। */
    event.respondWith(
      caches.match(BASE + 'index.html', { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return caches.match(BASE, { ignoreSearch: true }).then(function (baseHit) {
          if (baseHit) return baseHit;
          return fetch(req).then(function (res) {
            var copy = res.clone();
            caches.open(CACHE).then(function (cache) { cache.put(BASE + 'index.html', copy); });
            return res;
          });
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
