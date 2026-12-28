# upright phone: the game turns itself; check chips, tabs and links by touch
from screen import PORT, SEED, READY, CONT, lead  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server',PORT], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    ok=lambda c,m: print(('PASS ' if c else 'FAIL ')+m)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx=await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, has_touch=True, is_mobile=True); pg=await ctx.new_page(); await pg.add_init_script(SEED); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        cdp=await ctx.new_cdp_session(pg); E=pg.evaluate; W=pg.wait_for_timeout; SH=SHOTS
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function(READY, timeout=60000)
        await pg.screenshot(path=SH+'p0.png'); await lead(pg,'Germany'); await W(700); await pg.tap('#mbox .opt'); await W(400); ok(await E("ROT.on"),'the game turns itself')
        async def swipe(x0,y0,x1,y1,n=8):
            await cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x0,'y':y0}]})
            for i in range(1,n+1): await cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x0+(x1-x0)*i/n,'y':y0+(y1-y0)*i/n}]}); await W(16)
            await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); await W(500)
        for t in ['politics','society','diplomacy','military','economy','events','menu']:
            r=await E(f"(()=>{{try{{UI.open('{t}')}}catch(e){{return 'ERR '+e.message}} const n=document.getElementById('pnav'); return n? [n.children.length,n.scrollWidth,n.clientWidth]:null}})()"); await W(250); print(t,'chips',r); await pg.screenshot(path=SH+f'p_{t}.png')
        await E("UI.open('military')"); await W(300)
        box=await E("(()=>{const r=document.getElementById('pnav').getBoundingClientRect(); return [r.x+r.width/2,r.y,r.height]})()"); s0=await E("document.getElementById('pnav').scrollLeft")
        await swipe(box[0],box[1]+box[2]*0.8,box[0],box[1]+box[2]*0.2); s1=await E("document.getElementById('pnav').scrollLeft"); sw=await E("[document.getElementById('pnav').scrollWidth,document.getElementById('pnav').clientWidth]"); ok(s1>s0 or sw[0]<=sw[1]+1,f'section chips scroll sideways {s0}→{s1} {sw}')
        last=await E("(()=>{const c=[...document.querySelectorAll('#pnav button')].pop(); const r=c.getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2,c.textContent]})()"); st0=await E("document.getElementById('pbody').scrollTop"); await pg.touchscreen.tap(last[0],last[1]); await W(700); ok(await E("document.querySelector('#pnav .on').textContent")==last[2] and await E("[...document.querySelectorAll('#pbody h3')].some(h=>h.offsetHeight&&/^Where your/.test(h.textContent))"),f'page "{last[2]}" opens')
        # country page tabs
        await E("UI.open('diplomacy')"); await E("ACT.country?ACT.country({c:cidx('GRC')}):UI.openCountry(cidx('GRC'))"); await W(400); await pg.screenshot(path=SH+'p_country.png')
        tabs=await E("[...document.querySelectorAll('.ctabs button')].map(b=>{const r=b.getBoundingClientRect(); return [b.textContent,r.x+r.width/2,r.y+r.height/2,r.width,r.height]})"); print([t[0] for t in tabs])
        for t in tabs[1:3]:
            await pg.touchscreen.tap(t[1],t[2]); await W(300); ok(t[0] in await E("[...document.querySelectorAll('.ctabs .on')].map(b=>b.textContent).join()"),f'tab {t[0]} opens')
        # pinch and drag the map after sleeping
        await E("UI.closeDialog(); UI.close()"); await W(1500); z0=await E("View.s||View.scale||View.z"); x0=await E("[View.x,View.y]"); await swipe(200,500,200,350); ok(await E("[View.x,View.y].join()")!=','.join(map(str,x0)),'map drags after a sleep'); await pg.screenshot(path=SH+'p_map.png')
        # select a hex with own brigades
        await E("(()=>{const u=G.units.find(u=>u.c===G.player); centerOn(u.h, 1*View.dpr)})()"); await W(300); await pg.screenshot(path=SH+'p_sel.png')
        print('errors',errs[:5]); await b.close()
    srv.terminate()
asyncio.run(main())
