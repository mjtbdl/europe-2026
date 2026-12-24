from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
port=len(sys.argv)>1 and sys.argv[1]=='portrait'
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    ok=lambda c,m: print(('PASS ' if c else 'FAIL ')+m)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx=await b.new_context(viewport={'width':390,'height':844} if port else {'width':844,'height':390},device_scale_factor=2,has_touch=True,is_mobile=True); pg=await ctx.new_page(); await pg.add_init_script(SEED); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text else None)
        E=pg.evaluate; W=pg.wait_for_timeout; T='p' if port else 'l'; SH=lambda n: pg.screenshot(path=SHOTS+f'g_{T}{n}.png')
        rd="document.getElementById('load').textContent===''"; U='http://localhost:'+PORT+'/index.html'
        await pg.goto(U); await pg.wait_for_function(rd,timeout=60000); await pg.fill('#pq','turk'); await pg.tap('#picker .pk'); await pg.tap('#newgame'); await W(700); await SH('0'); ok('Show me how to play' in await E("document.getElementById('mbox').innerText"),'first game offers the guide')
        await pg.tap('#mbox .opt'); await W(600); st=lambda: E("Guide.i"); ok(await st()==0,'guide opens'); await SH('1')
        async def taphex(js):
            x,y=await E("(h=>{const [a,b]=w2s(hx(h),hy(h)); const lx=a/View.dpr, ly=b/View.dpr; return ROT.on?[innerWidth-ly,lx]:[lx,ly]})("+js+")"); await pg.touchscreen.tap(x,y); await W(350)
        async def nxt(n,what):
            await W(1700); ok(await st()==n,f'{what}: step {await st()} (expected {n})')
        await taphex("(()=>{const c=M.countries[G.player].cap; return M.playable.find(j=>hexDist(j,c)>2&&hexDist(j,c)<4&&!uAt(j).length)})()"); await SH('1b'); await nxt(1,'tapping a hex moves on'); await SH('2')
        await taphex("Guide.stack()"); ok(await E("R.sel.size")>0,'stack selected'); await SH('2b'); await taphex("(h=>{for(const j of M.playable) if(G.ctrl[j]===G.player && hexDist(j,h)>3 && hexDist(j,h)<4.5 && !uAt(j).length && findPath(G.player,h,j)) return j})(Guide.stack())"); await SH('2c'); await nxt(2,'an order moves on'); await SH('3')
        lab=await E("(()=>{draw(); const b=R.labelHits.filter(b=>b[0]!==G.player).map(b=>[(b[1]+b[3])/2/View.dpr,(b[2]+b[4])/2/View.dpr,cname(b[0])]).filter(b=>b[0]>60&&b[0]<480&&b[1]>70&&b[1]<330)[0]; return b&&(ROT.on?[innerWidth-b[1],b[0],b[2]]:b)})()"); print('   label',lab); await pg.touchscreen.tap(lab[0],lab[1]); await W(500); await SH('3b'); await W(1600); ok(await st()==2,'waits while the page is open'); await pg.tap('#mbox .mx'); await nxt(3,'then moves on'); await SH('4')
        await pg.tap('#tabs [data-tab=economy]'); await W(500); await SH('4b'); await nxt(4,'Economy opened'); await E("UI.close()"); await W(300); await SH('5'); await pg.tap('#guide [data-g=next]'); await W(300); ok(await st()==5,'Next works'); await SH('6')
        await pg.tap('#sp2'); await W(400); await SH('6b'); 
        for _ in range(12):
            await W(900)
            if await E("UI.cardOpen"): await SH('7c'); await pg.tap('#mbox .opt'); await W(400)
            if await st()==6: break
        ok(await st()==6,'clock started, last step'); await SH('7'); await W(300)
        if await E("UI.cardOpen"): await pg.tap('#mbox .opt'); await W(400)
        await pg.tap('#tabs [data-tab=events]'); await W(500); await SH('7b'); await W(1600); ok(await st()==-1 and not await E("document.getElementById('guide').classList.contains('on')"),'guide ends after the Journal'); await W(300); await SH('8')
        await E("UI.close(); UI.open('menu')"); await W(300); await pg.tap('[data-act=guide]'); await W(400); ok(await st()==0,'and opens again from the Game menu'); await E("Guide.go(3)"); await E("Save.save()"); await W(1200)
        await pg.goto('about:blank'); await pg.goto(U); await pg.wait_for_function(rd,timeout=60000); await pg.tap('#cont'); await W(1200); ok(await st()==3,'closing the game in the middle: it resumes at the same step'); await pg.tap('#guide [data-g=end]'); await W(200); ok(await st()==-1,'Close guide works')
        print('errors',errs[:5]); await b.close()
    srv.terminate()
asyncio.run(main())
