# the offline copy: sw.js gets a new name whenever a file of the game has changed, so that phones fetch the new version
#   python3 tools/sw.py          says whether sw.js fits the files
#   python3 tools/sw.py write    writes the new name
import re,json,hashlib,sys,os
S=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); p=os.path.join(S,'sw.js'); t=open(p,encoding='utf-8').read()
old=re.search(r'eu2026-([0-9a-f]{10})',t)[1]; L=json.loads(re.search(r'const FILES = (\[.*?\]);',t)[1]); page=open(os.path.join(S,'index.html'),encoding='utf-8').read()
need=re.findall(r'<link rel="stylesheet" href="([^":]+)"',page)+re.findall(r'<script src="([^"]+)"',page)+[d+'/'+f for d in ('data','data/art','fonts') for f in sorted(os.listdir(os.path.join(S,d))) if os.path.isfile(os.path.join(S,d,f))]
miss=[f for f in need if f not in L]; gone=[f for f in L if f!='./' and not os.path.exists(os.path.join(S,f))]
if miss or gone: sys.exit(f'The list FILES in sw.js is wrong. Missing in it: {miss}. In it, but there is no such file: {gone}')
new=hashlib.sha1(b''.join(open(os.path.join(S,f),'rb').read() for f in L if f!='./')).hexdigest()[:10]
if 'write' in sys.argv: open(p,'w',encoding='utf-8').write(t.replace(old,new)); print('sw.js',old,'to',new)
elif old!=new: sys.exit(f'sw.js is old: {old}, the files say {new}. Run: python3 tools/sw.py write')
else: print('sw.js fits',new)
