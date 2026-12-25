# release 1, package 1c: the screen faults BUG-12, 58, 59, 60, 62, 63 on a phone with safe areas, wide (844x390) and upright (390x844)
#   python3 tests/r1_screen.py [upright] [only NAME ...]      names: top fog double drag save boxes page will war
from screen import PORT, SEED
import os, sys, asyncio, subprocess, time, json, re
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or '/home/claude/dev/game'; CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
SHOTS=os.path.join(TESTS,'out','shots','r1_'); os.makedirs(os.path.dirname(SHOTS),exist_ok=True)
UP='upright' in sys.argv; ONLY=[a for a in sys.argv[1:] if a not in('upright','only')]; W0,H0=(390,844) if UP else (844,390); TAG='up_' if UP else ''
FONTS='/home/claude/team/release1/lab_ui/f'   # stand-in letters (Roboto). They are a little wider than the real ones, which cannot be loaded here
CSS=''.join(f'@font-face{{font-family:{f};font-weight:{w};src:url(/__f/{n}.ttf)}}' for f,w,n in [('Barlow',400,'b4'),('Barlow',500,'b5'),('Barlow',600,'b6'),('"Barlow Condensed"',600,'c6'),('"Barlow Condensed"',700,'c7')])
SAFE=':root{--sl:47px!important;--sr:47px!important;--sb:21px!important;--st:0px!important}html.portrait{--sl:47px!important;--sr:34px!important;--sb:0px!important;--st:0px!important}'
CLEAR="clearTimeout(UI.cardT); document.getElementById('modal').classList.remove('show'); UI.cardOpen=false; UI.cards.length=0; UI.held.length=0; UI.resumeTo=0; document.getElementById('toasts').innerHTML='';"
bad=0
def ok(c,m):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+m,flush=True)
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p: await play(p)
    finally: srv.terminate()
async def play(p):
    b=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=await b.new_context(viewport={'width':W0,'height':H0},device_scale_factor=2,has_touch=True,is_mobile=True,service_workers='block'); pg=await ctx.new_page(); E=pg.evaluate; W=pg.wait_for_timeout; errs=[]
    pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append('console '+m.text) if m.type=='error' and 'ERR_' not in m.text and 'Failed to load' not in m.text else None)
    async def css(r): await r.fulfill(content_type='text/css',body=CSS if os.path.isdir(FONTS) else '')
    async def font(r): await r.fulfill(content_type='font/ttf',path=os.path.join(FONTS,os.path.basename(r.request.url)))
    await pg.route(re.compile('fonts.googleapis.com'),css); await pg.route(re.compile('/__f/'),font)
    await pg.add_init_script(SEED); await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='"+SAFE+"';document.head.appendChild(s)});for(const k of ['eu2026.guide','eu2026-test.guide'])try{localStorage.setItem(k,'done')}catch(e){}")
    await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''",timeout=60000); cdp=await ctx.new_cdp_session(pg)
    # touches with real coordinates of the screen
    async def touch(t,pts): await cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
    async def tap(x,y): await touch('touchStart',[(x,y)]); await touch('touchEnd',[])
    def scr(x,y): return (390-y,x) if UP else (x,y)      # place in the wide picture -> place on the glass
    async def mid(sel): return await E("s=>{const e=[...document.querySelectorAll(s)].find(x=>x.offsetParent); if(!e) return null; e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]}",sel)
    async def dbl(sel,gap):
        q=await mid(sel); t=time.time(); await touch('touchStart',[q]); await touch('touchEnd',[]); await asyncio.sleep(max(0,gap-(time.time()-t))); await touch('touchStart',[q]); await touch('touchEnd',[]); await W(520); return q
    async def shot(n): await W(250); await E('R.ovDirty=true;wake()'); await W(200); await pg.screenshot(path=SHOTS+TAG+n+'.png')
    async def new(c,days=0):
        await E("([c])=>{UI.eventCard=window.__ec||UI.eventCard; newGame(c,'normal',2026); enterGame(false)}",[c]); await W(250)
        await E("n=>{window.__ec=window.__ec||UI.eventCard; UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}};"+CLEAR+"for(let i=0;i<n;i++)tickDay();"+CLEAR+"UI.close();updateTop();dirtyMap=true;wake()}",days); await W(250)
    want=lambda n: not ONLY or n in ONLY
    await new('TUR',40)

    if want('top'):
        # BUG-58
        look="""()=>{const s=document.getElementById('stats'),L=e=>e.offsetLeft,vis=[...s.children].filter(e=>e.offsetWidth),tabs=document.getElementById('tabs'),top=document.getElementById('top'); const last=vis[vis.length-1];
          return {txt:vis.map(e=>e.className.split(' ')[1]+' '+e.textContent),money:vis.some(e=>e.classList.contains('money')),cut:s.scrollWidth-s.clientWidth,free:tabs.offsetLeft-(last.offsetLeft+last.offsetWidth),over:top.scrollWidth-top.clientWidth,tabsEnd:top.clientWidth-(tabs.offsetLeft+tabs.offsetWidth),h:Math.min(...vis.map(e=>e.offsetHeight))}}"""
        for c in ['TUR','DEU','RUS','SMR','UKR']:
            await new(c,32); o=await E(look); ok(o['money'] and o['cut']<=0 and o['free']>=0 and o['over']<=0 and o['h']>=40,f'top bar, {c} in peace: '+', '.join(o['txt'])+f" (free {o['free']} px)")
            if c in('TUR','DEU'): await shot('top_'+c)
            await E("(()=>{const P=G.player; let n=0; for(let k=0;k<NC()&&n<3;k++) if(k!==P&&G.ec[k]&&!atWar(P,k)&&!M.countries[k].dyn){declareWar(P,k);n++} updateTop()})()"); await W(100); o=await E(look)
            ok(o['money'] and any(x.startswith('war') for x in o['txt']) and o['cut']<=0 and o['free']>=0 and o['over']<=0,f'top bar, {c} with wars: '+', '.join(o['txt'])+f" (free {o['free']} px)")
            if c in('TUR','RUS'): await shot('top_war_'+c)
        await new('TUR',32); await E("(()=>{const t=document.createElement('b');t.id='tmark';t.textContent='T';t.style.cssText='margin-left:5px;padding:1px 4px;background:#ff7a00;color:#0a141d;font:700 11px/1.35 Barlow Condensed,sans-serif;flex:none';document.getElementById('plate').appendChild(t);declareWar(G.player,cidx('ARM'));UI._stats=null;updateTop()})()")
        o=await E(look); ok(o['money'] and o['cut']<=0 and o['free']>=0,'top bar with the mark T of the test version, in war: '+', '.join(o['txt'])+f" (free {o['free']} px)"); await shot('top_test'); await E("document.getElementById('tmark').remove(); UI._stats=null; updateTop()")
        for k,tab in [('money','economy'),('stab','society'),('men','military'),('war','diplomacy')]:
            q=await mid('#stats .'+k); await tap(*q); await W(450); ok(await E("UI.tab")==tab,f'a tap on {k} opens {tab}')
        await E("UI.close()")

    if want('fog'):
        # BUG-12
        await new('TUR',40)
        t=await E("""()=>{const P=G.player,card=()=>document.getElementById('card').innerText,PL=[...M.playable],fog=PL.filter(h=>!seesHex(h)&&!spiesIn(G.ctrl[h])&&!battles.has(h)); const wi=fog.filter(h=>uAt(h).length).slice(0,10), no=fog.filter(h=>!uAt(h).length).slice(0,10);
          const f=h=>{showHex(h);const s=card();return [/Brigades: not known\\. Spies or our brigades nearby would show them\\./.test(s),/\\d+ brigade/.test(s)]}; const a=wi.map(f),b=no.map(f); const seen=PL.filter(h=>seesHex(h)&&uAt(h).some(u=>u.c!==P)).slice(0,5).map(f);
          const c=G.ctrl[wi[0]]; G.intel=G.intel||{}; G.intel[c]=G.day+9; const spy=f(wi[0]); delete G.intel[c]; const e=G.ec[P]; e.tech.push('rec1'); const rec=wi.map(f); e.tech.pop();
          const at=M.playable.find(h=>!seesHex(h)&&!spiesIn(G.ctrl[h])&&uAt(h).length); const d=uAt(at)[0]; battles.set(at,{ac:cidx('RUS'),dc:d.c,att:[],def:uAt(at).map(u=>u.id),days:3,R:1.7,casA:5,casD:9}); showHex(at); const bt=card(); battles.delete(at); hideCard(); return {n:[a.length,b.length],a,b,seen,spy,rec,bt}}""")
        ok(t['n']==[10,10] and all(x==[True,False] for x in t['a']+t['b']),'20 hexes in fog, 10 with and 10 without brigades: the same words')
        ok(len(t['seen'])>0 and all(x==[False,True] for x in t['seen']),'hexes that we see: the real list'); ok(t['spy']==[False,True] and all(x==[False,True] for x in t['rec']),'with spies or reconnaissance: the real list')
        ok('Their strength is not known' in t['bt'] and 'odds' not in t['bt'],'a battle between others in fog: no odds and no numbers')
        await E("(()=>{const h=M.playable.find(h=>!seesHex(h)&&uAt(h).length&&G.ctrl[h]!==G.player&&hexDist(h,M.countries[G.player].cap)<60); centerOn(h,1.4*View.dpr); R.selHex=h; showHex(h); dirtyMap=true})()"); await shot('fog'); await E("R.selHex=-1;hideCard()")

    if want('double'):
        # BUG-59
        await new('TUR',40); C="cidx('BGR')"
        cases=[('improve','G.dip.improve.filter(x=>x.a===G.player).length',1),('trade',f"Ops.mine(o=>o.k==='envoy'&&o.t==={C}).length",1),('guarantee',f"G.dip.guar.filter(x=>x[0]===G.player&&x[1]==={C}).length",1),('aid',f"G.dip.aid.filter(x=>x.f===G.player&&x.t==={C}).length",1),('sanction',f"Ops.mine(o=>o.k==='sanc').length",1),('insult',f"Ops.mine(o=>o.k==='retort').length",1)]
        await E(f"G.dip.improve=G.dip.improve.filter(x=>x.a!==G.player); G.dip.trade=G.dip.trade.filter(x=>!(x.includes(G.player)&&x.includes({C}))); G.dip.aid=G.dip.aid.filter(x=>x.f!==G.player); G.dip.guar=G.dip.guar.filter(x=>x[0]!==G.player); G.ops=G.ops.filter(o=>o.c!==G.player); Pol.setBase(G.player,{C},40)")
        for a,q,n in cases:
            await E(f"UI.cdTab='{'Pressure' if a in('sanction','insult') else 'Diplomacy'}'; countryDialog({C})"); await W(460); ops0=await E("Ops.mine().length+G.dip.improve.length+G.dip.guar.length+G.dip.aid.length"); y0=(await mid(f'#mbox [data-a={a}]')); await E("s=>{window.__top=e=>{const r=e.getBoundingClientRect();return ROT.on?r.right:r.top}; window.__y=__top(document.querySelector(s))}",f'#mbox [data-a={a}]')
            await dbl(f'#mbox [data-a={a}]',.18); d=await E("s=>{const e=document.querySelector(s); if(!e) return null; return Math.abs(__top(e)-__y)}",f'#mbox [data-a={a}]')
            v=await E(q); ops1=await E("Ops.mine().length+G.dip.improve.length+G.dip.guar.length+G.dip.aid.length"); ok(v==n and ops1-ops0<=1,f'double tap on {a}: {v} time(s), {ops1-ops0} new thing(s) running'); ok(d is not None and d<=3,f'   and its row stays in its place (moved {d} px)')
            if a=='trade': await shot('double_trade')
        await E("UI.closeDialog()"); await W(300)
        for tab,sel,q in [('military','[data-act=train]','G.cs[G.player].queue.length'),('economy','[data-act=merc]',"Ops.mine(o=>o.k==='merc').length")]:
            await E(CLEAR+f"UI.close(); UI.open('{tab}')"); await W(450); a=await E(q); await dbl('#pbody '+sel,.18); z=await E(q); ok(z-a==1,f'double tap on {sel}: {z-a} time(s)')
        # an emergency asks first: a double tap opens the question and answers nothing
        await E(CLEAR+"UI.close(); UI.open('society')"); await W(450); await dbl('#pbody [data-act=ohal]',.18); await W(500); t=await E("document.getElementById('mbox').innerText"); ok(await E("!G.so[G.player].ohal&&document.getElementById('modal').classList.contains('show')") and 'Price: legitimacy' in t,'double tap on the emergency: the question, with its price'); await tap(*await mid('#mbox #yes')); await W(300); ok(await E("G.so[G.player].ohal>0"),'   and yes declares it')
        await E(CLEAR+"UI.close(); UI.open('military')"); await W(450); a=await E('G.cs[G.player].queue.length'); await dbl('#pbody [data-act=train]',.6); z=await E('G.cs[G.player].queue.length'); ok(z-a==2,f'two taps on Train 0.6 s apart: {z-a} brigades')
        # the tap after closing a window does not reach the map
        await E("UI.close(); R.selHex=-1; hideCard(); UI.cdTab='Diplomacy'; countryDialog("+C+")"); await W(460); q=await mid('#mbox .mx'); await tap(*q); await asyncio.sleep(.15); await tap(*q); await W(400); ok(await E("!UI.tab&&!document.getElementById('modal').classList.contains('show')&&R.selHex<0"),'a double tap on the closing cross only closes'); await E(CLEAR)

    card="window.__ec.call(UI,{title:'A test card',kind:'war',text:'Something happened far away.',hex:M.countries[cidx('NOR')].cap,options:[{label:'First option',effect:'x',fn:()=>{window.__chosen=1}},{label:'Second',effect:'y',fn:()=>{window.__chosen=2}}]})"
    if want('drag'):
        # BUG-60
        await new('TUR',40); await E(CLEAR+"UI.close(); window.__chosen=0"); n=await E("""()=>{const P=G.player,cap=M.countries[P].cap; const t=M.playable.filter(h=>G.ctrl[h]===P&&hexDist(h,cap)>5&&hexDist(h,cap)<9&&!uAt(h).length&&hx(h)>hx(cap)&&canEnter(P,h))[0]; const us=G.units.filter(u=>u.c===P&&!u.sail).slice(0,8); for(const u of us){u.h=cap;u.path=null;u.ord=null;u.army=0} rebuildIndex(); R._bx=null; window.__t=t; window.__u=us.map(u=>u.id); R.sel=new Set(__u); showSel(); hideCard(); centerOn(cap,1.5*View.dpr); dirtyMap=true; setSpeed(2); return us.length}"""); await W(400)
        a,t=await E("[M.countries[G.player].cap,__t].map(h=>{const [x,y]=w2s(hx(h),hy(h));return [x/View.dpr,y/View.dpr]})"); await touch('touchStart',[scr(*a)])
        for i in range(1,13):
            await touch('touchMove',[scr(a[0]+(t[0]-a[0])*i/12,a[1]+(t[1]-a[1])*i/12)]); await asyncio.sleep(.02)
            if i==7: await E(card); v0=await E("[View.x,View.y]")
        await W(500); o=await E("[UI.cardOpen,UI.paused,View.x,View.y]"); ok(not o[0] and o[1] and o[2:]==v0,'a card arrives during the drag: the clock stops, the card waits, the map does not jump'); await shot('drag_wait')
        await touch('touchEnd',[]); t0=time.time(); await W(120); early=await E("UI.cardOpen"); await pg.wait_for_function("UI.cardOpen",timeout=3000); dt=time.time()-t0; ok(not early and dt<.75,f'it opens {dt:.2f} s after the finger is up')
        o=await E("__u.map(id=>G.units.find(u=>u.id===id)).map(u=>u.path?hexDist(u.path[u.path.length-1],__t):99)"); ok(n==8 and sum(x==0 for x in o)>=1 and all(x<=1.01 for x in o),f'all {n} brigades go to the hex under the finger (or next to it, when it is full): distances {[round(x) for x in o]}'); await shot('drag_card')
        await tap(*await mid('#mbox .opt')); await W(80)   # at once after opening is protected, so wait and tap again
        await W(400); 
        if await E("UI.cardOpen"): await tap(*await mid('#mbox .opt'))
        await W(500); ok(await E("!UI.cardOpen&&!UI.paused&&window.__chosen===1"),'after the answer the clock goes on')
        await E("setSpeed(0); R.sel.clear(); hideCard(); centerOn(M.countries[G.player].cap,0.6*View.dpr)"); await W(200); await touch('touchStart',[scr(600,200)]); await touch('touchMove',[scr(560,200)]); await E(card); x0=await E("[View.x,View.y].join()"); await W(400); y=await E("[UI.cardOpen,[View.x,View.y].join()]"); await touch('touchMove',[scr(500,200)]); await touch('touchEnd',[]); await W(600); ok(y==[False,x0] and await E("UI.cardOpen"),'the same while the map is moved'); await E(CLEAR)
        await E("UI.open('economy')"); await W(400); q=await mid('#b_tax'); await touch('touchStart',[q]); await E(card); await W(400); a=await E("UI.cardOpen"); await touch('touchEnd',[]); await W(600); ok(not a and await E("UI.cardOpen"),'the same while a slider is held'); await E(CLEAR+"UI.close(); G.ec[G.player].tax=G.ec[G.player].tax0")
        await E("UI.eventCard=window.__ec; UI.open('events')"); await W(400); await tap(*await mid('#pbody [data-act=aim]')); await W(90); ok(await E("UI.cardOpen"),'a card that answers our own tap comes at once'); await E(CLEAR+"UI.close()")

    if want('save'):
        # BUG-62
        await new('TUR',40); await E("Save.save({cloud:false})"); await W(500); keep=await E("localStorage.getItem(SAVE_KEY)"); day=await E("G.day"); ok(await E("!SaveWatch.why&&Save.readLocal().day===G.day"),'a good save gives no warning')
        await E("tickDay(); window.__si=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){ if(v.length>1000) throw new DOMException('full','QuotaExceededError'); return __si.call(this,k,v) }; Save.save({cloud:false})"); await W(900)
        o=await E("[document.getElementById('res').innerText,document.querySelector('#tabs .alarm')?1:0,Save.savedDay]"); ok('could not be saved' in o[0] and 'Last save: just now' in o[0] and o[1]==1 and o[2] is None,'storage full: '+o[0].replace('\n',' ')); ok(await E("localStorage.getItem(SAVE_KEY)")==keep,'the last good save is whole'); await shot('save_slip')
        await W(6000); ok('could not be saved' in await E("document.getElementById('res').innerText"),'the warning stays'); await E("Save.save({cloud:false})"); await W(500); ok(await E("document.querySelectorAll('#res .rs').length")==1,'a second failure does not add another one')
        await tap(*await mid('#res .rs')); await W(500); t=await E("[UI.tab,document.getElementById('pbody').innerText.slice(0,260),document.getElementById('res').innerText]"); ok(t[0]=='menu' and 'no room for the save' in t[1] and 'Try again' in t[1] and re.search(r'at \d\d:\d\d',t[1]) and not t[2],'a tap opens the Game page: '+t[1].replace('\n',' | ')); await shot('save_page')
        await E("window.__log=[];const n=UI.notify;UI.notify=function(t,...a){__log.push(t);return n.call(UI,t,...a)}; Storage.prototype.setItem=__si; 0"); await tap(*await mid('#pbody [data-act=save]')); await W(900); ok(await E("!SaveWatch.why&&!document.querySelector('#tabs .alarm')&&__log.includes('Saved again.')&&Save.readLocal().day===G.day"),'storage free again: "Saved again.", the sign goes, the save is new')
        await E("UI.close(); tickDay(); Storage.prototype.setItem=function(){throw new DOMException('no','SecurityError')}; Save.save({cloud:false})"); await W(500); ok(await E("SaveWatch.why")=='The browser does not allow saving.','saving not allowed: the other reason'); ok(await E("SaveWatch.timer>0"),'the next try is planned'); await E("Storage.prototype.setItem=__si; Save.save({cloud:false})"); await W(600); ok(await E("!SaveWatch.why&&!document.querySelector('#res .rs')"),'and all is well again')
        await E("window.__s=serialize; serialize=()=>{throw new Error('test')}; window.__ce=console.error; console.error=()=>{}; Save.save({cloud:false})"); await W(300); a=await E("SaveWatch.why"); await E("Save.save({cloud:false})"); await W(300); b2=await E("SaveWatch.why&&document.querySelectorAll('#res .rs').length"); await E("serialize=__s; console.error=__ce; Save.save({cloud:false})"); await W(600); ok(a=='The save could not be made.' and b2==1 and await E("!SaveWatch.why"),'a fault while making the save warns too'); await E(CLEAR)

    if want('boxes'):
        # BUG-63
        await new('TUR',40)
        col=await E("""()=>{const hex=c=>toneRGB(M.colRGB[c]).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
          const lab=([r,g,b])=>{const f=t=>t>216/24389?Math.cbrt(t):(24389/27*t+16)/116,x=f((.4124564*r+.3575761*g+.1804375*b)/.95047),y=f(.2126729*r+.7151522*g+.072175*b),z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);return [116*y-16,500*(x-y),200*(y-z)]};
          const de=(p,q)=>{const [L1,a1,b1]=p,[L2,a2,b2]=q,r=Math.PI/180,C=(Math.hypot(a1,b1)+Math.hypot(a2,b2))/2,G=.5*(1-Math.sqrt(C**7/(C**7+25**7))),A1=a1*(1+G),A2=a2*(1+G),c1=Math.hypot(A1,b1),c2=Math.hypot(A2,b2),h=(a,b)=>(Math.atan2(b,a)/r+360)%360,h1=h(A1,b1),h2=h(A2,b2);let dh=h2-h1;if(dh>180)dh-=360;if(dh<-180)dh+=360;const dL=L2-L1,dC=c2-c1,dH=2*Math.sqrt(c1*c2)*Math.sin(dh/2*r),L=(L1+L2)/2,Cm=(c1+c2)/2;let hm=(h1+h2)/2;if(Math.abs(h1-h2)>180)hm+=hm<180?180:-180;const T=1-.17*Math.cos((hm-30)*r)+.24*Math.cos(2*hm*r)+.32*Math.cos((3*hm+6)*r)-.2*Math.cos((4*hm-63)*r),SL=1+.015*(L-50)**2/Math.sqrt(20+(L-50)**2),SC=1+.045*Cm,SH=1+.015*Cm*T,RT=-Math.sin(2*30*Math.exp(-(((hm-275)/25)**2))*r)*2*Math.sqrt(Cm**7/(Cm**7+25**7));return Math.sqrt((dL/SL)**2+(dC/SC)**2+(dH/SH)**2+RT*(dC/SC)*(dH/SH))};
          const pairs=new Set();for(const h of M.playable)for(let k=0;k<6;k++){const j=M.nb[h*6+k];if(j>=0&&M.ctype[j]===2){const a=M.country[h],b=M.country[j];if(a<b)pairs.add(a+','+b)}}
          const l=[...pairs].map(s=>s.split(',').map(Number)).map(([a,b])=>[M.countries[a].a3+'-'+M.countries[b].a3,+de(lab(hex(a)),lab(hex(b))).toFixed(1)]).sort((x,y)=>x[1]-y[1]);return l}""")
        mine=[x for x in col if 'ROU' in x[0] or 'SVN' in x[0]]; ok(min(x[1] for x in mine)>20,f'{len(col)} pairs of neighbours. Romania and Slovenia to theirs: '+', '.join(f'{a} {v:.0f}' for a,v in mine)); print('     the nearest pairs of all:',', '.join(f'{a} {v:.0f}' for a,v in col[:4]))
        for px in (8,11,14,18,30):
            r=await E("""px=>{centerOn(M.countries[cidx('ROU')].cap,px*View.dpr/M.HEX); dirtyMap=true; draw(); drawOverlay(); const L=R.boxHits,d=View.dpr; let same=0,other=0; for(let i=0;i<L.length;i++)for(let j=0;j<i;j++){const a=L[i],b=L[j]; if(a.x0<b.x1&&b.x0<a.x1&&a.y0<b.y1&&b.y0<a.y1) a.b.c===b.b.c?same++:other++;}
              const all=unitBoxes().reduce((a,b)=>a+b.list.length,0), known=[...unitIndex.keys()].reduce((a,h)=>a+seenUnits(h).length,0); return {n:L.length,same,other,w:Math.min(...L.map(b=>(b.x1-b.x0)/d)),h:Math.min(...L.map(b=>(b.y1-b.y0)/d)),f:BOX.F,all,known}}""",px)
            ok(r['n']>=1 and r['same']==0 and r['w']>=19 and r['h']>=14 and r['f']>=12 and r['all']==r['known'],f"hex width {px}: {r['n']} boxes with numbers in {r['f']} px, no two of one country overlap, {r['all']} of {r['known']} known brigades counted ({r['other']} overlaps between countries, later)")
        await E("centerOn(M.countries[cidx('ROU')].cap,0.55*View.dpr)"); await shot('boxes_rou'); await E("centerOn(M.countries[G.player].cap,0.5*View.dpr)"); await shot('boxes_start'); await E("centerOn(M.countries[G.player].cap,0.9*View.dpr)"); await shot('boxes_mid')
        await E("centerOn(M.countries[G.player].cap,0.5*View.dpr); R.sel.clear(); R.selHex=-1; hideCard()"); await W(400)
        q=await E("(()=>{const d=View.dpr,l=R.boxHits.filter(b=>b.b.c===G.player&&b.b.hexes.length>1&&b.x0/d>70&&b.x1/d<770&&b.y0/d>60&&b.y1/d<320).sort((a,b)=>b.b.hexes.length-a.b.hexes.length)[0]; window.__b=l.b; return [(l.x0+l.x1)/2/d,(l.y0+l.y1)/2/d,l.b.hexes.length]})()"); await tap(*scr(q[0],q[1])); await W(400)
        r=await E("(()=>{const l=__b.hexes.map(h=>R.boxHits.find(b=>b.b.hexes.includes(h))); return [l.filter(Boolean).length,new Set(l).size,l.every(b=>b&&b.b.hexes.length===1),R.sel.size]})()"); ok(r[0]==q[2] and r[1]==q[2] and r[2] and r[3]==0,f'a tap on a box of {q[2]} stacks zooms in until each has its own box on the screen'); await shot('boxes_apart')
        q=await E("(()=>{const d=View.dpr,l=R.boxHits.find(b=>b.b.c===G.player&&b.x0/d>70&&b.x1/d<770&&b.y0/d>60&&b.y1/d<320); window.__b=l.b; return [(l.x0+l.x1)/2/d,(l.y0+l.y1)/2/d]})()"); await tap(*scr(*q)); await W(300); ok(await E("R.sel.size===__b.list.length&&__b.list.every(u=>R.sel.has(u.id))"),'a tap on a box of one stack selects it'); await E("R.sel.clear();hideCard()")
        t=await E("(()=>{centerOn(M.countries[G.player].cap,0.5*View.dpr); draw(); const a=performance.now(); for(let i=0;i<40;i++){View.s*=1.001;drawOverlay()} const z=(performance.now()-a)/40, b=performance.now(); for(let i=0;i<40;i++)drawOverlay(); return [z,(performance.now()-b)/40]})()"); print(f'     drawing the brigades and names: {t[1]:.1f} ms while the map moves, {t[0]:.1f} ms while zooming')

    if want('page'):
        # the place for results and the windows on the right
        await new('TUR',40); await E("UI.cdTab='Diplomacy'; countryDialog(cidx('GRC'))"); await W(400)
        r=await E("(()=>{const b=document.getElementById('mbox'),m=document.getElementById('modal'),x=b.offsetLeft+m.offsetLeft; return [x,x+b.offsetWidth,b.offsetTop,b.offsetTop+b.offsetHeight,b.scrollWidth-b.clientWidth]})()"); 
        if not UP: ok(r[:4]==[315,791,12,369],f'the country page stands at x 315 to 791, y 12 to 369: {r[:4]}')
        ok(r[4]<=0,'nothing in it is wider than the page')
        for t in ['Diplomacy','Pressure','Claims','War','Politics','Spies']:
            await E(f"UI.cdTab='{t}'; countryDialog(cidx('GRC'))"); await W(60); w=await E("(()=>{const b=document.getElementById('mbox'); return b.scrollWidth-b.clientWidth})()"); ok(w<=0,f'   tab {t} fits')
        await E("UI.cdTab='Politics'; countryDialog(cidx('GRC'))"); await shot('page_politics'); await E("UI.cdTab='Diplomacy'; countryDialog(cidx('GRC'))"); await shot('page'); await E("UI.closeDialog()"); await W(200)
        await E("localDialog(M.countries[G.player].cap)"); await shot('page_local'); await E("UI.closeDialog()"); await W(200); await E(card); await pg.wait_for_function("UI.cardOpen",timeout=2000); await shot('page_card'); await E(CLEAR)
        r=await E("(()=>{const e=document.getElementById('res'); e.innerHTML='<div class=\"rs\">x</div>'; resRoom(); const q=[e.offsetLeft,e.offsetTop,e.offsetWidth]; e.innerHTML=''; resRoom(); return q})()"); ok(r==[53,46,254] if not UP else r[2]==254,f'the empty place for results: x {r[0]}, y {r[1]}, width {r[2]}')
    if want('will'):
        # the will to fight on the war page and on the enemy's page (rules: Will in peace.js)
        await new('TUR',40); G="cidx('GRC')"; await E(f"(()=>{{declareWar(G.player,{G}); for(let i=0;i<21;i++) tickDay(); updateTop()}})()"); await E(CLEAR)
        r=await E(f"[G.player,{G}].map(c=>Will.report(c))"); ok(all(x['start']['v']+sum(l['v'] for l in x['lines'])==x['will'] or x['cut'] for x in r),'the lists add up: '+' and '.join(f"{x['start']['v']} "+' '.join(f"{l['v']:+d}" for l in x['lines'])+f" = {x['will']}" for x in r))
        await E("UI.showWill=-1; UI.open('diplomacy')"); await W(400); await tap(*await mid('#pbody [data-act=will]')); await W(300); t=await E("document.getElementById('pbody').innerText"); a=r[0]
        ok(all(x in t for x in ['Our will to fight',a['start']['text'],f"We are asked to give up when {a['line']}% of the country is lost (now {a['lost']}%)",f"Will to fight: we {a['will']}, they {r[1]['will']}"]+[x[0] for x in a['start']['parts']]+[x['text'] for x in a['lines']]) and 'xhaustion' not in t,'the war page: number, reasons, parts of the start value, when we are asked to give up'); await shot('will_ours')
        await E(f"UI.close(); UI.cdTab='War'; countryDialog({G})"); await W(400); t=await E("document.getElementById('mbox').innerText"); a=r[1]
        ok(all(x in t for x in ['Their will to fight',a['start']['text'],f"They give up when {a['line']}% of their country is lost",a['sign']]+[x['text'] for x in a['lines']]),"the enemy's page: the same list in their words, and what they would do now: "+a['sign']); await shot('will_theirs')
        await E(f"UI.closeDialog(); peaceTermsDialog({G},false)"); await W(300); ok('Will to fight: we' in await E("document.getElementById('mbox').innerText"),'the peace window speaks of the will to fight')
        # all lines at once, will under 40
        await E("(()=>{const f=Will.report; Will.report=(c,...a)=>Object.assign(f.call(Will,c,...a),{will:31,start:{text:'They attack with a reason',v:58,parts:[['They attack with a reason',60],['Democracy',-5],['Stability',2],['Public opinion',1]]},lines:[['Land and people under the enemy',-14],['Battles lost',-9],['Their economy shrinks',-8,'of this war damage: −3'],['Enemy land in their hands',7],['Men lost',-3]].map(([text,v,sub])=>({text,v,sub}))}); window.__f=f})()")
        await E(f"UI.closeDialog(); UI.showWill={G}; countryDialog({G}); document.getElementById('mbox').scrollTop=170"); await W(300); t=await E("document.getElementById('mbox').innerText"); ok('Their brigades fight worse.' in t and 'of this war damage: −3' in t and await E("(()=>{const b=document.getElementById('mbox'); return b.scrollWidth<=b.clientWidth})()"),'a long list with low will fits'); await shot('will_long')
        await E("Will.report=__f; UI.showWill=-1;"+CLEAR)
        # a country gives up while the finger is on the map
        await E("setSpeed(1)"); await touch('touchStart',[scr(600,200)]); await touch('touchMove',[scr(560,200)]); await E(f"peaceTermsDialog({G},true)"); await W(400); a=await E("[document.getElementById('modal').classList.contains('show'),UI.paused]"); await touch('touchEnd',[]); await W(600); z=await E("[document.getElementById('modal').classList.contains('show'),UI.paused,document.getElementById('mbox').innerText.includes('capitulates')]"); ok(a==[False,True] and z==[True,False,True],'a country gives up while the finger moves the map: the window waits too'); await E(CLEAR+"setSpeed(0)")
    if want('war'):
        # what the war rules show: sea route, stores of a surrounded city, why an army waits, the danger of a second defeat, hunger
        await new('TUR',40); r=await E("""(()=>{const P=G.player,pl=n=>M.places.find(p=>p.n===n); const PL=[...M.playable], k=cidx('GRC'); declareWar(P,k); const at=PL.filter(h=>G.ctrl[h]===k&&(M.flags[h]&1)&&!uAt(h).length)[0];
          const a=PL.filter(h=>G.ctrl[h]===P&&(M.flags[h]&2)).map(h=>[h,[at,Sea.route(h,at)]]).filter(x=>x[1][1]&&x[1][1].km<=1500).sort((x,y)=>y[1][1].km-x[1][1].km)[0];
          const us=G.units.filter(u=>u.c===P&&!u.sail).slice(0,3); for(const u of us){u.h=a[0];u.path=null;u.ord=null;u.army=0} rebuildIndex(); R.sel=new Set(us.map(u=>u.id)); UI.seaMode=true; const l=[]; const n=UI.notify; UI.notify=function(x){l.push(x)}; sailTo(us,a[1][0]); {const y=document.querySelector('#mbox #yes'); if(y) y.onclick();} UI.notify=n; l.push(...(Slip.open?[Slip.open.el.innerText.replace(/\\n+/g,' ')]:[])); Slip.clear(); window.__us=us; UI.close(); centerOn(a[1][1].path[a[1][1].path.length>>1],0.42*View.dpr); dirtyMap=true;
          return {l,sail:us.map(u=>!!u.sail),land:Sea.route(a[0],a[1][0]).path.slice(1,-1).filter(h=>M.ctype[h]!==0).length}})()"""); await shot('sea')
        ok(len(r['l'])==1 and re.match(r'Sail to .+ Cost \$.+ Brigades 3 land on \d+ \w+ \d+ Supply there (yes|no)',r['l'][0]) and all(r['sail']) and r['land']==0,'sailing: '+r['l'][0]+'; the line on the map stays on the water')
        r=await E("""(()=>{const P=G.player,k=cidx('GRC'),own=M.playable.find(h=>G.ctrl[h]===P&&M.placeAt.get(h)),far=M.playable.find(h=>G.ctrl[h]===k&&M.placeAt.get(h)),card=()=>document.getElementById('card').innerText; G.sto=G.sto||{}; const a=G.sto[own],b=G.sto[far]; G.sto[own]=[12.4,1]; G.sto[far]=[1,1]; showHex(own); const x=card(); showHex(far); const y=card(); if(a)G.sto[own]=a;else delete G.sto[own]; if(b)G.sto[far]=b;else delete G.sto[far]; showHex(own); const z=card();
          const u=G.units.find(u=>u.c===P&&!u.sail); u.ret=G.day-1; R.sel=new Set([u.id]); showSel(); const q=card(); u.ret=null; R.sel.clear(); hideCard();
          G.armies.push({id:77,name:'Test Army',mode:'none',enemy:-1,target:-1,wait:{k:'supply',h:own,until:G.day+5}}); UI.open('military'); const m=document.getElementById('pbody').innerText; G.armies=G.armies.filter(a=>a.id!==77); UI.close(); const w=findWar(P,k); w[w.a===P?'hA':'hB']=2; UI.open('diplomacy'); const d=document.getElementById('pbody').innerText; w[w.a===P?'hA':'hB']=0; UI.close(); return [x,y,z,q,m,d]})()""")
        ok('Surrounded: stores for 13 days' in r[0] and 'Surrounded: stores for 1 day' in r[1] and 'Surrounded' not in r[2],'the stores of a surrounded city, ours and theirs'); ok(re.search(r'If beaten again now: \d+% destroyed',r[3]) is not None,'the danger of a second defeat'); ok('Waiting for supply' in r[4] and 'better road in 5 days' in r[4],'why an army stands still'); ok('(2 by hunger)' in r[5],'brigades lost by hunger')
        c=await E("""(()=>{const P=G.player,h=M.playable.find(h=>G.ctrl[h]===cidx('GRC')&&seesAround(h)); const o=G.occ[h]; G.occ[h]={c:P,d:3,st:2,n:2}; showHex(h); const a=document.getElementById('card').innerText; G.occ[h]={c:P,d:3,st:1,n:1}; showHex(h); const b=document.getElementById('card').innerText; if(o)G.occ[h]=o;else delete G.occ[h]; hideCard(); return [a,b]})()"""); ok('Stopped: Greece has 2 brigades next to it, more than we have there.' in c[0] and 'Slowed by 1 Greece brigade next to it: takes twice as long' in c[1],'why taking a hex stops or is slow'); await E(CLEAR)
    ok(not errs,'no errors on the screen '+' | '.join(errs[:4])); await b.close()
asyncio.run(main()); print('errors',0 if not bad else bad); raise SystemExit(1 if bad else 0)
