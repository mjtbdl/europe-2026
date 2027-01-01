# version 3.1, screen: the sheets for deals, ultimatums, calls and sanctions, the page Deals in Diplomacy, the cards
#   python3 tests/r31_screen.py [upright] [only NAME ...]      names: deal land ultimatum call lists page cards
from screen import PORT, SEED, READY, CONT, lead
import os, sys, asyncio, subprocess, time, json, re
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or '/home/claude/dev/game'; CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
SHOTS=os.path.join(TESTS,'out','shots','r31_'); os.makedirs(os.path.dirname(SHOTS),exist_ok=True)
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
    async def add(k,s=None):
        await E("([k,s])=>{const q=s?`[data-s=${s}]`:'';const e=document.querySelector(`#mbox [data-t=menu]${q}`)||document.querySelector(`#mbox [data-t=add]${q}`);UI.openedAt=0;e.click();const f=document.querySelector(`#mbox .dm [data-k=${k}]`);if(f){UI.openedAt=0;f.click()}}",[k,s]); await W(700)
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
    if want('deal'):
        await new('TUR',10); await tab('AZE','Diplomacy','deal','row_deal'); t=await whole('an empty deal'); ok('We give' in t and 'They give' in t,'DIP-22 a deal has two sides')
        await add('gas','B'); await press('#mbox [data-t=take]'); await press('#mbox [data-t=more]'); t=await whole('a deal of money for gas'); ok('They would' in t and 'What changes' in t,'UI-11 their answer is shown before we send it'); await scrolled('deal')
        await press('#mbox [data-t=price]'); await W(300); t=await whole('their price'); ok('They would sign' in t,'DIP-22 "What would they want?" finds a price'); await shot('deal_price'); await press('#mbox [data-t=send]',800); ok(await E("Ops.mine(o=>o.k==='deal').length")==1,'the envoy is on the way'); await shot('deal_sent')
        await E("()=>{const o=Ops.mine(o=>o.k==='deal')[0];o.D.A=[{k:'money',v:1,y:5}];Deal.sign(o.D);G.ops=G.ops.filter(x=>x!==o)}"); await E(CLEAR); await tab('AZE','Diplomacy','stopdeal'); t=await whole('breaking a deal'); ok('Keep our word' in t,'breaking it asks first'); await shot('deal_break'); await E("UI.closeDialog()")
    if want('land'):
        await new('GRC',10); await tab('BGR','Diplomacy','deal'); await add('land','B'); await whole('choosing land'); await press('#mbox [data-t=reg]'); await shot('land_choose'); await press('#mbox [data-t=dist]:not([data-off])'); await press('#mbox [data-t=back]'); t=await whole('a deal about land'); ok('Land: ' in t and 'would refuse' in t,'DIP-23 land can be asked for'); await scrolled('land')
        r=await E("()=>{const b=[],P=G.player;for(let c=0;c<NC();c++)if(c!==P&&G.ec[c]&&isState(c))for(const m of ['deal','ultimatum'])for(const s of ['A','B']){Terms.s={mode:m,D:{a:P,b:c,A:[],B:[]}};for(const k of Terms.kinds(s)){Terms.add(s,k);if(Terms.s.pick){const h=Terms.html();if(/undefined|NaN|\\[object/.test(h))b.push(cname(c)+' pick '+k);Terms.s.pick=null}}const h=Terms.html();if(/undefined|NaN|\\[object|null/.test(h))b.push(cname(c)+' '+m)}return b}"); ok(not r,'every sheet for every country has no holes '+str(r)[:200]); await E("UI.closeDialog()")
    if want('ultimatum'):
        await new('TUR',10); await tab('GRC','Pressure','ultimatum','row_pressure'); await add('money','B'); t=await whole('an ultimatum'); ok('We demand' in t and 'They would' in t,'DIP-18 how they weigh it is shown first'); await scrolled('ultimatum'); await press('#mbox [data-t=ult]',800); ok(await E("Crisis.list().length")==1,'the crisis begins')
        await E(CLEAR); await E("UI.open('diplomacy')"); await W(300); t=await whole('Diplomacy with a crisis','pbody'); ok('threatens' in t,'WAR-26 the crisis is on the page'); await E("(()=>{const e=document.querySelector('#pbody [data-act=askStand]');__show('#pbody [data-act=askStand]');e.scrollIntoView({block:'center'})})()"); await shot('crisis'); await press('#pbody [data-act=askStand]'); await whole('who stands with us'); await shot('stand'); await press('#mbox [data-k]'); ok(await E("Ops.mine(o=>o.k==='stand').length")==1,'we ask one of them'); await E("UI.closeDialog()")
        await E("ACT.war({c:cidx('BGR')})"); await W(400); t=await whole('the price of a war without a warning'); ok('surprise attack' in t,'WAR-26 the war window says that it is a surprise attack'); await scrolled('surprise'); await E("UI.closeDialog()")
    if want('call'):
        await new('POL',10); await E("()=>{Pol.declare(cidx('BLR'),G.player)}"); await E(CLEAR); await tab('CZE','Diplomacy','call'); t=await whole('asking for help'); ok('They would' in t,'DIP-12 how they weigh our call'); await scrolled('call'); await press('#mbox [data-t=what][data-k=money]'); await whole('asking for money'); await press('#mbox [data-t=what][data-k=fight]'); await add('money'); await press('#mbox [data-t=call]',800); ok(await E("Ops.mine(o=>o.k==='call').length")==1,'the call is on its way')
    if want('lists'):
        await new('POL',10); await E("Pol.sanctionNow(G.player,cidx('BLR'))"); await tab('BLR','Pressure','jsanc'); t=await whole('who joins our sanctions'); ok('would join us' in t,'DIP-19 all answers with their reasons'); await scrolled('sanctions'); await press('#mbox #go',800); await E("()=>{const o=Ops.mine(o=>o.k==='jsanc')[0];o.d=G.day;for(let i=0;i<16;i++)tickDay()}"); await E(CLEAR); await E("()=>{UI.cdTab='Pressure';countryDialog(cidx('BLR'))}"); await W(300); t=await whole('the answers'); ok('Asked on' in t,'and they stay on the page'); await scrolled('answers')
        await new('TUR',10); await tab('UKR','Claims','historians'); t=await whole('historians'); ok('Crimea' in t,'DIP-25 Crimea is in the list'); await shot('historians'); await press('#mbox [data-r]',800); ok(await E("Ops.mine(o=>o.k==='archive').length")==1,'they begin')
        await tab('GRC','Pressure','provoke'); ok(await E("Ops.mine(o=>o.k==='provoke').length")==1,'DIP-29 Provoke begins'); await E("document.querySelector('#mbox [data-a=provoke]').scrollIntoView({block:'center'})"); await shot('provoke')
    if want('page'):
        await new('RUS',10); await E("()=>{const P=G.player,b=cidx('BLR'),x=cidx('EST');Deal.sign({a:P,b,A:[{k:'gas',v:20,y:5}],B:[{k:'pass',y:1},{k:'money',v:1,y:5}].filter(i=>!Deal.no(i,b,P))});Fav.add(b,P,30);G.dip.threat=[{a:P,b:x,until:G.day+50}];Crisis.start(P,cidx('LVA'),[{k:'money',v:1,y:0}]);Call.proms().push({id:1,f:P,t:b,A:[{k:'land',d:[M.district[M.countries[cidx('UKR')].cap]]}],foe:cidx('UKR'),s:G.day})}"); await E(CLEAR); await E("UI.open('diplomacy')"); await W(300); t=await whole('the page Deals','pbody'); ok(all(x in t for x in ['Crises','Deals','Favours','Back down','We promised']),'the page has crises, deals, promises and favours'); await E("(()=>{const e=[...document.querySelectorAll('#pbody h3')].find(x=>x.textContent==='Crises');__show('#pbody [data-act=backDown]');e.scrollIntoView()})()"); await scrolled('page','pbody')
    if want('cards'):
        await new('GRC',20); r=[]
        for n,c in [('ultimatum',"Crisis.start(cidx('TUR'),G.player,[{k:'land',d:[...Deal.districts(G.player)].slice(1,3)}])"),('offer',"Deal.card({a:cidx('BGR'),b:G.player,A:[{k:'money',v:.5,y:5}],B:[{k:'pass',y:1}]})"),('called',"Call.card(cidx('BGR'),cidx('TUR'),[{k:'money',v:1,y:0}])"),('ask',"Crisis.askCard({id:9,a:cidx('TUR'),b:cidx('BGR'),B:[{k:'money',v:1,y:0}],S:{}})"),('provoked',"Provoke.card(cidx('TUR'))"),('truth',"G.dip.mystery.culprit=cidx('RUS');Truth.card(G.player)"),('joint',"Joint.card(cidx('DEU'),cidx('RUS'))")]:
            await E("()=>{UI.eventCard=window.__ec;"+c+"}"); await W(700); t=await whole('the card: '+n); await shot('card_'+n); await E(CLEAR)
    ok(not errs,'no errors on the page '+' | '.join(errs[:4])); await b.close()
asyncio.run(main()); sys.exit(1 if bad else 0)
