// La météo de Léo : service worker minimal.
// Il rend l'app installable comme une vraie app et garde la dernière version pour l'afficher hors connexion.
const CACHE = "lameteodeleo-v5";
const BASE = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).catch(() => {}));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Télécharge la dernière version de l'appli, la garde, et prévient l'appli ouverte si elle a changé
let changement = 0;
async function verifier(req, cle, clientId) {
  // Une requête de navigation ne peut pas être recopiée avec des options : on redemande l'adresse elle-même
  const r = await fetch(typeof req === "string" ? req : req.url, { cache: "no-cache", credentials: "same-origin" });
  if (!r.ok || r.redirected || r.type !== "basic") return r;
  const c = await caches.open(CACHE), ancienne = await c.match(cle, { ignoreSearch: true });
  const neuf = await r.clone().text(), avant = ancienne ? await ancienne.text() : null;
  await c.put(cle, r.clone());
  if (avant !== null && avant !== neuf) {
    changement = Date.now();
    // L'appli vient peut-être d'ouvrir : on la prévient maintenant, et elle redemande aussi d'elle-même (« pret »)
    for (const attente of [0, 1500, 4000]) {
      await new Promise(ok => setTimeout(ok, attente));
      const L = await self.clients.matchAll({ type: "window" });
      L.forEach(cl => cl.postMessage({ type: "nouvelle-version" }));
    }
  }
  return r;
}
// L'appli demande une vérification (retour sur l'appli après un long moment)
self.addEventListener("message", e => {
  if (e.data && e.data.type === "pret" && changement && Date.now() - changement < 60000 && e.source) { e.source.postMessage({ type: "nouvelle-version" }); return; }
  if (e.data && e.data.type === "verifier") e.waitUntil(verifier(new URL("./", self.registration.scope).href, "/", null).catch(() => {}));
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
    const appli = url.pathname === "/" || url.pathname.endsWith("/index.html");
    if (appli) {
      // L'appli : la copie gardée s'affiche tout de suite ; la dernière version se télécharge en même temps
      // et, si elle a changé, l'appli est prévenue et se recharge (voir « nouvelle-version » dans la page)
      const cleNav = url.pathname.endsWith("/") ? url.pathname : e.request;
      const maj = verifier(e.request, cleNav, e.resultingClientId || e.clientId);
      e.waitUntil(maj.catch(() => {}));
      e.respondWith(caches.match(cleNav, { ignoreSearch: true }).then(c => c || maj.then(r => r || fetch(e.request))).catch(() => caches.match("./")));
    } else {
      // Les pages des communes contiennent les prévisions : toujours la version du réseau
      e.respondWith(fetch(e.request).then(r => { if (r.ok && !r.redirected && r.type === "basic") { const copie = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copie)); } return r; })
        .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("./"))));
    }
    return;
  }
  e.respondWith(
    (frais ? fetch(url.href, { cache: "no-cache", credentials: "same-origin" }) : fetch(e.request))
      .then(r => { if (r.redirected) return Response.redirect(r.url, 302); if (r.ok) { const copie = r.clone(); caches.open(CACHE).then(c => c.put(cle, copie)); } return r; })
      .catch(() => caches.match(cle, { ignoreSearch: true }))
  );
});
