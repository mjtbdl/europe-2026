# version 5.9: the map answers. It goes to the place of a country, a claim and a card, also abroad, and comes back; land that changes hands moves; the war window fits
#   python3 tests/r59_map.py [upright]      GAME_DIR: another copy of the game
import sys,os,asyncio,subprocess,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from screen import PORT,SEED,READY
from playwright.async_api import async_playwright
GAME=os.environ.get('GAME_DIR',os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); UP='upright' in sys.argv; bad=0
def ok(c,t):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+t,flush=True)
JS='''window.q=c=>cidx(c);window.V=()=>[View.x,View.y,View.s];window.same=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-6);window.rest=async()=>{for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,40));if(!Glide.on&&!(Look2.k<1))return}};
window.sees=h=>{const [x,y]=w2s(hx(h),hy(h)),d=View.dpr;return x>0&&x<$('mbox').offsetLeft*d&&y>0&&y<View.h};window.cap=c=>M.countries[q(c)].cap;window.__ec=UI.eventCard;
window.off=()=>{clearTimeout(UI.cardT);UI.cards.length=0;UI.held.length=0;UI.cardOpen=false;UI.closeDialog();clearTimeout(UI.cardT)};window.opt=i=>{UI.openedAt=0;document.querySelectorAll('#mbox .opt')[i].click();clearTimeout(UI.cardT)};
window.card=async(h,options)=>{UI.cards.length=0;UI.cardOpen=false;__ec.call(UI,{kind:'war',title:'t',text:'x',hex:h,options});for(let i=0;i<60&&!UI.cardOpen;i++)await new Promise(r=>setTimeout(r,50));await rest()};0'''
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); pg=await (await b.new_context(viewport={'width':390,'height':844} if UP else {'width':844,'height':390},has_touch=True)).new_page(); errs=[]; E=pg.evaluate
            pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text else None)
            await pg.add_init_script(SEED+";try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function(READY,timeout=60000); await E(JS)
            await E("()=>{newGame('TUR','normal',2026);enterGame(false);UI.eventCard=()=>{};off();return rest()}"); v0=await E("V()")
            async def back(t): await E("async()=>{await rest()}"); ok(await E("v=>same(V(),v)",v0),t+': afterwards the old view is back')
            ok(await E("async()=>{countryDialog(q('PRT'));await rest();return sees(cap('PRT'))}"),'the window of a country far away: the map goes there')
            v=await E("V()"); ok(await E("async v=>{for(const b of [...document.querySelectorAll('.ctabs button')].slice(1,3)){UI.openedAt=0;b.click();await rest()}return same(V(),v)}",v),'its other tabs leave the map alone')
            await E("off()"); await back('closed')
            ok(await E("async()=>{countryDialog(q('PRT'));await rest();View.x+=300;R.dirty=true;const v=V();off();await rest();return same(V(),v)}"),'a map that the player moved stays'); await E("v=>{[View.x,View.y,View.s]=v;R.dirty=true;wake()}",v0)
            r=await E("async()=>{const c=q('AZE'),t=q('ARM'),cl={id:9991,c,t,region:M.region[cap('ARM')],scope:'region',step:4,prog:0,support:0};G.dip.claims.push(cl);await card(cap('AZE'),[{label:'a',effect:'',fn:deed('refuseVote',9991)}]);const l=claimHexes(cl);return [l.length,R.want?R.want.size:0,l.every(sees)]}"); ok(r[0]>0 and r[0]==r[1] and r[2],f'a card about a claim: its land is striped and in sight {r}')
            await E("G.dip.claims=G.dip.claims.filter(c=>c.id!==9991);opt(0)"); await back('answered'); ok(await E("!R.want"),'and the stripes are gone')
            r=await E("async()=>{const P=G.player,d=M.district[ownHexes(P).find(h=>M.district[h]!==M.district[homeCap(P)])],D={a:q('BGR'),b:P,A:[{k:'money',v:1}],B:[{k:'land',d:[d]}]};await card(cap('BGR'),[{label:'a',effect:'',fn:deed('rel',q('BGR'),0)},{label:'s',effect:'',fn:deed('dealSign',D)}]);return [R.want?R.want.size:0,R.want&&[...R.want.keys()].every(sees),R.want&&[...R.want.values()].every(c=>c===q('BGR'))]}"); ok(r[0]>0 and r[1] and r[2],f'an offer for our land: striped in their colour and in sight {r}')
            await E("opt(0)"); await back('answered')
            ok(await E("async()=>{await card(cap('NOR'),[{label:'a',effect:'',fn(){}}]);return sees(cap('NOR'))}"),'a card about a country abroad: the map goes there'); await E("opt(0)"); await back('answered')
            r=await E("async()=>{ACT.war({c:q('GRC')});await rest();const k=document.querySelector('#mbox .keys').getBoundingClientRect(),l=[...document.querySelectorAll('#mbox .rr')];return [l.length,sees(cap('GRC')),l.filter(e=>{const a=e.getBoundingClientRect();return ROT.on?a.left<k.right-1:a.bottom>k.top+1}).length]}"); ok(r[0]<=5 and r[1] and r[2]==0,f'the war window: at most five rows, none under the keys, and the map shows the enemy {r}')
            await E("off()"); await back('closed')
            r=await E("async()=>{newGame('UKR','normal',2026);enterGame(false);off();await rest();const U=q('UKR'),S=q('RUS'),l=M.playable.filter(h=>G.ctrl[h]===U&&[0,1,2,3,4,5].some(k=>{const j=M.nb[h*6+k];return j>=0&&G.ctrl[j]===S})).slice(8,13),h=l[2];View.s=1.1*View.dpr;View.x=hx(h)-View.w/2/View.s;View.y=hy(h)-View.h/2/View.s;clampView();R.dirty=R.ovDirty=true;wake();await new Promise(r=>setTimeout(r,500));const seen=[],f=Look2.flip;Look2.flip=()=>{const r=f();if(r)seen.push(Look2.k);return r};const go=(c,s)=>{G.speed=s;seen.length=0;for(const x of l){G.ctrl[x]=c;G.tk[x]=G.day}dirtyMap=true;wake();return rest().then(()=>new Promise(r=>setTimeout(r,900))).then(()=>[...seen])};const a=await go(S,2),b=await go(U,5);return [a.length,a[0]<.5,a[a.length-1],b.length,Look2.k]}")
            ok(r[0]>2 and r[1] and r[2]==1 and r[4]==1,f'land that falls: the picture moves from the old front to the new one {r}'); ok(r[3]==0,'not at the highest speed')
            r=await E("[News.head('Azerbaijan sends Armenia an ultimatum: Syunik. Otherwise it threatens with war'),News.head('Norway and Sweden found an economic union')]"); ok(r[0][0]=='Azerbaijan sends Armenia an ultimatum' and r[0][1].endswith('war.') and r[1][1]=='','the title of a news card says who did what')
            r=await E("async()=>{newGame('TUR','normal',2026);enterGame(false);UI.eventCard=()=>{};for(let i=0;i<4;i++)tickDay();off();GoalLine._k=0;updateTop();await rest();const g=$('goal'),v=()=>g.getClientRects().length>0,o=[v(),g.innerText.length];const y=()=>parseFloat(getComputedStyle($('res')).top);o.push(y());UI.open('economy');await rest();o.push(v(),y());UI.close();await rest();o.push(v());countryDialog(q('GRC'));await rest();o.push(v());off();await rest();g.click();await rest();o.push(!!(UI.tab||$('modal').classList.contains('show')));off();UI.close();return o}")
            ok(r[0] and r[1]>8 and r[2]>r[4]+30 and not r[3] and r[5] and not r[6] and r[7],f'5.10 the goal line: on the map, not beside an open page or window, slips below it, a tap goes to the place {r}')
            ok(await E("M.places.some(p=>p.n==='Komotini')&&M.places.some(p=>p.n==='Çorum')"),'Komotini and Çorum')
            ok(not errs,'no errors on the screen '+' | '.join(errs[:3])); await b.close()
    finally: srv.terminate()
asyncio.run(main()); raise SystemExit(1 if bad else 0)
