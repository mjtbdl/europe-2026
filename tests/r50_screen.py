# version 5.0, screen: the page Trade, one good, factories, straits, the page Trade of a country, tariffs, embargoes, threats, contracts
#   python3 tests/r50_screen.py [upright] [only NAME ...]      names: page fac strait land deal cards
from screen import PORT, SEED, READY, CONT, lead
import os, sys, asyncio, subprocess, time, json, re
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or '/home/claude/dev/game'; CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
SHOTS=os.path.join(TESTS,'out','shots','r50_'); os.makedirs(os.path.dirname(SHOTS),exist_ok=True)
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

    async def act(js,wait=450): await E('()=>{'+js+'}'); await W(wait)
    inf="const I=G.dip.inv=G.dip.inv||{},P=G.player;"
    async def page(c,tab='Politics'): await act(f"UI.closeDialog();UI.cdTab='{tab}';countryDialog(cidx('{c}'))",600)
    async def look(sel): await E("s=>{const e=[...document.querySelectorAll(s)].find(x=>x.offsetParent);if(e)e.scrollIntoView({block:'start'})}",sel)
    if want('page'):
        await new('TUR',20); await act("UI.open('economy','Trade')",900); t=await whole('Trade','pbody'); ok(all(x in t for x in ['Prices','Gas','Steel','Trade partners','Straits','Shipping','Factories']),'ECO-10 prices, partners, factories, straits and ships on one page'); await scrolled('page','pbody'); await act("document.querySelector('#pbody').scrollTop=900"); await shot('page_c')
        await press('[data-act=good][data-g=gas]'); t=await whole('gas'); ok('We buy it from' in t and 'In Europe' in t,'ECO-10 who sells it to us and why the price moves'); await shot('good'); await act("UI.closeDialog();for(let i=0;i<100;i++)tickDay();"+CLEAR+"TradeUI.goodWin('oil')",900); t=await whole('oil after some months'); await shot('good2')
        await act("UI.closeDialog();UI.close();UI.open('economy','Trade')",600); await press('[data-act=facs]'); t=await whole('our factories'); ok('Istanbul' in t,'ECO-14 every factory has its town'); await shot('facs')
    if want('fac'):
        await new('TUR',5); await act("R.selHex=M.places.find(p=>p.n==='Izmir'||p.n==='İzmir').i; UI.open('economy','Projects')",1200); await look('[data-act=facPick]'); await shot('fac0'); await press('[data-act=facPick]',900); t=await whole('which good'); ok('Steelworks' in t and 'a year' in t,'ECO-19 we choose the good, with what it brings'); await shot('fac1'); await press('[data-act=proj][data-g]',1000); ok(await E("!!Ops.find(o=>o.k==='proj'&&o.p==='fac'&&o.g)"),'ECO-19 it is being built'); await shot('fac2')
        await act("const n=G.fac.reduce((s,f)=>s+f[2],0);window.__n=n;for(let i=0;i<375;i++)tickDay();"+CLEAR,600); ok(await E("G.res.done.some(x=>/is ready/.test(x.t)&&/(works|factory)/i.test(x.t))"),'ECO-19 it is ready, with a report'); await act("UI.close();ACT.goHex({h:M.places.find(p=>/^.zmir/.test(p.n)).i});refreshCard()",900); await shot('fac3')
    if want('strait'):
        await new('TUR',5); await act("UI.open('economy','Straits')",600); await look('[data-act=strait]'); await press('[data-act=strait][data-s=turk]',900); t=await whole('the Bosporus'); ok('Russia' in t and 'We hold it' in t,'DIP-21 who needs the strait'); await shot('strait'); await press("[data-act=straitFor][data-c='"+str(await E("cidx('ROU')"))+"']",900); t=await whole('Romania'); ok('Closed' in t and 'Output' in t,'DIP-21 three choices with what they cost'); await shot('strait_for'); await press('[data-act=straitSet][data-v="1"]',900); ok(await E("Strait.rule(G.player,'turk',cidx('ROU'))===1"),'DIP-21 limited for a toll'); await shot('strait_set')
        await act("UI.closeDialog();TradeUI.straitWin('danish')",700); await whole('a strait of others'); await shot('strait_other')
    if want('land'):
        await new('NOR',5); await page('DEU','Trade'); t=await whole('Germany'); ok('of their energy from us' in t and 'Tariff' in t,'ECO-13 how much they need us'); await scrolled('land')
        await press('[data-a=tariff]',900); t=await whole('tariffs'); ok('50%' in t and 'Output' in t,'ECO-11 every step with what it costs'); await scrolled('tariff'); await press('[data-act=tariffSet][data-v="0.25"]',900); ok(await E("Tariff.own(G.player,cidx('DEU'))===0.25"),'ECO-11 the tariff is set'); await shot('tariff_set')
        await page('DEU','Trade'); await press('[data-a=stopsell]',900); t=await whole('stop selling'); ok('energy' in t and 'both ways' in t,'ECO-11 four kinds of embargo'); await shot('stop'); await press('[data-act=stopSet][data-k=energy]',900); ok(await E("!!Tariff.get(G.player,cidx('DEU'),'energy')"),'ECO-13 the tap is closed'); await shot('stop_set')
        await page('GBR','Trade'); await press('[data-a=squeeze]',900); t=await whole('a threat'); ok('Or else' in t and 'Together' in t,'ECO-13 a threat with its reasons'); await scrolled('threat'); await press('[data-act=threatGo]',900); ok(await E("!!Ops.find(o=>o.k==='squeeze')"),'ECO-13 it is on its way'); await shot('threat_sent')
    if want('deal'):
        await new('TUR',5); await page('AZE','Trade'); await press('[data-a=contract]',900); t=await whole('which good'); ok('Gas' in t and 'Up to' in t,'ECO-15 the goods they can sell'); await shot('contract0'); await press('[data-t=take]',900); t=await whole('the contract'); ok('years' in t,'ECO-15 amount and years'); await press('[data-t=more]'); await press('[data-t=price]',900); await shot('contract')
        await act("UI.closeDialog();G.dip.close=[...(G.dip.close||[]),[G.player,'turk',cidx('ROU'),1,G.day]];Trade.reset();Terms.open('deal',cidx('ROU'))",700); await add('strait','A'); t=await whole('a strait in a deal'); ok('open for their ships' in t,'DIP-21 the strait in a deal'); await add('gas','B'); await shot('deal_strait'); await press('[data-t=back]') if await mid('[data-t=back]') else None
        await act("UI.closeDialog();Terms.open('deal',cidx('GEO'))",700); await add('shut','A'); await whole('closed to whom'); await shot('deal_shut')
    if want('cards'):
        await new('TUR',5); await act("UI.eventCard=__ec;Weapon.card(cidx('AZE'),'drop')",900); await whole('the card'); await shot('card')
    ok(not errs,'no errors on the page '+str(errs[:4])); await b.close(); print('screen 5.0',TAG or 'wide','bad',bad); sys.exit(1 if bad else 0)
asyncio.run(main())
