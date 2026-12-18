const offlineCache = "dodaily-offline-v1"
const offlinePage = "/offline.html"

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(offlineCache)
    await cache.add(new Request(offlinePage, { cache: "reload" }))
    await self.skipWaiting()
  })())
})

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("dodaily-offline-") && key !== offlineCache) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})

self.addEventListener("fetch", event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== "GET" || request.mode !== "navigate" || url.origin !== self.location.origin) return
  if (!/^\/(?:dashboard(?:\/.*)?|signin|signup)?$/.test(url.pathname)) return
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(offlineCache)
    return await cache.match(offlinePage) || Response.error()
  }))
})
