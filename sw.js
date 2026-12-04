// Guarda las apps en el teléfono o computadora para que abran sin internet (administrador y fletero).
// La API (otro dominio) nunca pasa por aquí: va directo a la red.
const CACHE = "vhpp-app-v6";
const PRECACHE = ["./", "./index.html", "./fletes.html", "./alimentacion.html", "./manifest-fletes.webmanifest", "./manifest-alimentacion.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", e => {
  // Cada archivo por separado: si uno falla no se cae la instalación.
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(PRECACHE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  if (new URL(req.url).origin !== location.origin) return;
  e.respondWith(redPrimeroConRespaldo(req));
});

function sinRedireccion(resp) {
  if (!resp.redirected) return resp;
  return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers: resp.headers });
}

// Con internet baja la versión nueva (y la guarda); sin internet o con señal lenta (4 s) usa la guardada.
async function redPrimeroConRespaldo(req) {
  const cache = await caches.open(CACHE);
  try {
    const resp = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error("lento")), 4000))]);
    if (resp && resp.ok) cache.put(req, resp.clone());
    return sinRedireccion(resp);
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return sinRedireccion(hit);
    if (req.mode === "navigate") {
      const p = new URL(req.url).pathname;
      const f = await cache.match(/fletes/.test(p) ? "./fletes.html" : /alimentacion/.test(p) ? "./alimentacion.html" : "./index.html");
      if (f) return sinRedireccion(f);
    }
    return Response.error();
  }
}
