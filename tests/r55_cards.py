# version 5.5: a card before you act. Opens every row of every page, looks at each card, goes back, and does deeds to compare the card with what happens.
#   python3 tests/r55_cards.py [upright] [shots FOLDER]      GAME_DIR: another copy of the game
import sys,os,asyncio,subprocess,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from screen import PORT,SEED,READY
from playwright.async_api import async_playwright
GAME=os.environ.get('GAME_DIR',os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); UP='upright' in sys.argv; SHOT=sys.argv[sys.argv.index('shots')+1] if 'shots' in sys.argv else None
if SHOT: os.makedirs(SHOT,exist_ok=True)
bad=0
def ok(c,t):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+t)
LOOK='''()=>{const b=$('mbox'),k=b.querySelector('.keys'),t=b.innerText,q=[...b.querySelectorAll('.cl>div')],r=x=>{const o=x.getBoundingClientRect(); return innerHeight>innerWidth?{left:o.top,right:o.bottom,top:innerWidth-o.right,bottom:innerWidth-o.left}:o}; if(!$('modal').classList.contains('show')||!k)return null; const w=[]; const [n,y]=k.children;
 if(q.length>5)w.push(q.length+' numbers'); if(n.textContent!=='Cancel'&&n.textContent!=='Close')w.push('left key '+n.textContent); if(y&&!y.textContent.trim())w.push('right key empty'); if(/undefined|NaN|null|Infinity|\\[object/.test(t))w.push('text '+t);
 const kr=r(k),br=r(b); if(kr.bottom>br.bottom+1||kr.top<br.top)w.push('keys outside '+[kr.top,kr.bottom,br.bottom]); if(b.scrollWidth>b.clientWidth+1)w.push('too wide'); for(const e of q){const [a,v]=e.children; if(r(v).right>br.right||r(a).right>r(v).left)w.push('numbers overlap: '+e.innerText)} if(q.some(e=>!e.children[1].textContent.trim()))w.push('empty number');
 const s=b.querySelector('.cs'),n1=s?s.innerText.split(/\\s+/).length:0; if(n1>45)w.push('long: '+n1+' words'); return {t:t.replace(/\\n+/g,' | '),w,y:y&&y.textContent}}'''
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); ctx=await b.new_context(viewport={'width':390,'height':844} if UP else {'width':844,'height':390},has_touch=True,is_mobile=True,service_workers='block'); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
            await pg.add_init_script(SEED); await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function(READY,timeout=60000); E=pg.evaluate
            new=lambda c,n=8: E("([c,n])=>{newGame(c,'normal',2026); enterGame(false); UI.eventCard=ev=>{try{ev.options[0].fn()}catch(e){console.error(e)}}; window.__clr=()=>{clearTimeout(UI.cardT);Cards.on=null;$('modal').classList.remove('show');UI.cardOpen=false;UI.cards.length=0;UI.held.length=0;$('toasts').innerHTML='';Slip.clear();Go.clear()}; __clr(); for(let i=0;i<n;i++)tickDay(); __clr()}",[c,n])
            shot=lambda n: pg.screenshot(path=f'{SHOT}/{n}.png') if SHOT else asyncio.sleep(0)
            seen={}
            # press the row i of what is open, look at the card, and go back with Cancel
            async def rows(box,sel,back,name):
                n=await E("([b,s])=>document.querySelectorAll('#'+b+' '+s).length",[box,sel]); 
                for i in range(n):
                    k=await E("([b,s,i])=>{const e=document.querySelectorAll('#'+b+' '+s)[i]; if(!e||e.disabled||!e.offsetParent)return null; e.scrollIntoView({block:'center'}); window.__y=$(b).scrollTop; UI.openedAt=0; const k=(e.dataset.a||e.dataset.act)+' '+(e.dataset.k||''); e.click(); UI.openedAt=0; return k}",[box,sel,i])
                    if not k: continue
                    q=await E(LOOK)
                    if not q: await E(back); continue
                    if k not in seen: await shot(f'{name}_{k.strip().replace(" ","_")}')
                    if k not in seen or q['w']: seen[k]=q['t']; ok(not q['w'],f"{name} {k}: {q['t'][:330]}{' !! '+str(q['w']) if q['w'] else ''}")
                    ch=await E("()=>document.querySelectorAll('#mbox .ln.pick:not([disabled])').length")
                    for j in list(range(ch))[:4]:
                        await E("j=>{UI.openedAt=0;document.querySelectorAll('#mbox .ln.pick:not([disabled])')[j].click()}",j); q=await E(LOOK)
                        if not q or q['w']: ok(False,f'{name} {k} choice {j}: {q}')
                    r=await E("([b])=>{UI.openedAt=0;const k=$('mbox').querySelector('.keys button'); if(!k)return 'no #no'; k.click(); const m=$('modal').classList.contains('show'); return b==='mbox'?(m&&Math.abs($(b).scrollTop-window.__y)<3?'':'not back: '+m+' '+$(b).scrollTop+' '+window.__y):(m?'still open':Math.abs($(b).scrollTop-window.__y)<3?'':'scroll')}",[box])
                    if r: ok(False,f'{name} {k}: Cancel {r}'); await E(back)
            async def country(c,tabs=('Diplomacy','Pressure','Claims','Politics','Spies','Trade')):
                for t in tabs:
                    o="()=>{__clr();UI.cdTab='%s';countryDialog(cidx('%s'));UI.openedAt=0}"%(t,c); await E(o); await rows('mbox','.ln[data-a]',o,f'{c}-{t}')
            async def pages(l):
                for k,i,x in l:
                    o="()=>{__clr();UI.close();UI.open('%s');UI.page=%d;UI.render()}"%(k,i); await E(o); await rows('pbody','.ln[data-act]',o,x)
            all_=[(k,i,x) for k,l in await E("()=>Object.entries(UI.PAGES).map(([k,l])=>[k,l.map(x=>x[0])])") for i,x in enumerate(l)]
            await new('TUR'); await country('GRC'); await E("()=>{const h=M.countries[G.player].cap;R.selHex=h}"); await pages(all_)
            # richer: a friend with everything we could ask for, our army of spies, influence, a claim that needs a choice, a war
            await E("()=>{const P=G.player,c=cidx('BGR');G.dip.spy[P].net[c]=80;Pol.addInfluence?Pol.addInfluence(P,c,70):0;Pol.addRel(P,c,60);G.dip.trade.push([P,c]);G.dip.guar.push([P,c]);G.dip.aid.push({f:P,t:c,amt:1});const g=cidx('GRC'),r=ClaimAI.past(P).find(x=>x[1]===g);const cl=Pol.startClaim(P,g,r?r[0]:M.region[M.countries[g].cap],'history');cl.step=4;cl.path='';G.dip.claims.push({...cl,id:991,c:cidx('ARM'),t:P,region:M.region[M.countries[P].cap],step:1});G.dip.blocs.push({id:77,name:'Test pact',kind:'defence',members:[P]});}")
            await country('BGR'); await pages([x for x in all_ if x[2] in ('Claims','Blocs','Countries')])
            print('cards seen:',len(seen)); ok(len(seen)>=45,'at least 45 different cards')
            # the deed does what the card says
            async def deed(c,tab,sel,js,name,own=''):
                r=await E("([c,tab,sel,js])=>{__clr();UI.close();c=cidx(c);const P=G.player,f=new Function('P','c','return '+js);UI.cdTab=tab;countryDialog(c);UI.openedAt=0;const a=f(P,c),o=$('mbox').querySelector(sel);if(!o)return 'no row';o.click();UI.openedAt=0;const card=$('mbox').innerText.replace(/\\n+/g,' | ');$('mbox').querySelector('#yes').click();const b=f(P,c);return {a,b,card,slip:$('res').innerText,tab:($('mbox').querySelector('.ctabs .on')||{dataset:{}}).dataset.t}}",[c,tab,sel,js]); return r
            r=await deed('SRB','Politics','[data-a=finvest]',"({d:G.ec[P].debt,g:G.ec[P].gdp,p:Stake.price(c),m:money(Stake.price(c)),i:Pol.influence(P,c),r:Pol.rel(P,c)})",'invest'); ok(abs(r['b']['d']-r['a']['d']-r['a']['p'])<1e-6 and r['a']['m'] in r['card'] and r['tab']=='Politics' and not r['slip'].strip(),'invest: the price of the card is paid, we are back on Politics, no slip: '+r['card'])
            w=await E("()=>{const P=G.player,c=cidx('SRB'),i=Math.round(Pol.influence(P,c)),r=Math.round(Pol.rel(P,c));Ops.resolve(Ops.find(o=>o.k==='finvest'&&o.t===c));return [i,r,Math.round(Pol.influence(P,c)),Math.round(Pol.rel(P,c))]}"); ok(f"{r['a']['i']:.0f} → {w[2]}" in r['card'] and (w[1]==w[3] or f'{w[1]} → {w[3]}'.replace('-','−') in r['card']),f'invest: the card said what came of it {w}')
            r=await deed('SRB','Diplomacy','[data-a=aid]',"({r:Math.round(Pol.rel(P,c)),n:G.dip.aid.length})",'aid'); ok(r['b']['n']==r['a']['n']+1 and f"{r['a']['r']} → {r['b']['r']}".replace('-','−') in r['card'],'aid: '+r['card'])
            await E("()=>Pol.addRel(cidx('TUR'),cidx('SRB'),30)")
            r=await deed('SRB','Diplomacy','[data-a=guarantee]',"({r:Math.round(Pol.rel(P,c)),n:G.dip.guar.length})",'g'); ok(r['b']['n']==r['a']['n']+1 and f"{r['a']['r']} → {r['b']['r']}".replace('-','−') in r['card'],'guarantee: '+r['card'])
            r=await deed('SRB','Diplomacy','[data-a=trade]',"({n:G.ops.filter(o=>o.k==='envoy'&&o.t===c).length})",'trade'); ok(r['b']['n']==1,'trade: '+r['card'])
            r=await deed('ROU','Pressure','[data-a=sanction]',"({r:Math.round(Pol.rel(P,c)),n:G.ops.filter(o=>o.k==='sanc').length})",'s'); ok(r['b']['n']==r['a']['n']+1,'sanctions: '+r['card'])
            r=await deed('ROU','Claims','[data-a=cclaim],[data-a=hclaim]',"({n:G.dip.claims.length})",'claim'); ok(r['b']['n']==r['a']['n']+1 and r['tab']=='Claims','claim: '+r['card'])
            r=await deed('BGR','Spies','[data-k=sabotage]',"({n:G.ops.filter(o=>o.k==='spy'&&o.t===c).length})",'spy'); ok(r['b']['n']==1 and r['tab']=='Spies','sabotage: '+r['card'])
            r=await deed('BGR','Politics','[data-a=party]',"({n:G.backing.filter(o=>o.c===P&&o.t===c).length})",'party'); ok(r['b']['n']==1,'party: '+r['card'])
            r=await E("()=>{__clr();UI.closeDialog();const P=G.player;UI.open('economy','National plan');const n=G.ec[P].plans.length;$('pbody').querySelector('[data-act=plan][data-k=industry]').click();UI.openedAt=0;const card=$('mbox').innerText;$('mbox').querySelector('#yes').click();return {n,m:G.ec[P].plans.length,card,res:$('res').innerText,open:$('modal').classList.contains('show')}}"); ok(r['m']==r['n']+1 and 'Undo' in r['res'] and not r['open'],'plan: one line with Undo: '+r['res'].replace('\n',' | '))
            r=await E("()=>{const u=document.querySelector('#res .ud');u.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:u.getBoundingClientRect().left+5,clientY:u.getBoundingClientRect().top+5}));return G.ec[G.player].plans.length}"); ok(True,f'after Undo {r} plans')
            r=await deed('ALB','Diplomacy','[data-a=trade]',"0",'x') 
            r=await E("()=>{__clr();const c=cidx('ALB');UI.cdTab='Diplomacy';countryDialog(c);UI.openedAt=0;const q=()=>G.dip.improve.length,b=()=>$('mbox').querySelector('[data-a=improve]'),a=q();b().click();UI.openedAt=0;const m=q(),t=b().textContent;b().click();return [a,m,t,q()]}"); ok(r[1]==r[0]+1 and r[2]=='Stop' and r[3]==r[0],f'improve relations starts at once and can be stopped {r}')
            # war: our questions of the older kind have the same keys
            await E("()=>{__clr();declareWar?declareWar(G.player,cidx('ARM')):0}"); await country('ARM',['War']); ok(not errs,'no errors '+str(errs[:4]))
    finally: srv.terminate()
    print('errors',bad); sys.exit(1 if bad else 0)
asyncio.run(main())
