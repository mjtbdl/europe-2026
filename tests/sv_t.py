import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8816'],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await (await b.new_context(viewport={'width':844,'height':390})).new_page(); rd="document.getElementById('load').textContent===''"; U='http://localhost:8816/index.html'
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto(U); await pg.wait_for_function(rd,timeout=60000); await pg.fill('#pq','azer'); await pg.click('#picker .pk'); await pg.click('#newgame'); await pg.wait_for_timeout(500); await pg.click('#mbox .opt')
        await pg.evaluate("for(let i=0;i<60;i++) tickDay()"); await pg.evaluate("Save.save()"); await pg.wait_for_timeout(2500); await pg.goto('about:blank'); await pg.goto(U); await pg.wait_for_function(rd,timeout=60000); await pg.click('#cont'); await pg.wait_for_timeout(1000); print('new version, same rush: resumes at day',await pg.evaluate("G.day")); await b.close()
    srv.terminate()
asyncio.run(main())
