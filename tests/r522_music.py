# version 5.22: the music. Nothing before the first touch and on the start screen, calm tracks, war tracks in a war of ours, silence between, off and on, no internet
#   python3 tests/r522_music.py      GAME_DIR: another copy of the game
from screen import PORT, SEED, READY, lead
import os, asyncio, subprocess, time
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome'); bad=0
def ok(c,m):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+m)
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            cx=await b.new_context(viewport={'width':844,'height':390},service_workers='block'); pg=await cx.new_page(); await pg.add_init_script(SEED); errs=[]; E=pg.evaluate; got=[]
            pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('request',lambda r: '/music/' in r.url and got.append(r.url.split('/')[-1]))
            await pg.add_init_script("for(const k of ['eu2026.guide','eu2026-test.guide'])try{localStorage.setItem(k,'done')}catch(e){}")
            async def until(js,t=15000):
                try: await pg.wait_for_function(js,timeout=t); return True
                except Exception: return False
            await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function(READY,timeout=60000); ok(await E('Music.ctx===null') and not got,'nothing plays or is fetched before the first touch')
            await E('Music.FIRST=0.5;Music.FADE=0.5;Music.GAP=[1,2]'); await lead(pg,'Greece'); ok(await until("Music.src&&Music.name==='calm-1'"),'in peace a calm track plays'); ok(got==['calm-1.mp3'],f'only one track is fetched: {got}')
            # is there really sound?
            v=await E("""(async()=>{const a=Music.ctx.createAnalyser();a.fftSize=8192;Music.out.connect(a);const d=new Float32Array(8192);let m=0;for(let i=0;i<12;i++){await new Promise(r=>setTimeout(r,250));a.getFloatTimeDomainData(d);for(const x of d)m=Math.max(m,Math.abs(x))}return m})()"""); ok(0.01<v<0.4,f'it can be heard and is quiet: highest {v:.3f} of 1')
            await E('Music.src.stop()'); ok(await until("!Music.src&&Music.ctx.state==='suspended'"),'a track ends, then silence, and the sound system rests'); ok(await until("Music.name==='calm-2'"),'then the other calm track')
            await E("G.wars.push({a:G.player,b:cidx('ALB'),start:G.day})"); ok(await until("Music.name==='war-1'"),'a war of ours: war music')
            await E("G.wars=G.wars.filter(w=>w.a!==G.player&&w.b!==G.player)"); ok(await until("/^calm/.test(Music.name)"),'peace: calm again'); ok(await E("G.wars.length>0"),'wars of others change nothing')
            await E("UI.cards.length=0;UI.cardOpen=false;document.getElementById('modal').classList.remove('show');UI.open('menu')"); await pg.wait_for_timeout(400); k=pg.locator('#pbody [data-act=music]'); ok(await k.inner_text()=='Music on','the button is on the page Game'); await E("__show('#pbody [data-act=music]')"); await pg.wait_for_timeout(300); await pg.screenshot(path=os.path.join(TESTS,'out','music.png'))
            await k.click(); ok(await until("!Music.src&&!Music.on") and await k.inner_text()=='Music off' and await E("localStorage.getItem(STORE+'-music')")=='0','off: it stops and stays off'); await pg.wait_for_timeout(2500); ok(await E('!Music.src'),'and nothing starts by itself')
            n=len(got); await pg.route('**/music/*',lambda r: r.abort()); await k.click(); ok(await until("Music.src") and len(got)==n,'on again at once, from the phone and not from the internet')
            await E("caches.delete(Music.STORE)"); await E("Music.src.stop()"); await pg.wait_for_timeout(3500); ok(await E("!Music.src"),'without internet and without a copy: silence'); await pg.unroute('**/music/*'); ok(await until("Music.src"),'and music when the internet is back')
            await E("UI.close();Start.on=true"); ok(await until("!Music.src"),'no music on the start screen'); ok(not errs,'no errors '+' | '.join(errs[:3])); await b.close()
    finally: srv.terminate()
os.makedirs(os.path.join(TESTS,'out'),exist_ok=True); asyncio.run(main()); raise SystemExit(1 if bad else 0)
