// Cache-first: semua aset satu versi. NAIKKAN CACHE setiap kali ada file yang berubah.
const CACHE = 'fasting-v16'
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'core.wasm', 'css/app.css', 'css/sky.css', 'js/sky.js', 'js/sync-merge.js', 'js/adapters/google-sync.js', 'js/views/google.js',
  'js/app.js', 'js/bridge.js', 'js/calendar.js', 'js/records.js', 'js/location.js', 'js/theme.js',
  'js/adapters/db.js', 'js/adapters/prayer-api.js', 'js/adapters/notify.js',
  'js/views/home.js', 'js/views/plans.js', 'js/views/qadha.js', 'js/views/recap.js', 'js/views/settings.js',
  'icons/icon.svg']
// Ikon PNG dipisah: kalau belum disalin, aplikasi tetap bisa offline.
const ICONS = ['icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png']
const fresh = file => new Request(file, { cache: 'reload' })

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.addAll(FILES.map(fresh))
    await Promise.allSettled(ICONS.map(icon => cache.add(fresh(icon))))
    await self.skipWaiting()
  }))
})

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('fasting-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
))

// Klik notifikasi membawa aplikasi ke depan.
self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil(self.clients.matchAll({ type: 'window' })
    .then(list => (list[0] ? list[0].focus() : self.clients.openWindow('./'))))
})

self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' })
    if (hit) return hit
    try {
      return await fetch(req)
    } catch (err) {
      if (req.mode === 'navigate') return (await cache.match('index.html')) ?? Response.error()
      throw err
    }
  }))
})
