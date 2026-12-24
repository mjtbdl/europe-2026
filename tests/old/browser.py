import os
TESTS=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, sys, subprocess, time
from playwright.async_api import async_playwright
OUT=SHOTS
import os; os.makedirs(OUT, exist_ok=True)
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8765'], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':844,'height':390}, device_scale_factor=2, has_touch=True, is_mobile=True)
        pg = await ctx.new_page()
        logs=[]
        pg.on('console', lambda m: logs.append(m.type+': '+m.text))
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:8765/index.html')
        await pg.wait_for_function("!document.getElementById('newgame').disabled", timeout=30000)
        await pg.screenshot(path=OUT+'01_start.png')
        await pg.click('#newgame')
        await pg.wait_for_timeout(800)
        await pg.screenshot(path=OUT+'02_intro.png')
        await pg.click('.opt')
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=OUT+'03_map.png')
        # zoom out
        await pg.evaluate("zoomAt(View.w/2, View.h/2, 0.35)")
        await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'04_europe.png')
        # zoom in to Istanbul
        await pg.evaluate("centerOn(M.countries[G.player].cap, 2.6*View.dpr)")
        await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'05_close.png')
        # Ukraine front
        await pg.evaluate("(()=>{const p=M.places.find(x=>x.n==='Donetsk'); centerOn(p.i, 0.9*View.dpr);})()")
        await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'06_front.png')
        # run 20 days fast
        await pg.evaluate("setSpeed(5)")
        await pg.wait_for_timeout(7000)
        await pg.evaluate("setSpeed(0)")
        await pg.screenshot(path=OUT+'07_after.png')
        # open military and diplomacy panels
        await pg.click('[data-tab=military]'); await pg.wait_for_timeout(400); await pg.screenshot(path=OUT+'08_military.png')
        await pg.click('[data-tab=diplomacy]'); await pg.wait_for_timeout(400); await pg.screenshot(path=OUT+'09_diplomacy.png')
        await pg.click('#pclose')
        # select a Turkish stack via tap on capital
        await pg.evaluate("(()=>{const u=G.units.find(x=>x.c===G.player); centerOn(u.h, 1.6*View.dpr); tap(u.h);})()")
        await pg.wait_for_timeout(400); await pg.screenshot(path=OUT+'10_select.png')
        await pg.evaluate("setMode=1; View.mode=1; dirtyMap=true; document.getElementById('mode').textContent='Terrain'; zoomAt(View.w/2,View.h/2,0.4)")
        await pg.wait_for_timeout(400); await pg.screenshot(path=OUT+'11_terrain.png')
        info = await pg.evaluate("({day:G.day, units:G.units.length, wars:G.wars.length, battles:battles.size, local: !!localStorage.getItem(SAVE_KEY)})")
        print(info)
        await b.close()
    srv.terminate()
    print('\n'.join(logs[:40]))
asyncio.run(main())
