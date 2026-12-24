import os
TESTS=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
async def run(dirpath, port):
    srv = subprocess.Popen(['python3','-m','http.server',str(port)], cwd=dirpath, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await (await b.new_context(viewport={'width':750,'height':312}, device_scale_factor=2)).new_page()
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto(f'http://localhost:{port}/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
        await pg.evaluate("[...document.querySelectorAll('#picker .pk')].find(x=>/Türkiye/.test(x.textContent)).click()"); await pg.click('#newgame'); await pg.wait_for_timeout(500)
        await pg.evaluate("""(()=>{ window.__t={tick:0,draw:0,n:0,d:0,ui:0}; const td=tickDay; tickDay=function(){const t=performance.now(); td(); __t.tick+=performance.now()-t; __t.n++;}; const dr=draw; draw=function(){const t=performance.now(); dr(); __t.draw+=performance.now()-t; __t.d++;}; const r=UI.render.bind(UI); UI.render=function(){const t=performance.now(); r(); __t.ui+=performance.now()-t;}; UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}}; return 1})()""")
        await pg.evaluate("document.getElementById('modal').classList.remove('show'); setSpeed(5)")
        await pg.evaluate("document.querySelector('#tabs button[data-tab=\"events\"]').click()")
        await pg.wait_for_timeout(15000)
        r = await pg.evaluate("JSON.stringify({days:__t.n, msPerDay:(__t.tick/__t.n).toFixed(1), frames:__t.d, msPerDraw:(__t.draw/__t.d).toFixed(1), uiTotal:__t.ui.toFixed(0), day:G.day})")
        print(dirpath, r)
        await b.close()
    srv.terminate()
async def main():
    await run(GAME, 8781); await run('/tmp/oldsite', 8782)
asyncio.run(main())
