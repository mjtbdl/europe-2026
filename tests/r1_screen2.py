# release 1, package 2, screen: giving up, fog, the question before sailing, reasons on buttons, "Why?", war preparations, cards in the save, goals
#   python3 tests/r1_screen2.py [upright] [only NAME ...]      names: giveup fog sail reasons why warn cards goals signs
from screen import PORT, SEED, READY, CONT, lead
import os, sys, asyncio, subprocess, time, json, re
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or '/home/claude/dev/game'; CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
SHOTS=os.path.join(TESTS,'out','shots','r2_'); os.makedirs(os.path.dirname(SHOTS),exist_ok=True)
UP='upright' in sys.argv; ONLY=[a for a in sys.argv[1:] if a not in('upright','only')]; W0,H0=(390,844) if UP else (844,390); TAG='up_' if UP else ''
FONTS='/home/claude/team/release1/lab_ui/f'
CSS=''.join(f'@font-face{{font-family:{f};font-weight:{w};src:url(/__f/{n}.ttf)}}' for f,w,n in [('Barlow',400,'b4'),('Barlow',500,'b5'),('Barlow',600,'b6'),('"Barlow Condensed"',600,'c6'),('"Barlow Condensed"',700,'c7')])
SAFE=':root{--sl:47px!important;--sr:47px!important;--sb:21px!important;--st:0px!important}html.portrait{--sl:47px!important;--sr:34px!important;--sb:0px!important;--st:0px!important}'
CLEAR="clearTimeout(UI.cardT); document.getElementById('modal').classList.remove('show'); UI.cardOpen=false; UI.cards.length=0; UI.held.length=0; UI.resumeTo=0; document.getElementById('toasts').innerHTML='';"
FIT="(()=>{const l=[];for(const i of ['mbox','pbody','card','dealb']){const b=document.getElementById(i);if(b&&b.offsetParent&&b.scrollWidth>b.clientWidth)l.push(i+' '+(b.scrollWidth-b.clientWidth))}return l.join()})()"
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
    async def load(): await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function(READY,timeout=60000)
    await load(); cdp=await ctx.new_cdp_session(pg)
    async def touch(t,pts): await cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
    async def tap(x,y): await touch('touchStart',[(x,y)]); await touch('touchEnd',[])
    def scr(x,y): return (390-y,x) if UP else (x,y)
    async def mid(sel): return await E("s=>{__show(s); const e=[...document.querySelectorAll(s)].find(x=>x.offsetParent); if(!e) return null; e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]}",sel)
    async def press(sel,wait=520):
        q=await mid(sel)
        if not q: ok(False,'nothing to tap: '+sel); return
        await tap(*q); await W(wait)
    text=lambda i='mbox': E("i=>i==='pbody'?__ptext():document.getElementById(i).innerText",i)
    async def shot(n): await W(250); await E('R.ovDirty=true;wake()'); await W(200); await pg.screenshot(path=SHOTS+TAG+n+'.png')
    async def fits(m): f=await E(FIT); ok(f=='',m+': nothing is wider than its window'+(' ('+f+')' if f else ''))
    async def new(c,days=0):
        await E("([c])=>{if(window.__tick)AI.tick=__tick; UI.eventCard=window.__ec||UI.eventCard; newGame(c,'normal',2026); enterGame(false)}",[c]); await W(250)
        await E("n=>{window.__ec=window.__ec||UI.eventCard; UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}};"+CLEAR+"for(let i=0;i<n;i++)tickDay();"+CLEAR+"UI.close();updateTop();dirtyMap=true;wake()}",days); await W(250)
    want=lambda n: not ONLY or n in ONLY
    # our country attacked by one enemy that holds a part of it; the computer stands still
    LOSE="""([at,share])=>{window.__tick=window.__tick||AI.tick;AI.tick=()=>{};UI.eventCard=()=>{};const P=G.player,z=cidx(at);Pol.declare(z,P);G.wars=G.wars.filter(w=>!((w.a===P||w.b===P)&&w.a!==z&&w.b!==z));for(let i=0;i<5;i++)tickDay();const cap=M.countries[z].cap;for(const h of ownHexes(P).slice().sort((a,b)=>hexDist(a,cap)-hexDist(b,cap))){if(Will.lost(P)>share)break;G.ctrl[h]=z;hexListsDirty();Will._l=null}rebuildIndex();for(let i=0;i<10;i++)tickDay();dirtyMap=true;updateTop()}"""

    if want('giveup'):
        # F1: the way out of a lost war, after "Fight on" too
        await new('GRC',5); Z="cidx('TUR')"; await E(LOSE,['TUR',.3]); await E(CLEAR+"UI.open('diplomacy')"); await W(400)
        ok(await E("!Will.giveUp()&&!document.querySelector('#pbody [data-act=giveup]')"),'30% lost: no button "Give up"')
        await E("UI.close()"); await new('GRC',5); await E(LOSE,['TUR',.8]); await E("window.__n=ownHexes(G.player).filter(h=>G.ctrl[h]!==G.player).length;"+CLEAR+"UI.open('diplomacy')"); await W(400)
        t=await text('pbody'); ok('We have lost too much to go on' in t and 'keeps what it holds. A five-year truce follows.' in t and await mid('#pbody [data-act=giveup]') is not None,'80% lost: the war page has "Give up" and says what it means'); await shot('giveup_page'); await fits('war page')
        await press('#pbody [data-act=peace]'); t=await text(); no=re.findall(r'They would refuse for now\.([^\n]*)',t)
        ok('Give up' in t and 'This always works.' in t,'the peace window offers it too'); ok(all(len(x.strip())>15 for x in no) and 'would likely accept' in t,f'{len(no)} refused deals, each with a reason: '+' / '.join(sorted(set(x.strip() for x in no)))); await shot('giveup_peace'); await fits('peace window')
        await press('#mbox #giveup'); t=await text(); n=await E("window.__n"); ok('Give up?' in t and f'We lose {n} hexes for good' in t,f'the question before it, with the {n} hexes'); await shot('giveup_ask')
        await press('#mbox #no'); ok('Peace with' in await text() and await E(f"!!findWar(G.player,{Z})"),'"Fight on" goes back to the terms, the war goes on')
        await press('#mbox #giveup'); await press('#mbox #yes'); ok(await E(f"!findWar(G.player,{Z})&&!!Peace.truce(G.player,{Z})&&ownHexes({Z}).length>0"),'"Give up": peace and a truce'); ok(await E("ownHexes(G.player).every(h=>G.ctrl[h]===G.player||!atWar(G.player,G.ctrl[h]))"),'   the enemy keeps what it held')
        # a deal that is refused says why, also on the sheet; F2: only our share of a country that gave up
        await new('TUR',5); await E("window.__tick=window.__tick||AI.tick;AI.tick=()=>{};declareWar(G.player,cidx('GRC'));for(let i=0;i<6;i++)tickDay();"+CLEAR+"peaceTermsDialog(cidx('GRC'),false)"); await W(400); t=await text(); no=re.findall(r'They would refuse for now\.([^\n]*)',t); ok('Give up' not in t and len(no)>0 and all(x.strip() for x in no),'at the start of a war: '+' / '.join(sorted(set(x.strip() for x in no))))
        await E("PeaceUI.openDeal(cidx('GRC'),false,{preset:'white',d:{},gov:'puppet',rep:2,dmz:true,rel:null,allies:true})"); await W(300); t=await text('dealb'); ok('They would refuse' in t and 'Too much for them: friendly government.' in t,'the sheet of our own deal gives the reason'); await shot('deal_why'); await E("PeaceUI.closeDeal()")
        r=await E("""()=>{const P=G.player,z=cidx('GRC'),r=cidx('BGR'); declareWar(r,z); const own=ownHexes(z).slice(), d0=M.district[own.find(h=>M.placeAt.get(h))]; let n=0; for(const h of own) if(M.district[h]===d0&&n<2){G.ctrl[h]=P;n++} hexListsDirty();Will._l=null; for(const h of own){if(Will.broken(z))break; if(G.ctrl[h]===z&&M.district[h]!==d0)G.ctrl[h]=r; hexListsDirty();Will._l=null}
          rebuildIndex(); const far=own.find(h=>M.district[h]!==d0&&G.ctrl[h]===z&&!Peace.share(P,z)(h)), l=[],nf=UI.notify; UI.notify=x=>l.push(x); peaceTermsDialog(z,true); const w=document.getElementById('mbox').innerText; PeaceUI.openDeal(z,true); PeaceUI.tapDeal(far); const s=JSON.stringify(UI.deal.spec.d); PeaceUI.tapDeal(own.find(h=>M.district[h]===d0&&G.ctrl[h]===z)??own.find(h=>M.district[h]===d0)); UI.notify=nf; return {w,l,s,d:document.getElementById('dealb').innerText,s2:JSON.stringify(UI.deal.spec.d)}}""")
        ok('for our share' in r['w'] and 'accept any terms' not in r['w'] and 'only our share' in r['d'],'a country that gave up: the texts speak of our share'); ok(r['s']=='{}' and len(r['l'])==2 and 'We hold nothing in' in r['l'][0] and r['s2']!='{}','a tap on a district outside our share: '+r['l'][0]); await shot('deal_share'); await E("PeaceUI.closeDeal()")

    if want('fog'):
        # F7: the card of a hex that is being taken, in fog and in sight
        await new('FIN',30); r=await E("""()=>{const P=G.player,card=h=>{showHex(h);return document.getElementById('card').innerText},ru=cidx('RUS'); const L=M.playable.filter(h=>!seesHex(h)&&G.ctrl[h]!==P&&!spiesIn(G.ctrl[h])&&!battles.has(h)&&!G.occ[h]).filter((x,i)=>i%53===0).slice(0,40); let diff=0; for(const h of L){const a=card(h); for(const st of [0,1,2]){G.occ[h]={c:ru,d:3,st,n:4}; if(card(h)!==a)diff++;} delete G.occ[h]}
          const h=L.find(h=>G.ctrl[h]!==ru); G.occ[h]={c:ru,d:3,st:2,n:4}; G.intel=G.intel||{}; G.intel[ru]=G.day+9; const spy=card(h); delete G.intel[ru]; delete G.occ[h];
          // a city that we see, with fog around it
          const c=M.playable.find(h=>seesHex(h)&&!seesAround(h)&&G.ctrl[h]!==P&&!spiesIn(G.ctrl[h])&&G.ctrl[h]!==ru&&!G.occ[h]); G.occ[c]={c:ru,d:3,st:2,n:4}; const edge=card(c); delete G.occ[c];
          const s=M.playable.find(h=>seesAround(h)&&G.ctrl[h]!==P&&!G.occ[h]); G.occ[s]={c:ru,d:3,st:2,n:4}; const see=card(s); delete G.occ[s]; hideCard(); return {n:L.length,diff,spy,edge,see}}""")
        ok(r['n']>=20 and r['diff']==0,f"{r['n']} hexes in fog, each taken in three ways: {r['diff']} cards say something"); ok('Taking it' in r['spy'] and 'Russia' in r['spy'] and '4 brigades next' not in r['spy'],'with spies in Russia: who takes it, not who stands against it'); ok('Taking it' in r['edge'] and '4 brigades next' not in r['edge'],'a city that we see with fog around it: no number of brigades'); ok(re.search(r'has 4 brigades next to it, more than Russia has there\.',r['see']) is not None,'in full sight: the whole line, with the right country')

    if want('sail'):
        # BUG-16, BUG-30: the question before sailing
        await new('TUR',40); pick='''()=>{const P=G.player,k=cidx('GRC'); if(!atWar(P,k))declareWar(P,k); window.__tick=window.__tick||AI.tick;window.__tick=window.__tick||AI.tick;AI.tick=()=>{}; const PL=[...M.playable], at=PL.filter(h=>G.ctrl[h]===k&&(M.flags[h]&1)&&!uAt(h).length&&!Sea.landing(P,h).ok); const ports=PL.filter(h=>G.ctrl[h]===P&&(M.flags[h]&2)); let best=null; for(const t of at){for(const h of ports){const r=Sea.route(h,t); if(r&&r.km<=1200&&r.km>=200){best=[h,t];break}} if(best)break}
          const us=G.units.filter(u=>u.c===P&&!u.sail).slice(0,3); for(const u of us){u.h=best[0];u.path=null;u.ord=null;u.army=0} rebuildIndex(); window.__us=us.map(u=>u.id); window.__t=best[1]; R.sel=new Set(__us); UI.seaMode=true; showSel(); setSpeed(2); window.__log=[]; const n=UI.__n||UI.notify; UI.__n=n; UI.notify=function(t,...a){__log.push(t);return n.call(UI,t,...a)}; centerOn(best[1],0.9*View.dpr); const p=Sea.plan(us,best[1]); return [p.cost,p.km,p.days,Sea.ask(p,best[1]),G.ec[P].debt]}'''
        a=await E(pick); await E("tap(__t)"); await W(450); t=await text(); d0=await E("G.ec[G.player].debt")
        ok(a[3] in t and 'Sail to' in t and 'Landing on an enemy coast is costly' in t,'the question: '+a[3]); ok('No port or city there' in a[3] and 'km inland' in a[3],'   it says how far ships bring supply over the beach'); ok(await E("UI.paused&&!G.units.some(u=>u.sail&&__us.includes(u.id))"),'   the clock stands still and nobody sails yet'); await shot('sail_ask'); await fits('question before sailing')
        await press('#mbox #no'); ok(await E("!UI.paused&&!G.units.some(u=>u.sail&&__us.includes(u.id))&&UI.seaMode&&R.sel.size===3"),'"Cancel": the clock goes on, the brigades stay chosen'); await E("setSpeed(0)")
        a=await E(pick); await E("setSpeed(0); tap(__t)"); await W(450); d0=await E("G.ec[G.player].debt"); await press('#mbox #yes'); d1=await E("G.ec[G.player].debt"); l=await E("typeof Slip!=='undefined'&&Slip.open?[Slip.open.el.innerText.replace(/\\n+/g,' ')]:__log"); ok(abs(d1-d0-a[0])<1e-9 and a[0]>0 and await E("G.units.filter(u=>u.sail&&__us.includes(u.id)).length===3"),f'"Sail": three brigades at sea, the debt rises by the shown price (${a[0]*1000:.0f} m)'); paid='Cost $' if await E("typeof Slip!=='undefined'") else 'Debt +$'; ok(any(paid in x for x in l),'   the slip (package 2: a message): '+l[-1])
        r=await E("(()=>{const k=M.playable.find(h=>(M.flags[h]&1)&&G.ctrl[h]!==G.player&&!Sea.route(M.playable.find(x=>G.ctrl[x]===G.player&&(M.flags[x]&2)),h)); return k==null})()"); await E("UI.notify=UI.__n; R.sel.clear(); UI.seaMode=false; hideCard();"+CLEAR)

    if want('reasons'):
        # a button that cannot be used says why, in words that stand on the page
        CHK='''i=>{const box=document.getElementById(i),n=s=>s.replace(/\\s+/g,' ').toLowerCase(),t=n(box.innerText); return [...box.querySelectorAll('button:disabled')].filter(b=>b.offsetParent).map(b=>[b.innerText.split('\\n')[0],b.title,!!b.title&&t.includes(n(b.title.replace(/[.]$/,'')))])}'''
        CHK=CHK.replace('\\\\','\\')
        async def look(i,name):
            r=await E(CHK,i); no=[x for x in r if not x[2]]; ok(not no,f'{name}: {len(r)} grey buttons, each with its reason'+(' EXCEPT '+str(no[:5]) if no else '')); return r
        async def pages(name):
            n=0
            for tab in ['military','diplomacy','economy','society','events']:
                await E(f"UI.close(); UI.open('{tab}')"); await W(60)
                for k in range(await E("document.querySelectorAll('#pnav button').length")):
                    await E("k=>document.querySelectorAll('#pnav button')[k].click()",k); await W(40); n+=len(await look('pbody',f'{name}, {tab} {k+1}')); await fits(f'   {tab} {k+1}')
            await E("UI.close()"); return n
        await new('TUR',40); await E("ACT.armyNew&&(R.sel=new Set(G.units.filter(u=>u.c===G.player).slice(0,3).map(u=>u.id)),ACT.armyNew(),R.sel.clear(),hideCard())"); await E(CLEAR); await pages('Türkiye in peace')
        # everything that can be blocked, blocked
        await E('''()=>{const P=G.player,e=G.ec[P],p=G.pol[P]; G.cs[P].mp=900; e.mercYear=yearNow(); e.mercN=3; Econ.setPlans(P,Object.keys(PLANS).slice(0,5)); p.campaign={p:0,left:5}; Ops.setCool('media',120); p.rigNext=true; G.so[P].mobil=4; ACT.probe(); const B=G.dip.blocs.find(b=>!b.members.includes(P)); if(B)ACT.joinBloc({id:B.id}); ACT.newBloc({k:'defence'}); ACT.newBloc({k:'union'}); for(let i=0;i<4;i++)Econ.startProg(P,Object.keys(PROG)[i],'national'); R.selHex=M.countries[P].cap}'''); await E(CLEAR); n=await pages('all blocked'); ok(n>=25,f'   {n} grey buttons in all')
        await E("UI.open('economy'); document.querySelector('#pbody [data-act=plan]:disabled').scrollIntoView({block:'center'})"); await shot('reasons_economy'); await E("UI.close(); UI.open('military'); document.querySelector('#pbody [data-act=train]:disabled').scrollIntoView({block:'center'})"); await shot('reasons_military'); await E("UI.close()")
        await E("(()=>{G.pol[G.player].gov!=='aut'&&ACT.law({i:(G.so[G.player].law+1)%4})})()"); await E("UI.open('society')"); await look('pbody','a law in parliament'); await E("document.querySelector('#pbody [data-act=law]').scrollIntoView({block:'center'})"); await shot('reasons_law'); await E("UI.close()")
        cs=await E("(()=>{const P=G.player,l=[]; const N=Pol.neighbours(P); l.push(...N.slice(0,4)); l.push(cidx('DEU'),cidx('RUS'),cidx('BLR'),cidx('KOS')); return [...new Set(l)].filter(c=>c>=0&&G.ec[c])})()")
        await E("(()=>{const P=G.player; for(const a of ['DEU','ESP','FRA'])if(!G.dip.improve.some(x=>x.a===P&&x.b===cidx(a)))G.dip.improve.push({a:P,b:cidx(a),left:4}); const g=cidx('GRC'); Ops.start({k:'envoy',c:P,t:g,deal:'trade',days:9}); Ops.start({k:'sanc',c:P,t:g,days:9}); Ops.start({k:'provoke',c:P,t:g,days:9}); Ops.setCool('claim:'+P+':'+cidx('BGR'),60); Pol.sanction(P,cidx('RUS'))})()")
        bad0=0; tot=0; w=[]
        for c in cs:
            for t in ['Diplomacy','Pressure','Claims','War','Politics','Spies']:
                await E(f"UI.cdTab='{t}'; countryDialog({c})"); r=await E(CHK,'mbox'); tot+=len(r); w+=[(c,t,x[0],x[1]) for x in r if not x[2]]; f=await E(FIT); bad0+=f!=''
        ok(not w,f'{len(cs)} country pages, 6 tabs each: {tot} grey buttons, each with its reason'+(' EXCEPT '+str(w[:6]) if w else '')); ok(bad0==0,'   nothing is wider than the page')
        await E("UI.cdTab='Diplomacy'; countryDialog(cidx('GRC'))"); await shot('reasons_country'); await E("UI.cdTab='Politics'; countryDialog(cidx('GRC'))"); await shot('reasons_party'); await E("UI.closeDialog()"); await W(200)
        await E("declareWar(G.player,cidx('GRC')); Ops.start({k:'peace',c:G.player,t:cidx('GRC'),spec:{preset:'keep'},days:8}); UI.open('diplomacy')"); await look('pbody','a war with peace talks'); await E("UI.close();"+CLEAR)
        # a card with an option that is true already
        await E("UI.eventCard=window.__ec; UI.eventCard({kind:'story',title:'Test',text:'x',options:[{label:'One',effect:'Already true.',off:true,fn:()=>{window.__x=1}},{label:'Two',effect:'y',fn:()=>{window.__x=2}}]})"); await W(500); await tap(*await mid('#mbox .opt[data-i="0"]')); await W(300); a=await E("UI.cardOpen&&window.__x!==1"); await press('#mbox .opt[data-i="1"]'); ok(a and await E("window.__x===2&&!UI.cardOpen"),'a card option that is true already is grey, the others work'); await E(CLEAR)

    if want('why'):
        # BUG-42: the list "Why?" adds up
        await new('TUR',40); r=await E('''()=>{const P=G.player,out=[]; for(const a of ['GEO','DEU','GRC','AZE','RUS','ARM','BGR','ITA','GBR','UKR']){const c=cidx(a); if(a==='GEO'){UI.cdTab='Diplomacy'; countryDialog(c); document.querySelector('#mbox [data-a=aid]:not(:disabled)')?.onclick()} UI.showWhy=c; countryDialog(c); const l=[...document.querySelectorAll('#mbox .why>div:not(.sum):not(.muted)')].map(d=>+d.querySelector('b').textContent.replace('−','-')), s=+document.querySelector('#mbox .why .sum b:last-child').textContent.replace('−','-'); out.push([a,l,s,Math.round(Pol.rel(P,c)),document.querySelector('#mbox .why').innerText])} return out}''')
        ok(all(sum(x[1])==x[2]==x[3] for x in r),'the list adds up for 10 countries: '+', '.join(f"{x[0]} {'+'.join(map(str,x[1]))}={x[2]}" for x in r[:4])); ok('Aid' in r[0][4] ,'   aid stands in the list'); await E("UI.showWhy=cidx('GEO'); countryDialog(cidx('GEO')); document.getElementById('mbox').scrollTop=0"); await shot('why'); await fits('Why?'); await E("UI.showWhy=-1;UI.closeDialog()"); await W(200)

    if want('warn'):
        # BUG-45: a country that prepares for war against us
        await new('TUR',40); n0=await E("[Mass.warnings().length,warnings().length]")
        r=await E('''()=>{const P=G.player,g=cidx('GRC'); G.aiPlan=G.aiPlan||{}; const ww=Pol.warWish; Pol.warWish=()=>50; G.aiPlan[g]={t:P,s:G.day,d:G.day+80}; for(let i=0;i<24;i++)tickDay(); Pol.warWish=ww; UI.close(); dirtyMap=true; const x=Mass.warn(g); return x&&[x.n,x.all,x.share,x.signs,x.sure]}'''); await E(CLEAR); ok(r is not None and r[0]>0,f'Greece gathers brigades: {r}')
        if r:
            await E("UI.open('diplomacy')"); t=await text('pbody'); ok('brigades at our border' in t,'the list of countries says it'); await E("__show('#pbody .row .wm');document.querySelector('#pbody .row .wm').scrollIntoView({block:'center'})"); await shot('warn_list'); await E("UI.close(); UI.open('events')"); t=await text('pbody'); ok('Greece gathers brigades at our border' in t and 'massing' not in t,'the Journal says it'); await E("UI.close()")
            for z in (0.35,0.9):
                await E(f"centerOn(warnings()[0].h,{z}*View.dpr)"); await shot(f'warn_map_{z}'); q=await E("(()=>{const g=cidx('GRC'),l=R.labelHits.filter(b=>b[0]===g).pop(),d=View.dpr; return l&&[(l[1]+l[3])/2/d,(l[2]+l[4])/2/d]})()"); ok(q is not None and 0<q[0]<844 and 0<q[1]<390,f'the mark is on the map at zoom {z}: {q}')
                if q: await tap(*scr(*q)); await W(500); t=await text(); ok('Brigades gather at our border' in t and 'Greece' in t,'   a tap on it opens the page of Greece, with the signs'); await shot('warn_page') if z==.9 else None; await E("UI.closeDialog()"); await W(250)
        await E("delete G.aiPlan[cidx('GRC')]; G.mass=[]; R._wn=null"); ok(await E("warnings().length===0"),'the mark goes when they go')

    if want('goals'):
        # BUG-47, BUG-49
        await new('TUR',40); r=await E('''()=>{G.goals=[]; const P=G.player,k=Object.keys(GOALS).filter(k=>GOALS[k].hold); const d=GOALS.taxes?.set?.(P); return k}'''); t=await E('''(ks)=>{const out=[]; for(const k of ks){const D=GOALS[k]; const g={k,s:G.day,e:G.day+300,d:{t:20,from:18,v:20,to:20,since:null}}; try{D.text(g.d)}catch(e){out.push([k,'text '+e.message]);continue} G.goals=[g]; UI.close(); UI.open('events'); const a=__ptext(); g.d.since=G.day-42; UI.render(); const b=__ptext(); const m=[...document.querySelectorAll('#pbody .row')].find(x=>/Held for/.test(x.innerText)); out.push([k,/Reach it by .*then hold it for six months/.test(a),/Held for 42 of 180 days\\. Hold it until/.test(b)||b.slice(0,0),m&&m.querySelector('.meter i').style.width])} return out}'''.replace('\\\\','\\'),r)
        ok(len(t)>=3 and all(x[1] is True and x[2] is True and x[3]=='23%' for x in t),'goals that must be held show how long: '+str(t)); await E("document.querySelectorAll('#pbody h3')[2]?.scrollIntoView()"); await shot('goals')
        await E("G.aim={k:'conquest',since:G.day}; UI.render()"); t=await text('pbody'); ok(re.search(r'Hold \d+% of all land on the map\. Now \d+%\.',t) is not None,'the aim says where we stand'); await E("G.goals=[];UI.close()")

    if want('cards'):
        # BUG-61: an open decision is still open after closing the game
        await new('TUR',40); KEY="localStorage.getItem(SAVE_KEY)"
        async def cont():
            await load(); await W(300); await E("document.querySelector('#sgo [data-a=continue]').click()"); await pg.wait_for_function("!Start.on&&!!G",timeout=30000); await W(700)
        seen=await E("()=>({t:document.getElementById('mbox').innerText,n:UI.cards.length,d:G.day})") if False else None
        n=await E('''()=>{UI.eventCard=window.__ec; let ok=0,no=[]; const P=G.player; for(const e of EVENTS){ try{ const ev=Events.again([e.id??e.k??EVENTS.indexOf(e),P,0.4]); if(ev){Events.source(ev)?ok++:no.push(ev.title)} }catch(x){ no.push(String(x).slice(0,60)) } } return [ok,no.slice(0,5),no.length]}''') if await E("typeof EVENTS!=='undefined'") else None
        print('     event list:',n)
        # one from the list open, a text card waiting
        await E('''()=>{UI.eventCard=window.__ec; window.__first=null; const f=Events.fire||null; window.__src=null}''')
        src=await E('''()=>{const P=G.player; const keep=UI.eventCard; const got=[]; UI.eventCard=ev=>got.push(ev); for(let i=0;i<400&&got.filter(e=>e.src&&e.options.length>1).length<1;i++)tickDay(); UI.eventCard=keep; const g=got.find(e=>e.src&&e.options.length>1); window.__g=g; return g&&[g.title,g.src,!!Events.source(g)]}'''); await E(CLEAR); ok(src is not None and src[2],f'a card from the list of events: {src}')
        await E("Save.save({cloud:false})"); await W(500)
        await E("UI.eventCard(__g); UI.eventCard({title:'Only news',kind:'info',text:'Something happened.',hex:-1,options:[{label:'Fine',effect:'Nothing to do.',fn:()=>{}}]})"); await pg.wait_for_function("UI.cardOpen",timeout=3000); t0=await text(); await E("Save.save({cloud:false})"); await W(500); await shot('card_before')
        ok(await E("!('desk' in G)&&!Save.owed"),'saved with the open card, nothing extra stays in the game'); await cont(); await pg.wait_for_function("UI.cardOpen",timeout=3000); t1=await text(); ok(t0==t1,'after "Continue" the same card is open: same title, text and choices'); ok(await E("UI.cards.length===1&&UI.cards[0].title==='Only news'&&UI.paused&&!G.desk"),'   the second one waits behind it, the clock stands still'); await shot('card_after')
        a=await E("JSON.stringify([G.ec[G.player].debt,G.so[G.player].stab])"); await press('#mbox .opt',3700); ok('Only news' in await text() and await E("UI.cardOpen"),'   the first choice works, then the second card comes'); await press('#mbox .opt',500); ok(await E("!UI.cardOpen&&!UI.cards.length"),'   and all is answered')
        # any other card: the last save stays
        await E("tickDay();"+CLEAR+"Save.save({cloud:false})"); await W(500); k=await E(KEY); d=await E("G.day")
        await E("(()=>{const u=UI.eventCard;UI.eventCard=()=>{};for(let i=0;i<3;i++)tickDay();UI.eventCard=u})();"+CLEAR+"Save.lastLocal=0; UI.eventCard({title:'Two ways',kind:'war',text:'Choose.',hex:-1,options:[{label:'A',effect:'a',fn:()=>{window.__c=1}},{label:'B',effect:'b',fn:()=>{window.__c=2}}]})"); await pg.wait_for_function("UI.cardOpen",timeout=3000); await E("Save.save(); document.dispatchEvent(new Event('visibilitychange'))"); await W(500)
        o=await E("[Save.owed,!!SaveWatch.why,Save.readLocal().day]"); ok(await E(KEY)==k and o==[True,False,d],'a card that cannot be saved: the last save is not written over, and there is no alarm'); await press('#mbox .opt',900); o=await E("[Save.owed,Save.readLocal().day===G.day,window.__c]"); ok(o==[False,True,1],'   after the answer the game saves at once')
        await E("UI.eventCard({title:'One button that does something',kind:'war',text:'x',hex:-1,options:[{label:'A',effect:'a',fn:()=>{window.__c=3}}]})"); await pg.wait_for_function("UI.cardOpen",timeout=3000); ok(await E("UI.desk()===null"),'one button that does something is not saved as text'); await W(400); await press('#mbox .opt',700)
        await E("G.desk=[{day:G.day,title:'x',src:['no_such_event',G.player,1]}]; UI.deskBack()"); await W(200); ok('is gone. Nothing was chosen.' in await text('toasts') and await E("!UI.cardOpen&&!G.desk"),'a card that does not exist any more: a message says so')
        await E("newGame('GRC','normal',2026)"); await E("enterGame(true)"); await pg.wait_for_function("UI.cardOpen",timeout=3000); await W(600); await press('#mbox .opt:last-child',900); ok(await E("Save.readLocal().player===G.player"),'a new game is saved'); await E(CLEAR)

    if want('signs'):
        # MAP-12, switched on in package 3
        await new('TUR',40); r=await E('''()=>{const f=()=>{centerOn(M.countries[G.player].cap,30*View.dpr/M.HEX);draw();__redraw();return document.getElementById('ov').toDataURL().length}; const p=Signs.put,c=Signs.city; let n=0; Signs.put=Signs.city=()=>{n++}; f(); Signs.put=p; Signs.city=c; return n}'''); ok(r>5 and await E("(()=>{document.getElementById('mode').click(); const n=document.querySelectorAll('#modes [data-sg]').length; document.getElementById('modes').classList.remove('show'); showHex(M.countries[G.player].cap); const w=document.querySelectorAll('#card .sgw').length; hideCard(); return n===3&&w>0})()"),'the signs are on: drawn on the map, three keys in the menu, words in the hex card')
        await E('''()=>{const P=G.player,near=n=>M.places.find(p=>p.n===n).i; const free=M.playable.filter(h=>G.owner[h]===P&&G.ctrl[h]===P&&!uAt(h).length&&!M.placeAt.get(h)&&hexDist(h,near('Bursa'))<9); G.projects=G.projects||[]; G.fort[free[0]]=1; G.projects.push({c:P,kind:'mine',h:free[4],d:G.day},{c:P,kind:'univ',h:free[9],d:G.day}); Ops.start({k:'proj',c:P,p:'port',h:free[14],days:100}); Dmg.add(free[20],10); Dmg.add(free[26],20); Dmg.add(free[32],50); const D=[...new Set(free.map(h=>M.district[h]))]; [42,62,78,95].forEach((u,i)=>{for(const h of M.playable)if(M.district[h]===D[i]&&G.owner[h]===P)G.unrest[h]=u}); const t=M.playable.find(h=>G.ctrl[h]===P&&M.placeAt.get(h)); G.rally=free[38]; G.occ[free[44]]={c:cidx('GRC'),d:4,st:2,n:2}; Signs._l=null; window.__i=near('Bursa'); dirtyMap=true}''')
        r=await E('''()=>{const out={}; const put=Signs.put,seen=new Set(); Signs.put=function(c,g,...a){seen.add(g.k);return put.call(this,c,g,...a)}; const near=n=>(M.places.find(p=>p.n===n)||M.places[0]).i, d=View.dpr; let over=0,n=0; for(const c of ['Bursa','Istanbul','Athens','Kyiv','Essen'])for(const w of [11,16,22,30,44,60]){centerOn(near(c),w*d/M.HEX);draw(); let B=null; const dr=Signs.draw; Signs.draw=function(ctx,px,boxes,shown){const k=boxes.length; dr.call(this,ctx,px,boxes,shown); const a=boxes.slice(0,k),b=boxes.slice(k); for(let i=0;i<b.length;i++){n++; for(const q of [...a,...b.slice(0,i)]) if(b[i][0]<q[0]+q[2]-1&&b[i][0]+b[i][2]>q[0]+1&&b[i][1]<q[1]+q[3]-1&&b[i][1]+b[i][3]>q[1]+1) over++;}}; __redraw(); Signs.draw=dr;} Signs.put=put;
          centerOn(near('Bursa'),30*d/M.HEX); draw(); const T=f=>{let b=1e9;for(let k=0;k<5;k++){const a=performance.now(); for(let i=0;i<20;i++)f(); b=Math.min(b,(performance.now()-a)/20)} return b}; const on=T(__redraw); Signs.show=false; const off=T(__redraw); Signs.show=true; const list=T(()=>{Signs._l=null;Signs.list()}); return {seen:[...seen],over,n,on,off,list}}''')
        need={'fort','port','mine','univ','site','train','dam','dam2','ruin','u1','u2','u3','u4','occ','factory'}; ok(need<=set(r['seen'])|{'factory2'} or not need-set(r['seen'])-{'factory'},f"on for this test: {len(r['seen'])} kinds of signs drawn"+(', missing '+str(need-set(r['seen'])) if need-set(r['seen']) else '')); ok(r['over']==0,f"{r['n']} signs and places at 6 sizes in 5 places: {r['over']} lie on a brigade number, a name of a country or each other"); print(f"     a picture: {r['off']:.1f} ms without, {r['on']:.1f} ms with signs; the list once a day: {r['list']:.1f} ms")
        w=await E("[...Signs.list().at.keys()].filter(h=>G.owner[h]===G.player).slice(0,60).map(h=>Signs.words(h).map(x=>x[1])).flat()"); ok(len(w)>5 and all('undefined' not in x and 'NaN' not in x for x in w),'words for the hex card: '+' | '.join(sorted(set(w))[:8]))
        for z in (14,19,30,50): await E(f"UI.close();hideCard();centerOn(__i,{z}*View.dpr/M.HEX);dirtyMap=true"); await shot(f'signs_{z}')
        # the key, the switch and the words in the hex card
        await E("UI.close();hideCard();centerOn(__i,30*View.dpr/M.HEX);document.getElementById('mode').click()"); await W(450); ok(await E("[...document.querySelectorAll('#modes [data-sg]')].every(b=>b.offsetHeight>=44)"),'the menu of the map modes has the switch and the key, 44 px high'); await press('#modes [data-sg=key]'); ok(await E("document.querySelectorAll('#key.on span').length===13"),'the key shows 13 signs'); await shot('signs_key'); await tap(*scr(300,200)); await W(300); ok(await E("!document.querySelector('#key.on')"),'a tap on the map closes it')
        await E("(()=>{const h=[...Signs.list().at.keys()].find(h=>G.fort[h]&&G.owner[h]===G.player); R.selHex=h; showHex(h)})()"); t=await text('card'); ok('Fort: defence ×1.4 for Türkiye' in t and 'Fortified' not in t,'the hex card says it in words'); await shot('signs_card'); await E("Signs.set(false)"); ok(await E("!Signs.on()"),'the switch turns them off'); await E("Signs.set(true); hideCard()")
        await E("for(const k in G.occ)if(G.occ[k].d===4)delete G.occ[k]; dirtyMap=true")

    ok(not errs,'no errors on the screen '+' | '.join(errs[:4])); await b.close()
asyncio.run(main()); print('errors',0 if not bad else bad); raise SystemExit(1 if bad else 0)
