# version 5.1, screen: our biggest problems, who pays, plans with a price, stopping early, railways, people, places
#   python3 tests/r51_screen.py [upright] [only NAME ...]      names: budget plan line people place stop
from screen import PORT, SEED, READY, CONT, lead
import os, sys, asyncio, subprocess, time, json, re
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or '/home/claude/dev/game'; CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
SHOTS=os.path.join(TESTS,'out','shots','r51_'); os.makedirs(os.path.dirname(SHOTS),exist_ok=True)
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

    async def act(js,wait=450): await E('()=>{'+js+'}'); await W(wait)
    inf="const I=G.dip.inv=G.dip.inv||{},P=G.player;"
    async def page(c,tab='Politics'): await act(f"UI.closeDialog();UI.cdTab='{tab}';countryDialog(cidx('{c}'))",600)
    async def look(sel): await E("s=>{const e=[...document.querySelectorAll(s)].find(x=>x.offsetParent);if(e)e.scrollIntoView({block:'start'})}",sel)
    if want('budget'):
        await new('TUR',70); await act("UI.open('economy')",900); t=await whole('Budget','pbody'); ok('Our biggest problems' in t and 'Companies pay' in t and 'The rich pay' in t,'ECO-16 problems first, ECO-18 four payers'); await scrolled('budget','pbody')
        await act("const e=document.getElementById('b_tx1');e.value=+e.value+1;Slide.move(e);Slide.set(e)",700); await look('#b_tx1'); t=await whole('a draft','pbody'); ok('Set them to' in t and await E("!!Slip.live&&Slip.live.el.innerText.includes('in a year')"),'ECO-18 the forecast before it counts'); await shot('payers'); v=await E('Tax.parts(G.player)[1]'); await press('[data-act=taxSet]',900); ok(await E('Tax.parts(G.player)[1]')>v+.9,'ECO-18 companies pay more'); await shot('payers_set')
        await press('[data-act=taxBack]',700); ok(abs(await E('Tax.parts(G.player)[1]')-v)<.01,'ECO-18 taken back')
        await act("UI.close();UI.open('economy')",500); await press('[data-act=worry]',900); await shot('worry')
    if want('plan'):
        await new('TUR',5); await act("UI.open('economy','National plan')",700); t=await whole('Plan','pbody'); ok('0 of 3' in t and 'a year' in t,'ECO-17 three plans, each with its price'); await shot('plan')
        for k in ['industry','infra','rural']: await press(f'[data-act=plan][data-k={k}]',800); await act(CLEAR,200)
        t=await text('pbody'); ok('All three places' in t,'ECO-17 the fourth has to wait'); await shot('plan3'); await press('[data-act=plan][data-k=industry]',800); t=await whole('drop it?'); ok('Price' in t,'ECO-20 the price first'); await shot('plan_drop'); await press('#yes',900); ok(await E("G.ec[G.player].plans.length")==2,'ECO-17 dropped')
    if want('line'):
        await new('TUR',5); await act("UI.open('economy','Railways')",700); await look('[data-act=lineDraw]'); await shot('line0'); await press('[data-act=lineDraw]',900); ok(await E('UI.frontArmy===LineUI.DRAW'),'ECO-21 the finger draws')
        pts=await E("()=>{const f=n=>M.places.find(p=>p.n===n).i,a=f('Istanbul')||f('İstanbul'),b=f('Ankara');centerOn(a,14*STEP*View.dpr/M.HEX);View.x+=60;clampView();dirtyMap=true;wake();return [a,b].map(h=>{const [x,y]=w2s(hx(h),hy(h));return [x/View.dpr,y/View.dpr]})}"); await W(600); (x0,y0),(x1,y1)=pts; q=[scr(x0+(x1-x0)*i/8,y0+(y1-y0)*i/8) for i in range(9)]
        await touch('touchStart',[q[0]])
        for z in q[1:]: await touch('touchMove',[z]); await W(40)
        await shot('line_draw'); await touch('touchEnd',[]); await W(900); t=await whole('the new line'); ok('Build a railway' in t and 'Paid back' in t,'ECO-21 price, date and gain before the tap'); await shot('line_ask'); await press('[data-act=lineGo][data-k=rail]',900); ok(await E('Line.list().length')>=1,'ECO-21 it is being built'); await shot('line_begun')
        await act("for(let i=0;i<30*40;i++)if(Line.list()[0]&&Line.building(Line.list().find(L=>L.c===G.player)))tickDay();for(let i=0;i<40;i++)tickDay();"+CLEAR+"UI.close();UI.open('economy','Railways')",900); await look('[data-act=lineDraw]'); t=await whole('lines','pbody'); ok('Brings about' in t,'ECO-21 it works'); await shot('line_done')
    if want('people'):
        await new('DEU',40); await act("UI.open('society','Our people')",700); await look('h3'); t=await whole('People','pbody'); ok('Births less deaths' in t and '2057' in t and 'who may come' in t,'SOC-6, SOC-8 births, moves, the next 30 years'); await E("()=>{[...document.querySelectorAll('#pbody h3')].find(x=>x.textContent.startsWith('Our people')).scrollIntoView()}"); await shot('people'); await E("()=>{[...document.querySelectorAll('#pbody h3')].filter(x=>x.textContent.startsWith('Our people'))[1].scrollIntoView()}"); await shot('people_b')
        await press('[data-act=door][data-v="0"]',900); ok(await E('People.door(G.player)')==0,'SOC-6 the border is closed'); await shot('people_shut')
    if want('place'):
        await new('POL',5); await act("UI.close();const h=M.places.find(p=>/^Krak/.test(p.n)).i;centerOn(h);R.selHex=h;showHex(h)",700); await shot('card'); await press('[data-c=follow]',700); ok(await E('Follow.list().length')==2,'MAP-16 a second place'); await act("for(let i=0;i<400;i++)tickDay();"+CLEAR+"UI.open('events','Places')",900); t=await whole('Places','pbody'); ok('Krak' in t,'MAP-16 the list'); await shot('places'); await press('[data-act=place]',800); t=await whole('a place'); ok('Unrest' in t and 'Output' in t,'MAP-16 three lines over the years'); await scrolled('place')
    if want('stop'):
        await new('TUR',20); await act("Econ.startProg(G.player,Object.keys(PROG)[0],'national');UI.open('economy','Investment')",800); await press('[data-act=progStop]',800); t=await whole('stop it?'); ok('Price' in t,'ECO-20 a programme, the price first'); await shot('prog_stop'); await press('#yes',900); ok(await E("G.ec[G.player].progs.length")==0,'ECO-20 stopped')
        await act("UI.close();window.__o=cidx('AZE');if(!Pol.hasTrade(G.player,__o))G.dip.trade.push([G.player,__o])",200); await page('AZE','Diplomacy'); t=await text(); ok('End our trade deal' in t and 'relations −12' in t,'ECO-20 a trade deal, the price first'); await look('[data-a=tradeend]'); await shot('trade_end'); await press('[data-a=tradeend]',900); ok(not await E("Pol.hasTrade(G.player,__o)"),'ECO-20 ended')
        await act("const x=G.pol[__o].parties;UI.closeDialog();window.__q=cidx('ROU');Parties.back(G.player,__q,G.pol[__q].parties[1].n);UI.cdTab='Politics';countryDialog(__q)",900); await look('[data-a=fundstop]'); t=await text(); ok('To stop now costs' in t,'ECO-20 money for a party, the price first'); await shot('fund_stop'); await press('[data-a=fundstop]',900); ok(await E("!Stop.fund(G.player,__q)"),'ECO-20 no more money')
    ok(not errs,'no errors on the page '+str(errs[:4])); await b.close(); print('screen 5.1',TAG or 'wide','bad',bad); sys.exit(1 if bad else 0)
asyncio.run(main())
