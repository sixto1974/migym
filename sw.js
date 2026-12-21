// Service worker: la app funciona sin conexión y recuerda las fotos que ya has visto.
const VERSION = "migym-v2";
const FOTOS = "migym-fotos";
const BASE = ["./", "index.html", "styles.css", "data.js", "app.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/favicon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(BASE.map((u) => new Request(u, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith("migym-") && k !== VERSION && k !== FOTOS)
      .map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function fotoEnCache(req) {
  const cache = await caches.open(FOTOS);
  const guardada = await cache.match(req);
  if (guardada) return guardada;
  const res = await fetch(req);
  if (res && (res.ok || res.type === "opaque")) {
    cache.put(req, res.clone());
    const claves = await cache.keys();
    if (claves.length > 700) await cache.delete(claves[0]);
  }
  return res;
}

async function appEnCache(req) {
  const cache = await caches.open(VERSION);
  const guardada = await cache.match(req, { ignoreSearch: true });
  const red = fetch(req).then((res) => {
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  }).catch(() => null);
  if (guardada) return guardada;
  const res = await red;
  if (res) return res;
  if (req.mode === "navigate") return (await cache.match("index.html")) || Response.error();
  return Response.error();
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname === "raw.githubusercontent.com") e.respondWith(fotoEnCache(req));
  else if (url.origin === self.location.origin) e.respondWith(appEnCache(req));
});
