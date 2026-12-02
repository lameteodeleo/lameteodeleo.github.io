// La météo de Léo : service worker minimal.
// Il rend l'app installable comme une vraie app et garde la dernière version pour l'afficher hors connexion.
const CACHE = "lameteodeleo-v4";
const BASE = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).catch(() => {}));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Toujours le réseau d'abord (prévisions fraîches), la copie gardée seulement si le réseau ne répond pas
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const cle = url.pathname.endsWith("/data/meteo.json") ? url.origin + url.pathname : e.request;
  // La page et les prévisions : on redemande toujours la dernière version (sans la copie gardée par le navigateur)
  const frais = e.request.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith(".html") || url.pathname.endsWith("/data/meteo.json");
  // Ouverture d'une page : la copie gardée s'affiche tout de suite (ouverture instantanée), et la dernière version
  // se télécharge en arrière-plan pour la prochaine ouverture. Les prévisions, elles, sont toujours redemandées (voir plus bas).
  // On laisse le navigateur suivre lui-même les redirections (sinon Safari affiche une erreur).
  if (e.request.mode === "navigate") {
    const cleNav = url.pathname.endsWith("/") ? url.pathname : e.request;
    const reseau = fetch(e.request)
      .then(r => { if (r.ok && !r.redirected && r.type === "basic") { const copie = r.clone(); caches.open(CACHE).then(c => c.put(cleNav, copie)); } return r; });
    // Seulement l'appli elle-même (ses prévisions arrivent à part) ; les pages des communes, qui contiennent les prévisions, restent toujours fraîches
    const appli = url.pathname === "/" || url.pathname.endsWith("/index.html");
    if (appli) {
      e.waitUntil(reseau.catch(() => {}));
      e.respondWith(caches.match(cleNav, { ignoreSearch: true }).then(c => c || reseau).catch(() => caches.match("./")));
    } else {
      e.respondWith(reseau.catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("./"))));
    }
    return;
  }
  e.respondWith(
    (frais ? fetch(url.href, { cache: "no-cache", credentials: "same-origin" }) : fetch(e.request))
      .then(r => { if (r.redirected) return Response.redirect(r.url, 302); if (r.ok) { const copie = r.clone(); caches.open(CACHE).then(c => c.put(cle, copie)); } return r; })
      .catch(() => caches.match(cle, { ignoreSearch: true }))
  );
});
