// Europe 2026: keeps the game on the phone so it opens without internet
const CACHE = 'eu2026-f32a41ec8b';
const FILES = ["./", "index.html", "core.js", "world.js", "names.js", "sim.js", "ai.js", "render.js", "econ.js", "politics.js", "society.js", "events.js", "ops.js", "claims.js", "local.js", "world2.js", "politics2.js", "regimes.js", "society2.js", "military2.js", "economy2.js", "events2.js", "peace.js", "ui.js", "ui2.js", "ui3.js", "ui4.js", "map.json", "world.json", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // the game files: from the phone first, refreshed in the background when online
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req, { ignoreSearch: true });
      const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
  } else if (/fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    e.respondWith(caches.open(CACHE).then(async c => { const hit = await c.match(req); if (hit) return hit; try { const r = await fetch(req); c.put(req, r.clone()); return r; } catch (x) { return hit || Response.error(); } }));
  }
});
