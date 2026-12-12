/*
 * Service worker of the installed application. It does one thing: without
 * network, show /hors-ligne.html instead of the error page of the browser
 * (the application has no address bar). Pages are never kept: the
 * collection on screen is always the current one.
 * Change the version when hors-ligne.html changes.
 */
const CACHE = 'bricotheque-hors-ligne-v1'
const OFFLINE_PAGE = '/hors-ligne.html'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_PAGE, { cache: 'reload' })))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate' || event.request.method !== 'GET') return
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE_PAGE)))
})
