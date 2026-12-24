from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def closeAll(pg):
    for i in range(15):
        if not await pg.evaluate("document.getElementById('modal').classList.contains('show')"): break
        await pg.evaluate("(document.querySelector('#mbox .evart') ? document.querySelector('#mbox .opt') : (document.querySelector('#mbox .mx')||document.querySelector('#mbox .opt'))).click()"); await pg.wait_for_timeout(200)
async def main():
    srv = subprocess.Popen(['python3','-m','http.server',PORT], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await (await b.new_context(viewport={'width':750,'height':312}, device_scale_factor=2)).new_page(); await pg.add_init_script(SEED); errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
        await pg.evaluate("[...document.querySelectorAll('#picker .pk')].find(x=>/Türkiye/.test(x.textContent)).click()"); await pg.click('#newgame'); await pg.wait_for_timeout(500)
        await closeAll(pg)
        for i in range(8):
            await pg.evaluate("for(let i=0;i<20;i++) tickDay()"); await pg.wait_for_timeout(100)
            await closeAll(pg)
        print('day', await pg.evaluate("G.day"), 'aim', await pg.evaluate("JSON.stringify(G.aim)"))
        for tab in ["military","diplomacy","economy","society","events"]:
            await pg.evaluate(f"document.querySelector('#tabs button[data-tab=\"{tab}\"]').click()"); await pg.wait_for_timeout(250)
            await pg.screenshot(path=SHOTS+f't_{tab}.png')
            await pg.evaluate("document.getElementById('pbody').scrollTop=400"); await pg.wait_for_timeout(100)
            await pg.screenshot(path=SHOTS+f't_{tab}_2.png')
        await pg.evaluate("UI.close()")
        await pg.evaluate("countryDialog(cidx('GRC'))"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.getElementById('mbox').scrollTop=900"); await pg.wait_for_timeout(100)
        await pg.screenshot(path=SHOTS+'t_grc.png')
        await pg.evaluate("document.querySelector('#mbox [data-a=backp]')?.click()"); await pg.wait_for_timeout(200)
        print('backp flash', await pg.evaluate("document.querySelector('#mbox .flash')?.textContent"))
        await closeAll(pg)
        # politics actions
        await pg.evaluate("document.querySelector('#tabs button[data-tab=\"society\"]').click()"); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('[data-act=famact]')?.click()"); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('[data-act=constit]')?.click()"); await pg.wait_for_timeout(200)
        await pg.screenshot(path=SHOTS+'t_constit.png')
        await pg.evaluate("UI.close()")
        # war + army + draw front
        await pg.evaluate("Pol.declare(G.player, cidx('ARM')); for(let i=0;i<3;i++) tickDay()"); await closeAll(pg)
        await pg.evaluate("R.sel=new Set(G.units.filter(u=>u.c===G.player).slice(0,6).map(u=>u.id)); ACT.armyNew({}); ACT.armyDraw({id:G.armies[0].id})"); await pg.wait_for_timeout(200)
        await pg.evaluate("""window.__fp=()=>{const A=cidx('ARM'); const hs=Array.from(M.playable).filter(h=>G.ctrl[h]===G.player && [0,1,2,3,4,5].some(q=>{const j=M.nb[h*6+q]; return j>=0&&G.ctrl[j]===A})); hs.sort((a,b)=>hy(a)-hy(b)); return hs;}""")
        await pg.evaluate("(()=>{const hs=__fp(); centerOn(hs[Math.floor(hs.length/2)], 1.0*View.dpr); dirtyMap=true})()"); await pg.wait_for_timeout(300)
        pts = await pg.evaluate("__fp().map(h=>{const p=w2s(hx(h),hy(h)); return {x:p[0]/View.dpr, y:p[1]/View.dpr}}).filter(p=>p.y>110&&p.y<280&&p.x>60&&p.x<600).sort((a,b)=>a.y-b.y).filter((_,i)=>i%2===0).slice(0,8)")
        pts = [[q['x'],q['y']] for q in pts]
        await pg.screenshot(path=SHOTS+"t_predraw.png"); print("pts", str(pts)[:120]); print("el", await pg.evaluate(f"(()=>{{const e=document.elementFromPoint({pts[0][0]},{pts[0][1]}); return e.tagName+' '+e.id+' '+e.className+' / '+(e.parentElement&&e.parentElement.tagName+'#'+e.parentElement.id)}})()"), "frontArmy", await pg.evaluate("UI.frontArmy"))
        await pg.evaluate("(()=>{window.__n=[]; const n0=UI.notify; UI.notify=(t,k,h)=>{window.__n.push(t); return n0.call(UI,t,k,h)}; return 1})()")
        await pg.mouse.move(pts[0][0], pts[0][1]); await pg.mouse.down()
        for x,y in pts[1:]: await pg.mouse.move(x, y, steps=4)
        await pg.mouse.up(); await pg.wait_for_timeout(300)
        print('notes', await pg.evaluate("window.__n"))
        print('army', await pg.evaluate("JSON.stringify({mode:G.armies[0].mode, zone:(G.armies[0].zone||[]).length, gen:G.armies[0].gen})"))
        await pg.screenshot(path=SHOTS+'t_front.png')
        await pg.evaluate("for(let i=0;i<30;i++) tickDay()"); await closeAll(pg)
        await pg.evaluate("document.querySelector('#tabs button[data-tab=\"military\"]').click()"); await pg.wait_for_timeout(200)
        await pg.screenshot(path=SHOTS+'t_mil2.png'); await pg.evaluate("UI.close()")
        bh = await pg.evaluate("[...battles.keys()][0] ?? -1")
        if bh >= 0:
            await pg.evaluate(f"centerOn({bh}, 1.2*View.dpr); tap({bh})"); await pg.wait_for_timeout(300); await pg.screenshot(path=SHOTS+'t_battle.png')
        await pg.evaluate("ACT.peace({c:cidx('ARM')})"); await pg.wait_for_timeout(200); await pg.screenshot(path=SHOTS+'t_peace.png'); await closeAll(pg)
        s = await pg.evaluate("(async()=>{const s=serialize(); const o=deserialize(s); return s.length})()")
        print('save', s)
        print('\n'.join(errs[:15]))
        await b.close()
    srv.terminate()
asyncio.run(main())
