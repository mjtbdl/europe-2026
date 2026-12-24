from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time
from playwright.async_api import async_playwright
OUT=SHOTS
async def main():
    srv = subprocess.Popen(['python3','-m','http.server',PORT], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await (await b.new_context(viewport={'width':750,'height':312}, device_scale_factor=2)).new_page(); await pg.add_init_script(SEED); errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
        await pg.evaluate("document.querySelectorAll('#picker .pk')[5].click()"); await pg.click('#newgame'); await pg.wait_for_timeout(400)
        while await pg.evaluate("document.getElementById('modal').classList.contains('show')"): await pg.click('#mbox .opt'); await pg.wait_for_timeout(300)
        await pg.evaluate("for(let i=0;i<40;i++) tickDay(); dirtyMap=true; updateTop();"); await pg.wait_for_timeout(200)
        while await pg.evaluate("document.getElementById('modal').classList.contains('show')"): await pg.click('#mbox .opt'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+'70_map.png')
        await pg.evaluate("tap(M.countries[G.player].cap)"); await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'71_card.png')
        await pg.click('#mode'); await pg.wait_for_timeout(200); await pg.screenshot(path=OUT+'72_modes.png')
        await pg.click('#modes [data-m="4"]'); await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'73_unrest.png')
        await pg.click('[data-tab=economy]'); await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'74_econ.png')
        await pg.click('[data-tab=military]'); await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'75_mil.png')
        print(await pg.evaluate("cname(G.player)")); print('\n'.join(errs)); await b.close()
    srv.terminate()
asyncio.run(main())
