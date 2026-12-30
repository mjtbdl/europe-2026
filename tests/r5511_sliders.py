# version 5.5.11: Industry as one bar with two handles, and the fixed list of effects of every slider.
#   python3 tests/r5511_sliders.py [upright] [shots FOLDER]      GAME_DIR: another copy of the game
import sys,os,asyncio,subprocess,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from screen import PORT,SEED,READY
from playwright.async_api import async_playwright
GAME=os.environ.get('GAME_DIR',os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); UP='upright' in sys.argv; SHOT=sys.argv[sys.argv.index('shots')+1] if 'shots' in sys.argv else None
if SHOT: os.makedirs(SHOT,exist_ok=True)
bad=0
def ok(c,t):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+t)
LOOK="""()=>{const e=(Slip.live||Slip.open||{}).el; if(!e)return null; const w=[...e.querySelectorAll('.rr')].some(r=>{const n=r.querySelector('.rn'),v=r.querySelector('.rv');return n.scrollWidth>n.clientWidth||v.scrollWidth>v.clientWidth+1}); return [e.offsetHeight,[...e.querySelectorAll('.rn')].map(x=>x.textContent).join(),w,$('pbody').scrollHeight].join('|')}"""
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); ctx=await b.new_context(viewport={'width':390,'height':844} if UP else {'width':844,'height':390},has_touch=True,is_mobile=True,service_workers='block'); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
            await pg.add_init_script(SEED); await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function(READY,timeout=60000); E=pg.evaluate; W=pg.wait_for_timeout
            shot=lambda n: pg.screenshot(path=f'{SHOT}/{n}{"_up" if UP else ""}.png') if SHOT else asyncio.sleep(0)
            # a finger from the middle of q, d points to the right, in small steps. every: look at the card after each step
            async def drag(q,d,every=False):
                x,y=await E("q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}",q); seen=set(); at=lambda k:(x,y+k) if UP else (x+k,y); await pg.mouse.move(x,y); await pg.mouse.down()
                for i in range(1,25): await pg.mouse.move(*at(d*i/24)); await W(105 if every else 8); l=await E(LOOK) if every else None; l and seen.add(l)   # no card yet: the finger has not moved a full step
                await W(120); return seen
            up=pg.mouse.up; L="Split.parts(G.ec[G.player].lines)"
            for c in ('AZE','DEU'):
                await E("c=>{newGame(c,'normal',2026);enterGame(false);UI.eventCard=ev=>{try{ev.options[0].fn()}catch(e){}};for(let i=0;i<10;i++)tickDay();window.__clr=()=>{UI.closeDialog();UI.cards.length=0;UI.cardOpen=false;UI.held.length=0;$('toasts').innerHTML='';Slip.clear()};__clr();UI.open('economy','Industry')}",c); await W(200)
                v0=await E(L); s=await drag('.grip[data-g="1"]',-90,True); await shot(f'{c}_bar'); live=await E(L); await up(); await W(200); v1=await E(L)
                ok(live==v0 and v1[0]==v0[0] and v1[1]<v0[1] and sum(v1)==100,f'{c} the right handle moves only its two neighbours, and only when the finger is up: {v0} to {v1}'); ok(len(s)==1,f'{c} Industry: one list, one height, the page stands still: {s}')
                ok(await E("Slip.open&&Slip.open.key==='ln'&&G.res.done[0].t.startsWith('Industry: consumer')"),f"{c} the card says set, the Journal has it: {await E('G.res.done[0].t')}")
                await E("Slip.clear()"); await drag('.grip[data-g="0"]',400); await up(); await W(200); v2=await E(L); ok(v2[2]==v1[2] and v2[1]==5 and sum(v2)==100,f'{c} to the end: 5% stay {v2}'); await shot(f'{c}_end')
                await drag('.grip[data-g="1"]',400); await up(); await W(200); v3=await E(L); ok(v3[2]==5 and v3[0]==v2[0] and max(v3)<=80,f'{c} the other end {v3}')
                await E("Slip.clear();$('pnav').querySelector('button').click()")
                for i in await E("Object.keys(Slide.ROWS).filter(k=>k!=='ln')"):
                    await E("i=>{Slip.clear();document.getElementById(i).closest('.row').scrollIntoView({block:'center'})}",i); s=await drag(f'.sld:has(#{i}) .kn',44,True); await up(); await W(150); s2=await E(LOOK); ok(len(s)==1 and '|false|' in list(s)[0] and s2 and s2.split('|')[1]==list(s)[0].split('|')[1],f'{c} {i}: one list {s}')
                    if i.startswith('b_t'):
                        ok(await E("!!Slip.live&&!UI.mustWait()"),f'{c} {i}: the list stays until the key, and no message waits for it'); await shot(f'{c}_{i}'); await E("document.querySelector('[data-act=taxDrop]').click()"); ok(await E("!Slip.live&&!Slide.draft"),f'{c} {i}: Stay takes it away')
                await E("i=>{Slip.clear();document.getElementById(i).closest('.row').scrollIntoView({block:'center'})}",'b_tax'); await drag('.sld:has(#b_tax) .kn',30); await up(); await W(100); r=await E("async()=>{const w=()=>new Promise(r=>setTimeout(r,60));Slip.show({d:G.day,t:'x',l:[]},{});const a=!!Slip.live;Slip.drop(Slip.open,true);await w();const b=!!Slip.live;$('pnav').querySelectorAll('button')[1].click();await w();return [a,b,!!Slip.live,!!Slide.draft]}"); ok(r==[False,True,False,False],f'{c} another result comes first, then the list is back; another page forgets the choice {r}')
            ok(not errs,'no errors '+str(errs[:3]))
    finally: srv.terminate()
    print('errors',bad); sys.exit(1 if bad else 0)
asyncio.run(main())
