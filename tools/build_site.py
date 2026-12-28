# copy the game into the GitHub Pages repo, add the home-screen app bits and make the offline cache list
#   python3 build_site.py GAME_FOLDER [WEBSITE_FOLDER]   the live website (without a second folder: this project)
#   python3 build_site.py --test [GAME_FOLDER]           the test version "Europe TEST" into test/ of this project
import shutil, json, hashlib, os, re, sys
T=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(T); a=sys.argv[1:]
TEST='--test' in a; a=[x for x in a if x!='--test']
if not a and not TEST: sys.exit('usage: python3 build_site.py <folder with the working copy of the game> [folder of the website]\n       python3 build_site.py --test [folder with the working copy]\nThe first form OVERWRITES the website files. Without a second folder it writes into this project.')
if TEST: G=a[0] if a else '/home/claude/dev/game'; S=a[1] if len(a)>1 else os.path.join(ROOT,'test')
else: G=a[0]; S=a[1] if len(a)>1 else ROOT
NAME='Europe TEST' if TEST else 'Europe 2026'
PRE='eu2026-test-' if TEST else 'eu2026-'   # the names of the offline copies begin with this
read=lambda *p: open(os.path.join(*p),encoding='utf-8').read()
def write(f,s): open(os.path.join(S,f),'w',encoding='utf-8').write(s)
def swap(s,old,new):
    assert s.count(old)==1,('the text to replace must be there once:',old[:80],s.count(old)); return s.replace(old,new)

p=read(G,'index.html')
files=['index.html']+re.findall(r'<script src="([^"]+)"',p)+['map.json','world.json']   # the list of files is the one in index.html
os.makedirs(S,exist_ok=True)
if TEST:   # nothing from an older test version may stay
    for f in os.listdir(S): os.remove(os.path.join(S,f))
for f in files: shutil.copy(os.path.join(G,f), os.path.join(S,f))
if not TEST and os.path.abspath(S)!=ROOT:
    for f in ['manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png']: shutil.copy(os.path.join(ROOT,f), os.path.join(S,f))
if TEST:
    # own names for everything the game keeps on the phone, so the test never touches the save of the real game
    c=swap(read(G,'core.js'),"const STORE = 'eu2026';","const STORE = 'eu2026-test';"); v=re.search(r"const VERSION = '([^']+)';",c)
    write('core.js', swap(c,v[0],f"const VERSION = '{v[1]} test';"))
    for f in files:
        if f.endswith('.js') and f!='core.js': assert "'eu2026" not in read(S,f) and '"eu2026' not in read(S,f), f+' keeps something on the phone without STORE'
    p=swap(p,'<title>Europe 2026</title>','<title>Europe TEST</title>')
    p=swap(p,'<h1>Europe <span>2026</span></h1>','<h1>Europe <span>TEST</span></h1>')
    # one letter: the word TEST pushed numbers out of the top bar
    p=swap(p,'<span id="pname"></span></div>','<span id="pname"></span><b id="tmark">T</b></div>')
    p=p.replace('</style>','#tmark{margin-left:5px;padding:1px 4px;border-radius:3px;background:#ff7a00;color:#0a141d;font:700 11px/1.35 Barlow Condensed,sans-serif;flex:none}\n</style>',1)
    for n in (180,192,512): shutil.copy(os.path.join(T,'test_icons',f'icon-{n}.png'), os.path.join(S,f'icon-{n}.png'))
    m=json.loads(read(ROOT,'manifest.webmanifest')); m['name']=m['short_name']=NAME; write('manifest.webmanifest',json.dumps(m,indent=1))
p=swap(p,'<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">','''<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="'''+NAME+'''">
<meta name="theme-color" content="#0a141d">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">''')
p=swap(p,'<link rel="icon" href="data:,">','<link rel="icon" href="icon-192.png">')
p=swap(p,'</body>','''<script>if ("serviceWorker" in navigator) {
  // a new version is fetched in the background as one complete set; then it opens at once from an untouched start screen, or from the Game menu
  const sw = navigator.serviceWorker, had = !!sw.controller && sw.controller.scriptURL === new URL("sw.js", location.href).href; let touched = false; addEventListener("pointerdown", () => { touched = true; }, { once: true, capture: true });
  sw.addEventListener("controllerchange", () => { if (!had || window.__newVersion) return; window.__newVersion = true; if (!touched && document.getElementById("start").style.display !== "none") location.reload(); else if (typeof G !== "undefined" && G) UI.notify("A new version of the game is ready. Open it from the Game menu, or next time you start.", "info"); });
  addEventListener("load", () => sw.register("sw.js", { updateViaCache: "none" }).catch(() => {}));
}</script>\n</body>''')
write('index.html',p)

cache=['./']+files+['manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png']
h=hashlib.sha1(b''.join(open(os.path.join(S,f),'rb').read() for f in cache if f!='./')).hexdigest()[:10]
# the real game and the test version share one address, so each deletes only its own old copies
MINE="k.startsWith('eu2026-test-')" if TEST else "k.startsWith('eu2026-') && !k.startsWith('eu2026-test-')"
write('sw.js',"""// NAME: keeps the game on the phone so it opens without internet
const CACHE = 'PREHASH', FONTS = 'PREfonts';
const FILES = LIST;
// every version is stored as one complete set, straight from the server, so old and new files can never mix
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
// only its own old copies are deleted: the real game and the test version live at the same address
const mine = k => MINE;
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => mine(k) && k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(req, { ignoreSearch: true })) || fetch(req)));
  } else if (/fonts\\.(googleapis|gstatic)\\.com/.test(url.host)) {
    e.respondWith(caches.open(FONTS).then(async c => { const hit = await c.match(req); if (hit) return hit; const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }));
  }
});
""".replace('NAME',NAME).replace('MINE',MINE).replace('PREHASH',PRE+h).replace('PREfonts',PRE+'fonts').replace('LIST',json.dumps(cache,ensure_ascii=False)))
print(NAME,'in',S,'cache',PRE+h)
