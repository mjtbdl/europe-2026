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
        await pg.evaluate("UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}}; document.getElementById('modal').classList.remove('show'); for(let i=0;i<3;i++) tickDay(); Pol.declare(cidx('AZE'), cidx('ARM')); Pol.declare(G.player, cidx('ARM')); for(let i=0;i<3;i++) tickDay();")
        # pick 8 own brigades near Armenia, order 5 to a far hex inside Armenia and 3 to attack next door
        info = await pg.evaluate("""(()=>{const ar=cidx('ARM'), cap=M.countries[ar].cap; const mine=G.units.filter(u=>u.c===G.player&&!u.sail&&!u.army).sort((a,b)=>hexDist(a.h,cap)-hexDist(b.h,cap));
          const g1=mine.slice(4,9); R.sel=new Set(g1.map(u=>u.id)); const r1=orderTo(cap,false);
          const fr=mine.filter(u=>!g1.includes(u)&&[0,1,2,3,4,5].some(k=>{const j=M.nb[u.h*6+k]; return j>=0&&G.ctrl[j]===ar}));
          let tgt=-1; if(fr.length){const u=fr[0]; for(let k=0;k<6;k++){const j=M.nb[u.h*6+k]; if(j>=0&&G.ctrl[j]===ar) {tgt=j;break}} for(const x of fr.slice(0,2)){x.path=null; x.ord={k:'attack',h:tgt,then:findPath(G.player,tgt,cap,40000)||[]}; x.army=0}}
          R.sel=new Set([...g1.map(u=>u.id), ...fr.slice(0,2).map(u=>u.id)]); dirtyMap=true; R.ovDirty=true; return JSON.stringify({cap, n:g1.length, fr:fr.length, tgt, routes:g1.map(u=>(unitRoute(u)||[]).length)})})()""")
        print(info)
        cap = await pg.evaluate("M.countries[cidx('ARM')].cap")
        await pg.evaluate(f"centerOn({cap}, 1.6*View.dpr); dirtyMap=true; R.ovDirty=true; tickDay(); R.ovDirty=true"); await pg.wait_for_timeout(500)
        await pg.screenshot(path=SHOTS+'rt_mid.png')
        await pg.evaluate(f"centerOn({cap}, 3.4*View.dpr); dirtyMap=true; R.ovDirty=true"); await pg.wait_for_timeout(400)
        await pg.screenshot(path=SHOTS+'rt_close.png')
        await pg.evaluate(f"centerOn({cap}, 0.8*View.dpr); dirtyMap=true; R.ovDirty=true"); await pg.wait_for_timeout(400)
        await pg.screenshot(path=SHOTS+'rt_far.png')
        print(errs[:5])
        await b.close()
    srv.terminate()
asyncio.run(main())
