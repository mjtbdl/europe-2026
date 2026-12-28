# copy the game into the GitHub Pages repo, add the home-screen app bits and make the offline cache list
#   python3 build_site.py GAME_FOLDER [WEBSITE_FOLDER]   the live website (without a second folder: this project)
import shutil, json, hashlib, os, re, sys
T=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(T); a=sys.argv[1:]
if not a: sys.exit('usage: python3 build_site.py <folder with the working copy of the game> [folder of the website]\nThis OVERWRITES the website files. Without a second folder it writes into this project.')
G=a[0]; S=a[1] if len(a)>1 else ROOT; NAME='Europe 2026'
read=lambda *p: open(os.path.join(*p),encoding='utf-8').read()
def write(f,s): open(os.path.join(S,f),'w',encoding='utf-8').write(s)
def swap(s,old,new):
    assert s.count(old)==1,('the text to replace must be there once:',old[:80],s.count(old)); return s.replace(old,new)

p=read(G,'index.html')
files=['index.html']+re.findall(r'<link rel="stylesheet" href="([^":]+)"',p)+re.findall(r'<script src="([^"]+)"',p)+['map.json','world.json']   # the list of files is the one in index.html
for d in ('data','fonts'):   # the pictures of the map and the letters: the whole folders, and nothing older stays in them
    files+=[d+'/'+f for f in sorted(os.listdir(os.path.join(G,d)))]
    if os.path.abspath(S)!=os.path.abspath(G): shutil.rmtree(os.path.join(S,d),ignore_errors=True)
    os.makedirs(os.path.join(S,d),exist_ok=True)
for f in files: shutil.copy(os.path.join(G,f), os.path.join(S,f))
if os.path.abspath(S)!=ROOT:
    for f in ['manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png']: shutil.copy(os.path.join(ROOT,f), os.path.join(S,f))
p=swap(p,'<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">','''<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="'''+NAME+'''">
<meta name="theme-color" content="#2b2d2f">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">''')
p=swap(p,'<link rel="icon" href="data:,">','<link rel="icon" href="icon-192.png">')
p=swap(p,'</body>','''<script>if ("serviceWorker" in navigator) {
  // a new version is fetched in the background as one complete set; then it opens at once from an untouched start screen, or from the page Game
  const sw = navigator.serviceWorker, had = !!sw.controller && sw.controller.scriptURL === new URL("sw.js", location.href).href; let touched = false; addEventListener("pointerdown", () => { touched = true; }, { once: true, capture: true });
  sw.addEventListener("controllerchange", () => { if (!had || window.__newVersion) return; window.__newVersion = true; if (!touched && typeof Start !== "undefined" && Start.on) location.reload(); else if (typeof G !== "undefined" && G) UI.notify("A new version of the game is ready. Press the flag at the top left to open it, or it opens next time you start.", "info"); });
  addEventListener("load", () => sw.register("sw.js", { updateViaCache: "none" }).catch(() => {}));
  // "Europe TEST" is gone since version 1.1: what it left on the phone goes too, and nothing else
  try { for (const k of Object.keys(localStorage)) if (/^eu2026-test[-.]/.test(k)) localStorage.removeItem(k); } catch (e) { }
  if (window.caches) caches.keys().then(ks => ks.filter(k => k.startsWith("eu2026-test-")).forEach(k => caches.delete(k))).catch(() => {});
  sw.getRegistrations().then(rs => rs.filter(r => r.scope === new URL("test/", location.href).href).forEach(r => r.unregister())).catch(() => {});
}</script>\n</body>''')
write('index.html',p)

cache=['./']+files+['manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png']
h=hashlib.sha1(b''.join(open(os.path.join(S,f),'rb').read() for f in cache if f!='./')).hexdigest()[:10]
write('sw.js',"""// NAME: keeps the game on the phone so it opens without internet
const CACHE = 'PREHASH';
const FILES = LIST;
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
""".replace('NAME',NAME).replace('PREHASH','eu2026-'+h).replace('LIST',json.dumps(cache,ensure_ascii=False)))
print(NAME,'in',S,'cache','eu2026-'+h)
