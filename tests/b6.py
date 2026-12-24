from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server',PORT], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width':844,'height':390}, device_scale_factor=2); pg = await ctx.new_page(); await pg.add_init_script(SEED); errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
        await pg.wait_for_timeout(2500)
        print('sw', await pg.evaluate("navigator.serviceWorker.controller ? 'active' : (navigator.serviceWorker.getRegistration().then(r=>r?'registered':'none'))"))
        print('cached', await pg.evaluate("caches.keys().then(async ks=>{const c=await caches.open(ks[0]);return ks[0]+' '+(await c.keys()).length})"))
        await pg.reload(); await pg.wait_for_timeout(1500)
        await ctx.set_offline(True); srv.terminate(); time.sleep(0.5)
        await pg.reload(); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=30000)
        await pg.evaluate("document.querySelector('#picker .pk').click()"); await pg.click('#newgame'); await pg.wait_for_timeout(800)
        await pg.screenshot(path=SHOTS+'80_offline.png')
        print('offline boot ok; player', await pg.evaluate("cname(G.player)"))
        print('\n'.join(errs)); await b.close()
asyncio.run(main())
