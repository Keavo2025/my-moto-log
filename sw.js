/* My Moto Log - offline support. Serves the app's own files from the phone, and
   quietly refreshes them when there is a signal. It never touches the log data.
   This copy's offline stores all start with PREFIX. It only ever removes its own. */
var PREFIX = 'my-moto-log-';
var CACHE = PREFIX + 'v3';
var FILES = [
  './', 'index.html', 'log.html', 'style.css', 'landing.js', 'schedule.js', 'app.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];
var OWN = FILES.map(function (f) { return new URL(f, self.location).href; });

self.addEventListener('install', function (e) {
  /* cache: 'reload' = always ask the server, never reuse a copy the browser kept for a few minutes */
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(OWN.map(function (href) {
      return fetch(new Request(href, { cache: 'reload' })).then(function (res) {
        if (!res.ok) throw new Error('could not fetch ' + href);
        return c.put(href, res);
      });
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  var url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  var plain = url.origin + url.pathname;          /* the address without any "?..." tail */
  var mine = OWN.indexOf(plain) >= 0;
  e.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(req, { ignoreSearch: true }).then(function (hit) {
      /* cache: 'no-cache' = check with the server every time before reusing a copy */
      var fresh = fetch(url.href, { cache: 'no-cache' }).then(function (res) {
        /* keep exactly one copy of each of this app's own files, and nothing else */
        if (res && res.ok && mine) cache.put(plain, res.clone());
        return res;
      });
      if (hit) { fresh.catch(function () {}); return hit; }
      return fresh;
    });
  }));
});
