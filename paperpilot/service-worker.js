// Static files only. No cache entry can come from an uploaded document.
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      for (let i = 0; i < paths.length; i += 12)
        await cache.addAll(
          paths
            .slice(i, i + 12)
            .map((x) => new Request(x, { cache: "reload" })),
        );
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("pp-") && k !== version) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    u.origin === location.origin &&
    e.request.method === "GET" &&
    paths.includes(u.pathname) &&
    !u.search
  )
    e.respondWith(
      caches
        .open(version)
        .then(
          async (cache) => (await cache.match(u.pathname)) || fetch(e.request),
        ),
    );
});
