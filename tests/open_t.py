from screen import PORT, SEED
# does the game open in the browser without an error, start, play a month, open every panel, save and load?
import os, asyncio, subprocess, time
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
bad=0
def ok(c,m):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+m)
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            pg=await (await b.new_context(viewport={'width':844,'height':390},device_scale_factor=2)).new_page(); await pg.add_init_script(SEED); errs=[]; E=pg.evaluate
            pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append('console '+m.text) if m.type=='error' and 'ERR_' not in m.text else None)
            await pg.add_init_script("for(const k of ['eu2026.guide','eu2026-test.guide'])try{localStorage.setItem(k,'done')}catch(e){}")
            await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''",timeout=60000); ok(True,'the game opens')
            await pg.fill('#pq','turkiye'); await pg.click('#picker .pk'); await pg.click('#newgame'); await pg.wait_for_timeout(600); ok(await E("G.day===0 && cname(G.player)==='Türkiye'"),'a new game starts')
            await E("UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){console.error('card '+ev.title+' '+e.message)}}; UI.autoPause=function(){}; UI.cards.length=0; UI.cardOpen=false; document.getElementById('modal').classList.remove('show'); setSpeed(0); for(let i=0;i<45;i++) tickDay(); UI.render(); draw&&draw()"); await pg.wait_for_timeout(300)
            for t in ('military','diplomacy','economy','society','events','menu'):
                await E(f"UI.open('{t}')"); await pg.wait_for_timeout(120); ok(await E("document.getElementById('pbody').innerText.length")>60,f'panel {t}')
            for i in range(8): await E(f"View.mode={i}; dirtyMap=true; R.ovDirty=true; draw()")
            ok(True,'all 8 map modes are drawn'); a=await E("(async()=>{await Save.save(); const r=Save.readLocal(); const d=G.day, g=G.ec[G.player].gdp; G=deserialize(await unpackString(r.data)); afterLoad(); enterGame(); return [G.day===d, Math.abs(G.ec[G.player].gdp-g)<1e-6]})()"); ok(all(a),'saved on the phone and opened again')
            await pg.wait_for_timeout(300); ok(not errs,'no errors on the screen '+' | '.join(errs[:3])); await b.close()
    finally: srv.terminate()
asyncio.run(main()); raise SystemExit(1 if bad else 0)
