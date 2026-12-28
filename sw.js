// Europe 2026: keeps the game on the phone so it opens without internet
const CACHE = 'eu2026-dc766b643f', FONTS = 'eu2026-fonts';
const FILES = ["./", "index.html", "core.js", "world.js", "names.js", "timed.js", "news.js", "res.js", "sim.js", "sea.js", "ai.js", "render.js", "signs.js", "econ.js", "politics.js", "society.js", "events.js", "ops.js", "claims.js", "local.js", "world2.js", "politics2.js", "regimes.js", "society2.js", "military2.js", "economy2.js", "events2.js", "peace.js", "nation.js", "passage.js", "ui.js", "ui2.js", "ui3.js", "ui4.js", "ui5.js", "guide.js", "map.json", "world.json", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png"];
// every version is stored as one complete set, straight from the server, so old and new files can never mix
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
// only its own old copies are deleted: the real game and the test version live at the same address
const mine = k => k.startsWith('eu2026-') && !k.startsWith('eu2026-test-');
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => mine(k) && k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(req, { ignoreSearch: true })) || fetch(req)));
  } else if (/fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    e.respondWith(caches.open(FONTS).then(async c => { const hit = await c.match(req); if (hit) return hit; const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }));
  }
});
