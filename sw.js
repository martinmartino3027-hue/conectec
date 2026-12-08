// Service worker de CONECTEC APP: guarda la pantalla para que abra rápido.
// La pantalla siempre se pide primero a internet (así las versiones nuevas llegan solas);
// si no hay señal, se usa la última guardada. Los datos (servidor de Google) nunca se guardan acá.
const CACHE = "conectec-20261208-685a8ffc";
const ARCHIVOS = ["./", "index.html", "manifest.webmanifest", "icon-192-v2.png", "icon-512-v2.png", "icon-maskable-512-v2.png", "apple-touch-icon-v2.png", "favicon-32-v2.png",
  "avisos/urgente.jpg", "avisos/felicitaciones.jpg", "avisos/capacitacion.jpg", "avisos/clima.jpg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.endsWith("version.txt")) return;
  const esPantalla = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("index.html");
  if (esPantalla) {
    e.respondWith(fetch(req).then((r) => {
      const copia = r.clone();
      caches.open(CACHE).then((c) => c.put("index.html", copia));
      return r;
    }).catch(() => caches.match("index.html")));
    return;
  }
  e.respondWith(caches.match(req).then((r) => r || fetch(req)));
});

// ---------- Notificaciones (las manda el servidor por Firebase; llegan aunque la app esté cerrada) ----------
// El aviso viene como datos: {titulo, texto, ir}. ir = lo que abre la app al tocarlo (pizarra, combustible, pedidos).
self.addEventListener("push", (e) => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch { p = {}; }
  const d = p.data || {}, n = p.notification || {};
  const titulo = d.titulo || n.title || "CONECTEC";
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.texto || n.body || "", icon: "icon-192-v2.png", lang: "es-AR",
    data: { ir: d.ir || "" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const ir = (e.notification.data && e.notification.data.ir) || "";
  const url = new URL(ir ? "./?ir=" + encodeURIComponent(ir) : "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ventanas) => {
    const abierta = ventanas.find((v) => v.url.startsWith(self.registration.scope));
    if (abierta) { abierta.postMessage({ tipo: "notificacion", ir }); return abierta.focus(); }
    return self.clients.openWindow(url);
  }));
});
