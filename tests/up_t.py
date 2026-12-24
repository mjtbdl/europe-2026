from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
import asyncio, subprocess, time, shutil, os
from playwright.async_api import async_playwright
D='/tmp/upsite'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
subprocess.run(f'git -C "{GAME}" archive 0bd5ec3 | tar x -C {D}',shell=True,check=True)
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=D,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx=await b.new_context(viewport={'width':844,'height':390}); pg=await ctx.new_page(); await pg.add_init_script(SEED); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        rd="document.getElementById('load').textContent===''"; U='http://localhost:'+PORT+'/'
        await pg.goto(U); await pg.wait_for_function(rd,timeout=60000); await pg.wait_for_function("navigator.serviceWorker.controller!==null",timeout=30000)
        await pg.fill('#pq','azer'); await pg.click('#picker .pk'); await pg.click('#newgame'); await pg.wait_for_timeout(500); await pg.click('#mbox .opt')
        await pg.evaluate("for(let i=0;i<60;i++) tickDay()"); await pg.wait_for_timeout(3000); await pg.evaluate("Save.save()"); await pg.wait_for_timeout(2500); print('old version: day',await pg.evaluate("G.day"))
        subprocess.run(f"rsync -a --exclude .git --exclude tests --exclude tools '{GAME}/' {D}/ || cp '{GAME}'/*.* {D}/",shell=True)
        for n in (1,2,3):
            await pg.goto('about:blank'); await pg.goto(U); await pg.wait_for_function(rd,timeout=60000); print('open',n,'new version:',await pg.evaluate("typeof Nation!=='undefined'"),'errors',errs[:3]); await pg.wait_for_timeout(5000)
        await pg.click('#cont'); await pg.wait_for_timeout(1000); await pg.evaluate("for(let i=0;i<40;i++) tickDay()"); print('continued',await pg.evaluate("cname(G.player)+' day '+G.day"),'errors',errs[:3]); await b.close()
    srv.terminate()
asyncio.run(main())
