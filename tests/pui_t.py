from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
port=len(sys.argv)>1
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    ok=lambda c,m: print(('PASS ' if c else 'FAIL ')+m)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx=await b.new_context(viewport={'width':390,'height':844} if port else {'width':844,'height':390},device_scale_factor=2,has_touch=True,is_mobile=True); pg=await ctx.new_page(); await pg.add_init_script(SEED); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text else None)
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}")
        E=pg.evaluate; W=pg.wait_for_timeout; SH=lambda n: pg.screenshot(path=SHOTS+f'q_{"p" if port else "l"}{n}.png')
        await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''",timeout=60000); await pg.fill('#pq','turk'); await pg.tap('#picker .pk'); await pg.tap('#newgame'); await W(800); ok(await E("document.querySelectorAll('#mbox .opt').length")==1,'no guide offer once it was done'); await pg.tap('#mbox .opt'); await W(500)
        async def taphex(js):
            x,y=await E("(h=>{const [a,b]=w2s(hx(h),hy(h)); const lx=a/View.dpr, ly=b/View.dpr; return ROT.on?[innerWidth-ly,lx]:[lx,ly]})("+js+")"); await pg.touchscreen.tap(x,y); await W(350)
        # a stack near Georgia
        await E("window.GEO=cidx('GEO'); window.S=(()=>{const g=M.playable.find(h=>G.ctrl[h]===G.player&&[0,1,2,3,4,5].some(k=>{const j=M.nb[h*6+k];return j>=0&&G.ctrl[j]===GEO})); for(let i=0;i<3;i++) addUnit(G.player,'infantry',g); rebuildIndex(); return g})(); window.N=[...Array(6).keys()].map(k=>M.nb[S*6+k]).find(j=>j>=0&&G.ctrl[j]===GEO); centerOn(S,1.6*View.dpr); dirtyMap=true"); await W(400)
        await taphex("S"); ok(await E("R.sel.size")>=3,'stack selected'); await taphex("N"); await W(200); t=await E("document.getElementById('toasts').innerText"); ok('closed to our brigades' in t,'closed land: '+t.replace('\n',' | ')); await SH('1')
        await pg.tap('#toasts .toast.go'); await W(500); ok('Georgia' in await E("document.getElementById('mbox').innerText") and await E("!!document.querySelector('[data-a=pass]')"),'tapping the message opens the page with "Ask for passage"'); await E("document.querySelector('[data-a=pass]').scrollIntoView({block:'center'})"); await SH('2')
        await pg.tap('[data-a=pass]'); await W(400); await SH('3'); print('   ',await E("document.querySelector('#res .rc').innerText")); await pg.tap('#mbox .mx'); await W(400)
        await E("for(let i=0;i<14&&!Pass.ok(G.player,GEO);i++) tickDay()"); 
        for _ in range(8):
            if await E("UI.cardOpen"): await W(400); await pg.tap('#mbox .opt'); await W(300)
        ok(await E("Pass.ok(G.player,GEO)"),'the envoy comes back with a yes'); await E("R.sel.clear(); hideCard(); UI.close(); setSpeed(0); centerOn(S,1.6*View.dpr); dirtyMap=true"); await W(400)
        await taphex("S"); await taphex("N"); await W(300); await SH('4'); ok(await E("G.units.some(u=>u.c===G.player&&u.path&&u.path.length&&G.ctrl[u.path[u.path.length-1]]===GEO)"),'and the brigades may march in'); await E("for(let i=0;i<8;i++) tickDay()"); 
        for _ in range(8):
            if await E("UI.cardOpen"): await W(400); await pg.tap('#mbox .opt'); await W(300)
        await E("R.sel.clear(); hideCard(); setSpeed(0); R.selHex=(()=>{const u=G.units.find(u=>u.c===G.player&&G.ctrl[u.h]===GEO); return u?u.h:N})(); showHex(R.selHex); dirtyMap=true"); await W(400); await SH('5'); print('   ',(await E("document.getElementById('card').innerText")).replace('\n',' ')[:300])
        await E("hideCard(); UI.open('military')"); await W(300); await E("[...document.querySelectorAll('#pnav button')].find(b=>/Passage/.test(b.textContent)).click()"); await W(300); await SH('6'); print('   ',(await E("document.getElementById('pbody').innerText")).split('PASSAGE')[-1][:260].replace('\n',' | '))
        await E("UI.close(); UI.cdTab='Diplomacy'; countryDialog(GEO)"); await W(400); await SH('7')
        await E("UI.closeDialog(); UI.open('economy')"); await W(200)
        print('errors',errs[:5]); await b.close()
    srv.terminate()
asyncio.run(main())
