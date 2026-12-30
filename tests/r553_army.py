# version 5.5.3: which brigades are in an army, on the map and on its card, and changing them.
#   python3 tests/r553_army.py [upright] [shots FOLDER]      GAME_DIR: another copy of the game
import sys,os,asyncio,subprocess,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from screen import PORT,SEED,READY
from playwright.async_api import async_playwright
GAME=os.environ.get('GAME_DIR',os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); UP='upright' in sys.argv; SHOT=sys.argv[sys.argv.index('shots')+1] if 'shots' in sys.argv else None
if SHOT: os.makedirs(SHOT,exist_ok=True)
SAFE=':root{--sl:47px!important;--sr:47px!important;--sb:21px!important;--st:0px!important}html.portrait{--sl:47px!important;--sr:34px!important;--sb:0px!important;--st:0px!important}'
bad=0
def ok(c,t):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+t,flush=True)
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); ctx=await b.new_context(viewport={'width':390,'height':844} if UP else {'width':844,'height':390},device_scale_factor=2,has_touch=True,is_mobile=True,service_workers='block'); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
            await pg.add_init_script(SEED); await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='"+SAFE+"';document.head.appendChild(s)});try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function(READY,timeout=60000); E=pg.evaluate; W=pg.wait_for_timeout
            async def new(c,n): await E("([c,n])=>{newGame(c,'normal',2026); enterGame(false); UI.eventCard=ev=>{try{ev.options[0].fn()}catch(e){}}; window.__clr=()=>{clearTimeout(UI.cardT);$('modal').classList.remove('show');UI.cardOpen=false;UI.cards.length=0;UI.held.length=0;$('toasts').innerHTML='';Slip.clear();Go.clear()}; __clr(); for(let i=0;i<n;i++)tickDay(); __clr(); UI.close(); dirtyMap=true; wake()}",[c,n]); await W(600)
            async def finger(x,y): await pg.touchscreen.tap(*((390-y,x) if UP else (x,y))); await W(550)
            # a plate of ours in the free part of the map: yellow (in the army) or not, with at least so many brigades
            async def plate(yellow,least=1,tap=True):
                await E("__redraw()"); r=await E("([s,m])=>{const d=View.dpr,b=R.boxHits.find(b=>b.b.c===G.player&&b.b.list.length>=m&&b.b.list.every(u=>R.sel.has(u.id))===s&&b.x0>115*d&&b.x1<freeWidth()-10*d&&b.y0>50*d&&b.y1<320*d&&!(b.x0<270*d&&b.y1>255*d));return b&&[(b.x0+b.x1)/2/d,(b.y0+b.y1)/2/d,b.b.list.map(u=>u.id)]}",[yellow,least])
                ok(r,f'a plate to tap, yellow {yellow}, {r and len(r[2])} brigades')
                if r and tap: await finger(r[0],r[1])
                return r[2] if r else []
            async def key(k): await E("k=>document.querySelector('#card [data-v='+k+']').click()",k); await W(500)
            st=lambda i=3: E("i=>({sel:[...R.sel],in:Army.units(Army.get(i)).map(u=>u.id),all:G.units.map(u=>[u.id,u.army,u.path&&u.path.length,u.res]).join('|'),t:$('card').innerText,on:!!ArmyUI.on(),edit:!!ArmyUI.editing()})",i)
            async def shot(n):
                if SHOT: await E("()=>{R.ovDirty=true;wake()}"); await W(300); await pg.screenshot(path=f'{SHOT}/{n}{"_up" if UP else ""}.png')
            await new('UKR',8); await E("UI.open('military')"); await W(400); t=await E("$('pbody').innerText"); ok(t.count('Edit')>=11 and 'Boldness' not in t,'every army has the button Edit'); await shot('1_page')
            # what Show shows
            await E("Act.tap('armySel',{id:'3'})"); await W(600); a=await st(); ok(a['on'] and sorted(a['sel'])==sorted(a['in']) and len(a['in'])==12,'its brigades are chosen'); ok('3rd Army' in a['t'] and 'Orders' in a['t'] and 'Edit' in a['t'] and 'Make army' not in a['t'],'the card of an army: its name, Orders, Edit, no Make army'); await shot('2_show')
            r=await E("()=>{__redraw();const l=Marks2.stacks.filter(s=>s.c===G.player),y=l.filter(s=>s.sel);return [y.reduce((n,s)=>n+s.list.length,0),y.every(s=>s.list.every(u=>u.army===3)),l.filter(s=>!s.sel).every(s=>s.list.every(u=>u.army!==3))]}"); ok(r[1] and r[2] and 0<r[0]<=12,f'every plate is either all of the army or none of it {r}')
            r=await E("()=>{const w=freeWidth(),d=View.dpr;return Army.units(Army.get(3)).filter(u=>{const [x,y]=w2s(hx(u.h),hy(u.h));return x>100*d&&x<w&&y>40*d&&y<View.h}).length}"); ok(r==12,f'the whole army is in sight {r}')
            # editing by finger
            await key('edit'); a0=await st(); ok(a0['edit'],'Edit'); await shot('3_edit'); x=await plate(False); a=await st(); ok(set(x)<=set(a['sel']) and a['all']==a0['all'],'a tap on + chooses them, nothing is given yet'); ok(f'+{len(x)}' in a['t'],'the key counts'); await shot('4_plus')
            y=await plate(True,2); a=await st(); ok(not set(y)&set(a['sel']),'a tap on − takes them out'); ok('Single brigades' in a['t'],'the stack is listed one by one'); await E("document.querySelector('#card [data-u]').click()"); await W(300); a=await st(); ok(len(set(y)&set(a['sel']))==1,'one of them back in by its row'); await shot('5_minus')
            await key('no'); a=await st(); ok(a['all']==a0['all'] and a['on'] and not a['edit'] and sorted(a['sel'])==sorted(a0['in']),'Cancel: nothing changed, the army is shown')
            await key('edit'); x=await plate(False); y=await plate(True); want=sorted((set(a0['in'])|set(x))-set(y)); await key('yes'); a=await st(); ok(sorted(a['in'])==want,f"Save: +{len(x)} -{len(y)}"); ok(a['on'] and not a['edit'] and sorted(a['sel'])==want,'and the army is shown as it is now'); await shot('6_saved')
            r=await E("ids=>ids.map(i=>G.units.find(u=>u.id===i)).every(u=>u.army===0&&!u.path&&!(u.ord&&u.ord.k==='move'))",[i for i in y if i in a0['in']]); ok(r,'who was taken out stands without orders')
            await E("()=>{const s=Slip.open;s.undo()}"); await W(300); a=await st(); ok(a['all']==a0['all'],'Undo brings back armies and ways'); await E('__clr()')
            # all out: no army without brigades. A box adds
            await E("Act.tap('armyEdit',{id:'3'})"); await W(500); await E("document.querySelector('#selbar [data-s=none]').click()"); await W(300); a=await st(); ok(a['edit'] and '0 brigades' in a['t'] and await E("document.querySelector('#card [data-v=yes]').disabled"),'none left: Save is off'); await E("()=>{setBoxSel(true);boxSelect({x0:0,y0:0,x1:View.w,y1:View.h})}"); await W(300); a=await st(); ok(a['edit'] and len(a['sel'])>12,f"a box adds {len(a['sel'])}"); await key('x'); a=await st(); ok(not a['on'] and not a['sel'] and a['all']==a0['all'] and not await E('UI.boxSel'),'✕ leaves everything as it was')
            # brigades alone: the key leads to their army, More moves them
            await E("Act.tap('armySel',{id:'3'})"); await W(600); y=await plate(True); a=await st(); ok(sorted(a['sel'])==sorted(y) and not a['on'],'a tap on a yellow plate chooses these brigades'); ok('3rd Army' in a['t'] and 'Make army' not in a['t'],'their card names the army and has no Make army'); await shot('7_stack')
            await E("document.querySelector('#card [data-c=more]').click()"); await W(500); t=await E("$('mbox').innerText"); ok('Add to an army' in t and 'Take out of the 3rd Army' in t and 'New army from these' in t,'More: add, take out, new army'); await shot('8_more')
            await E("()=>{UI.openedAt=0;[...document.querySelectorAll('#mbox .opt')].find(b=>/Add to/.test(b.innerText)).click()}"); await W(600); t=await E("$('mbox').innerText"); ok('Army' in t and 'Holds' in t,'the list of armies'); await shot('9_list'); n=await E("()=>{UI.openedAt=0;const b=document.querySelector('#mbox .opt'),n=b.querySelector('b').innerText;b.click();return n}"); await W(600); r=await E("([ids,n])=>ids.every(i=>Army.get(G.units.find(u=>u.id===i).army).name===n)&&$('card').innerText.includes(n)",[y,n]); ok(r,f'they are in the {n} now'); await E("Slip.open.undo()"); await W(200); ok((await st())['all']==a0['all'],'Undo')
            await E("ids=>{R.sel=new Set(ids);showSel();ArmyUI.change(null,selUnits())}",y); await W(300); a=await st(); ok('Make army' in a['t'],'without an army they can make one'); await E("document.querySelector('#card [data-c=army]').click()"); await W(400); a=await st(12); ok(a['on'] and sorted(a['in'])==sorted(y) and '12th Army' in a['t'],'Make army opens the card of the new army')
            # days go by, reserve, a landing that gathers, saves
            await E("()=>{Army.order(Army.get(4),{mode:'reserve'});const u=Army.units(Army.get(5))[0];Army.move([u],Army.get(4));window.__u=u}"); ok(await E("__u.res===__u.h+1&&__u.army===4"),'who joins an army in reserve waits too'); await E("()=>{const u=Army.units(Army.get(6));G.land.push({id:99,c:G.player,e:0,goal:0,from:0,to:0,ids:u.map(x=>x.id),army:6,st:'gather',s:G.day});window.__l=G.land[G.land.length-1];Army.move([u[0]],null)}") if await E("!!(G.land||(G.land=[]))") else None; ok(await E("__l.ids.length===Army.units(Army.get(6)).length"),'who leaves does not sail with the others'); await E("()=>{G.land=G.land.filter(x=>x.id!==99);__clr();ArmyUI.show(4);for(let i=0;i<12;i++)tickDay();__clr();dirtyMap=true;showSel()}"); await W(400); a=await st(4); ok(a['on'] and sorted(a['sel'])==sorted(a['in']),'after 12 days the card still shows who is in it')
            w=await E("()=>['card','pbody'].filter(i=>$(i).scrollWidth>$(i).clientWidth+1)"); ok(not w,'nothing too wide '+str(w))
            await E("Act.tap('armyEdit',{id:'4'})"); await W(300); await new('TUR',2); a=await st(1); ok(not a['on'],'a new game starts without it'); await E("Act.tap('armySel',{id:'1'})"); await W(500); ok('Orders' in (await st(1))['t'],'in peace too'); await shot('10_peace')
            ok(not errs,'no errors '+str(errs[:3]))
    finally: srv.terminate()
    print('errors',bad); sys.exit(1 if bad else 0)
asyncio.run(main())
