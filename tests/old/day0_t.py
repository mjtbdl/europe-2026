# every country page, every tab and every panel on the first day, before the clock ever ran
import os
TESTS=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8823'],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for me in ('turk','iceland'):
            pg=await (await b.new_context(viewport={'width':844,'height':390})).new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
            await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:8823/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''",timeout=60000); await pg.fill('#pq',me); await pg.click('#picker .pk'); await pg.click('#newgame'); await pg.wait_for_timeout(500); await pg.click('#mbox .opt:nth-of-type(2)'); await pg.wait_for_timeout(300)
            r=await pg.evaluate("""(()=>{const bad=[]; let n=0; for(let c=0;c<NC();c++){ if(c===G.player||!G.ec[c]) continue; for(const t of ['Diplomacy','Pressure','Claims','War','Politics','Spies']){ UI.cdTab=t; try{ countryDialog(c); n++; const x=document.getElementById('mbox').innerText; if(/undefined|NaN/.test(x)) bad.push(cname(c)+' '+t+': '+x.match(/.{0,30}(undefined|NaN).{0,20}/)[0]) }catch(e){ bad.push(cname(c)+' '+t+': '+e.message) } } } UI.closeDialog(); for(const t of ['military','diplomacy','economy','society','events','menu']){ UI.close(); try{ UI.open(t); const x=document.getElementById('pbody').innerText; if(/undefined|NaN/.test(x)) bad.push(t+': '+x.match(/.{0,30}(undefined|NaN).{0,20}/)[0]) }catch(e){ bad.push(t+': '+e.message) } } UI.close(); return [n,bad.slice(0,8),Guide.stack()]})()"""); print(me,r,errs[:3])
        await b.close()
    srv.terminate()
asyncio.run(main())
