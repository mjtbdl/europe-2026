# version 5.5.6: a counter-offer to a peace offer of the other side.
#   python3 tests/r556_counter.py [upright] [shots FOLDER]      GAME_DIR: another copy of the game
import sys,os,asyncio,subprocess,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from screen import PORT,SEED,READY
from playwright.async_api import async_playwright
GAME=os.environ.get('GAME_DIR',os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); UP='upright' in sys.argv; SHOT=sys.argv[sys.argv.index('shots')+1] if 'shots' in sys.argv else None
bad=0
def ok(c,t):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+t,flush=True)
async def main():
    port=str(int(PORT)+(1 if UP else 0)); srv=subprocess.Popen(['python3','-m','http.server',port],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); ctx=await b.new_context(viewport={'width':390,'height':844} if UP else {'width':844,'height':390},has_touch=True,is_mobile=True,service_workers='block'); pg=await ctx.new_page(); E=pg.evaluate; W=pg.wait_for_timeout; errs=[]
            pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.add_init_script(SEED); await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto(f'http://localhost:{port}/index.html'); await pg.wait_for_function(READY,timeout=60000)
            async def shot(n):
                if SHOT: await W(500); await pg.screenshot(path=f'{SHOT}/{n}{"_up" if UP else ""}.png')
            opt=lambda t: E("t=>{UI.openedAt=-1e9;const b=[...document.querySelectorAll('#mbox .opt')].find(b=>b.innerText.startsWith(t));if(b)b.click();return !!b}",t)
            key=lambda g: E("g=>document.querySelector('#dealb [data-g='+g+']').click()",g)
            st=lambda: E("()=>({card:UI.cardOpen&&UI.cur.title,deal:!!UI.deal,paused:UI.paused,ops:G.ops.filter(o=>o.k==='peace').map(o=>[o.t,!!o.counter,o.spec])})")
            # Russia against Ukraine and Latvia, which helps it and wants to go home
            await E("()=>{newGame('RUS','normal',2026);enterGame(false);UI.cards.length=0;UI.cardOpen=false;$('modal').classList.remove('show');for(const w of G.wars)w.ask=1;window.L=cidx('LVA');const U=cidx('UKR');declareWar(L,G.player);const w=findWar(L,G.player);w.help=U;w.attacker=L;w.ask=1;UI.cards.length=0;UI.cardOpen=false;$('modal').classList.remove('show');for(const h of facing(L,[G.player]).slice(0,4))G.ctrl[h]=G.player;hexListsDirty();setSpeed(2);Peace.offer(L,'ask',{preset:'white',allies:false})}")
            await W(2500); await E("UI.cardSoon()"); await W(800); s=await st(); ok(s['card'] and s['paused'],f"the offer of Latvia: {s['card']}"); await shot('1_card')
            ok(await opt('Make a counter-offer'),'the card has a counter-offer'); await W(700); s=await st(); ok(s['deal'] and not s['card'] and s['paused'],'it opens our own terms, the clock stands still'); t=await E("$('deal').innerText"); ok('Counter-offer to Latvia' in t and 'Back to their offer' in t,'with its own title and a way back'); await shot('2_deal')
            ok(await E("()=>{const l=UI.desk();return !!l&&l.some(x=>x.remake&&x.remake[0]==='offer')}"),'a save in between keeps the offer')
            await key('cancel'); await W(900); s=await st(); ok(s['card'] and s['paused'] and not s['deal'] and not s['ops'],'Back: their offer again, nothing sent')
            await opt('Make a counter-offer'); await W(500); t=await E("$('deal').innerText"); ok('would accept' in t or 'would refuse' in t,'it says what they think of it')
            await E("document.querySelector('#dealb [data-g=preset][data-v=keep]').click()"); await W(300); await key('go'); await W(900); s=await st(); ok(len(s['ops'])==1 and s['ops'][0][1] and s['ops'][0][2]['preset']=='keep' and not s['card'] and not s['deal'],'our terms are on the way'); ok(not s['paused'],'and the clock runs again'); await shot('3_sent')
            await E("()=>{setSpeed(0);findWar(L,G.player).said={k:'white',n:0,v:50};const e=Peace.evaluate;Peace.evaluate=d=>({ok:false,ask:20,give:5,items:[],s:-15});for(let i=0;i<5;i++){Ops.tick();G.day++}Peace.evaluate=e}"); r=await E("()=>[findWar(L,G.player).said,G.ops.filter(o=>o.k==='peace').length]"); ok(r==[None,0],f'after a no their own offer may come again {r}')
            # the other side demands, and a new game while the terms are open
            await E("()=>{UI.cards.length=0;Peace.offer(L,'demand',{preset:'keep'})}"); await W(900); await E("UI.cardSoon()"); await W(600); ok(await opt('Make a counter-offer'),'a demand can be answered too'); await W(500); s=await st(); ok(s['deal'],'our own terms'); await E("()=>{newGame('TUR','normal',7);UI.reset()}"); await W(500); s=await st(); ok(not s['deal'] and not s['card'],'a new game brings no old offer')
            ok(not errs,'no errors '+str(errs[:3])); await b.close()
    finally: srv.terminate()
asyncio.run(main()); sys.exit(1 if bad else 0)
