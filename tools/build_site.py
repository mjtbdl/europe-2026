# copy the game into the GitHub Pages repo, add the home-screen app bits and refresh the offline cache list
import shutil, json, hashlib, os, re
import sys
if len(sys.argv)<2: sys.exit('usage: python3 build_site.py <folder with the working copy of the game> [folder of the website]\nThis OVERWRITES the website files. Without a second folder it writes into this project.')
G=sys.argv[1]; S=sys.argv[2] if len(sys.argv)>2 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
files=['index.html','core.js','world.js','names.js','sim.js','ai.js','render.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js','ui.js','ui2.js','ui3.js','ui4.js','guide.js','map.json','world.json']
for f in files: shutil.copy(os.path.join(G,f), os.path.join(S,f))
p=open(os.path.join(S,'index.html')).read()
old='<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">'
assert old in p
p=p.replace(old,'''<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Europe 2026">
<meta name="theme-color" content="#0a141d">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">''')
p=p.replace('<link rel="icon" href="data:,">','<link rel="icon" href="icon-192.png">')
p=p.replace('</body>','''<script>if ("serviceWorker" in navigator) {
  // a new version is fetched in the background as one complete set; then it opens at once from an untouched start screen, or from the Game menu
  const had = !!navigator.serviceWorker.controller; let touched = false; addEventListener("pointerdown", () => { touched = true; }, { once: true, capture: true });
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!had || window.__newVersion) return; window.__newVersion = true; if (!touched && document.getElementById("start").style.display !== "none") location.reload(); else if (typeof G !== "undefined" && G) UI.notify("A new version of the game is ready. Open it from the Game menu, or next time you start.", "info"); });
  addEventListener("load", () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {}));
}</script>\n</body>''')
open(os.path.join(S,'index.html'),'w').write(p)
cache=['./']+files+['manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png']
h=hashlib.sha1(b''.join(open(os.path.join(S,f),'rb').read() for f in cache if f!='./')).hexdigest()[:10]
sw=open(os.path.join(S,'sw.js')).read()
sw=re.sub(r"const CACHE = 'eu2026-[0-9a-f]+';", f"const CACHE = 'eu2026-{h}';", sw)
sw=re.sub(r"const FILES = \[[^\]]*\];", "const FILES = " + json.dumps(cache, ensure_ascii=False).replace('","', '", "') + ";", sw)
open(os.path.join(S,'sw.js'),'w').write(sw)
print('cache', h)
