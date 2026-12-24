import os
TESTS=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
OUT=SHOTS
W,H,SCHEME=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
async def main():
    srv = subprocess.Popen(['python3','-m','http.server','8766'], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width':W,'height':H}, device_scale_factor=2, color_scheme=SCHEME, has_touch=False)
        pg = await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type=='error' else None)
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
        tag=f'{W}x{H}_{SCHEME}'
        await pg.screenshot(path=OUT+f'50_start_{tag}.png')
        await pg.evaluate("document.querySelector('#picker .pk').click()")  # Germany is first (largest GDP)
        await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+f'50b_picked_{tag}.png')
        await pg.click('#newgame'); await pg.wait_for_timeout(500)
        await pg.screenshot(path=OUT+f'51_intro_{tag}.png')
        await pg.click('.opt'); await pg.wait_for_timeout(300)
        await pg.evaluate("for(let i=0;i<3;i++) tickDay(); dirtyMap=true; updateTop();"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+f'52_goals_{tag}.png')
        if await pg.evaluate("document.getElementById('modal').classList.contains('show')"): await pg.click('.opt'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+f'53_map_{tag}.png')
        await pg.evaluate("centerOn(M.countries[G.player].cap, 0.25*View.dpr); dirtyMap=true"); await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+f'53b_far_{tag}.png')
        await pg.evaluate("centerOn(cidx('UKR')>=0?M.countries[cidx('UKR')].cap:0, 1.6*View.dpr); View.x+=150; dirtyMap=true"); await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+f'53c_front_{tag}.png')
        await pg.evaluate("centerOn(M.countries[G.player].cap, 0.5*View.dpr); dirtyMap=true"); await pg.wait_for_timeout(200)
        pl = await pg.evaluate("cidx('POL')")
        await pg.evaluate(f"countryDialog({pl})"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+f'54_poland_{tag}.png')
        await pg.click('[data-a=insult]'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=OUT+f'55_insult_{tag}.png')
        await pg.click('[data-a=trade]'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=OUT+f'56_envoy_{tag}.png')
        await pg.evaluate("document.getElementById('mbox').scrollTop=99999"); await pg.wait_for_timeout(200)
        await pg.click('[data-a="spy+"]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+f'57_spy_{tag}.png')
        await pg.click('[data-a=close]'); await pg.wait_for_timeout(300)
        await pg.evaluate("for(let i=0;i<5;i++) tickDay(); dirtyMap=true; updateTop();"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+f'58_tray_{tag}.png')
        await pg.screenshot(path=OUT+f'58b_card_{tag}.png')
        while await pg.evaluate("document.getElementById('modal').classList.contains('show')"): await pg.click('#mbox .opt'); await pg.wait_for_timeout(350)
        await pg.click('[data-tab=events]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+f'59_journal_{tag}.png')
        await pg.click('#pclose'); await pg.wait_for_timeout(200)
        # run until an event card shows
        for i in range(60):
            await pg.evaluate("tickDay()")
            if await pg.evaluate("document.getElementById('modal').classList.contains('show')"): break
        await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+f'60_card_{tag}.png')
        info = await pg.evaluate("({day:G.day, ops:G.ops.length, goals:G.goals.length, cards:UI.cards.length})"); print(info)
        print('\n'.join(errs[:20])); await b.close()
    srv.terminate()
asyncio.run(main())
