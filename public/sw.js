// Service worker SeriesBoxd
// - Pages (HTML) : réseau d'abord, cache seulement hors-ligne → jamais bloqué sur une vieille version
// - Fichiers /assets/ (JS/CSS avec un hash dans le nom) : cache d'abord, ils ne changent jamais
// - Icônes / manifest : cache d'abord, mis à jour en arrière-plan
// - /api/tmdb (fiches, épisodes) : réseau d'abord, copie gardée pour le hors-ligne (500 réponses max)
// - Affiches TMDB (image.tmdb.org) : cache d'abord (300 images max, les plus anciennes retirées)
// - Supabase et le reste de /api : jamais interceptés (toujours le réseau)
const CACHE = "seriesboxd-v2";
const TMDB_CACHE = "seriesboxd-tmdb-v1";
const IMG_CACHE = "seriesboxd-img-v1";
const KEEP = [CACHE, TMDB_CACHE, IMG_CACHE];

// Retire les entrées les plus anciennes au-delà de max
async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}
// Range une réponse en la remettant en fin de liste (= la plus récente)
async function store(name, req, res, max) {
  const cache = await caches.open(name);
  await cache.delete(req);
  await cache.put(req, res);
  await trim(name, max);
}
const PRECACHE = ["/", "/manifest.json", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Affiches et images TMDB : cache d'abord, gardées pour le hors-ligne
  if (url.hostname === "image.tmdb.org") {
    e.respondWith(
      caches.open(IMG_CACHE).then((c) => c.match(req.url)).then((cached) =>
        cached ||
        fetch(req.url, { mode: "cors" })
          .then((res) => {
            if (res.ok) store(IMG_CACHE, req.url, res.clone(), 300);
            return res;
          })
          .catch(() => fetch(req))
      )
    );
    return;
  }

  // Données TMDB : réseau d'abord ; sans réseau, la dernière réponse gardée
  if (url.origin === self.location.origin && url.pathname.startsWith("/api/tmdb/")) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) store(TMDB_CACHE, req, res.clone(), 500);
          return res;
        })
        .catch(() => caches.open(TMDB_CACHE).then((c) => c.match(req)).then((cached) => cached || Response.error()))
    );
    return;
  }

  // Autre domaine (Supabase…) ou reste de l'API → on laisse passer
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // Navigation (ouverture de l'app / d'une page) : réseau d'abord
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("/", copy));
          return res;
        })
        .catch(() => caches.match("/"))
    );
    return;
  }

  // Fichiers versionnés de Vite : cache d'abord
  if (url.pathname.startsWith("/assets/")) {
    e.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
      )
    );
    return;
  }

  // Autres fichiers statiques (icônes, manifest) : cache, puis mise à jour en arrière-plan
  e.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
