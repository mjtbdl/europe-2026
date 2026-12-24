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
        pg = await (await b.new_context(viewport={'width':750,'height':312}, device_scale_factor=2)).new_page(); await pg.add_init_script(SEED); errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
        await pg.evaluate("document.querySelector('#picker .pk').click()"); await pg.click('#newgame'); await pg.wait_for_timeout(400)
        while await pg.evaluate("document.getElementById('modal').classList.contains('show')"): await pg.click('#mbox .opt'); await pg.wait_for_timeout(300)
        await pg.evaluate("centerOn(M.countries[G.player].cap, 0.35*View.dpr); dirtyMap=true"); await pg.wait_for_timeout(500)
        hit = await pg.evaluate("(()=>{const h=R.labelHits.find(b=>M.countries[b[0]].a3==='POL'); const r=$('map').getBoundingClientRect(); return h?[(h[1]+h[3])/2/View.dpr+r.left,(h[2]+h[4])/2/View.dpr+r.top]:null})()")
        print('label', hit)
        await pg.mouse.click(hit[0], hit[1]); await pg.wait_for_timeout(400)
        print('dialog open:', await pg.evaluate("document.getElementById('modal').classList.contains('show')"), await pg.evaluate("document.querySelector('#mbox h2')?.textContent"))
        await pg.screenshot(path=SHOTS+'90_label_dialog.png')
        await pg.mouse.click(8, 300); await pg.wait_for_timeout(300)
        print('closed by outside tap:', not await pg.evaluate("document.getElementById('modal').classList.contains('show')"))
        await pg.evaluate("tap(M.countries[G.player].cap)"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SHOTS+'91_card.png')
        sea = await pg.evaluate("(()=>{const r=$('map').getBoundingClientRect(); for(let y=60;y<260;y+=10) for(let x=360;x<700;x+=10){const h=hexAtScreen(x+r.left,y+r.top); if(h>=0&&M.ctype[h]===0) return [x+r.left,y+r.top]} return null})()")
        await pg.mouse.click(sea[0], sea[1]); await pg.wait_for_timeout(300)
        print('card closed by sea tap:', not await pg.evaluate("document.getElementById('card').classList.contains('show')"))
        print('\n'.join(errs)); await b.close()
    srv.terminate()
asyncio.run(main())
