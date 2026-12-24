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
        await pg.evaluate("UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}}; document.getElementById('modal').classList.remove('show'); for(let i=0;i<5;i++) tickDay(); Pol.declare(cidx('AZE'), cidx('ARM')); Pol.declare(G.player, cidx('ARM'));")
        await pg.evaluate("(()=>{const ar=cidx('ARM'); const mine=G.units.filter(u=>u.c===G.player&&!u.sail).sort((a,b)=>hexDist(a.h,M.countries[ar].cap)-hexDist(b.h,M.countries[ar].cap)).slice(0,14); G.armies.push({id:9,name:'Caucasus Army',mode:'offensive',enemy:ar,target:M.countries[ar].cap,last:-99}); for(const u of mine) u.army=9; for(let i=0;i<22;i++) tickDay(); return 1})()")
        h = await pg.evaluate("(()=>{const k=[...battles.entries()].filter(([h,b])=>b.ac===G.player||b.dc===G.player).map(e=>e[0]); return k.length?k[0]:G.units.find(u=>u.c===G.player&&u.army===9).h})()")
        print('battle hex', h)
        await pg.evaluate(f"centerOn({h}, 3.2*View.dpr); dirtyMap=true; R.ovDirty=true"); await pg.wait_for_timeout(500)
        await pg.screenshot(path=SHOTS+'st_map.png')
        await pg.evaluate(f"tap({h})"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SHOTS+'st_card0.png')
        await pg.evaluate("(()=>{R.sel=new Set(G.units.filter(u=>u.army===9).map(u=>u.id)); showSel(); return 1})()"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SHOTS+'st_card.png')
        await pg.evaluate("document.querySelector('#tabs button[data-tab=\"military\"]').click()"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SHOTS+'st_mil.png')
        print('states', await pg.evaluate("(()=>{const c={}; for(const u of G.units){const k=unitState(u); c[k]=(c[k]||0)+1;} return JSON.stringify(c)})()"))
        print(errs[:5])
        await b.close()
    srv.terminate()
asyncio.run(main())
