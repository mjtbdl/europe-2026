# version 3.4, screen: the path of the ambition, goals of our own, a bigger country, what others want, the Gazette, the film, districts
#   python3 tests/r34_screen.py [upright] [only NAME ...]      names: path land found other gazette story film district
from screen import PORT, SEED, READY, CONT, lead
import os, sys, asyncio, subprocess, time, json, re
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or '/home/claude/dev/game'; CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
SHOTS=os.path.join(TESTS,'out','shots','r34_'); os.makedirs(os.path.dirname(SHOTS),exist_ok=True)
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
    if want('path'):
        await new('TUR',12); await act("UI.open('events');UI.page=3;UI.render()"); t=await whole('Goals','pbody'); ok('National ambition' in t and 'Step' in t and 'Refuse' in t,'POL-11, POL-12 the page Goals has the path and lets us refuse'); await scrolled('goals','pbody')
        await press('[data-act=path]'); t=await whole('the path'); ok('The way there' in t and 'What the parties say' in t,'POL-11 the path has steps at home and abroad, and what the parties say'); await scrolled('path')
        await press('[data-act=ambs]'); t=await whole('other ambitions'); await shot('ambitions'); await press('[data-act=amb1]'); t=await whole('one ambition'); await scrolled('ambition'); await press('[data-act=ambGo]',900); ok(await E('G.amb[G.player].pick===1'),'POL-12 the new ambition is ours'); await shot('ambition_slip')
        await act("UI.closeDialog();if(UI.tab!=='events')UI.open('events');UI.page=3;UI.render()"); await press('[data-act=offers]'); await whole('offers'); await shot('offers'); n=await E('G.goals.length'); await press('[data-act=takeGoal]'); ok(await E('G.goals.length')==n+1,'POL-12 we take a goal')
        await act("if(UI.tab!=='events')UI.open('events');UI.page=3;UI.render()"); await press('[data-act=refuse]'); await whole('refuse'); await shot('refuse'); await press('#mbox [data-n="0"]',900); ok(await E('G.goals.length')==n,'POL-12 and refuse one')
    if want('land'):
        await new('TUR',5); await act("UI.close();const h=M.playable.find(h=>G.owner[h]===cidx('BGR')&&M.placeAt.has(h));window.__h=h;centerOn(h,2);R.selHex=h;showHex(h)"); t=await whole('hex card','card'); ok('Make it our goal' in t,'POL-16 the card of a foreign hex offers it as a goal'); await shot('hexcard')
        await act('GoalUI.setWin(__h,"region")'); t=await whole('own goal'); ok('against' in t or 'for it' in t,'POL-16 the parties say what they think before we decide'); await scrolled('setgoal'); await press('[data-act=setGo]',900); ok(await E('G.lands.length===1'),'POL-16 the goal is set'); await shot('setgoal_slip')
        await act("UI.open('events');UI.page=3;UI.render()"); await press('[data-act=land]'); await whole('the goal'); await scrolled('landgoal')
    if want('found'):
        await new('ROU',5); await act("GoalUI.found()"); t=await whole('bigger countries'); ok('Greater Romania' in t and 'Ask them to join' in t,'POL-14 the window shows what is missing'); await scrolled('found'); await press('[data-act=uniteAsk]'); await whole('ask them to join'); await shot('unite')
        await act("UI.closeDialog();const m=cidx('MDA');Unite.join(G.player,m);tickDay();for(const h of M.playable)if(M.country[h]===m)G.integ[h]=80;GoalUI.found()",700); await press('[data-act=foundIt]'); await whole('the name'); await shot('found_name'); await press('[data-y]',1200); ok(await E("cname(G.player)==='Greater Romania'"),'POL-14 the new country stands on the map'); await shot('found_done'); await act("UI.closeDialog();UI.close();centerOn(M.countries[G.player].cap,.8)",900); await shot('found_map')
    if want('other'):
        await new('TUR',5); await act("UI.cdTab='Politics';countryDialog(cidx('RUS'))"); t=await whole('Russia'); ok('Restore Russia' in t and 'Stand in their way' in t,'DIP-20 the page of a country shows its long-term goal'); await E("document.querySelector('[data-g=side]').scrollIntoView({block:'center'})"); await shot('other'); await press('[data-g=side][data-v="-1"]',900); ok(await E("Side.of(G.player,cidx('RUS'))===-1"),'DIP-20 we stand in its way'); await shot('other_done')
    if want('gazette'):
        await new('TUR',62); await act("UI.open('events','News')"); await shot('news'); await act("GoalUI.gazette()"); t=await whole('the Gazette'); await scrolled('gazette')
        await act("UI.closeDialog();UI.eventCard=__ec;Gazette.load().l.unshift({kind:'war',cs:[cidx('SRB'),cidx('KOS')],t:'Serbia declares war on Kosovo. Reason: its national ambition',h:-1,d:G.day,s:9});GoalUI.gazette()"); await press('[data-act=react]'); await whole('our answer'); await shot('react'); await press('#mbox [data-n="0"]',900)
        await act(CLEAR+"News.card({title:'War'},'Serbia declares war on Kosovo',-1,'info',{kind:'war',cs:[cidx('SRB'),cidx('KOS')]})",900); t=await whole('news card'); ok('Condemn Serbia' in t,'EVT-5 big news is a card that we can answer'); await shot('newscard')
    if want('story'):
        await new('DEU',70); await act("UI.eventCard=__ec;Tale.choose(G.player,'union','euro',1,-1);G.day+=80;const S=Tale.story('union');Tale.card(G.player,{S,card:S.cards.find(c=>c.id==='queue'),who:-1,L:[['We left the euro',30]]})",900); t=await whole('story card'); ok('Why now' in t and 'Before' in t,'EVT-7 the card says why it comes and what we chose before'); await scrolled('story')
    if want('film'):
        await new('TUR',420); await act("UI.closeDialog();Film.open()",700); t=await whole('the film'); ok('Output' in t,'UI-12 the film has the map and our numbers'); await shot('film'); await E("document.getElementById('mbox').scrollTop=220"); await shot('film_b'); await E("document.getElementById('mbox').scrollTop=0"); await press('#fp',900); await press('#fp',300); ok(await E('Film.i>0&&Film.i<Film.months.length-1'),'UI-12 it plays and stops'); await shot('film_play')
    if want('district'):
        await new('TUR',5); await act("const g=cidx('GRC'),P=G.player,l=M.playable.filter(h=>M.country[h]===g&&hexDist(h,M.countries[P].cap)<40).slice(0,14);const a=facing(g,[P])[0];const s=[a];for(let i=0;i<s.length&&s.length<9;i++)for(let k=0;k<6;k++){const j=M.nb[s[i]*6+k];if(j>=0&&M.country[j]===g&&!s.includes(j))s.push(j)}for(const h of s){G.owner[h]=P;G.ctrl[h]=P;G.integ[h]=100}hexListsDirty();UI.close();centerOn(a,2);R.selHex=a;showHex(a);window.__h=a"); t=await text('card'); ok('Another district' in t,'MAP-11 the card of integrated land offers it'); await act('ACT.distWin({h:__h})'); await whole('districts'); await shot('district'); await press('[data-act=distGo]',900); await shot('district_done')
    ok(not errs,'no errors on the page '+str(errs[:4])); await b.close(); print('screen 3.4',TAG or 'wide','bad',bad); sys.exit(1 if bad else 0)
asyncio.run(main())
