# version 5.13: pages begin with what we can do. Budget sliders first, news in three sizes, the peace table with its keys always in sight, the country behind a hex,
# the border after a declaration of war, the same offer twice is one card
#   python3 tests/r513_pages.py [upright]      GAME_DIR: another copy of the game
import sys,os,asyncio,subprocess,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from screen import PORT,SEED,READY
from playwright.async_api import async_playwright
GAME=os.environ.get('GAME_DIR',os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); UP='upright' in sys.argv; bad=0
def ok(c,t):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+t,flush=True)
JS='''window.q=c=>cidx(c);window.off=()=>{clearTimeout(UI.cardT);UI.cards.length=0;UI.held.length=0;UI.cardOpen=false;UI.closeDialog();clearTimeout(UI.cardT);UI.close();hideCard();Slip.clear();$('toasts').innerHTML=''};window.nap=t=>new Promise(r=>setTimeout(r,t));0'''
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            pg=await (await b.new_context(viewport={'width':390,'height':844} if UP else {'width':844,'height':390},has_touch=True)).new_page(); E=pg.evaluate; errs=[]
            pg.on('pageerror',lambda e: errs.append(str(e)))
            await pg.add_init_script(SEED+";try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function(READY,timeout=60000); await E(JS)
            await E("()=>{newGame('ROU','normal',2026);enterGame(false);window.card0=UI.eventCard;UI.eventCard=()=>{};for(let i=0;i<40;i++)tickDay();off();updateTop();return nap(300)}")
            r=await E("()=>{UI.open('economy');return nap(200).then(()=>{const l=[...$('pbody').querySelectorAll('h3')].filter(x=>x.offsetParent).map(x=>x.textContent),s=$('pbody').querySelector('input[type=range],.sl,[data-id=b_tax],#b_tax');return [l,s?s.getBoundingClientRect().top-$('pbody').getBoundingClientRect().top:null,!!$('pbody').querySelector('.bsum')]})}")
            ok(r[0]==['Our biggest problems','Overview'] and r[2] and r[1] is not None and r[1]<130,f'Budget: sliders, problems, reports {r}')
            r=await E("()=>{const all=UI.p_economy();return ['Budget','Our biggest','Overview','Industry','Trade','National plan','Investment'].map(n=>all.split('<h3').filter(s=>new RegExp('^[^>]*>'+n).test(s)).length)}")
            ok(all(x>=1 for x in r),f'no part of the page Economy is lost {r}')
            r=await E("()=>{off();G.log=[];logMsg('Finland and Norway sign a trade agreement');logMsg('Hungary and Austria sign a trade agreement');logMsg('Romania and Sweden sign a trade agreement');logMsg('We found oil');logMsg('Bulgaria: What now? It decides: bring back our own currency');UI.open('events');return nap(200).then(()=>[...$('pbody').querySelectorAll('.nh,.news')].map(x=>(x.classList.contains('nh')?'# ':'')+x.innerText.split('\\n').pop()))}")
            ok(r[0]=='# Our country' and 'We found' in r[1] and 'Romania' in r[2] and r[3]=='# Next door' and 'Bulgaria' in r[4] and 'Hungary' in r[5] and r[6]=='# Europe' and 'Finland' in r[7],f'news: ours, next door, Europe {r}')
            r=await E("()=>{off();GoalUI.path();return nap(150).then(()=>{const m=$('mbox'),k=m.querySelector('.fwd,.opt'),h=[...m.querySelectorAll('h3')].find(x=>/way there/.test(x.textContent));return [k&&k.innerText,k&&k.offsetTop<h.offsetTop]})}")
            ok(r[1],f'the ambition: the key that helps comes first {r}')
            r=await E("()=>{off();const h=M.countries[q('MDA')].cap;centerOn(h,2);showHex(h);return nap(150).then(()=>{const c=$('card'),k=c.querySelector('[data-c=country]');return [k&&k.innerText,k&&k.offsetTop<c.querySelector('.kv').offsetTop]})}")
            ok(r[1] and 'Moldova' in r[0],f'a hex: its country first {r}')
            await pg.locator('#card [data-c=country]').tap(); ok('Moldova' in await E("nap(300).then(()=>$('mbox').querySelector('h2').innerText)"),'and it opens the country')
            await E("()=>{off();ACT.war({c:q('HUN')});UI.openedAt=0;return nap(400)}"); await pg.locator('#mbox #yes').tap()
            r=await E("nap(1500).then(()=>{const h=borderHex(G.player,q('HUN')),[x,y]=w2s(hx(h),hy(h)).map(v=>v/View.dpr);return [atWar(G.player,q('HUN')),!!UI.tab,$('modal').classList.contains('show'),Math.round(x),Math.round(y),View.w/View.dpr,View.h/View.dpr]})")
            ok(r[0] and not r[1] and not r[2] and 60<r[3]<r[5]-60 and 60<r[4]<r[6]-60,f'after the declaration of war the map is at the border {r}')
            r=await E("()=>{off();PeaceUI.openDeal(q('HUN'),false,{preset:'white',d:{},gov:'puppet',rep:2,dmz:true,rel:null,allies:true});return nap(300).then(()=>{const R=e=>e.getBoundingClientRect(),d=R($('deal')),g=$('dealf').querySelector('[data-g=go]'),k=R(g),y=$('dealy').innerText.trim(),b=$('dealb');b.scrollTop=9999;const k2=R(g);return [y,k.left>=d.left&&k.right<=d.right+1&&k.top>=d.top&&k.bottom<=d.bottom+1,k2.top===k.top&&k2.left===k.left,b.clientHeight,g.innerText]})}")
            ok('No' in r[0] and r[1] and r[2] and r[3]>90 and 'Propose' in r[4],f'peace table: the answer and the keys stay in sight {r}')
            n=await E("()=>{UI.deal.spec={preset:'white',d:{},gov:null,rep:0,dmz:false,rel:null,allies:true};PeaceUI.renderDeal();return [$('dealy').innerText.trim(),$('deal').querySelectorAll('[data-g]').length,document.querySelectorAll('#deal [data-g=go]').length]}")
            ok(n[1]>8 and n[2]==1,f'other terms, one key {n}'); await E("()=>{PeaceUI.closeDeal();off()}")
            r=await E("()=>{UI.eventCard=card0;UI.cardOpen=true;UI.cur=null;UI.cards.length=0;const s={preset:'white',allies:false},h=q('HUN');PeaceUI.offerCard(h,'ask',G.player,h,s);PeaceUI.offerCard(h,'ask',G.player,h,s);const a=UI.cards.length;PeaceUI.offerCard(h,'ask',G.player,h,{...s,rep:1});const c=UI.cards.length;off();return [a,c]}")
            ok(r==[1,2],f'the same offer twice is one card, another one is not {r}')
            r=await E("()=>[TradeUI.loss(G.player,0.16),TradeUI.loss(G.player,0),Aims.text(q('MDA'))]"); ok('a year' in r[0] and '$' in r[0] and r[1]=='nothing',f'losses in dollars a year {r}')
            ok(not errs,f'errors {errs[:3]}'); await b.close()
    finally: srv.terminate()
    print('ALL PASS' if not bad else f'{bad} FAILED'); sys.exit(bad>0)
asyncio.run(main())
