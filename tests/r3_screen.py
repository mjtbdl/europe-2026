# version 3.0, screen: the forecast before a war, "Why?" for every war, claims, incidents, the pages with causes
#   python3 tests/r3_screen.py [upright] [only NAME ...]      names: forecast wars country incident pages
from screen import PORT, SEED, READY, CONT, lead
import os, sys, asyncio, subprocess, time, json, re
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or '/home/claude/dev/game'; CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
SHOTS=os.path.join(TESTS,'out','shots','r3_'); os.makedirs(os.path.dirname(SHOTS),exist_ok=True)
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

    if want('forecast'):
        await new('TUR',10); await E("ACT.war({c:cidx('GRC')})"); await W(400); t=await whole('the forecast before a war'); ok('Will to fight' in t and 'Sanctions on us' in t and 'joins them' in t.lower(),'WAR-21 army, helpers and sanctions: '+' | '.join(t.split('\n')[:12])); await scrolled('forecast'); await E("UI.closeDialog()")
        r=await E("()=>{const P=G.player,b=[];for(let c=0;c<NC();c++)if(c!==P&&isState(c)){const h=WhyUI.forecast(P,c);if(/undefined|NaN|\\[object|null/.test(h))b.push(cname(c))}return b}"); ok(not r,'the forecast for every country has no holes '+str(r)[:200])
        await E("ACT.war({c:cidx('RUS')})"); await W(400); await scrolled('forecast_strong'); await E("UI.closeDialog()")

    if want('wars'):
        await new('POL',700); r=await E("()=>G.wars.filter(w=>isState(w.a)&&isState(w.b)).map(w=>[cname(w.a),cname(w.b),WhyUI.whyWar(w.a,w.b).replace(/<[^>]+>/g,' ')])"); ok(r and all(not re.search(r'undefined|NaN|null|\[object',x[2]) for x in r),f'WAR-40 {len(r)} wars say why'); [print('     ',re.sub(r'\s+',' ',x[2])[:300]) for x in r[:8]]
        await E("UI.open('diplomacy')"); await W(300); await whole('the page of wars','pbody'); await E("[...document.querySelectorAll('#pbody h3')].find(x=>/Other wars/.test(x.textContent))?.scrollIntoView()"); await shot('wars_list'); await press('#pbody [data-act=whyWar]'); t=await whole('the window Why?'); ok('at war?' in t,'a tap on "Why?" opens the reasons'); await shot('why_war'); await E("UI.closeDialog();UI.close()")

    if want('country'):
        await new('TUR',60); await E("UI.cdTab='Claims';countryDialog(cidx('UKR'))"); await W(400); t=await whole('the page of Ukraine'); ok('It was ours: Crimea' in t,'DIP-16 Crimea can be claimed'); await E("[...document.querySelectorAll('#mbox .opt')].find(x=>/Crimea/.test(x.textContent))?.scrollIntoView({block:'center'})"); await shot('claims'); await press('#mbox [data-a=moreclaims]'); t=await whole('all regions'); ok(t.count('Claim ')>8,'any land can be claimed: '+str(t.count('Claim '))+' regions'); await E("UI.closeDialog()")
        await E("()=>{const P=G.player,g=cidx('GRC'),F=facing(P,[g]);G.dip.inc=[];Incident.make(g,P,'spy','a test',true);G.units.filter(u=>u.c===P).slice(0,24).forEach((u,i)=>u.h=F[i%F.length]);rebuildIndex();for(let i=0;i<30;i++){tickDay();G.units.filter(u=>u.c===P).slice(0,24).forEach((u,i)=>u.h=F[i%F.length]);rebuildIndex()}UI.showWhy=g;countryDialog(g)}"); await E(CLEAR.replace("document.getElementById('modal').classList.remove('show');",'')); await W(400); t=await whole('the page of Greece'); ok('Our brigades worry them' in t,'AI-8 they worry about our brigades'); await scrolled('worry'); await E("UI.closeDialog()")

    if want('incident'):
        await new('TUR',30); await E("()=>{UI.eventCard=window.__ec;Incident.make(cidx('GRC'),G.player,'air','the dispute over the Aegean')}"); await W(700); t=await whole('the card of an incident'); ok('Demand an apology' in t and 'Let it go' in t,'DIP-15 a card with answers'); await shot('incident')

    if want('pages'):
        await new('POL',40); await E("UI.open('economy')"); await W(300); t=await whole('economy','pbody'); 
        await E("UI.open('military')"); await W(300); t2=await whole('military','pbody'); ok('gear that NATO brought' in t+t2,'EVT-6 the missing gear is shown'); await shot('gear')
        await E("UI.open('diplomacy')"); await W(300); t=await whole('disputes','pbody'); await E("(()=>{const e=[...document.querySelectorAll('#pbody h3')].find(x=>/isput|ension|lash/.test(x.textContent));if(e){__show(e);e.scrollIntoView()}})()"); await shot('disputes')

    ok(not errs,'no errors on the page '+' | '.join(errs[:4])); await b.close()
asyncio.run(main()); sys.exit(1 if bad else 0)
