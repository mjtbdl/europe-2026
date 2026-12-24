from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
import asyncio, subprocess, time, sys, os
from playwright.async_api import async_playwright
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True); PORT=sys.argv[2] if len(sys.argv)>2 else PORT
async def main():
    srv = subprocess.Popen(['python3','-m','http.server',PORT], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width':844,'height':390}, device_scale_factor=2, has_touch=True)
        pg = await ctx.new_page(); await pg.add_init_script(SEED); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append('console: '+m.text) if m.type=='error' and 'ERR_' not in m.text else None)
        # iPhone 13 Pro safe areas in landscape
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=':root{--sl:47px;--sr:47px;--sb:21px;--st:0px}';document.head.appendChild(s)})")
        async def shot(n): await pg.wait_for_timeout(250); await pg.screenshot(path=f'{OUT}/{n}.png')
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
        await shot('00_start')
        await pg.evaluate("[...document.querySelectorAll('#picker .pk')].find(x=>/Türkiye/.test(x.textContent)).click()"); await shot('01_picked')
        await pg.click('#newgame'); await pg.wait_for_timeout(500); await shot('02_firstcard')
        clear="document.getElementById('modal').classList.remove('show'); UI.cardOpen=false; UI.cards.length=0; UI.held.length=0; document.getElementById('toasts').innerHTML='';"
        await pg.evaluate("window.__ec=UI.eventCard; UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}};"+clear+"for(let i=0;i<70;i++)tickDay();"+clear+"updateTop(); dirtyMap=true")
        await shot('03_map')
        await pg.evaluate("Pol.declare(cidx('AZE'),cidx('ARM')); Pol.declare(G.player,cidx('ARM')); Boost.add(G.player,'train',300); for(const t of ['armour','infantry','mech','artillery']) ACT.train({t}); for(let i=0;i<6;i++)tickDay();"+clear+"updateTop(); dirtyMap=true; centerOn(M.countries[cidx('ARM')].cap,2*View.dpr)"); await shot('04_war')
        for i,t in enumerate(['military','diplomacy','economy','society','events','menu']):
            await pg.evaluate(f"{clear} UI.close(); UI.open('{t}')"); await shot(f'1{i}_{t}')
            await pg.evaluate("document.getElementById('pbody').scrollTop=330"); await shot(f'1{i}_{t}_b')
        await pg.evaluate("UI.close(); countryDialog(cidx('GRC'))"); await shot('20_country')
        await pg.evaluate("document.getElementById('mbox').scrollTop=600"); await shot('20_country_b')
        await pg.evaluate("UI.closeDialog(); tap(M.countries[G.player].cap)"); await shot('21_sel')
        await pg.evaluate("R.sel.clear(); hideCard(); R.selHex=M.countries[G.player].cap; showHex(R.selHex)"); await shot('22_hex')
        await pg.evaluate("localDialog(M.countries[G.player].cap)"); await shot('23_local')
        await pg.evaluate("UI.closeDialog(); hideCard(); aimCard; UI.eventCard=window.__ec; UI.cardOpen=false; aimCard()"); await shot('24_aim')
        await pg.evaluate("UI.notify('A test message that arrives while a dialog is open','bad')"); await pg.evaluate(clear+"UI.cardOpen=false; ACT.war({c:cidx('GRC')}); UI.notify('A message that arrives while a dialog is open','bad'); UI.notify('Another message','good')"); await shot('25_toastdialog')
        await pg.evaluate(clear+"document.getElementById('mode').click()"); await shot('26_modes')
        await pg.evaluate("document.getElementById('modes').classList.remove('show'); setBoxSel(true)"); await shot('27_select')
        print(errs[:8]); await b.close()
    srv.terminate()
asyncio.run(main())
