// Europe 2026: keeps the game on the phone so it opens without internet
const CACHE = 'eu2026-dd942b9333';
const FILES = ["./", "index.html", "style.css", "data.js", "core.js", "world.js", "names.js", "timed.js", "news.js", "res.js", "sim.js", "battle.js", "sea.js", "ai.js", "flags.js", "look.js", "marks.js", "render.js", "signs.js", "econ.js", "politics.js", "society.js", "events.js", "ops.js", "claims.js", "local.js", "world2.js", "politics2.js", "regimes.js", "society2.js", "military2.js", "economy2.js", "cities.js", "events2.js", "peace.js", "nation.js", "passage.js", "armies.js", "landing.js", "causes.js", "deals.js", "pressure.js", "talks.js", "after.js", "paths.js", "stories.js", "history.js", "influence.js", "loans.js", "unions.js", "trade.js", "ways.js", "tradewar.js", "home.js", "research.js", "icons.js", "start.js", "cards.js", "danger.js", "ui.js", "hands.js", "ui2.js", "ui3.js", "ui4.js", "ui5.js", "ui6.js", "ui7.js", "ui8.js", "ui9.js", "ui10.js", "ui11.js", "ui12.js", "ui13.js", "ui14.js", "ui15.js", "guide.js", "map.json", "world.json", "data/base.webp", "data/citynames.json", "data/coast.webp", "data/coast1.webp", "data/countries.json", "data/cultures.json", "data/detail.webp", "data/far.webp", "data/forms.webp", "data/goals.json", "data/green.webp", "data/hills.webp", "data/home.json", "data/influence.json", "data/mapnames.json", "data/mid.webp", "data/research.json", "data/rivers.json", "data/rules.json", "data/shade.webp", "data/start.json", "data/stories.json", "data/trade.json", "data/valley.webp", "data/wood.webp", "fonts/LICENSE.txt", "fonts/fira-Bold.woff2", "fonts/fira-Italic.woff2", "fonts/fira-Medium.woff2", "fonts/fira-Regular.woff2", "fonts/fira-SemiBold.woff2", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png"];
// every version is stored as one complete set, straight from the server, so old and new files can never mix
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('eu2026-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(req, { ignoreSearch: true })) || fetch(req)));
  }
});
