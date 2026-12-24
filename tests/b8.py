from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
async def closeAll(pg):
    for i in range(12):
        if not await pg.evaluate("document.getElementById('modal').classList.contains('show')"): break
        await pg.evaluate("(document.querySelector('#mbox .opt')||document.querySelector('#mbox .mx')).click()"); await pg.wait_for_timeout(250)
async def main():
    srv = subprocess.Popen(['python3','-m','http.server',PORT], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for vw,vh,tag in [(750,312,'land'),(390,844,'port')]:
            pg = await (await b.new_context(viewport={'width':vw,'height':vh}, device_scale_factor=2)).new_page(); await pg.add_init_script(SEED); errs=[]
            pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
            pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
            await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
            await pg.screenshot(path=SHOTS+f'{tag}_00_start.png')
            await pg.evaluate("[...document.querySelectorAll('#picker .pk')].find(x=>/Hungary/.test(x.textContent)).click()"); await pg.click('#newgame'); await pg.wait_for_timeout(500)
            await closeAll(pg)
            print(tag, 'rotated:', await pg.evaluate("document.documentElement.classList.contains('portrait')"), 'root', await pg.evaluate("JSON.stringify(document.getElementById('root').getBoundingClientRect())"))
            await pg.evaluate("for(let i=0;i<40;i++) tickDay(); UI.render && UI.render()"); await closeAll(pg)
            await pg.screenshot(path=SHOTS+f'{tag}_01_map.png')
            # tap own capital through real pointer events: client coords of the hex
            pos = await pg.evaluate("""(()=>{const h=M.countries[G.player].cap; centerOn(h, 0.6*View.dpr); dirtyMap=true;
               const [sx,sy]=w2s(hx(h), hy(h)); const lx=sx/View.dpr, ly=sy/View.dpr; return ROT.on?[innerWidth-ly, lx]:[lx,ly]})()""")
            await pg.wait_for_timeout(300); await pg.mouse.click(pos[0], pos[1]); await pg.wait_for_timeout(400)
            print(tag, 'card shown after tap:', await pg.evaluate("document.getElementById('card').classList.contains('show')"), await pg.evaluate("document.querySelector('#card h4')?.textContent"))
            await pg.screenshot(path=SHOTS+f'{tag}_02_card.png')
            if await pg.evaluate("!!document.querySelector('#card [data-c=local]')"):
                await pg.evaluate("document.querySelector('#card [data-c=local]').click()"); await pg.wait_for_timeout(300)
                await pg.screenshot(path=SHOTS+f'{tag}_03_local.png')
                await pg.evaluate("document.querySelector('#mbox [data-l=police]')?.click()"); await pg.wait_for_timeout(200)
                print(tag, 'local flash:', await pg.evaluate("document.querySelector('#mbox .flash')?.textContent"))
                await closeAll(pg)
            for tab in ["military","diplomacy","economy","society","events","menu"]:
                ok = await pg.evaluate(f"(()=>{{const b=document.querySelector('#tabs button[data-tab=\"{tab}\"]'); if(!b) return false; b.click(); return true}})()")
                await pg.wait_for_timeout(250)
                if ok: await pg.screenshot(path=SHOTS+f'{tag}_10_{tab}.png')
            await pg.evaluate("UI.close()")
            await pg.evaluate("countryDialog(cidx('ROU'))"); await pg.wait_for_timeout(300)
            await pg.evaluate("document.querySelector('#mbox [data-a=why]').click()"); await pg.wait_for_timeout(300)
            await pg.screenshot(path=SHOTS+f'{tag}_20_rou.png', full_page=False)
            print(tag, 'why rows:', await pg.evaluate("document.querySelectorAll('#mbox .why div').length"))
            await closeAll(pg)
            await pg.evaluate("ACT.spymap()"); await pg.wait_for_timeout(400); await pg.screenshot(path=SHOTS+f'{tag}_30_spies.png')
            print(tag, 'mode', await pg.evaluate("View.mode"))
            print('\n'.join(errs[:10]))
            await pg.close()
        await b.close()
    srv.terminate()
asyncio.run(main())
