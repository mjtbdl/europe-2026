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
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
        await pg.evaluate("[...document.querySelectorAll('#picker .pk')].find(x=>/Türkiye/.test(x.textContent)).click()"); await pg.click('#newgame'); await pg.wait_for_timeout(500)
        await pg.evaluate("UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}}; document.getElementById('modal').classList.remove('show'); for(let i=0;i<5;i++) tickDay()")
        # zoom to the capital area where several stacks stand
        await pg.evaluate("centerOn(M.countries[G.player].cap, 0.5*View.dpr); dirtyMap=true"); await pg.wait_for_timeout(300)
        await pg.click('#selt'); await pg.wait_for_timeout(200)
        await pg.mouse.move(120, 70); await pg.mouse.down(); await pg.mouse.move(400, 180, steps=6); await pg.wait_for_timeout(100)
        await pg.screenshot(path=SHOTS+'sel_box.png')
        await pg.mouse.move(640, 290, steps=6); await pg.mouse.up(); await pg.wait_for_timeout(300)
        n = await pg.evaluate("R.sel.size"); print('selected by box', n)
        await pg.evaluate("document.querySelector('#selbar [data-s=screen]').click()"); await pg.wait_for_timeout(200)
        print('after all on screen', await pg.evaluate("R.sel.size"))
        await pg.screenshot(path=SHOTS+'sel_card.png')
        # tap a target hex: the capital
        r = await pg.evaluate("(()=>{const h=M.countries[G.player].cap; const p=w2s(hx(h),hy(h)); return [p[0]/View.dpr,p[1]/View.dpr]})()")
        # tapping a hex with our units in select mode toggles them; pick an empty own hex near the capital instead
        tgt = await pg.evaluate("(()=>{const c=M.countries[G.player].cap; let best=-1,bd=1e9; for(const h of M.playable){ if(G.ctrl[h]!==G.player||uAt(h).length) continue; const d=hexDist(h,c); if(d>3&&d<bd&&onScreen(h)){bd=d;best=h;} } const p=w2s(hx(best),hy(best)); return [best,p[0]/View.dpr,p[1]/View.dpr]})()")
        await pg.mouse.click(tgt[1], tgt[2]); await pg.wait_for_timeout(300)
        res = await pg.evaluate(f"(()=>{{const us=G.units.filter(u=>R.sel.has(u.id)); const d={{}}; for(const u of us){{const e=u.path&&u.path.length?u.path[u.path.length-1]:u.h; d[e]=(d[e]||0)+1;}} return JSON.stringify({{n:us.length, moving:us.filter(u=>u.path&&u.path.length).length, dests:Object.keys(d).length, maxPerHex:Math.max(...Object.values(d)), boxOff:!UI.boxSel}})}})()")
        print('order', res, await pg.evaluate("[...document.querySelectorAll('.toast')].map(t=>t.textContent).slice(-2)"))
        print(errs[:5])
        await b.close()
    srv.terminate()
asyncio.run(main())
