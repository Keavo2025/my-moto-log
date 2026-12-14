/* My Moto Log - offline support. Serves the app's own files from the phone.
   It never touches the log data.

   RELEASE RULE: change VERSION every time any app file changes. A new VERSION is what tells a
   phone to fetch the whole app again and switch to it in one step (never file by file).

   This copy's offline stores all start with its own prefix (settings.js). It only ever removes its own. */
importScripts('settings.js');
var VERSION = 'v6';
var PREFIX = self.MML_SETTINGS.cachePrefix;
var CACHE = PREFIX + VERSION;
var FILES = [
  './', 'index.html', 'log.html', 'style.css', 'index.js', 'settings.js', 'log.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];
var OWN = FILES.map(function (f) { return new URL(f, self.location).href; });

/* A stored copy is handed to the page marked "check with the worker every time",
   so a browser tab never reuses a script or style file it happened to keep from a moment ago. */
function forStore(res) {
  var h = new Headers(res.headers);
  h.set('Cache-Control', 'no-cache');
  return res.blob().then(function (body) { return new Response(body, { status: 200, headers: h }); });
}

self.addEventListener('install', function (e) {
  /* cache: 'reload' = always ask the server, never reuse a copy the browser kept for a few minutes.
     All files or none: if one fails, this version is not installed and the old one stays in use. */
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(OWN.map(function (href) {
      return fetch(new Request(href, { cache: 'reload' })).then(function (res) {
        if (!res.ok) throw new Error('could not fetch ' + href);
        return forStore(res).then(function (copy) { return c.put(href, copy); });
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
  /* this app's own files come from this version's store (an address with a "?..." tail finds the same file);
     anything else goes to the network and is not kept */
  e.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(req, { ignoreSearch: true }).then(function (hit) { return hit || fetch(req); });
  }));
});
