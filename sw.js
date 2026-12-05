/* Service worker de « Bus nantais en direct » : ouverture rapide et hors connexion de la page.
   Seuls les fichiers de la page sont mis en cache ; les données temps réel passent toujours par le réseau. */
const VERSION = "__VERSION__", CACHE = "bus-nantes-" + VERSION;
const COQUILLE = ["./", "manifest.webmanifest", "icone-192.png", "icone-512.png",
  "vendor/maplibre-gl.js", "vendor/maplibre-gl.css",
  "polices/inter-latin.woff2", "polices/inter-latin-ext.woff2",
  "polices/inter-tight-latin.woff2", "polices/inter-tight-latin-ext.woff2"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(COQUILLE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(noms => Promise.all(noms.filter(n => n.startsWith("bus-nantes-") && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return; // flux, itinéraires, fond de carte : réseau uniquement
  if (r.mode === "navigate") {
    // page : toujours la version la plus récente, la copie en cache ne sert que hors connexion
    e.respondWith(fetch(r).then(rep => {
      if (rep.ok) { const copie = rep.clone(); caches.open(CACHE).then(c => c.put("./", copie)); }
      return rep;
    }).catch(() => caches.match("./")));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(m => m || fetch(r)));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true })
    .then(fen => fen.length ? fen[0].focus() : self.clients.openWindow("./")));
});
