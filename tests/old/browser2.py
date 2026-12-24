import os
TESTS=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time, os
from playwright.async_api import async_playwright
OUT=SHOTS
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8765'], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':844,'height':390}, device_scale_factor=2)
        pg = await ctx.new_page(); logs=[]
        pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type in ('error','warning') and 'GPU stall' not in m.text else None)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:8765/index.html')
        await pg.wait_for_function("!document.getElementById('newgame').disabled", timeout=30000)
        await pg.click('#newgame'); await pg.wait_for_timeout(500); await pg.click('.opt'); await pg.wait_for_timeout(300)
        # declare war on Greece through the diplomacy panel
        await pg.click('[data-tab=diplomacy]'); await pg.wait_for_timeout(300)
        gr = await pg.evaluate("cidx('GRC')")
        await pg.click(f'[data-act=war][data-c="{gr}"]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path=OUT+'20_declare.png')
        await pg.click('#yes'); await pg.wait_for_timeout(200)
        await pg.click('#pclose')
        # go to Edirne, select the stack there by tapping, make an army
        await pg.evaluate("(()=>{const p=M.places.find(x=>x.n==='Edirne'); centerOn(p.i, 2.4*View.dpr);})()")
        await pg.wait_for_timeout(300)
        # tap the hex holding most Turkish units in view
        h = await pg.evaluate("(()=>{rebuildIndex(); let best=-1,n=0; for (const [h,us] of unitIndex){const m=us.filter(u=>u.c===G.player).length; const [x,y]=w2s(hx(h),hy(h)); if(m>n && x>0&&y>0&&x<View.w&&y<View.h){n=m;best=h;}} const [x,y]=w2s(hx(best),hy(best)); return [x/View.dpr,y/View.dpr,best];})()")
        await pg.mouse.click(h[0], h[1]); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+'21_selected.png')
        await pg.click('#card [data-c=army]'); await pg.wait_for_timeout(200)
        # add all Turkish units in Thrace (west of Bosporus) to the army too
        await pg.evaluate("(()=>{for(const u of G.units) if(u.c===G.player && hx(u.h)< hx(M.places.find(p=>p.n==='Istanbul').i)+40 && hy(u.h)<hy(M.places.find(p=>p.n==='Istanbul').i)+60) u.army=1;})()")
        # open military, press Offensive, drag an arrow to Thessaloniki
        await pg.click('[data-tab=military]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+'22_military.png')
        await pg.click('[data-act=armyOff][data-id="1"]'); await pg.wait_for_timeout(200)
        await pg.evaluate("(()=>{const p=M.places.find(x=>x.n==='Edirne'); centerOn(p.i, 0.7*View.dpr);})()"); await pg.wait_for_timeout(200)
        pts = await pg.evaluate("(()=>{const a=M.places.find(x=>x.n==='Edirne'), t=M.places.find(x=>x.n==='Thessaloniki'); const A=w2s(hx(a.i),hy(a.i)), T=w2s(hx(t.i),hy(t.i)); return [A[0]/View.dpr,A[1]/View.dpr,T[0]/View.dpr,T[1]/View.dpr];})()")
        await pg.mouse.move(pts[0], pts[1]); await pg.mouse.down(); 
        for i in range(1,11): await pg.mouse.move(pts[0]+(pts[2]-pts[0])*i/10, pts[1]+(pts[3]-pts[1])*i/10)
        await pg.screenshot(path=OUT+'23_arrow.png')
        await pg.mouse.up(); await pg.wait_for_timeout(200)
        mode = await pg.evaluate("G.armies[0] && G.armies[0].mode")
        print('army mode', mode)
        # run simulation quickly by ticking directly (swiftshader is slow to render)
        await pg.evaluate("for(let i=0;i<25;i++) tickDay(); dirtyMap=true; R.ovDirty=true;")
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=OUT+'24_war.png')
        # tap a battle to see its card
        bt = await pg.evaluate("(()=>{for(const [t,b] of battles){ if(b.ac===G.player||b.dc===G.player){ centerOn(t, 2.2*View.dpr); const [x,y]=w2s(hx(t),hy(t)); return [x/View.dpr,y/View.dpr];}} return null;})()")
        if bt:
            await pg.wait_for_timeout(300)
            await pg.evaluate("R.sel.clear()")
            await pg.mouse.click(bt[0], bt[1]); await pg.wait_for_timeout(300)
            await pg.screenshot(path=OUT+'25_battle.png')
        await pg.evaluate("View.mode=2; dirtyMap=true; zoomAt(View.w/2,View.h/2,0.3)"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+'26_supply.png')
        # save & reload: continue should appear
        await pg.evaluate("Save.save()"); await pg.wait_for_timeout(800)
        await pg.reload(); await pg.wait_for_function("document.getElementById('cont').style.display!=='none'", timeout=30000)
        await pg.screenshot(path=OUT+'27_continue.png')
        await pg.click('#cont'); await pg.wait_for_timeout(1200)
        info = await pg.evaluate("({day:G.day, armies:G.armies.length, wars:G.wars.map(w=>cname(w.a)+'-'+cname(w.b))})")
        print(info)
        await pg.screenshot(path=OUT+'28_loaded.png')
        await b.close()
    srv.terminate(); print('\n'.join(logs[:30]))
asyncio.run(main())
