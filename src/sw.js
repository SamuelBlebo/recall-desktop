// Service worker for the installable web app. Built by the "service-worker" plugin in
// vite.config.ts, which fills in VERSION and the list of files to keep for offline use.
// Card data is not handled here: it lives in IndexedDB and Firestore's offline cache.

const VERSION = "__VERSION__";
const PRECACHE = __PRECACHE__;
const CACHE = `recall-${VERSION}`;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
});

// Old versions' files are removed once this version takes over.
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("recall-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page asks for this when the person taps "Update".
self.addEventListener("message", (e) => {
  if (e.data === "skipWaiting") self.skipWaiting();
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // only our own files; Firebase and other services talk to the network directly
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  // pages: newest from the network, the saved copy when offline
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) caches.open(CACHE).then((c) => c.put("/index.html", res.clone()));
          return res;
        })
        .catch(() => caches.match("/index.html")),
    );
    return;
  }

  // built files never change under the same name, so the saved copy is always right
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && url.pathname.startsWith("/assets/")) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
