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
        # war with Armenia: occupy a band of Armenian hexes (some districts fully, some partly) and let Armenia take a few Turkish hexes
        await pg.evaluate("""(()=>{UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}}; document.getElementById('modal').classList.remove('show');
          const P=G.player, ar=cidx('ARM'); Pol.declare(P, ar); tickDay();
          const arm=M.playable.filter(h=>G.owner[h]===ar).sort((x,y)=>hx(x)-hx(y));
          for (const h of arm.slice(0, Math.round(arm.length*0.3))) G.ctrl[h]=P;
          const tur=M.playable.filter(h=>G.owner[h]===P && [0,1,2,3,4,5].some(k=>{const j=M.nb[h*6+k]; return j>=0&&G.owner[j]===ar})).slice(0,4);
          for (const h of tur) G.ctrl[h]=ar;
          hexListsDirty(); dirtyMap=true; return 1})()""")
        await pg.evaluate("peaceTermsDialog(cidx('ARM'))"); await pg.wait_for_timeout(400)
        await pg.screenshot(path=SHOTS+'pv_dlg.png')
        await pg.evaluate("document.getElementById('mbox').scrollTop=170"); await pg.wait_for_timeout(200)
        await pg.screenshot(path=SHOTS+'pv_dlg2.png')
        await pg.evaluate("document.querySelector('#mbox [data-m=\"districts\"]').click()"); await pg.wait_for_timeout(500)
        await pg.screenshot(path=SHOTS+'pv_map.png')
        print('bar', await pg.evaluate("document.getElementById('pvbar').innerText.replace(/\\n/g,' | ')"))
        await pg.evaluate("document.getElementById('pvback').click()"); await pg.wait_for_timeout(300)
        print('dialog back', await pg.evaluate("document.getElementById('modal').classList.contains('show')"), 'preview off', await pg.evaluate("R.preview===null"))
        # check the districts peace result matches the preview
        res = await pg.evaluate("""(()=>{const P=G.player, ar=cidx('ARM'); const m=peaceMap(P, ar, 'districts'); const exp=[...m].filter(([h,o])=>o===P&&G.owner[h]!==P).length; const before=M.playable.filter(h=>G.owner[h]===P).length; makePeace(P, ar, 'districts'); const after=M.playable.filter(h=>G.owner[h]===P).length; const occ=M.playable.filter(h=>G.owner[h]!==G.ctrl[h]&&(G.owner[h]===ar||G.owner[h]===P)).length; return JSON.stringify({expectedGain:exp, gained:after-before, stillOccupied:occ})})()""")
        print(res)
        print(errs[:5])
        await b.close()
    srv.terminate()
asyncio.run(main())
