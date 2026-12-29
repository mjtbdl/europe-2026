# version 5.2, screen: the page Research, a technology, the map, a deal with know-how, a spy who steals
#   python3 tests/r52_screen.py [upright] [only NAME ...]      names: page tech map deal spy
from screen import PORT, SEED, READY, CONT, lead
import os, sys, asyncio, subprocess, time, json, re
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or '/home/claude/dev/game'; CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
SHOTS=os.path.join(TESTS,'out','shots','r52_'); os.makedirs(os.path.dirname(SHOTS),exist_ok=True)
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
    if want('page'):
        await new('TUR',5); await act("UI.open('economy','Research')",800); t=await whole('Research','pbody'); ok('points a month' in t and 'Good for us now' in t and 'All fields' in t,'UI-19 the page'); await scrolled('page','pbody')
        await press('[data-act=techGo]',800); t=await whole('started','pbody'); ok('ready about' in t,'ECO-24 a project runs, with its day'); await act(CLEAR,100); await press('[data-act=techGo]',800); await act(CLEAR,100); await press('[data-act=techFirst]',700); ok(await E('G.ec[G.player].run.length>=2&&!!G.ec[G.player].top'),'ECO-24 two at once, one first'); await act(CLEAR,100); await act("UI.close();UI.open('economy','Research')",700); await shot('page2')
        await act("UI.close();UI.open('economy')",600); await look('#b_rnd'); t=await whole('Budget','pbody'); ok('Companies add' in t,'ECO-23 a slider of its own'); await act("const e=document.getElementById('b_rnd');e.value=+e.value+.5;Slide.move(e)",500); await shot('slider'); await act("Slide.set(document.getElementById('b_rnd'))",600); ok(await E('G.ec[G.player].rnd>.9'),'ECO-23 it is set')
        await new('POL',1100); await act("Learn.finish(G.player,'docD');UI.open('economy','Research')",800); t=await whole('after three years','pbody'); ok('Coming into use' in t and '% of the' in t,'ECO-28 how far it is in use'); await look('[data-act=techField]'); await shot('late')
    if want('tech'):
        await new('POL',40); await act("ACT.techField({k:'drone'})",600); t=await whole('a field'); ok('Attack drones' in t and 'Drone defence' in t,'WAR-47 drones'); await shot('field')
        await act("ACT.techWin({id:'dr1'})",600); t=await whole('a technology'); ok('Price' in t and 'know it' in t.replace('knows it','know it') and 'With others' in t,'ECO-26 the reasons for the price, and who could help'); await scrolled('tech')
        await act("G.ec[G.player].tech.push('docD');G.ec[G.player].doc='docD';ACT.techWin({id:'docM'})",500); t=await whole('a doctrine'); await shot('doc')
    if want('map'):
        await new('DEU',40); await act("View.s=View.minS;clampView();ACT.techMap({id:'dr1'})",1500); await shot('map'); t=await text('mkey'); ok('Uses it' in t,'UI-19 who has it, on the map'); await act("ResearchUI.map=null;setMode(8)",1200); await shot('map_all')
    if want('deal'):
        await new('EST',20); await act("ACT.techAsk({c:cidx('POL'),k:'lic',id:TECH.find(t=>!Deal.no({k:'lic',id:t.id,y:5},cidx('POL'),G.player)).id})",700); t=await whole('a deal'); ok('Licence for' in t,'DIP-36 a licence in the sheet'); await shot('deal'); await act("Terms.s.D.B=[];Terms.add('B','teach')",500); await whole('which one?'); await shot('deal_pick'); await act("Terms.tap({t:'know',i:0})",400); ok(await E("Terms.s.D.B[0].k==='teach'"),'DIP-36 chosen')
    if want('spy'):
        await new('POL',20); await act("G.dip.spy[G.player].net[cidx('RUS')]=80;SpyUI.pick(cidx('RUS'),'tech')",600); t=await whole('spies'); ok('Steal which' in t,'spies choose'); await shot('spy'); await press('[data-act=spyTech]',700); ok(await E("G.ops.some(o=>o.a==='tech'&&o.arg)"),'the agents go')
    ok(not errs,'no errors on the page '+str(errs[:4])); await b.close(); print('screen 5.2',TAG or 'wide','bad',bad); sys.exit(1 if bad else 0)
asyncio.run(main())
