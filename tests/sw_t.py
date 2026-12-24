# does an update arrive as one complete set, and does the game work offline?
from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
import asyncio, subprocess, time, shutil, os, re
from playwright.async_api import async_playwright
D='/tmp/swsite'; shutil.rmtree(D,ignore_errors=True); shutil.copytree(GAME,D,ignore=shutil.ignore_patterns('.git','tests','tools'))
async def main():
    srv = subprocess.Popen(['python3','-m','http.server',PORT], cwd=D, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx=await b.new_context(viewport={'width':844,'height':390}); pg=await ctx.new_page(); await pg.add_init_script(SEED); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ready="document.getElementById('load').textContent===''"
        await pg.goto('http://localhost:'+PORT+'/'); await pg.wait_for_function(ready,timeout=60000); await pg.wait_for_function("navigator.serviceWorker.controller!==null",timeout=30000)
        print('first visit: offline copy ready')
        # publish version 2
        s=open(D+'/core.js').read(); open(D+'/core.js','w').write(s+"\nwindow.__v2=1;"); w=open(D+'/sw.js').read(); open(D+'/sw.js','w').write(re.sub(r"eu2026-[0-9a-f]{10}","eu2026-aaaaaaaaaa",w,1))
        await pg.goto('http://localhost:'+PORT+'/'); await pg.wait_for_function(ready,timeout=60000); v=await pg.evaluate("window.__v2||0")
        try:
            await pg.wait_for_function("window.__v2===1",timeout=25000); print('untouched start screen: first open showed version',1+v,'then the new version opened by itself')
        except Exception as e: print('update did not open by itself', str(e)[:80])
        # version 3 arrives while playing
        s=open(D+'/core.js').read(); open(D+'/core.js','w').write(s+"\nwindow.__v3=1;"); w=open(D+'/sw.js').read(); open(D+'/sw.js','w').write(w.replace("eu2026-aaaaaaaaaa","eu2026-bbbbbbbbbb"))
        await pg.goto('http://localhost:'+PORT+'/'); await pg.wait_for_function(ready,timeout=60000); await pg.fill('#pq','armenia'); await pg.click('#picker .pk'); await pg.click('#newgame'); await pg.wait_for_timeout(300); await pg.click('#mbox .opt')
        await pg.wait_for_function("window.__newVersion===true",timeout=25000); await pg.evaluate("UI.open('menu')"); print('while playing: menu offers it:', 'A new version is ready' in await pg.evaluate("document.getElementById('pbody').innerText"))
        await pg.click('[data-act=update]'); await pg.wait_for_timeout(1500); await pg.wait_for_function(ready,timeout=60000); print('after Update now: v3', await pg.evaluate("window.__v3||0"),'continue offered', await pg.is_visible('#cont'))
        srv.terminate(); time.sleep(0.5); await pg.goto('http://localhost:'+PORT+'/'); await pg.wait_for_function(ready,timeout=60000); await pg.click('#cont'); await pg.wait_for_timeout(800); print('offline: game opens and continues as', await pg.evaluate("cname(G.player)"))
        print('errors',errs[:4]); await b.close()
asyncio.run(main())
