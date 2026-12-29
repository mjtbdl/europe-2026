# version 4.0, screen: influence, a party abroad, money from abroad, loans, secret deals, unions, the place for spies, investment cards
#   python3 tests/r40_screen.py [upright] [only NAME ...]      names: sway party guard loan secret union spies invest
from screen import PORT, SEED, READY, CONT, lead
import os, sys, asyncio, subprocess, time, json, re
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or '/home/claude/dev/game'; CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
SHOTS=os.path.join(TESTS,'out','shots','r40_'); os.makedirs(os.path.dirname(SHOTS),exist_ok=True)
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
    if want('sway'):
        await new('TUR',5); await page('GEO'); t=await whole('Georgia, strangers'); ok('Strangers' in t and 'With influence of 10' in t,'DIP-14 the ladder is on the page Politics'); await scrolled('sway0')
        await act(inf+"(I[P]=I[P]||{})[cidx('GEO')]=70;Pol.addRel(P,cidx('GEO'),50,0,'test');declareWar(P,cidx('ARM'))"); await page('GEO'); t=await whole('Georgia, strong'); ok('Ask their government' in t and 'Armenia' in t and 'influence' in t,'DIP-14 wishes with their price and chance'); await scrolled('sway1')
        await press('[data-a=swayWhy]'); await whole('why this influence'); await shot('sway_why'); await press('[data-act=winBack]') if await mid('[data-act=winBack]') else await page('GEO')
        await page('GEO'); await press('[data-a=sway_refuse]'); t=await whole('a wish'); ok('Ask them' in t,'UI-11 the reasons before we ask'); await shot('sway_ask'); await press('#mbox [data-n="0"]',900); ok(await E("!!Ops.find(o=>o.k==='sway')"),'DIP-14 the wish is on its way'); await shot('sway_sent')
    if want('party'):
        await new('TUR',5); await act(inf+"(I[P]=I[P]||{})[cidx('BGR')]=20"); await page('BGR'); await look('[data-a=plant]'); await shot('plant0'); await press('[data-a=plant]'); t=await whole('a new party'); ok('mood' in t,'POL-10 families to choose from'); await shot('plant'); await press('[data-act=plantGo]',900); ok(await E("!!Ops.find(o=>o.k==='plant')"),'POL-10 it is being founded')
        await act("Plant.found(G.player,cidx('BGR'),Plant.families(G.player,cidx('BGR'))[0]);Ops.find(o=>o.k==='plant')&&(G.ops=G.ops.filter(o=>o.k!=='plant'))"); await page('BGR'); await look('[data-a=partyPay]'); await shot('party'); await press('[data-a=partyPay][data-m="3"]',900); ok(await E("Plant.of(G.player,cidx('BGR')).m===3"),'POL-10 we choose how much we pay'); await shot('party_paid'); await page('BGR'); await press('[data-a=partyWhy]'); await whole('why it grows'); await shot('party_why')
    if want('guard'):
        await new('TUR',5); await act("const x=G.pol[G.player].parties.find((y,i)=>i!==G.pol[G.player].lead);Plant.list().push({c:cidx('GRC'),t:G.player,n:x.n,m:2,s:G.day,heat:60,out:1});"); await act("UI.open('society','Parties')"); t=await whole('Parties','pbody'); ok('Parties paid from abroad' in t and 'Greece' in t,'POL-13 the page Parties shows who pays'); await look('[data-act=guardWin]'); await shot('guard'); await press('[data-act=guardWin]'); t=await whole('our answers'); ok('Expel' in t and 'Forbid' in t and 'Show the voters' in t,'POL-13 four answers with their price'); await shot('guard_win'); await press('[data-act=guardGo][data-k=expel]',900); await shot('guard_done')
        await act(CLEAR+"UI.closeDialog();UI.eventCard=__ec;Guard.card(Guard.list(G.player)[0])",900); await whole('the card'); await shot('guard_card')
    if want('loan'):
        await new('TUR',5); await page('GEO'); await look('[data-a=loan]'); await shot('money'); await press('[data-a=loan]'); t=await whole('a loan'); ok('pledge' in t and 'interest' in t,'ECO-22 sum, interest, years and pledge'); await scrolled('loan'); await press('[data-t=v][data-v="1"]'); await press('[data-t=p][data-v="1"]'); await press('[data-t=go]',900); ok(await E("!!Ops.find(o=>o.k==='loan')"),'ECO-22 our offer is on its way')
        await act("const g=cidx('GEO'),b=cidx('BGR'),r=cidx('ROU');const L=(c,t,i)=>{const p=Loan.places(t)[i];return Loan.give({c,t,v:G.ec[t].gdp*.02,r:3,y:10,pl:{k:p.k,h:p.h}})};L(G.player,g,0).late=3;L(b,G.player,0);L(r,b,0);L(G.player,r,0);UI.close();UI.open('diplomacy','Deals')"); t=await whole('Deals','pbody'); ok('owes us' in t and 'We owe' in t,'ECO-22 the page Deals lists the loans'); await look('[data-act=loanDo]'); await shot('loans'); await press('[data-act=loanDo][data-w=take]'); await whole('take the pledge'); await shot('take'); await press('#mbox [data-n="1"]',900); ok(await E("G.dip.held.length===1"),'ECO-22 the pledge is ours to run'); await shot('taken')
        await act("UI.closeDialog();UI.close();UI.open('diplomacy','Deals')"); await press('[data-act=loansOf]'); await whole('loans of others'); await shot('others'); await page('GEO'); await press('[data-a=borrow]'); await whole('asking for a loan'); await shot('borrow')
    if want('secret'):
        await new('TUR',5); await act("UI.closeDialog();Terms.open('deal',cidx('BGR'))",600); t=await whole('the sheet of a deal'); ok('everybody may know' in t,'DIP-24 the sheet has the switch'); await scrolled('deal'); await press('[data-t=secret]'); t=await whole('a secret deal'); ok('comes out' in t,'DIP-24 the risk is shown'); await look('[data-t=secret]'); await shot('deal_secret')
        await press('[data-t=add][data-s=A][data-k=promise]'); t=await whole('whose land'); ok('Whose land' in t,'DIP-24 land of others can be promised'); await shot('whose'); await press('[data-t=owner]'); await shot('regions'); await press('[data-t=reg]') if await mid('[data-t=reg]') else None; await press('[data-t=dist]') if await mid('[data-t=dist]') else None; await shot('districts'); ok(await E("Terms.s.D.A.some(x=>x.k==='promise'&&x.d.length)"),'DIP-24 the district is in the deal'); await press('[data-t=back]'); await whole('the secret deal'); await shot('deal_ready')
        await act("UI.closeDialog();const D={...Terms.s.D};Deal.sign(D);Secret.add({a:cidx('RUS'),b:cidx('ARM'),A:[{k:'money',v:1,y:0}],B:[{k:'pass',y:2}]},77,G.day+900);Secret.list()[1].known=1;UI.open('diplomacy','Deals')"); t=await whole('Deals','pbody'); ok('Secret deals' in t and 'Tell all' in t,'DIP-24 the page Deals lists them'); await look('[data-act=secretTell]'); await shot('secrets')
    if want('union'):
        await new('DEU',5); await act("G.dip.blocs.push({id:900,name:'Berlin Economic Union',kind:'union',founder:G.player,members:[G.player,cidx('FRA'),cidx('AUT')],lv:1,made:G.day,since:G.day});UI.open('diplomacy','Blocs')"); t=await whole('Blocs','pbody'); ok('Step 1 of 5' in t,'DIP-13 the list shows the step'); await shot('blocs'); await press('[data-act=unionWin]'); t=await whole('the steps'); ok('Common defence' in t and 'Propose' in t and 'France' in t,'DIP-13 five steps and what each member says'); await scrolled('union'); await press('[data-act=unionWhy]'); await whole('why a member says so'); await shot('union_why'); await act("UnionUI.open(900)"); await press('[data-act=unionGo]',900); ok(await E("!!Ops.find(o=>o.k==='unionvote')"),'DIP-13 the vote begins'); await shot('union_go')
        await act("UnionUI.open(900)"); await press('[data-act=unionLeave]'); await whole('leaving'); await shot('union_leave')
    if want('spies'):
        await new('TUR',5); await act("G.dip.spy[G.player].net[cidx('GRC')]=90"); t0=None
        for k in ['sabotage','rebels','stir']:
            await page('GRC','Spies'); await press(f'[data-a=act][data-k={k}]'); t=await whole('the place: '+k); ok(('where?' in t) or ('against whom?' in t),'DIP-26 '+k+' asks for its place'); await shot('spy_'+k)
        await press('[data-act=spyGo]',900); ok(await E("Ops.list?Ops.list().some(o=>o.a==='stir'):G.ops.some(o=>o.a==='stir')"),'DIP-26 it is on its way'); await shot('spy_go')
    if want('invest'):
        await new('AZE',5); await act("UI.open('economy');UI.page=3;UI.render()",1500); t=await whole('Build','pbody'); ok('output a year' in t and 'in total, ready' in t,'question 87: what each choice brings, costs, and when'); await scrolled('invest','pbody')
    ok(not errs,'no errors on the page '+str(errs[:4])); await b.close(); print('screen 4.0',TAG or 'wide','bad',bad); sys.exit(1 if bad else 0)
asyncio.run(main())
