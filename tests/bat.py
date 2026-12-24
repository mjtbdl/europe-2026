# battery proxy: main-thread time, wake-ups, GPU draws, texture uploads over fixed windows
from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
import asyncio, subprocess, time, sys, json
from playwright.async_api import async_playwright
DIR = sys.argv[1] if len(sys.argv)>1 else GAME; PORT=sys.argv[2] if len(sys.argv)>2 else PORT
SEC=6
async def main():
    srv = subprocess.Popen(['python3','-m','http.server',PORT], cwd=DIR, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width':844,'height':390}, device_scale_factor=2)
        pg = await ctx.new_page(); await pg.add_init_script(SEED); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("""window.__c={raf:0,to:0,draw:0,up:0};const r=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>r(t=>{__c.raf++;f(t)});
          const st=window.setTimeout.bind(window);window.setTimeout=(f,ms,...a)=>st(()=>{__c.to++;typeof f==='function'?f(...a):0},ms);
          const P=WebGL2RenderingContext.prototype;const d=P.drawArrays;P.drawArrays=function(...a){__c.draw++;return d.apply(this,a)};const t=P.texImage2D;P.texImage2D=function(...a){__c.up++;return t.apply(this,a)};const t2=P.texSubImage2D;P.texSubImage2D=function(...a){__c.up++;return t2.apply(this,a)};""")
        cdp = await ctx.new_cdp_session(pg); await cdp.send('Performance.enable')
        async def met():
            m={x['name']:x['value'] for x in (await cdp.send('Performance.getMetrics'))['metrics']}; c=await pg.evaluate("({...__c,ov:window.__ov||0,ticks:G?G.day:0})"); return m,c
        async def window(name, act=None):
            m0,c0=await met(); t0=time.time()
            if act: await act()
            left=SEC-(time.time()-t0)
            if left>0: await pg.wait_for_timeout(int(left*1000))
            el=time.time()-t0; m1,c1=await met()
            print(f"{name:26s} main {1000*(m1['TaskDuration']-m0['TaskDuration'])/el:7.1f} ms/s  script {1000*(m1['ScriptDuration']-m0['ScriptDuration'])/el:7.1f} ms/s  raf {(c1['raf']-c0['raf'])/el:5.1f}/s timers {(c1['to']-c0['to'])/el:5.1f}/s  draws {(c1['draw']-c0['draw'])/el:5.1f}/s uploads {(c1['up']-c0['up'])/el:5.1f}/s overlay {(c1['ov']-c0['ov'])/el:5.1f}/s days {c1['ticks']-c0['ticks']}")
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''", timeout=60000)
        await pg.evaluate("[...document.querySelectorAll('#picker .pk')].find(x=>/Türkiye/.test(x.textContent)).click()"); await pg.click('#newgame'); await pg.wait_for_timeout(500)
        await pg.evaluate("""UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}}; document.getElementById('modal').classList.remove('show'); UI.cardOpen=false; UI.cards.length=0; UI.autoPause=function(){};
           const o=drawOverlay; drawOverlay=function(){window.__ov=(window.__ov||0)+1; return o()}; for(let i=0;i<10;i++)tickDay();""")
        await pg.wait_for_timeout(1500)
        await window('paused, idle')
        await pg.evaluate("setSpeed(2)"); await window('speed 2')
        await pg.evaluate("setSpeed(5)"); await window('speed 5')
        await pg.evaluate("UI.open('diplomacy')"); await window('speed 5, diplomacy open'); await pg.evaluate("UI.close()")
        await pg.evaluate("setSpeed(0)")
        async def pan():
            await pg.mouse.move(420,200); await pg.mouse.down()
            t=time.time(); i=0
            while time.time()-t<SEC-0.5:
                i+=1; await pg.mouse.move(420+ (i%60)*4-120, 200+((i//2)%40)*2-40)
            await pg.mouse.up()
        await pg.evaluate("centerOn(M.countries[cidx('UKR')].cap, 0.9*View.dpr)"); await window('pan, mid zoom', pan)
        await pg.evaluate("centerOn(M.countries[cidx('UKR')].cap, 3*View.dpr)"); await window('pan, close zoom', pan)
        # cost per call
        r=await pg.evaluate("""(()=>{const t=(f,n)=>{const a=performance.now();for(let i=0;i<n;i++)f();return +((performance.now()-a)/n).toFixed(2)};
          centerOn(M.countries[cidx('UKR')].cap, 0.9*View.dpr); const mid=t(()=>drawOverlay(),30); centerOn(M.countries[cidx('UKR')].cap, 3*View.dpr); const close=t(()=>drawOverlay(),30);
          centerOn(M.countries[cidx('UKR')].cap, 0.35*View.dpr); const far=t(()=>drawOverlay(),30);
          const up=t(()=>uploadData(),20); const lab=t(()=>liveLabels(),20); const tick=t(()=>tickDay(),20);
          const pan={}; for(const k of ['military','diplomacy','economy','society','events']) pan[k]=t(()=>UI['p_'+k](),5); const ser=t(()=>serialize(),3);
          return JSON.stringify({overlay:{far,mid,close},upload:up,liveLabels:lab,tick,panels:pan,serialize:ser,audio:Snd.ctx?Snd.ctx.state:null})})()""")
        print(r); print(errs[:3]); await b.close()
    srv.terminate()
asyncio.run(main())
