import os
TESTS=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8765'], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await (await b.new_context(viewport={'width':844,'height':390}, device_scale_factor=2)).new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_function("!document.getElementById('newgame').disabled", timeout=30000)
        await pg.screenshot(path=SHOTS+'30_start.png')
        await pg.click('#newgame'); await pg.wait_for_timeout(400); await pg.click('.opt')
        t=time.time(); await pg.evaluate("for(let i=0;i<60;i++) tickDay();"); print('60 days in browser: %.1fs'%(time.time()-t))
        await pg.evaluate("(()=>{const p=M.places.find(x=>x.n==='Istanbul'); centerOn(p.i, 4*View.dpr);})()"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SHOTS+'31_counters.png')
        print('errors', errs); await b.close()
    srv.terminate()
asyncio.run(main())
