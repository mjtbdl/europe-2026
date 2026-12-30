# version 5.5.7: names for armies.
#   python3 tests/r557_names.py [upright] [shots FOLDER]      GAME_DIR: another copy of the game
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
            box=lambda: E("()=>({open:$('modal').classList.contains('show'),t:$('mbox').innerText,off:(document.querySelector('.nm-in button')||{}).disabled,name:Army.get(1)&&Army.get(1).name})")
            async def write(t): await pg.fill('.nm-in input',t); await W(150)
            await E("Act.tap('armySel',{id:'1'})"); await W(700); await shot('r1_card'); ok(await E("!!document.querySelector('#card [data-v=name]')"),'the card has a pen'); await E("document.querySelector('#card [data-v=name]').click()"); await W(600); s=await box(); old=s['name']; ok(s['open'] and s['off'] and old in s['t'],f'it asks for a name, now {old}'); await shot('r2_ask')
            await write(await E("Army.get(2).name.toUpperCase()")); s=await box(); ok(s['off'] and 'Another army' in s['t'],'not the name of another army'); await write('  <b>&'); s=await box(); ok(s['name']==old,'signs of a page stay out')
            await write('Guards of the North'); s=await box(); ok(not s['off'],'a good name'); await pg.press('.nm-in input','Enter'); await W(700); s=await box(); t=await E("$('card').innerText"); ok(s['name']=='Guards of the North' and not s['open'] and 'Guards of the North' in t,'the card has the new name'); await shot('r3_done')
            ok(await E("()=>{const a=Army.get(1),o=undoOf(Army.units(a),a);a.name='Red Army';a.mode='reserve';o();return a.name==='Red Army'&&a.mode==='none'}"),'Undo of an order keeps the name'); ok(await E("()=>{setG(deserialize(serialize()));return Army.get(1).name}".replace('setG(','((x)=>{G=x})('))=='Red Army','a save keeps the name')
            await E("()=>{unselect();UI.open('military')}"); await W(500); t=await E("$('pbody').innerText"); ok('Red Army' in t,'the list shows it'); await E("ArmyUI.more(1)"); await W(500); s=await box(); ok('Rename' in s['t'],'More has it too')
            await E("()=>{UI.closeDialog();Army.make([],{});}"); ok(await E("new Set(G.armies.map(a=>a.name)).size===G.armies.length"),'a new army takes a free name')
            w=await E("()=>['card','mbox','pbody'].filter(i=>$(i).scrollWidth>$(i).clientWidth+1)"); ok(not w,'nothing too wide '+str(w))
            ok(not errs,'no errors '+str(errs[:3])); await b.close()
    finally: srv.terminate()
asyncio.run(main()); sys.exit(1 if bad else 0)
