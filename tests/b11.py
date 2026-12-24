from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server',PORT], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await (await b.new_context(viewport={'width':750,'height':312}, device_scale_factor=2)).new_page(); await pg.add_init_script(SEED)
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
        await pg.evaluate("[...document.querySelectorAll('#picker .pk')].find(x=>/Türkiye/.test(x.textContent)).click()"); await pg.click('#newgame'); await pg.wait_for_timeout(500)
        await pg.evaluate("UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}}; document.getElementById('modal').classList.remove('show'); for(let i=0;i<40;i++) tickDay()")
        r = await pg.evaluate("""(()=>{const T=(f,n=5)=>{const t=performance.now(); for(let i=0;i<n;i++) f(); return ((performance.now()-t)/n).toFixed(2)};
          const out={};
          for (const tab of ['events','diplomacy','society','economy','military']) out[tab]=T(()=>UI['p_'+tab]());
          out.amb=T(()=>{Ambition._m=null; Ambition.progress(G.player)});
          out.aim=T(()=>AIMS[G.aim.k||'conquest'].prog(G.player));
          out.card=T(()=>refreshCard());
          out.top=T(()=>updateTop());
          out.tray=T(()=>drawTray());
          return JSON.stringify(out)})()""")
        print(r)
        await b.close()
    srv.terminate()
asyncio.run(main())
