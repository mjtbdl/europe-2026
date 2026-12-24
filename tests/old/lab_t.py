import os
TESTS=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8822'],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx=await b.new_context(viewport={'width':844,'height':390},device_scale_factor=2,has_touch=True,is_mobile=True); pg=await ctx.new_page(); pg.on('pageerror',lambda e: print('ERR',e.stack[:600]))
        E=pg.evaluate; W=pg.wait_for_timeout
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:8822/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''",timeout=60000); await pg.fill('#pq','turk'); await pg.tap('#picker .pk'); await pg.tap('#newgame'); await W(700); await pg.tap('#mbox .opt:nth-of-type(2)'); await W(400)
        await E("Guide.go(2)"); await W(500); await E("window.__l=[]; const t0=tapLabel; tapLabel=(x,y)=>{const r=t0(x,y); __l.push([String(x),String(y),r,R.sel.size,R.labelHits.length,R.labelHits.map(b=>cname(b[0])+':'+b.slice(1).map(v=>Math.round(v/View.dpr))).slice(0,6)]); return r}")
        await pg.touchscreen.tap(86,274); await W(400); print(await E("JSON.stringify([__l,document.getElementById('modal').className,R.selHex,Guide.i,gesture])")); await b.close()
    srv.terminate()
asyncio.run(main())
