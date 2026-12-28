# A phone has version 1.0 and the test version "Europe TEST" with a save in each, and gets the version of this project.
# Does everything of the test go, and does the save of the real game stay? Prints how much the game keeps on the phone.
# python3 tests/site_t.py       OLD_REF=<commit> for another version to start from (it must still have the test version)
from screen import PORT  # a free port
import os, asyncio, subprocess, time, shutil, tempfile
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome'); OLD=os.environ.get('OLD_REF','3da3e48')
W=tempfile.mkdtemp(prefix='site_t'); D=W+'/europe-2026'; U='http://localhost:'+PORT+'/europe-2026/'
bad=0
def ok(c,m):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+m)
def old():
    shutil.rmtree(D,ignore_errors=True); os.makedirs(D); subprocess.run(f'git -C "{ROOT}" archive {OLD} | tar x -C {D}',shell=True,check=True)
def new():
    shutil.rmtree(D); shutil.copytree(ROOT,D,ignore=shutil.ignore_patterns('.git','tests','tools','design'))
STORE="Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))"
# bytes of every file in every offline copy
CACHES="""(async()=>{const o={};for(const k of (await caches.keys()).sort()){const c=await caches.open(k);o[k]=0;for(const r of await c.keys())o[k]+=(await (await c.match(r)).arrayBuffer()).byteLength}return o})()"""
SCOPES="navigator.serviceWorker.getRegistrations().then(rs=>rs.map(r=>r.scope).sort())"
READY="document.getElementById('load')&&document.getElementById('load').textContent===''"
test=lambda ks: [k for k in ks if k.startswith('eu2026-test')]
async def main():
    old(); srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=W,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); errs=[]
            async def phone():
                ctx=await b.new_context(viewport={'width':844,'height':390}); pg=await ctx.new_page(); pg.on('pageerror',lambda e: errs.append(str(e))); return pg
            async def play(pg,path,who,days):
                await pg.goto(U+path); await pg.wait_for_function(READY,timeout=60000); await pg.wait_for_function(f"navigator.serviceWorker.controller&&navigator.serviceWorker.controller.scriptURL==='{U+path}sw.js'",timeout=30000)
                await pg.fill('#pq',who); await pg.click('#picker .pk'); await pg.click('#newgame'); await pg.wait_for_timeout(500)
                await pg.evaluate("UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}}; UI.autoPause=function(){}; UI.cards.length=0; UI.cardOpen=false; document.getElementById('modal').classList.remove('show'); setSpeed(0)")
                await pg.evaluate(f"for(let i=0;i<{days};i++) tickDay(); Snd.set(false); Guide.mem('done'); Save.save()"); await pg.wait_for_timeout(1500); return await pg.evaluate('G.day')
            def sizes(when,s,c): print(f"{when}: saves and settings "+', '.join(f"{k} {len(k)+len(v)} letters" for k,v in s.items())+'; offline copies '+', '.join(f"{k} {v/1e6:.2f} MB" for k,v in c.items()))
            # 1. the real game and the test in one browser; the update arrives in the real game
            a=await phone(); E=a.evaluate; day=await play(a,'','turkiye',int(os.environ.get('DAYS','40'))); await play(a,'test/','armenia',30)
            await a.goto(U+'manifest.webmanifest'); s0=await E(STORE); c0=await E(CACHES); real={k:v for k,v in s0.items() if not k.startswith('eu2026-test')}
            await E("localStorage.setItem('other-page','keep')"); real['other-page']='keep'
            sizes('before',s0,c0); ok('eu2026-save-v1' in real and len(test(s0))>=3 and len(test(c0))>=1 and len(await E(SCOPES))==2,'at the start both games are on the phone')
            new(); await a.goto(U); await a.wait_for_function(f"{READY}&&typeof VERSION!=='undefined'&&VERSION!=='1.0'",timeout=60000); await a.wait_for_timeout(2500)
            s1=await E(STORE); c1=await E(CACHES); sizes('after',s1,c1)
            ok(not test(s1) and not test(c1),'version '+await E('VERSION')+' arrives by itself and nothing of the test is left'); ok(await E(SCOPES)==[U],'the test version is no longer registered')
            ok(s1==real,'save, sound and guide of the real game and the data of another page: the same, byte for byte'); ok(len([k for k in c1 if not k.endswith('fonts')])==1,'one offline copy of the game')
            await a.click('#cont'); await a.wait_for_timeout(800); ok(await E('cname(G.player)')=='Türkiye' and await E('G.day')==day,f'the real game goes on, day {day}')
            await a.goto('about:blank'); await a.goto(U+'test/'); await a.wait_for_timeout(1000); ok('closed' in await a.inner_text('h1') and await E("document.querySelector('a').href")==U,'the old test address says that it is closed and leads to the real game')
            # 2. an icon of the test on the Home Screen has its own storage: the real game never opens there
            old(); t=await phone(); await play(t,'test/','armenia',30); new(); await t.goto('about:blank'); await t.goto(U+'test/'); await t.wait_for_function("document.title.includes('closed')",timeout=60000); await t.wait_for_timeout(2000)
            s2=await t.evaluate(STORE); c2=await t.evaluate(CACHES); ok(not s2 and not c2 and not await t.evaluate(SCOPES),f'opened from its own icon, the test version removes itself completely {list(s2)} {list(c2)}'); ok(await t.is_visible('h1'),'and shows the page that it is closed')
            await t.click('a'); await t.wait_for_function(READY,timeout=60000); ok(await t.evaluate('STORE')=='eu2026' and not test(await t.evaluate(STORE)),'its link opens the real game')
            # 3. a phone that never had the test, and no internet
            n=await phone(); await n.goto(U); await n.wait_for_function(READY,timeout=60000); await n.wait_for_function('navigator.serviceWorker.controller',timeout=30000); await n.wait_for_timeout(500); await n.goto('about:blank'); await a.goto('about:blank'); srv.terminate(); srv.wait()
            await n.goto(U); await n.wait_for_function(READY,timeout=60000); ok(await n.is_visible('#newgame'),'a new phone: opens without internet')
            await a.goto(U); await a.wait_for_function(READY,timeout=60000); await a.click('#cont'); await a.wait_for_timeout(800); ok(await E('cname(G.player)')=='Türkiye' and await E('G.day')>=day,'the updated phone: the game goes on without internet')
            print('errors',len(errs),errs[:4]); await b.close(); ok(not errs,'no errors on the page')
    finally: srv.terminate(); shutil.rmtree(W,ignore_errors=True)
asyncio.run(main()); raise SystemExit(1 if bad else 0)
