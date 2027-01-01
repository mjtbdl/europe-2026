# version 5.5.2 and 5.5.10: the land of a demand or a deal on the map, and more than one piece of it.
#   python3 tests/r552_land.py [upright] [shots FOLDER]      GAME_DIR: another copy of the game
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
            async def new(c,n=8): await E("([c,n])=>{newGame(c,'normal',2026); enterGame(false); window.__real=window.__real||UI.eventCard; UI.eventCard=ev=>{try{ev.options[0].fn()}catch(e){}}; const clr=()=>{clearTimeout(UI.cardT);$('modal').classList.remove('show');UI.cardOpen=false;UI.cards.length=0;UI.held.length=0;$('toasts').innerHTML='';Slip.clear();Go.clear()}; clr(); for(let i=0;i<n;i++)tickDay(); clr(); UI.close(); dirtyMap=true; wake()}",[c,n]); await W(600)
            async def add(k,s=None):
                await E("([k,s])=>{const q=s?`[data-s=${s}]`:'';const e=document.querySelector(`#mbox [data-t=menu]${q}`)||document.querySelector(`#mbox [data-t=add]${q}`);UI.openedAt=0;e.click();const f=document.querySelector(`#mbox .dm [data-k=${k}]`);if(f){UI.openedAt=0;f.click()}}",[k,s]); await W(700)
            async def press(sel,i=0,t=750):
                r=await E("([s,i])=>{const e=[...document.querySelectorAll('#mbox '+s)].filter(x=>x.offsetParent)[i]; if(!e)return 0; UI.openedAt=0; e.scrollIntoView({block:'center'}); e.click(); return e.innerText||1}",[sel,i]); ok(r,'pressed '+sel+' '+str(r).replace('\n',' | ')); await W(t); return r
            async def shot(n):
                if SHOT: await E("()=>{R.ovDirty=true;wake()}"); await W(300); await pg.screenshot(path=f'{SHOT}/{n}{"_up" if UP else ""}.png')
            # land that is striped, whether it can be seen beside the sheet, and whether the picture of the land shows the holder
            look=lambda: E("()=>{const w=R.want?[...R.want]:[],d=View.dpr,x1=$('mbox').offsetLeft; const seen=w.filter(([h])=>{const [x,y]=w2s(hx(h),hy(h));return x>0&&x<x1*d&&y>0&&y<View.h}).length; return {n:w.length,to:[...new Set(w.map(x=>cname(x[1])))],seen,held:w.filter(([h,o])=>Look2.who(hx(h),hy(h))===Look2.code(o)).length,hi:R.lit?R.lit.size:0,d:Terms.s?Terms.s.D.B.filter(i=>i.k==='land').flatMap(i=>i.d):[],v:[View.x,View.y,View.s],t:$('mbox').innerText}}")
            await new('AZE'); v0=(await look())['v']; own0=await E("()=>G.ctrl.join()")
            await E("()=>{Terms.open('ultimatum',cidx('ARM'))}"); await W(400); await add('land'); await shot('1_list')
            t=(await look())['t']; ok('Gegharkunik' in t and '6 hexes' in t,'a region with one district is one row with its size')
            await press('[data-t=dist]:not([data-off])'); a=await look(); ok(a['n']>0 and a['seen']==a['n'] and a['to']==['Azerbaijan'],f"one piece is striped in our colour and in sight: {a['n']} {a['seen']} {a['to']}"); ok(a['held']==a['n'],f"the picture of the land shows it: {a['held']}"); await shot('2_one')
            await press('[data-t=dist]:not(.on):not([data-off])'); await press('[data-t=dist]:not(.on):not([data-off])'); a=await look(); ok(len(a['d'])==3 and a['held']>=a['n']*.8,f"three pieces from three regions {a['d']}"); ok('Done: 3 districts' in a['t'],'the key counts them'); await shot('3_three')
            await press('[data-t=dist].on',1); b1=await look(); ok(len(b1['d'])==2 and b1['n']<a['n'],'a second tap takes one out, also on the map')
            await press('[data-t=back]'); a=await look(); ok(a['seen']==a['n'] and '+ More land' in a['t'] and a['t'].count('✕')>=3,f"the sheet names both, with More land; all in sight {a['seen']}/{a['n']}"); await shot('4_sheet')
            await press('[data-t=undist]'); a=await look(); ok(len(a['d'])==1,'✕ takes one piece out on the sheet'); await press('[data-t=land]'); await press('[data-t=dist]:not(.on):not([data-off])'); await press('[data-t=back]'); d=(await look())['d']; ok(len(d)==2,'More land adds one')
            ok(await E("()=>G.ctrl.join()")==own0,'the game itself did not change')
            await press('[data-t=quit]',t=900); a=await look(); ok(a['n']==0,'Cancel: no stripes'); await E("UI.closeDialog()"); await W(900); a=await look(); ok( all(abs(x-y)<1e-6 for x,y in zip(a['v'],v0)),'everything closed: the view is back'); 
            await E("d=>{UI.closeDialog();Terms.open('ultimatum',cidx('ARM'),{D:{a:G.player,b:cidx('ARM'),A:[],B:[{k:'land',d}]}})}",d); await W(600); await press('[data-t=ult]',t=900); r=await E("()=>Crisis.list().map(x=>x.B)"); ok(len(r)==1 and sorted(r[0][0]['d'])==sorted(d),f'the ultimatum is sent with both: {r}'); a=await look(); ok(a['n']==0,'and the stripes are gone')
            r=await E("()=>{const x=Crisis.list()[0],b=x.b,own=x.B[0].d.flatMap(d=>Peace.distHexes(d)).filter(h=>G.owner[h]===b);Crisis.give?Crisis.give(x,x.B):0;return [own.length,own.filter(h=>G.owner[h]===G.player).length]}"); ok(r[0]==r[1] and r[0]>0,f'when they give in, all of it is ours {r}')
            # a region with many districts, a wider country, land we give, the map moved by a finger
            await new('TUR'); await E("()=>Terms.open('deal',cidx('GRC'))"); await W(300); await add('land','B'); await press('[data-t=reg]'); a=await look(); ok(a['hi']>0 and a['n']==0,f"an open region has thin stripes, nothing is chosen {a['hi']}"); await shot('5_region'); await press('[data-t=whole]'); a=await look(); ok(len(a['d'])>1 and a['n']>0 and a['hi']==0,'All of it'); await shot('6_whole'); await press('[data-t=back]'); await add('land','A'); await press('[data-t=dist]:not([data-off])') if await E("()=>!!document.querySelector('#mbox [data-t=dist]:not([data-off])')") else (await press('[data-t=reg]'),await press('[data-t=dist]:not([data-off])')); a=await look(); ok(sorted(a['to'])==['Greece','Türkiye'],f"land that we give is striped in their colour {a['to']}"); await press('[data-t=back]'); await shot('7_both')
            await E("()=>{View.x+=50;R.dirty=true;wake()}"); await W(200); v=(await look())['v']; await E("()=>UI.closeDialog()"); await W(700); a=await look(); ok(all(abs(x-y)<1e-6 for x,y in zip(a['v'],v)),'moved by a finger: the view stays'); ok(a['n']==0,'closed: no stripes')
            # land of an enemy that is promised for help: no front line round it, and the front is back afterwards
            await E("()=>{Pol.declare(G.player,cidx('GRC'));clearTimeout(UI.cardT);$('modal').classList.remove('show');UI.cardOpen=false;UI.cards.length=0;Terms.open('call',cidx('BGR'),{foe:cidx('GRC')})}"); await W(500); f0=await E("()=>Look2.front.length"); await add('land'); await (press('[data-t=dist]:not([data-off])') if await E("()=>!!document.querySelector('#mbox [data-t=dist]:not([data-off])')") else press('[data-t=whole]')); a=await look(); ok(a['to']==['Bulgaria'],'promised land has the colour of the helper'); await shot('8_call'); await E("()=>UI.closeDialog()"); await W(700); ok(await E("()=>Look2.front.length")==f0,'the front line is as before')
            # an ultimatum that others send to us: the card, put aside, after a save, the answer, and the question on the page Diplomacy
            await new('ARM')
            card="()=>{UI.eventCard=window.__real;UI.openedAt=0;const P=G.player,a=cidx('AZE'),k=M.district[M.countries[P].cap];Crisis.start(a,P,[{k:'land',d:[...Deal.districts(P)].filter(d=>d!==k).slice(-3)}])}"
            v0=(await look())['v']; await E(card); await W(1500); a=await look(); ok('Ultimatum of Azerbaijan' in a['t'] and a['to']==['Azerbaijan'] and a['n']>0 and a['seen']==a['n'],f"their ultimatum: our land in their colour, in sight {a['seen']}/{a['n']}"); await shot('9_theirs')
            await E("()=>{UI.openedAt=0;Aside.fold()}"); await W(300); ok((await look())['n']==a['n'],'put aside: the stripes stay'); await E("()=>Aside.back()")
            ok(await E("()=>{const x=JSON.parse(JSON.stringify(Desk.pack(UI.cur)));$('modal').classList.remove('show');UI.cardOpen=false;Wanted.off();return !R.want&&Desk.unpack(x)}"),'the card goes into a save and comes out'); await W(1200); ok((await look())['n']==a['n'],'and shows the land again')
            await press('.opt',0,900); a=await look(); ok(a['n']==0 and all(abs(x-y)<1e-6 for x,y in zip(a['v'],v0)),'answered: no stripes, the view is back')
            await E("()=>{$('toasts').innerHTML='';Slip.clear();ACT.crisisYes({id:Crisis.list()[0].id})}"); await W(800); a=await look(); ok('Give in' in a['t'] and a['n']>0 and a['seen']==a['n'],'the question on the page shows it too'); await shot('10_give'); await press('#no'); ok((await look())['n']==0,'Not now: no stripes')
            await E("()=>{const x=Crisis.start(cidx('GEO'),G.player,[{k:'money',v:.1,y:0}])}"); await W(1500); a=await look(); ok('Ultimatum of Georgia' in a['t'] and a['n']==0,'an ultimatum about money has no stripes')
            w=await E("()=>['mbox'].filter(i=>$(i).scrollWidth>$(i).clientWidth+1)"); ok(not w,'nothing too wide'); ok(not errs,'no errors '+str(errs[:3]))
    finally: srv.terminate()
    print('errors',bad); sys.exit(1 if bad else 0)
asyncio.run(main())
