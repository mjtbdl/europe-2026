# The real game and the test version live at one address. Does the test leave the save and the offline copy of the real game alone?
# python3 tests/site_t.py       uses the live game of the last commit (LIVE_REF=release-0 for the one before release 1) and the folder test/
from screen import PORT  # a free port
import os, asyncio, subprocess, time, shutil, re, json
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome'); LIVE=os.environ.get('LIVE_REF','HEAD')
W='/tmp/twosites'; D=W+'/europe-2026'; shutil.rmtree(W,ignore_errors=True); os.makedirs(D); U='http://localhost:'+PORT+'/europe-2026/'
subprocess.run(f'git -C "{ROOT}" archive {LIVE} | tar x -C {D}',shell=True,check=True); shutil.rmtree(D+'/test',ignore_errors=True); shutil.copytree(ROOT+'/test',D+'/test')
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)
bad=0
def ok(c,m):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+m)
STORE="Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))"
# every offline copy with a mark of every file in it
CACHES="""(async()=>{const o={};for(const k of (await caches.keys()).sort()){const c=await caches.open(k);const l={};for(const r of await c.keys()){const b=await (await c.match(r)).arrayBuffer();const h=new Uint8Array(await crypto.subtle.digest('SHA-256',b));l[r.url]=b.byteLength+':'+[...h].slice(0,8).map(x=>x.toString(16).padStart(2,'0')).join('')}o[k]=l}return o})()"""
READY="document.getElementById('load').textContent===''"
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=W,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            ctx=await b.new_context(viewport={'width':844,'height':390},device_scale_factor=2); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); E=pg.evaluate
            sw=lambda path: f"navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL.endsWith('{path}/sw.js')"
            async def play(who,days):
                await pg.fill('#pq',who); await pg.click('#picker .pk'); await pg.click('#newgame'); await pg.wait_for_timeout(500)
                await E("UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}}; UI.autoPause=function(){}; UI.cards.length=0; UI.cardOpen=false; document.getElementById('modal').classList.remove('show'); setSpeed(0)")
                await E(f"for(let i=0;i<{days};i++) tickDay(); Snd.set(false); Guide.mem('done'); Save.save()"); await pg.wait_for_timeout(1500)
            # 1. the real game: play and save
            await pg.goto(U); await pg.wait_for_function(READY,timeout=60000); await pg.wait_for_function(sw('europe-2026'),timeout=30000); await play('turkiye',40); day=await E('G.day')
            # 2. the test version: another game. Leaving the real game saves it once more, so the comparison begins here
            await pg.goto(U+'test/'); await pg.wait_for_function(READY,timeout=60000); await pg.wait_for_timeout(800); s0=await E(STORE); c0=await E(CACHES)
            real=[k for k in c0 if k.startswith('eu2026-') and not k.startswith('eu2026-test-')]; live={k:v for k,v in s0.items() if not k.startswith('eu2026-test')}
            ok('eu2026-save-v1' in live and len(live['eu2026-save-v1'])>50000 and any(len(c0[k])>30 for k in real),f"real game: saved on day {day}, names {', '.join(live)}, offline copy {', '.join(real)}")
            ok(await E("document.title")=='Europe TEST' and not await pg.is_visible('#cont'),'the test version has its own name and does not see the save of the real game'); await pg.screenshot(path=SHOTS+'test_start.png')
            await pg.wait_for_function(sw('test'),timeout=30000); await play('armenia',30)
            t=await E("(()=>{const m=document.getElementById('tmark'),r=m.getBoundingClientRect(),l=document.getElementById('tabs').getBoundingClientRect();return [m.textContent,r.width,r.right<=innerWidth&&r.left>=0,l.right<=innerWidth+1]})()"); ok(t[0]=='T' and t[1]>10 and t[2] and t[3],'the mark "T" stands in the top bar and everything still fits'); await pg.screenshot(path=SHOTS+'test_game.png')
            m=await E("(async()=>{const l=document.querySelector('link[rel=manifest]').href;const j=await (await fetch(l)).json();return [j.name,document.querySelector('link[rel=apple-touch-icon]').href,l]})()"); ok(m[0]=='Europe TEST' and '/test/' in m[1],'own name and icon for the Home Screen')
            s1=await E(STORE); new=[k for k in s1 if k not in s0]; ok(new and all(k.startswith('eu2026-test') for k in new) and 'eu2026-test-save-v1' in new,'the test keeps its own things: '+', '.join(new)); same=lambda s: all(s.get(k)==v for k,v in live.items()); ok(same(s1),'save, sound and guide of the real game: the same, byte for byte')
            # 3. the test version is updated
            core=open(D+'/test/core.js').read(); open(D+'/test/core.js','w').write(core+'\nwindow.__v2=1;'); w=open(D+'/test/sw.js').read(); open(D+'/test/sw.js','w').write(re.sub(r"eu2026-test-[0-9a-f]{10}",'eu2026-test-aaaaaaaaaa',w,count=1))
            await pg.goto('about:blank'); await pg.goto(U+'test/'); await pg.wait_for_function(READY,timeout=60000)
            try: await pg.wait_for_function('window.__v2===1',timeout=30000); up=True
            except Exception: up=False
            await pg.wait_for_function(READY,timeout=60000); await pg.wait_for_timeout(500); c1=await E(CACHES); s2=await E(STORE); tc=[k for k in c1 if k.startswith('eu2026-test-') and not k.endswith('fonts')]
            ok(up and tc==['eu2026-test-aaaaaaaaaa'],'an update of the test version arrives and removes only the old test copy'); ok(await pg.is_visible('#cont') and 'armenia' in (await pg.inner_text('#cont')).lower(),'the test save is still there: '+await pg.inner_text('#cont'))
            ok(same(s2) and all(c1.get(k)==c0[k] for k in real),'save and offline copy of the real game: the same, byte for byte')
            # 4. the real game without internet
            await pg.goto('about:blank'); srv.terminate(); srv.wait(); await pg.goto(U); await pg.wait_for_function(READY,timeout=60000); s3=await E(STORE); c2=await E(CACHES); ok(same(s3) and all(c2.get(k)==c0[k] for k in real),'opened without internet: still the same, byte for byte')
            ok(await E('document.title')=='Europe 2026' and await E("typeof STORE==='undefined'||STORE==='eu2026'"),'and it is the real game, not the test'); await pg.click('#cont'); await pg.wait_for_timeout(800); ok(await E("cname(G.player)")=='Türkiye' and await E('G.day')==day,f"it goes on as {await E('cname(G.player)')}, day {await E('G.day')}")
            await pg.goto('about:blank'); await pg.goto(U+'test/'); await pg.wait_for_function(READY,timeout=60000); await pg.click('#cont'); await pg.wait_for_timeout(800); ok(await E("cname(G.player)")=='Armenia','the test version also opens without internet')
            print('errors',len(errs),errs[:4]); await b.close()
            if errs: globals().__setitem__('bad',bad+1)
    finally: srv.terminate()
asyncio.run(main()); raise SystemExit(1 if bad else 0)
