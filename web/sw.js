// Keeps a copy of the website, so lessons, quizzes and exams work without internet. AI requests are never kept.
const NAME = 'meso-1', FIRST = ['/', '/app.webmanifest', '/icon-192.png']
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FIRST)).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('meso-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())))

const keep = async (key, r) => { if (r.ok && r.type === 'basic') await (await caches.open(NAME)).put(key, r.clone()); return r }
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/health') return
  if (e.request.mode === 'navigate') {
    // The newest version when the connection is good, the copy after three seconds or without internet.
    if (u.pathname !== '/') return
    const fresh = fetch(e.request).then(r => keep('/', r))
    e.waitUntil(fresh.catch(() => {}))
    e.respondWith((async () => {
      const old = await caches.match('/')
      if (!old) return fresh
      return Promise.race([fresh.catch(() => old), new Promise(ok => setTimeout(() => ok(old), 3000))])
    })())
    return
  }
  const fresh = fetch(e.request).then(r => keep(u.pathname, r))
  e.waitUntil(fresh.catch(() => {}))
  e.respondWith(caches.match(u.pathname).then(old => old ?? fresh))
})
