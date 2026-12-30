# version 3.3, screen: armies and their orders, the chance to win before an attack, enemy brigades, the goal over the sea, plans with allies, brigades sent home
#   python3 tests/r33_screen.py [upright] [only NAME ...]      names: armies attack sea allies home card
from screen import PORT, SEED, READY, CONT, lead
import os, sys, asyncio, subprocess, time, json, re
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or '/home/claude/dev/game'; CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
SHOTS=os.path.join(TESTS,'out','shots','r33_'); os.makedirs(os.path.dirname(SHOTS),exist_ok=True)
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

    # Tuerkiye fights Greece and, together with Azerbaijan, Armenia. __spot: a hex of Armenia with brigades, and ours next to it
    WAR="""()=>{const P=G.player,a=cidx('ARM'),z=cidx('AZE'),g=cidx('GRC');G.wars=G.wars.filter(w=>![a,g,P].includes(w.a)&&![a,g,P].includes(w.b));G.dip.allies.push([P,z]);G.dip.cease=[];G.dip.truce=[];declareWar(z,a);declareWar(P,a);declareWar(P,g);for(const w of G.wars)w.ask=1;
      const h=facing(a,[P])[0],n=[0,1,2,3,4,5].map(k=>M.nb[h*6+k]).find(j=>j>=0&&G.ctrl[j]===P);G.units=G.units.filter(u=>u.h!==h&&u.h!==n);const e=[addUnit(a,'infantry',h),addUnit(a,'infantry',h),addUnit(a,'artillery',h)];for(const u of e){u.men*=.8;u.ent=.3}
      const us=['mech','armour','mech','infantry','artillery'].map(t=>addUnit(P,t,n));for(const u of us)u.army=G.armies[0].id;rebuildIndex();Causes._a=null;window.__spot={h,n,us:us.map(u=>u.id)};dirtyMap=true}"""
    if want('armies'):
        await new('TUR',3); await E("UI.open('military')"); await W(400)
        t=await whole('Military in peace','pbody'); ok('1st Army' in t and 'General' in t,'WAR-37 the brigades form armies from the first day'); await scrolled('armies_peace','pbody')
        await press('[data-act=armyOrders]'); t=await whole('orders in peace'); ok('Stand at the border with' in t,'WAR-37 in peace an army can stand at a border'); await shot('orders_peace'); await E('UI.closeDialog()')
        await E(WAR); await E("UI.close();UI.open('military')"); await W(400); t=await whole('Military at war','pbody'); ok('Defend:' in t,'WAR-41 one button sends everybody without orders to the front'); await scrolled('armies_war','pbody')
        await press('[data-act=armyOrders]'); t=await whole('orders at war'); ok('Take a place' in t and 'Wait in reserve' in t and 'Only against' in t,'WAR-37, WAR-32 the orders of an army'); await scrolled('orders_war'); await E('UI.closeDialog()'); await W(400)
        await E('ArmyUI.bold(G.armies[0].id)'); await W(500); t=await whole('how bold'); ok('Attacks from a chance of' in t,'WAR-20 how bold an army is, as a chance'); await shot('bold'); await E('UI.closeDialog()'); await W(400)
        await press('[data-act=armyMore]'); t=await whole('more orders'); ok('Retreat' in t and 'Send home' in t and 'Boldness' in t,'WAR-32, WAR-45 retreat and home'); await shot('more'); await E('UI.closeDialog()'); await W(400)
        await press('[data-act=defendAll]'); await W(300); ok(await E("Army.idle().length===0&&G.armies.every(a=>a.mode==='front')"),'WAR-41 after it nobody is without orders'); await shot('defended')
        await E("UI.close();UI.open('society')"); await W(300); t=''
        for i in range(8):
            t=await text('pbody')
            if 'of our workers' in t: break
            if not await E("i=>{const b=document.querySelectorAll('#pnav button')[i];if(!b)return false;b.click();return true}",i): break
            await W(150)
        ok('of our workers' in t,'WAR-46 the page of the laws says how many workers are soldiers'); await E("(()=>{const x=[...document.querySelectorAll('#pbody b')].find(b=>b.textContent.includes('of our workers'));x&&x.scrollIntoView({block:'center'})})()"); await shot('families')
    if want('attack'):
        await new('TUR',3); await E(WAR); await E("centerOn(__spot.h,View.s*2);R.selHex=__spot.h;showHex(__spot.h)"); await W(500); t=await whole('the card of an enemy hex','card'); ok('2 infantry' in t and 'organisation' in t and 'dug in' in t,'WAR-19 what the enemy brigades are'); ok('Attack (chance:' in t,'WAR-20 the card has the chance'); await scrolled('hex','card')
        await press('#card [data-c=fight]'); t=await whole('the forecast'); ok('Chance to win' in t and 'We lose about' in t,'WAR-20 chance, days, losses and reasons before an attack'); await scrolled('forecast'); await press('#mbox .opt'); ok(await E("__spot.us.some(i=>{const u=G.units.find(x=>x.id===i);return u.ord&&u.ord.k==='attack'})"),'WAR-20 "Attack" gives the order'); await shot('ordered')
        await E("for(let i=0;i<2;i++)tickDay()"); await E(CLEAR); await E("showHex(__spot.h)"); await W(300); t=await text('card'); ok('our chance to win' in t.lower() or not await E("battles.has(__spot.h)"),'WAR-20 a battle that runs shows the chance'); ok(' : 1' not in t,'no odds any more'); await shot('battle')
        await E("R.sel=new Set(G.units.filter(u=>u.h===__spot.n&&u.c===G.player).map(u=>u.id));showSel()"); await W(300); await press('#card [data-c=more]'); t=await whole('more for a brigade'); ok('Wait in reserve here' in t or 'End the reserve' in t,'WAR-32 reserve for single brigades'); await shot('unit_more'); await E('UI.closeDialog()')
    if want('sea'):
        await new('TUR',3); await E(WAR); await E("()=>{const g=cidx('GRC'),cap=M.countries[g].cap;const t=M.places.filter(p=>G.ctrl[p.i]===g&&!findPath(G.player,M.countries[G.player].cap,p.i,60000)).sort((a,b)=>b.p-a.p)[0];window.__isle=t.i;ArmyUI.goal(G.armies[0],t.i)}"); await W(600); t=await whole('the goal over the sea'); ok('By ship to' in t and 'at sea' in t,'WAR-39 where to land, days and price'); await scrolled('sea')
        await press('#mbox .opt'); ok(await E("G.armies[0].mode==='offensive'&&!!G.armies[0].sea&&(G.land||[]).length===1"),'WAR-39 the army is on its way'); await E("UI.open('military')"); await W(300); t=await text('pbody'); ok('Gathers' in t,'WAR-39 the page says what it does'); await shot('sea_page')
    if want('allies'):
        await new('TUR',3); await E(WAR); await E("()=>{window.__cap=homeCap(cidx('ARM'));centerOn(__cap,View.s*1.6);showHex(__cap)}"); await W(400); await press('#card [data-c=allies]'); t=await whole('which ally'); ok('Azerbaijan' in t,'WAR-38 who could attack here'); await shot('ally'); await press('#mbox .opt'); await W(300); t=await whole('what the ally says'); ok('would' in t,'WAR-38 its answer with reasons'); await scrolled('ally_why')
        await E("()=>{const w=Plans.why;Plans.why=function(...a){return [...w.apply(this,a),['Test',200]]};Plans.ask(cidx('AZE'),__cap,'attack');Plans.why=w;UI.closeDialog();dirtyMap=true;R.ovDirty=true;hideCard()}"); await W(400); await shot('ally_map'); await E("UI.open('military')"); await W(300); t=await text('pbody'); ok('Plans with allies' in t,'WAR-38 the plan is on the page')
    if want('home'):
        await new('TUR',3); await E("ArmyUI.home(Army.units(G.armies[0]))"); await W(500); t=await whole('send home'); ok('go back to work' in t and 'Upkeep' in t,'WAR-45 what it brings, and who notices'); await shot('home'); n=await E("G.units.length"); await press('#mbox .opt.warn'); ok(await E("G.units.length")<n,'WAR-45 they are gone'); await shot('home_done')
    if want('card'):
        await new('TUR',3); await E("()=>{UI.eventCard=window.__ec;declareWar(cidx('GRC'),G.player);const w=findWar(G.player,cidx('GRC'));w.attacker=cidx('GRC');Army.daily()}"); await W(1500); t=await whole('the card of an attack'); ok('Defend' in t and 'without orders' in t.lower(),'WAR-41 one card with the button "Defend"'); await shot('card')
    ok(not errs,'no errors on the page '+' | '.join(errs[:4])); await b.close()
asyncio.run(main()); sys.exit(1 if bad else 0)
