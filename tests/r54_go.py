# version 5.4, screen: forward buttons (rows with ›) and the way back
#   python3 tests/r54_go.py [upright]
# Every way must find a real page and heading, Back must bring the same page, tab and scroll, and a finished claim must end at a decision.
from screen import PORT, SEED, READY
import os, sys, asyncio, subprocess, time, re, glob
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
UP='upright' in sys.argv; W0,H0=(390,844) if UP else (844,390); SHOTS=os.path.join(TESTS,'out','shots','r54_'+('up_' if UP else '')); os.makedirs(os.path.dirname(SHOTS),exist_ok=True)
SAFE=':root{--sl:47px!important;--sr:47px!important;--sb:21px!important;--st:0px!important}html.portrait{--sl:47px!important;--sr:34px!important;--sb:0px!important;--st:0px!important}'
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
    await pg.add_init_script(SEED); await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='"+SAFE+"';document.head.appendChild(s)});try{localStorage.setItem('eu2026.guide','done')}catch(e){}")
    await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function(READY,timeout=60000); cdp=await ctx.new_cdp_session(pg)
    async def tap(x,y):
        for t,l in (('touchStart',[{'x':x,'y':y,'id':0}]),('touchEnd',[])): await cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':l})
    async def press(sel,wait=700):
        q=await E("s=>{const e=[...document.querySelectorAll(s)].find(x=>x.offsetParent); if(!e) return null; const r0=e.getBoundingClientRect(), n=document.elementFromPoint(r0.left+r0.width/2,r0.top+r0.height/2); if(!n||!e.contains(n))e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]}",sel)
        if not q: ok(False,'nothing to tap: '+sel); return
        await tap(*q); await W(wait)
    async def shot(n): await W(250); await pg.screenshot(path=SHOTS+n+'.png')
    async def act(js,wait=500): await E('()=>{'+js+'}'); await W(wait)
    state=lambda: E("()=>({p:UI.tab,i:UI.page,py:$('pbody').scrollTop,c:$('modal').classList.contains('show')?UI.cdC:-1,on:($('mbox').querySelector('.ctabs button.on')||{dataset:{}}).dataset.t,y:$('mbox').scrollTop,back:([...document.querySelectorAll('.back')].find(x=>x.offsetParent)||{}).innerText||''})")
    vis="[...document.querySelectorAll('.gp')].filter(e=>e.offsetParent)"
    await act("newGame('AZE','normal',2026); enterGame(false); UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){console.error('card '+e.message)}}; window.__clr=()=>{clearTimeout(UI.cardT); $('modal').classList.remove('show'); UI.cardOpen=false; UI.cards.length=0; UI.held.length=0; $('toasts').innerHTML=''; Slip.clear(); Go.clear()}; __clr(); for(let i=0;i<8;i++)tickDay(); __clr()")
    # a finished claim on Armenia, a young one on Georgia
    await act("const P=G.player,A=cidx('ARM'),r=ClaimAI.past(P).filter(x=>x[1]===A).map(x=>x[0])[0]; const c=Pol.startClaim(P,A,r); c.step=LADDER.length; c.refused=true; G.dip.cb.push({c:P,t:A,region:r,scope:'region',dist:c.dist,until:G.day+700}); const g=ClaimAI.regions(cidx('GEO')); Pol.startClaim(P,cidx('GEO'),g[0]); window.__cl=c.id; __clr(); UI.cdTab='Claims'; countryDialog(A)",700)
    t=await E("$('mbox').innerText"); ok('see Diplomacy' not in t and 'Our claim: ' in t,'the claim is a live row on the page of the country'); ok('Relations' in t and 'Diplomacy' not in t.split('Our claim')[0],'105 the tab is called Relations'); ok('our national ambition asks for it' in t or 'Next to our border' not in t,'the reason beside "Next to our border" is true'); await shot('1_country')
    await act("$('mbox').scrollTop=37",100); s0=await state()
    await press('#mbox [data-go^=claim]'); s=await state(); ok(s['p']=='diplomacy' and s['c']==-1 and 'Armenia, Claims' in s['back'],'it opens Your claims, with a way back: '+repr(s['back'])); ok(await E(vis+"[0]?.dataset.row==='claim'+__cl"),'the claim itself is lit'); await shot('2_claim')
    ok(await E("(()=>{const r=document.querySelector('[data-row=claim'+__cl+']').getBoundingClientRect(),b=document.querySelector('.back').getBoundingClientRect(),up=innerWidth<innerHeight; return up? r.right<=b.left+2 : r.top>=b.bottom-2})()"),'it is not hidden under the row Back')
    await act('UI.render()',100); ok('Armenia' in (await state())['back'],'Back stays when the page is drawn again')
    await press('#pbody [data-act=war]'); t=await E("$('mbox').innerText"); ok('War with Armenia?' in t and 'Declare war' in t,'the claim ends at the price of the war'); await shot('3_war'); await press('#mbox #no'); ok('Armenia' in (await state())['back'],'after "Not now" Back is still there')
    n=await E('G.dip.claims.length'); await press('#pbody [data-act=dropClaim]'); t=await E("$('mbox').innerText"); ok('Drop this claim?' in t and await E('G.dip.claims.length')==n,'Drop asks first'); await shot('4_drop'); await press('#mbox #no'); ok(await E('G.dip.claims.length')==n and await E("!!Pol.hasCB(G.player,cidx('ARM'))"),'Keep the claim: nothing is lost')
    await press('.back'); s=await state(); ok(s['c']==s0['c'] and s['on']=='Claims' and abs(s['y']-s0['y'])<2 and not s['back'],f"Back: Armenia, Claims, the same scroll ({s0['y']}, {s['y']})")
    await press('#mbox [data-go^=claim]'); await press('#pbody [data-act=dropClaim]'); await press('#mbox #yes'); ok(await E('G.dip.claims.length')==n-1,'Drop the claim: it is gone'); await shot('5_dropped')
    await act("UI.close()",200); await act("UI.open('diplomacy','Your claims')"); ok(not (await state())['back'],'opened by its key: no row Back')
    # from a page to a page, to a country, and two steps back
    await act("__clr(); UI.close(); G.goals=[{k:'eyes',d:{t:cidx('ARM')},s:G.day,e:G.day+200},{k:'budget',d:{from:-5},s:G.day,e:G.day+300}]; UI.open('events','Goals')"); await act("$('pbody').scrollTop=60",100); s0=await state(); await E("document.querySelector('#pbody .fwd[data-go*=Spies]').scrollIntoView({block:'center'})"); await shot('6_goals'); await act("$('pbody').scrollTop=60",50)
    await press('#pbody [data-go*="|Spies"]'); s=await state(); ok(s['on']=='Spies' and 'News, Goals' in s['back'],'goal: opens the spies of the country'); s0['py']=await E('Go.road[0].y'); await shot('7_spies'); await press('#mbox .back'); s=await state(); ok(s['c']==-1 and s['p']=='events' and s['i']==s0['i'] and abs(s['py']-s0['py'])<2,f"Back: Goals, the same scroll ({s0['py']}, {s['py']})")
    await press('#pbody [data-go$="b_intel"]'); s=await state(); ok(s['p']=='economy' and await E(vis+"[0]?.innerText.includes('Intelligence')"),'goal: the slider itself is lit'); await shot('8_slider')
    await press('#pnav button:nth-child(3)'); ok(not (await state())['back'],'another page by its key: the row Back goes'); await act('UI.close()',100)
    # a result leads on
    await act("__clr(); UI.cdTab='Claims'; countryDialog(cidx('GEO'))"); await press('#mbox [data-a=hclaim],#mbox [data-a=claim],#mbox [data-a=cclaim]',900); await press('#mbox .keys button:last-child',900); await shot('9_claim'); q=await E("[UI.cdTab,!document.querySelector('.rs'),!!document.querySelector('#mbox [data-go^=claim]')]"); ok(q==['Claims',True,True],f'a new claim: back at the claims of the country, no slip, a row to the claim {q}')
    await press('#mbox [data-go^=claim]'); s=await state(); ok(s['p']=='diplomacy' and 'Georgia, Claims' in s['back'],'and it opens the claim')
    # under way
    await act("__clr(); UI.close(); for(const id of Learn.best(G.player).slice(0,2).map(x=>x.t.id))G.ec[G.player].run.push(id); Learn.watch(G.player); G.res.run.filter(x=>/^tech/.test(x.key)).forEach(x=>x.until-=700); UI.open('events','Under way')"); t=await E("$('pbody').innerText"); a=await E("Learn.run(G.ec[G.player]).map(id=>dateStr(Learn.day(G.player,id)))"); ok('Nothing running' not in t and len(a)>0 and all(x in t for x in a),'research: the same date on both pages, and no "Nothing running" above it'); await shot('10_underway')
    await act("__clr();UI.close();UI.open('diplomacy','Crises')"); await shot('11_deals')
    # every way in the game: collect them from all pages and countries, then from the files
    L=set(await E("""()=>{const s=new Set(),take=b=>b.querySelectorAll('[data-go]').forEach(e=>s.add(e.dataset.go)); __clr(); for(const t in UI.PAGES){UI.close();UI.open(t);take($('pbody'))} for(const c of ['ARM','GEO','TUR','DEU','RUS'])for(const t of ['Diplomacy','Pressure','Claims','Politics','Spies','Trade','War']){UI.cdTab=t;countryDialog(cidx(c));take($('mbox'))} UI.closeDialog();UI.close();
      for(const k in GoalWay)if(k!=='html')GoalWay[k]({t:cidx('ARM'),r:M.region[M.countries[G.player].cap],h:M.countries[G.player].cap}).forEach(x=>s.add(x[0])); s.delete('back'); return [...s]}"""))
    for f in glob.glob(os.path.join(GAME,'*.js')): L|={x for x in re.findall(r"page\|[a-z]+\|[A-Z][A-Za-z ]+(?:\|[a-z_]+)?(?=['`])",open(f).read())}
    for x in sorted(L):
        r=await E("""t=>{__clr();UI.close();const [k,a,b,q]=t.split('|'); Go.to(t); const lit=[...document.querySelectorAll('.gp')].some(e=>e.offsetParent);
          if(k==='page'){const P=UI.PAGES[a]; if(UI.tab!==a||!P[UI.page][1].test(b))return 'wrong page'; const h=[...$('pbody').querySelectorAll('h3')].some(e=>e.textContent.trim().startsWith(b)); return h||b==='Projects'?(q&&!lit&&!/^(crisis|war|bloc)/.test(q)?'nothing lit':''):'no heading '+b}
          if(k==='claim')return lit?'':'not lit'; if(k==='country'){const on=$('mbox').querySelector('.ctabs button.on'); return UI.cdC===+a&&on&&(!b||on.dataset.t===b)?'':'tab '+(on&&on.dataset.t)} return ''}""",x)
        ok(not r or (r=='tab Diplomacy' and False),f'{x} {r}')
    # the road never grows without end, and a new game forgets it
    await act("__clr();UI.close();for(let i=0;i<9;i++){Go.to('page|economy|Budget');Go.to('page|diplomacy|Countries')}"); ok(await E('Go.road.length<=Go.MOST'),'the road stays short'); await act('UI.reset()',100); ok(await E('!Go.road.length&&!Go.here'),'a new game forgets the road')
    f=await E("(()=>{const l=[];UI.open('diplomacy','Your claims');for(const i of ['mbox','pbody']){const b=$(i);if(b.scrollWidth>b.clientWidth)l.push(i)}return l.join()})()"); ok(not f,'nothing is wider than its window '+f)
    ok(not errs,'no errors on the screen '+' | '.join(errs[:4])); await b.close()
asyncio.run(main()); raise SystemExit(1 if bad else 0)
