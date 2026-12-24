from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def swipe(cdp, x0, y0, x1, y1, steps=12):
    await cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':x0,'y':y0}]})
    for i in range(1, steps+1):
        await cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':x0+(x1-x0)*i/steps,'y':y0+(y1-y0)*i/steps}]}); await asyncio.sleep(0.016)
    await cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
async def main():
    srv = subprocess.Popen(['python3','-m','http.server',PORT], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for vw,vh,tag in [(750,312,'land'),(390,844,'port')]:
            ctx = await b.new_context(viewport={'width':vw,'height':vh}, device_scale_factor=2, has_touch=True, is_mobile=True)
            pg = await ctx.new_page(); await pg.add_init_script(SEED); cdp = await ctx.new_cdp_session(pg); errs=[]
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
            await pg.evaluate("[...document.querySelectorAll('#picker .pk')].find(x=>/Türkiye/.test(x.textContent)).click()"); await pg.click('#newgame'); await pg.wait_for_timeout(500)
            await pg.evaluate("UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}}; document.getElementById('modal').classList.remove('show'); for(let i=0;i<40;i++) tickDay(); setSpeed(5)")
            await pg.evaluate("document.querySelector('#tabs button[data-tab=\"events\"]').click()"); await pg.wait_for_timeout(400)
            r = await pg.evaluate("(()=>{const r=document.getElementById('pbody').getBoundingClientRect(); const h=document.querySelector('#panel header').getBoundingClientRect(); return [r.left,r.top,r.right,r.bottom,h.left,h.top,h.right,h.bottom]})()")
            bx = (r[0]+r[2])/2; by0 = r[1]+40; by1 = r[3]-20
            if tag == 'land':
                await swipe(cdp, bx, by1, bx, by0)   # finger up: content scrolls down
                s1 = await pg.evaluate("document.getElementById('pbody').scrollTop")
                await pg.wait_for_timeout(1300)
                await swipe(cdp, (r[4]+r[6])/2-60, (r[5]+r[7])/2, (r[4]+r[6])/2-60, (r[5]+r[7])/2 + 120)
                s2 = await pg.evaluate("document.getElementById('pbody').scrollTop")
            else:
                # rotated: the panel's 'up' is the screen's right; swipe along the screen x axis
                await swipe(cdp, r[0]+25, (r[1]+r[3])/2, r[2]-25, (r[1]+r[3])/2)
                await pg.wait_for_timeout(600)
                s1 = await pg.evaluate("document.getElementById('pbody').scrollTop")
                await pg.wait_for_timeout(1300)
                # a tap on a tab button still works, and a tap on a row in the panel still acts
                await pg.evaluate("document.getElementById('pbody').scrollTop=0")
                ok = await pg.evaluate("(()=>{const b=document.querySelector('#pbody [data-act=aim]'); const r=b.getBoundingClientRect(); return [r.left+r.width/2, r.top+r.height/2]})()")
                await cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':ok[0],'y':ok[1]}]}); await cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]}); await pg.wait_for_timeout(400)
                await pg.evaluate("window.__aim=0; const o=ACT.aim; ACT.aim=function(){window.__aim=1;}")
                await cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':ok[0],'y':ok[1]}]}); await cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]}); await pg.wait_for_timeout(400)
                s2 = 'tap works' if await pg.evaluate("window.__aim") else 'tap failed'
            print(tag, 'after body swipe', s1, 'after header swipe', s2, errs[:3])
            await ctx.close()
        await b.close()
    srv.terminate()
asyncio.run(main())
