# 5.5.1: the two keys of every card and sheet, in the engine of Safari (WebKitGTK), at the size of an iPhone 13 Pro. Playwright's Chrome does not show this fault.
#   apt-get install webkit2gtk-driver xvfb; pip install selenium
#   xvfb-run -a -s "-screen 0 1400x1100x24" python3 tests/keys_webkit.py [upright] [shots FOLDER]      GAME_DIR: another copy of the game
import sys,os,subprocess,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from screen import PORT,SEED,READY
from selenium import webdriver
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service
GAME=os.environ.get('GAME_DIR',os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); UP='upright' in sys.argv; SHOT=sys.argv[sys.argv.index('shots')+1] if 'shots' in sys.argv else None
if SHOT: os.makedirs(SHOT,exist_ok=True)
W,H=(390,844) if UP else (844,390); SAFE=dict(sl=47,sr=12,sb=10,st=0) if UP else dict(sl=47,sr=47,sb=21,st=0)
# at the top, in the middle and at the end of the scroll: the keys stand on the lower edge, and at the end the last line is above them
JS='''window.__bad=[];window.__n=0;window.__long=0;const R=e=>{const o=e.getBoundingClientRect();return ROT.on?{t:innerWidth-o.right,b:innerWidth-o.left,l:o.top,r:o.bottom}:{t:o.top,b:o.bottom,l:o.left,r:o.right}};
window.__clr=()=>{clearTimeout(UI.cardT);Cards.on=null;$('modal').classList.remove('show');UI.cardOpen=false;UI.cards.length=0;UI.held.length=0;$('toasts').innerHTML='';Slip.clear();Go.clear();UI.openedAt=0};
window.__look=n=>{const b=$('mbox'),k=b.querySelector('.keys');if(!$('modal').classList.contains('show')||!k)return false;__n++;const H=$('root').offsetHeight,end=b.scrollHeight-b.clientHeight;if(end>0)__long++;
 for(const y of [0,end/2,end]){b.scrollTop=y;const q=R(k),m=R(b);if(Math.abs(q.b-H)>1||Math.abs(q.l-m.l)>1||Math.abs(q.r-m.r)>1)__bad.push(n+': keys at '+[q.t,q.b,q.l,q.r].map(Math.round)+', scroll '+Math.round(y));
  for(const e of k.children){const o=R(e),x=ROT.on?[innerWidth-(o.t+o.b)/2,(o.l+o.r)/2]:[(o.l+o.r)/2,(o.t+o.b)/2],z=document.elementFromPoint(...x);if(z!==e&&!e.contains(z))__bad.push(n+': something over the key '+e.textContent)}}
 let last=0;for(const e of b.children)if(e!==k&&e.offsetHeight)last=Math.max(last,R(e).b);if(last>R(k).t+1)__bad.push(n+': the keys cover '+Math.round(last-R(k).t)+' px of the last line');b.scrollTop=0;return true};
window.__rows=(box,sel,open,n)=>{open();const m=document.querySelectorAll('#'+box+' '+sel).length;for(let i=0;i<m;i++){open();const e=document.querySelectorAll('#'+box+' '+sel)[i];if(!e||e.disabled||!e.offsetParent)continue;UI.openedAt=0;const k=(e.dataset.a||e.dataset.act||'')+' '+(e.dataset.k||'');try{e.click()}catch(x){__bad.push(n+' '+k+' '+x)}__look(n+' '+k)}};'''
srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1); bad=1
try:
    o=Options(); o.binary_location='/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser'; o.add_argument('--automation'); d=webdriver.WebKitGTK(options=o,service=Service('/usr/bin/WebKitWebDriver')); d.set_script_timeout(100); E=d.execute_script
    try:
        # the window can't be as narrow as a phone: the game runs in a frame of that size
        d.set_window_rect(0,0,1000,1000); d.get(f'http://localhost:{PORT}/README.md'); E("document.documentElement.innerHTML='<body style=\"margin:0\"><iframe style=\"border:0;width:%dpx;height:%dpx\" src=\"/index.html\"></iframe></body>'"%(W,H)); time.sleep(1); d.switch_to.frame(0)
        for _ in range(60):
            if E('return '+READY): break
            time.sleep(1)
        E("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"+SEED)
        for k,v in SAFE.items(): E("document.documentElement.style.setProperty('--%s','%dpx')"%(k,v))
        E(JS); print('size',E("return [innerWidth,innerHeight,ROT.on]"))
        E("newGame('TUR','normal',2026);enterGame(false);UI.eventCard=ev=>{try{ev.options[0].fn()}catch(e){}};__clr();for(let i=0;i<8;i++)tickDay();__clr();const P=G.player,c=cidx('BGR');G.dip.spy[P].net[c]=80;Pol.addInfluence&&Pol.addInfluence(P,c,70);Pol.addRel(P,c,60);R.selHex=M.countries[P].cap")
        t0=time.time()
        for c in ('GRC','BGR','ARM'):
            for t in ('Diplomacy','Pressure','Claims','Politics','Spies','Trade'): E("const [c,t]=arguments;__rows('mbox','.ln[data-a],.opt[data-a],.btns [data-a]',()=>{__clr();UI.cdTab=t;countryDialog(cidx(c));UI.openedAt=0},c+' '+t)",c,t)
        for k,l in E("return Object.entries(UI.PAGES).map(([k,l])=>[k,l.length])"):
            for i in range(l): E("const [k,i]=arguments;__rows('pbody','.ln[data-act],.opt[data-act]',()=>{__clr();UI.close();UI.open(k);UI.page=i;UI.render();UI.openedAt=0},k+' '+i)",k,i)
        # the bigger sheets
        for n,j in (('war',"ACT.war({c:cidx('ARM')})"),('ultimatum',"Terms.open('ultimatum',cidx('ARM'))"),('ultimatum for land',"const c=cidx('ARM'),k=M.district[M.countries[c].cap];Terms.open('ultimatum',c,{D:{a:G.player,b:c,A:[],B:[{k:'land',d:[...Deal.districts(c)].filter(d=>d!==k).slice(0,3)}]}})"),('deal',"Terms.open('deal',cidx('BGR'))"),('deal, all chosen',"Terms.open('deal',cidx('BGR'));Terms.add('A','money');Terms.add('B','money')"),
                    ('loan',"LoanUI.open(cidx('BGR'))"),('ask for a loan',"LoanUI.open(cidx('BGR'),1)"),('threat',"TradeUI.threat(cidx('BGR'))"),('attack',"declareWar(G.player,cidx('ARM'));const P=G.player,t=G.units.find(u=>u.c===cidx('ARM')).h;Fight.ask(G.units.filter(u=>u.c===P).slice(0,6),t,()=>{})"),('ask for help',"Terms.open('call',cidx('BGR'),{foe:cidx('ARM')})"),('sanctions together',"Asks.sanctions(cidx('ARM'))")):
            r=E("__clr();"+j+";return __look(arguments[0])",n); r or E("__bad.push(arguments[0]+': no keys')",n)
            if SHOT:
                for e in (0,9999): E("$('mbox').scrollTop=arguments[0]",e); time.sleep(.6); d.save_screenshot(f'{SHOT}/{n}_{"end" if e else "top"}.png')
        n,l,b=E('return [__n,__long,__bad]')
        for x in b[:30]: print('FAIL '+x)
        if n<45 or l<8: b.append('few'); print('FAIL only',n,'cards,',l,'longer than the screen')
        print(('FAIL ' if b else 'PASS ')+f'{n} cards looked at, {l} longer than the screen, {time.time()-t0:.0f} s'); bad=len(b)
    finally: d.quit()
finally: srv.terminate()
print('errors',bad); sys.exit(1 if bad else 0)
