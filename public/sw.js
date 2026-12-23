// Keeps the caregiver's page working without a connection. Only /centre/ registers this, and only the files that page needs are kept.
const NAME = 'centre-2'
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(NAME), page = await fetch('/centre/', { cache: 'reload' }), html = await page.clone().text()
  await c.put('/centre/', page)
  const files = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1]), more = []
  for (const f of files.filter(f => f.endsWith('.css'))) more.push(...[...(await (await fetch(f)).text()).matchAll(/url\((\/assets\/[^)]+?\.woff2)\)/g)].map(m => m[1]))
  await c.addAll([...new Set([...files, ...more])])
  await Promise.allSettled(['sw', 'vi', 'bn', 'es', 'fr', 'pt', 'hi', 'ur', 'id', 'tl', 'ar'].map(l => c.add(`/lang/${l}.json`)))
  await self.skipWaiting()
})()))
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('centre-') && k !== NAME) await caches.delete(k); await self.clients.claim() })()))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return
  const page = u.pathname === '/centre/' || u.pathname === '/centre/index.html'
  if (!page && !u.pathname.startsWith('/assets/') && !u.pathname.startsWith('/lang/')) return
  const key = page ? '/centre/' : e.request
  e.respondWith((async () => {
    const c = await caches.open(NAME), kept = await c.match(key)
    if (kept && !page) return kept // these files never change under the same name
    try { const r = await fetch(e.request); if (r.ok) await c.put(key, r.clone()); return r } catch (err) { if (kept) return kept; throw err }
  })())
})
