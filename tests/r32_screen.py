# version 3.2, screen: the war page, ceasefire, prisoners, the peace table, occupied land, rebuilding, the end of a war
#   python3 tests/r32_screen.py [upright] [only NAME ...]      names: war windows deal card after
from screen import PORT, SEED, READY, CONT, lead
import os, sys, asyncio, subprocess, time, json, re
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or '/home/claude/dev/game'; CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
SHOTS=os.path.join(TESTS,'out','shots','r32_'); os.makedirs(os.path.dirname(SHOTS),exist_ok=True)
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
    HOLES="t=>/undefined|NaN|\\[object|null/.test(t)"
    async def whole(m,i='mbox'): t=await text(i); ok(len(t)>40 and not await E(HOLES,t),m+': no holes in the text'); await fits(m); return t
    async def scrolled(n,i='mbox'):
        await shot(n); more=await E("i=>{const b=document.getElementById(i);let e=b;while(e&&e.scrollHeight<=e.clientHeight+4)e=e.parentElement;if(!e)return 0;e.scrollTop=e.clientHeight*.85;return e.scrollTop}",i)
        if more: await shot(n+'_b')

    async def tab(c,t,sel,n=None):
        await E("([c,t])=>{UI.cdTab=t;countryDialog(cidx(c))}",[c,t]); await W(700); await whole(f'{c}, {t}')
        if n: await E("s=>document.querySelector('#mbox [data-a='+s+']').scrollIntoView({block:'center'})",sel); await shot(n)
        await press(f'#mbox [data-a={sel}]')
    # Tuerkiye and Azerbaijan fight Armenia: both hold land of it, both have prisoners
    WAR="""()=>{const P=G.player,a=cidx('ARM'),z=cidx('AZE'),y=homeCap(a);window.__ec=window.__ec||UI.eventCard;UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}};G.wars=G.wars.filter(w=>w.a!==a&&w.b!==a);G.dip.allies.push([P,z]);G.dip.cease=[];declareWar(z,a);declareWar(P,a);
      for(const [c] of [[P],[z]]){const w=findWar(c,a);w.attacker=c;w.ca=2000;w.cb=c===P?9000:6000}const l=ownHexes(a).slice().sort((p,q)=>hx(p)-hx(q));l.slice(0,Math.round(l.length*.35)).forEach(h=>{if(h!==y)G.ctrl[h]=P});l.slice(-Math.round(l.length*.25)).forEach(h=>{if(h!==y)G.ctrl[h]=z});
      G.units=G.units.filter(u=>u.c!==a);for(const h of ownHexes(a).filter(h=>G.ctrl[h]===a).slice(0,6))addUnit(a,'infantry',h);Pow.add(P,a,4200);Pow.add(a,P,1300);hexListsDirty();rebuildIndex();Will._l=null;Will.tick();for(const w of G.wars)w.ws=w.a===a?-30:30;Object.assign(Resist.of(P,a),{s:38,men:420,n:9});dirtyMap=true}"""
    if want('war'):
        await new('TUR',10); await E(WAR); await E(CLEAR); await E("UI.open('diplomacy')"); await W(400); t=await whole('Diplomacy in a war','pbody'); ok('Prisoners: we hold 4,200' in t and 'Together with' in t,'WAR-43, WAR-36 the war row tells prisoners and allies'); await E("(()=>{const e=document.querySelector('#pbody [data-act=cease]');__show&&__show('#pbody [data-act=cease]');e.scrollIntoView({block:'center'})})()"); await shot('war_row')
        await tab('ARM','Diplomacy','cease','country_war')
    if want('windows'):
        await new('TUR',10); await E(WAR); await E(CLEAR)
        for n,c,w in [('cease',"TableUI.cease(cidx('ARM'))",'would'),('swap',"TableUI.swap(cidx('ARM'))",'man for man'),('table',"TableUI.table(cidx('ARM'))",'of the war'),('hold',"TableUI.hold(cidx('ARM'))",'Resistance'),('broker',"TableUI.broker(cidx('RUS'),cidx('UKR'))",'legitimacy')]:
            await E(c); await W(400); t=await whole('the window: '+n); ok(w in t,f'the window {n} says "{w}"'); await scrolled(n); await E('UI.closeDialog()')
        await E("Cease.start(G.player,cidx('ARM'))"); ok(await E("Cease.on(G.player,cidx('ARM'))&&Cease.on(cidx('AZE'),cidx('ARM'))"),'WAR-44 a ceasefire holds for the whole side'); await E("TableUI.cease(cidx('ARM'))"); await W(400); t=await whole('breaking a ceasefire'); ok('Trust in our word' in t,'WAR-44 the price of breaking it is shown first'); await shot('break'); await E('UI.closeDialog()')
    if want('deal'):
        await new('TUR',10); await E(WAR); await E(CLEAR); await E("PeaceUI.openDeal(cidx('ARM'),false)"); await W(700); t=await whole('the deal','dealb'); ok('At the table' in t and 'Their army' in t and 'Prisoners' in t,'WAR-24, WAR-36 the new terms and the table are in the deal'); await scrolled('deal','dealb')
        for s in ['[data-g=split][data-v=fair]','[data-g=arm][data-v="1"]']: await E("s=>{const e=document.querySelector('#dealb '+s);e.click()}",s); await W(200)
        t=await text('dealb'); ok('at most' in t.lower(),'WAR-24 the army limit is in the terms'); await E("()=>{const a=cidx('ARM'),h=ownHexes(a).find(h=>G.ctrl[h]===a&&h!==homeCap(a));for(let i=0;i<2;i++)PeaceUI.tapDeal(h)}"); await W(300); await whole('the deal with changes','dealb'); await shot('deal_fair'); await E("PeaceUI.closeDeal()")
    if want('card'):
        await new('AZE',10); await E(WAR.replace("cidx('AZE')","cidx('TUR')")); await E(CLEAR); await E("()=>{UI.eventCard=window.__ec;const w=findWar(cidx('TUR'),cidx('ARM'));w.a===cidx('ARM')?w.ca=30000:w.cb=30000;Table.card(Table.extras(cidx('TUR'),cidx('ARM'),{preset:'districts',allies:true,table:1,split:'fair',cap:true}))}"); await W(900); t=await whole('the card of the peace conference'); ok('leads the talks' in t and 'Sign' in t,'WAR-36 the leader shows us its terms'); await scrolled('card')
        await E(CLEAR); await E("Pow.card(cidx('ARM'))"); await W(500); await whole('the card of an exchange'); await E(CLEAR); await E("Cease.card(cidx('ARM'))"); await W(500); await whole('the card of a ceasefire'); await shot('card_cease'); await E(CLEAR)
    if want('after'):
        await new('TUR',10); await E(WAR); await E(CLEAR); await E("()=>{UI.eventCard=window.__ec;const a=cidx('ARM');for(const h of ctrlHexes(G.player).slice(0,30))Dmg.add(h,25);Peace.apply(Peace.build(G.player,a,{preset:'keep',allies:true,cap:true,arm:1,rep:1}))}"); await W(2600); t=await whole('the end of the war'); ok('Our voters' in t,'POL-17 the voters weigh the war on the card'); await scrolled('end'); await E(CLEAR)
        await E("()=>{const P=G.player,a=cidx('ARM');G.dip.bind.push({k:'arm',c:P,by:cidx('RUS'),n:40,until:G.day+900});(G.dip.votes=G.dip.votes||[]).push({d:M.district[homeCap(P)],f:P,t:a,by:a,on:G.day+90});Flight.all()[a*256+P]=42000;for(let i=0;i<3;i++)tickDay()}"); await E(CLEAR); await E("UI.open('diplomacy')"); await W(400); t=await whole('Diplomacy after the war','pbody'); ok('After the war' in t and 'refugees' in t and 'wants revenge' in t,'WAR-25 what stays after the war is on the page'); await E("(()=>{const e=document.querySelector('#pbody [data-act=unbind]');__show&&__show('#pbody [data-act=unbind]');e.scrollIntoView({block:'center'})})()"); await shot('after')
        await E("UI.close();UI.open('economy')"); await W(400); t=await whole('Economy with war damage','pbody'); ok('War damage' in t,'WAR-25 rebuilding is on the page Economy'); await shot('rebuild')
    ok(not errs,'no errors on the page '+' | '.join(errs[:4])); await b.close()
asyncio.run(main()); sys.exit(1 if bad else 0)
