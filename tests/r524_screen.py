# version 5.24: watching, with a finger: start, pages, a country, a place, save, continue, and a usual game afterwards
#   python3 tests/r524_screen.py [upright]      GAME_DIR: another copy of the game
import sys,os,asyncio,subprocess,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from screen import PORT,SEED,READY,CONT
from playwright.async_api import async_playwright
GAME=os.environ.get('GAME_DIR',os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); UP='upright' in sys.argv; PIC=os.environ.get('PICTURES'); bad=0
def ok(c,t):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+t,flush=True)
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            pg=await (await b.new_context(viewport={'width':390,'height':844} if UP else {'width':844,'height':390},has_touch=True)).new_page(); E=pg.evaluate; errs=[]
            pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text else None)
            async def tap(q,n=0): await pg.wait_for_timeout(450); await pg.locator(q).nth(n).tap(); await pg.wait_for_timeout(450)
            async def pic(k):
                if PIC: await pg.wait_for_timeout(500); await pg.screenshot(path=f'{PIC}/{k}.png')
            vis="q=>{const e=document.querySelector(q);return !!e&&e.getClientRects().length>0}"
            await pg.add_init_script(SEED+";try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function(READY,timeout=60000)
            await tap('#kwatch'); ok(await E("[View.x,View.y,View.s].every(Number.isFinite)"),'the map stays on the screen'); await pic('1watch'); await tap('#sgo [data-a=look]'); await pg.wait_for_timeout(2500)
            r=await E("[G.spec,UI.paused,UI.cardOpen,G.day>0]"); ok(r==[1,False,False,True],f'it starts at once and the clock runs {r}')
            ok([await E(vis,q) for q in ('#k1','#k2','#k3','#k4','#selt','#goal','#war')]==[True,True]+[False]*5,'only the keys that a watcher needs')
            await E("()=>{setSpeed(0);for(let i=0;i<400||(!battles.size&&i<700);i++)tickDay();updateTop();dirtyMap=true;wake()}"); await pic('2europe')
            await tap('#front'); ok(await E("SpecUI.fights().some(h=>onScreen(h))"),'Front goes to a fight'); await pic('3front')
            await tap('#k1'); r=await E("[...$('pbody').querySelectorAll('[data-act=specWar]')].length===G.wars.length"); ok(r,'every war has a row'); await pic('4wars')
            r=await E("()=>{const w=G.wars.find(w=>w.start<0),t=ownHexes(w.b),n=t.filter(h=>G.ctrl[h]===w.a).length;return [n>0,$('pbody').innerText.includes(`${cname(w.a)} holds`)]}") if await E("G.wars.some(w=>w.start<0)") else [1,1]; ok(r[0]==r[1],f'who holds whose land {r}')
            await tap('#pnav button',1); await tap('#k2'); ok(await E("$('pbody').querySelectorAll('[data-act=country]').length>=Spec.states().length"),'every country has a row'); await tap('[data-k=land]'); await pic('5countries')
            await tap('#pbody [data-act=country]'); ok(await E("!!$('mbox').querySelector('.spc')&&!$('mbox').querySelector('[data-a]')&&$('mbox').innerText.includes('Output a year')"),'a country: how it stands, nothing to press'); await pic('6country')
            await E("()=>{UI.openedAt=0;UI.closeDialog();UI.close()}"); await tap('#news'); ok(await E("$('pbody').querySelectorAll('.news').length>5"),'the news'); await tap('[data-act=gazette]'); ok(await E("!$('mbox').querySelector('[data-act=react]')"),'the Gazette asks for no answer'); await E("()=>{UI.closeDialog()}")
            await tap('[data-act=film]'); ok(await E("$('fn').innerText.startsWith('Countries: ')"),'the film of Europe'); await E("()=>{UI.closeDialog();UI.close()}"); await tap('#plate'); ok(await E("!/Difficulty|Guide/.test($('pbody').textContent)"),'the page Game'); await E("UI.close()")
            r=await E("()=>{const h=[...battles.keys()][0]??homeCap(cidx('UKR'));centerOn(h,1.3*View.dpr);tap(h);return [$('card').classList.contains('show'),!/not known/.test($('card').innerText),$('card').querySelectorAll('.btns button').length,battles.size]}"); ok(r[0] and r[1] and r[2]==0,f'a place: everything is known, nothing to order {r}'); await pic('7hex')
            d=await E("G.day"); await E("async()=>{await Save.save();await toStart()}"); await pg.wait_for_timeout(1000); ok('Continue watching' in await E("$('sgo').innerText"),'the start screen: Continue watching')
            await tap('#kwatch'); await tap('#sgo [data-a=look]'); ok('is gone' in await E("$('sbody').innerText") and await E("!G"),'a new one asks first'); await tap('#sgo [data-a=back]'); await tap('#shd [data-a=back]'); await tap(CONT); await pg.wait_for_timeout(900)
            ok(await E("[G.spec,G.day]")==[1,d],'it goes on where it was'); await E("()=>{for(let i=0;i<20;i++)tickDay()}"); await E("toStart()"); await pg.wait_for_timeout(900)
            await E("()=>{newGame('TUR','normal',5);enterGame(true)}"); await pg.wait_for_timeout(500)
            r=await E("[$('k1').innerText.trim(),$('stats').children.length,document.documentElement.classList.contains('spec'),UI.cardOpen,UI.paused]"); ok(r[1:]==[4,False,True,True] and await E("$('k1').textContent.includes('Army')"),f'a usual game afterwards is as before {r}')
            ok(not errs,f'errors {errs[:3]}'); await b.close()
    finally: srv.terminate()
    print('ALL PASS' if not bad else f'{bad} FAILED'); sys.exit(bad>0)
asyncio.run(main())
