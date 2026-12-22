/* Offline cache for AEGIS RUN. Network-first, cache fallback. Registered in production only. */
const CACHE = "aegis-run-v2";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.startsWith("aegis-run-") && key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Scope-relative so it works at "/" and under a subpath like "/aegis-run/".
  const base = new URL(self.registration.scope).pathname;
  if (url.pathname.startsWith(base + "api") || url.pathname.startsWith(base + "__grok")) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        // Page loads skip the browser's HTTP cache so a new deploy shows up straight away.
        const fresh = req.mode === "navigate" ? await fetch(req.url, { cache: "no-cache", credentials: "same-origin" }) : await fetch(req);
        if (fresh && fresh.ok && fresh.type === "basic") {
          await cache.put(req, fresh.clone());
        }
        return fresh;
      } catch {
        const hit = await cache.match(req);
        if (hit) return hit;
        if (req.mode === "navigate") {
          const home = await cache.match(self.registration.scope);
          if (home) return home;
        }
        throw new Error("offline");
      }
    })(),
  );
});
