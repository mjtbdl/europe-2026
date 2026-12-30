# version 5.5.8: the order "Push to a line", drawn with a finger.
#   python3 tests/r558_line.py [upright] [shots FOLDER]      GAME_DIR: another copy of the game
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
            await E("()=>{newGame('RUS','normal',2026);enterGame(false);UI.cards.length=0;UI.cardOpen=false;UI.resumeTo=0;setSpeed(0);$('modal').classList.remove('show');for(const w of G.wars)w.ask=1}"); await W(600)
            await E("Act.tap('armySel',{id:'2'})"); await W(600); await E("ArmyUI.orders(2)"); await W(500); t=await E("$('mbox').innerText"); ok('Push to a line' in t,'Orders has it'); await shot('p1_orders')
            await E("()=>{UI.openedAt=0;[...document.querySelectorAll('#mbox .opt')].find(b=>/Push to a line/.test(b.innerText)).click()}"); await W(500); ok(await E("UI.frontArmy===2&&UI.pushArmy&&!UI.tab"),'now the finger draws'); await shot('p2_ask')
            # a line some hexes behind the front, in the free part of the map
            q=await E("""()=>{const U=cidx('UKR'),P=G.player,n=h=>[0,1,2,3,4,5].map(k=>M.nb[h*6+k]),F=frontHexes(P,[U]),c=M.countries[U].cap,us=Army.units(Army.get(2)),d=h=>Math.min(...us.map(u=>hexDist(u.h,h)));const m=F.filter(h=>d(h)<4).sort((a,b)=>hexDist(a,c)-hexDist(b,c))[0]??F[0];const X=Sea.ring(m,4).filter(h=>G.ctrl[h]===U&&Sea.ring(h,2).every(j=>G.ctrl[j]===U)).sort((a,b)=>hexDist(a,m)-hexDist(b,m))[0];centerOn(X,1.2*View.dpr);window.__X=X;const D=View.dpr,l=[];for(let i=-5;i<=5;i++){const [x,y]=w2s(hx(X)+i*M.HEX*.4,hy(X)+Math.abs(i)*M.HEX*.1);l.push([x/D,y/D])}return l}"""); await W(400)
            q=await E("()=>{const X=__X,D=View.dpr,l=[];for(let i=-5;i<=5;i++){const [x,y]=w2s(hx(X)+i*M.HEX*.4,hy(X)+Math.abs(i)*M.HEX*.1);l.push([x/D,y/D])}return l}"); c=await ctx.new_cdp_session(pg); R=lambda p:[390-p[1],p[0]] if UP else p
            async def touch(k,p=None): await c.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[{'x':R(p)[0],'y':R(p)[1]}] if p else []}); await W(16)
            await touch('touchStart',q[0]); [await touch('touchMove',p) for p in q[1:]]; await touch('touchEnd'); await W(900); r=await E("()=>{const a=Army.get(2);return [a.mode,a.push&&a.push.l.length,a.push&&a.push.z.length,!!ArmyUI.on(),$('card').innerText]}"); ok(r[0]=='offensive' and r[1] and r[3] and 'Pushes to a line' in r[4],f'the army pushes to it {r[:3]}'); await shot('p3_given')
            ok(await E("()=>{Slip.open.undo();const a=Army.get(2);return !a.push&&a.mode==='none'}"),'Undo takes it back')
            await E("p=>{Slip.clear();const a=Army.get(2);Push.order(a,p.map(([x,y])=>{const D=View.dpr;return [View.x+x*D/View.s,View.y+y*D/View.s]}));$('toasts').innerHTML='';for(let i=0;i<10;i++)tickDay();UI.cards.length=0;UI.cardOpen=false;$('modal').classList.remove('show');Slip.clear();ArmyUI.show(2);dirtyMap=true;R.ovDirty=true;wake()}",q); await W(600); await shot('p4_later'); await E("UI.open('military')"); await W(500); t=await E("$('pbody').innerText"); ok('Pushes to a line' in t,'the list says it'); await shot('p5_list')
            w=await E("()=>['card','mbox','pbody'].filter(i=>$(i).scrollWidth>$(i).clientWidth+1)"); ok(not w,'nothing too wide '+str(w))
            ok(not errs,'no errors '+str(errs[:3])); await b.close()
    finally: srv.terminate()
asyncio.run(main()); sys.exit(1 if bad else 0)
