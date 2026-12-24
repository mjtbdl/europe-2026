from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
PORTRAIT = len(sys.argv) > 1
async def main():
    srv = subprocess.Popen(['python3','-m','http.server',PORT], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        vp = {'width':312,'height':750} if PORTRAIT else {'width':750,'height':312}
        pg = await (await b.new_context(viewport=vp, device_scale_factor=2, has_touch=True)).new_page(); await pg.add_init_script(SEED); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
        await pg.evaluate("[...document.querySelectorAll('#picker .pk')].find(x=>/Türkiye/.test(x.textContent)).click()"); await pg.click('#newgame'); await pg.wait_for_timeout(500)
        sfx = '_p' if PORTRAIT else ''
        await pg.evaluate("""(()=>{UI.cards.length=0; document.getElementById('modal').classList.remove('show'); UI.cardOpen=false;
          const P=G.player, ar=cidx('ARM'), az=cidx('AZE'); Pol.declare(az, ar); Pol.declare(P, ar); UI.cards.length=0; document.getElementById('modal').classList.remove('show'); UI.cardOpen=false;
          const yer=M.countries[ar].cap; const arm=M.playable.filter(h=>G.owner[h]===ar).sort((a,b)=>hx(a)-hx(b));
          for (const h of arm.slice(0, Math.round(arm.length*0.4))) G.ctrl[h]=P;
          for (const h of arm.slice(-Math.round(arm.length*0.2))) G.ctrl[h]=az;
          G.ctrl[yer]=ar; hexListsDirty(); flipHex(yer,P); G.cs[ar].exh=70; for (const w of G.wars) updateWar(w);
          UI.cards.length=0; document.getElementById('modal').classList.remove('show'); UI.cardOpen=false; dirtyMap=true; return 1})()""")
        await pg.evaluate("peaceTermsDialog(cidx('ARM'))"); await pg.wait_for_timeout(400)
        await pg.screenshot(path=SHOTS+f'pd_dlg{sfx}.png')
        await pg.evaluate("document.getElementById('own').click()"); await pg.wait_for_timeout(500)
        await pg.screenshot(path=SHOTS+f'pd_build{sfx}.png')
        # tap an unoccupied Armenian district on the map via tap(): pick the new seat's district
        await pg.evaluate("tap(M.countries[cidx('ARM')].cap)"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#dealb [data-g=\"rep\"][data-v=\"1\"]').click(); document.querySelector('#dealb [data-g=\"dmz\"][data-v=\"1\"]').click();"); await pg.wait_for_timeout(400)
        await pg.screenshot(path=SHOTS+f'pd_build2{sfx}.png')
        await pg.evaluate("document.getElementById('dealb').scrollTop=400"); await pg.wait_for_timeout(200)
        await pg.screenshot(path=SHOTS+f'pd_build3{sfx}.png')
        print('spec', await pg.evaluate("JSON.stringify(UI.deal.spec)"))
        await pg.evaluate("document.querySelector('#dealb [data-g=\"go\"]').click()"); await pg.wait_for_timeout(300)
        print('talks op', await pg.evaluate("JSON.stringify(Ops.find(o=>o.k==='peace'))"), 'deal closed', await pg.evaluate("UI.deal===null && !document.getElementById('deal').classList.contains('on')"))
        # offer card from Armenia
        await pg.evaluate("UI.cards.length=0; document.getElementById('modal').classList.remove('show'); UI.cardOpen=false; Peace.offer(cidx('ARM'),'demand')"); await pg.wait_for_timeout(500)
        await pg.screenshot(path=SHOTS+f'pd_offer{sfx}.png')
        await pg.evaluate("document.querySelectorAll('#mbox .opt')[1].click()"); await pg.wait_for_timeout(500)
        await pg.screenshot(path=SHOTS+f'pd_offermap{sfx}.png')
        await pg.evaluate("document.getElementById('pvgo').click()"); await pg.wait_for_timeout(300)
        print('after accept: at war', await pg.evaluate("atWar(G.player,cidx('ARM'))"), 'truce', await pg.evaluate("!!Peace.truce(G.player,cidx('ARM'))"))
        await pg.evaluate("UI.cards.length=0; document.getElementById('modal').classList.remove('show'); UI.cardOpen=false; UI.open('diplomacy')"); await pg.wait_for_timeout(400)
        await pg.screenshot(path=SHOTS+f'pd_dip{sfx}.png')
        await pg.evaluate("UI.close(); ACT.war({c: cidx('ARM')})"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SHOTS+f'pd_truce{sfx}.png')
        print(errs[:5])
        await b.close()
    srv.terminate()
asyncio.run(main())
