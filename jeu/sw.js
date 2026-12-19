/* Service worker de Rebondor : le jeu fonctionne entièrement hors connexion. */
const VERSION = "__VERSION__", CACHE = "rebondor-" + VERSION;
const FICHIERS = ["./", "jeu.js", "manifest.webmanifest", "icone-192.png", "icone-512.png", "lilita-one.woff2"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(noms => Promise.all(noms.filter(n => n.startsWith("rebondor-") && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  // réseau d'abord (pour recevoir les mises à jour), cache si hors connexion
  e.respondWith(fetch(r).then(rep => {
    if (rep.ok) { const copie = rep.clone(); caches.open(CACHE).then(c => c.put(r.mode === "navigate" ? "./" : r, copie)); }
    return rep;
  }).catch(() => caches.match(r.mode === "navigate" ? "./" : r, { ignoreSearch: true })));
});
