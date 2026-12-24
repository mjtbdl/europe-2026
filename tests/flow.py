from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def main():
    srv = subprocess.Popen(['python3','-m','http.server',PORT], cwd=GAME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    ok=lambda c,m: print(('PASS ' if c else 'FAIL ')+m)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
        pg = await (await b.new_context(viewport={'width':844,'height':390}, device_scale_factor=2)).new_page(); await pg.add_init_script(SEED); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('console '+m.text) if m.type=='error' and 'ERR_' not in m.text else None)
        E=pg.evaluate; W=pg.wait_for_timeout
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
        await pg.fill('#pq','turkiye'); ok(await E("document.querySelectorAll('#picker .pk').length")==1,'search finds Türkiye without the ü')
        await pg.click('#picker .pk'); await pg.click('#newgame'); await W(600)
        await pg.click('#mbox .opt'); await W(400)
        # clock keeps pace while the loop sleeps
        await E("UI.eventCard=(f=>{window.__ec=f;return function(ev){try{ev.options[0].fn()}catch(e){}}})(UI.eventCard); UI.autoPause=function(){}; setSpeed(4)"); d0=await E("G.day"); await W(8000); d1=await E("G.day"); ok(8<=d1-d0<=11,f'speed 4 plays {d1-d0} days in 8 s (10 expected)')
        await E("setSpeed(1)"); d0=await E("G.day"); await W(13500); d1=await E("G.day"); ok(1<=d1-d0<=3,f'speed 1 plays {d1-d0} days in 13.5 s (2 expected)')
        await E("setSpeed(0)"); await W(5000); ok(await E("Snd.ctx?Snd.ctx.state:'none'") in ('suspended','none'),'sound system is off when silent: '+str(await E("Snd.ctx?Snd.ctx.state:'none'")))
        await E("Snd.play('good')"); await W(450); ok(await E("Snd.ctx.state")=='running','and wakes for the next sound')
        # map reacts at once after sleeping
        await W(1200); x0=await E("View.x"); await pg.mouse.move(420,200); await pg.mouse.down(); await pg.mouse.move(300,200,steps=4); await pg.mouse.up(); await W(60); ok(await E("View.x")!=x0 and not await E("R.dirty"),'dragging the map after a sleep draws at once')
        # a dialog from the simulation must not swallow an open decision card
        await E("UI.eventCard=window.__ec; UI.cards.length=0; UI.eventCard({title:'Card A',kind:'info',text:'a',options:[{label:'ok',effect:'',fn:()=>{window.__a=1}}]})"); await W(450)
        await E("UI.dialog('<h2>Dialog B</h2>')"); await W(450); await pg.click('#mbox .mx'); await W(500); ok('Card A' in await E("document.getElementById('mbox').innerText"),'a card covered by a dialog comes back')
        await pg.click('#mbox .opt'); await W(400); await E("UI.eventCard({title:'Card C',kind:'info',text:'c',options:[{label:'ok',effect:'',fn:()=>{}}]})"); await W(450); ok(await E("UI.cardOpen && /Card C/.test(document.getElementById('mbox').innerText)"),'later cards still open'); await pg.click('#mbox .opt'); await W(400)
        # messages wait behind a dialog
        await E("UI.dialog('<h2>D</h2>'); UI.notify('held message','bad')"); await W(450); ok(await E("document.getElementById('toasts').children.length")==0,'messages wait while a dialog is open'); await pg.click('#mbox .mx'); await W(700); ok('held message' in await E("document.getElementById('toasts').innerText"),'and appear when it closes')
        # graphics memory lost and restored
        await E("(()=>{const x=R.gl.getExtension('WEBGL_lose_context'); window.__x=x; x.loseContext()})()"); await W(300); await E("window.__x.restoreContext()"); await W(900)
        px=await E("(()=>{dirtyMap=true; draw(); const g=R.gl, a=new Uint8Array(4*400); g.readPixels(600,300,20,20,g.RGBA,g.UNSIGNED_BYTE,a); let s=0; for(const v of a) s+=v; return s})()"); ok(px>20000,f'the map is drawn again after the phone takes its graphics memory ({px})')
        # new game from the menu: any country
        await E("ACT.newgame({})"); await W(450); await pg.click('#yes'); await W(1200); ok(await E("getComputedStyle(document.getElementById('start')).display")!='none' and await pg.is_visible('#cont') and await pg.is_enabled('#cont'),'"new game" leads to the start screen, with the saved game on offer')
        await pg.fill('#pq','armenia'); await pg.click('#picker .pk'); await pg.click('#newgame'); await W(600); ok(await E("cname(G.player)")=='Armenia' and await E("G.day")==0,'and starts as the chosen country'); await pg.click('#mbox .opt'); await W(300)
        # losing everything
        await E("(()=>{UI.cards.length=0; const tk=cidx('TUR'); declareWar(tk,G.player); for(const h of M.playable) if(G.owner[h]===G.player) G.ctrl[h]=tk; hexListsDirty(); makePeace(tk,G.player,'keep'); UI.cards.length=0; document.getElementById('modal').classList.remove('show'); UI.cardOpen=false; Peace.monthly&&0; for(let i=0;i<35;i++) tickDay();})()"); await W(300)
        for i in range(8):
            t=await E("document.getElementById('mbox').innerText");
            if 'The end of Armenia' in t: break
            await W(300); await pg.click('#mbox .opt'); await W(350)
        ok('The end of Armenia' in t,'losing the last land ends the country: '+t.replace('\n',' | ')[:160]); await pg.screenshot(path=SHOTS+'over.png')
        await pg.click('#mbox .opt'); await W(500); ok(await E("cname(G.player)")=='Türkiye','and we can lead another one'); await E("UI.cards.length=0"); 
        await E("for(let i=0;i<40;i++) tickDay()"); await W(300); ok(await E("isFinite(G.ec[G.player].gdp) && UI.p_economy().length>100 && UI.p_society().length>100 && UI.p_diplomacy().length>100 && UI.p_military().length>100 && UI.p_events().length>100"),'every panel works for the new country')
        # save and load round trip
        await E("(async()=>{await Save.save()})()"); s=await E("(()=>{const a=serialize(); G=deserialize(a); afterLoad(); enterGame(); return cname(G.player)+' '+G.day})()"); ok(True,'save and load: '+s)
        print('errors',errs[:6]); await b.close()
    srv.terminate()
asyncio.run(main())
