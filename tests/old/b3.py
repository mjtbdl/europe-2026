import os
TESTS=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time
from playwright.async_api import async_playwright
OUT=SHOTS
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8765'], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await (await b.new_context(viewport={'width':844,'height':390}, device_scale_factor=2)).new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type=='error' else None)
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_function("!document.getElementById('newgame').disabled", timeout=60000)
        await pg.screenshot(path=OUT+'40_start.png')
        await pg.click('#newgame'); await pg.wait_for_timeout(500); await pg.click('.opt'); await pg.wait_for_timeout(300)
        t=time.time(); await pg.evaluate("for(let i=0;i<100;i++) tickDay(); dirtyMap=true; updateTop();"); print('100 days: %.1fs'%(time.time()-t))
        await pg.screenshot(path=OUT+'41_map.png')
        for i,tab in enumerate(['economy','society','diplomacy','military','events','menu']):
            await pg.click(f'[data-tab={tab}]'); await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+f'42_{i}_{tab}.png')
            if tab=='economy':
                await pg.evaluate("document.getElementById('pbody').scrollTop=900"); await pg.wait_for_timeout(200); await pg.screenshot(path=OUT+f'42_{i}b_{tab}.png')
        await pg.click('#pclose')
        # country dialog for Greece
        await pg.click('[data-tab=diplomacy]'); await pg.wait_for_timeout(300)
        gr = await pg.evaluate("cidx('GRC')")
        await pg.click(f'[data-act=country][data-c="{gr}"]'); await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'43_greece.png')
        await pg.click('[data-a=close]'); await pg.click('#pclose')
        for m in range(3,7):
            await pg.evaluate(f"View.mode={m}; document.getElementById('mode').textContent=MODES[{m}]; dirtyMap=true; centerOn(M.countries[G.player].cap, 0.35*View.dpr);"); await pg.wait_for_timeout(300)
            await pg.screenshot(path=OUT+f'44_mode{m}.png')
        info = await pg.evaluate("({day:G.day, wars:G.wars.length, nC:M.countries.length})"); print(info)
        print('\n'.join(errs[:20])); await b.close()
    srv.terminate()
asyncio.run(main())
