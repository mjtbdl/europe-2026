# version 5.8.1: the offers of peace as rows, each with its card.
#   python3 tests/r581_peace.py [upright] [shots FOLDER]      GAME_DIR: another copy of the game
import sys,os,asyncio,subprocess,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from screen import PORT,SEED,READY
from playwright.async_api import async_playwright
GAME=os.environ.get('GAME_DIR',os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); UP='upright' in sys.argv; SHOT=sys.argv[sys.argv.index('shots')+1] if 'shots' in sys.argv else None
bad=0
def ok(c,t):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+t,flush=True)
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); ctx=await b.new_context(viewport={'width':390,'height':844} if UP else {'width':844,'height':390},has_touch=True,is_mobile=True,service_workers='block'); pg=await ctx.new_page(); E=pg.evaluate; W=pg.wait_for_timeout; errs=[]
            pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.add_init_script(SEED); await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function(READY,timeout=60000)
            async def shot(n):
                if SHOT: await W(400); await pg.screenshot(path=f'{SHOT}/{n}{"_up" if UP else ""}.png')
            text=lambda: E("()=>$('modal').classList.contains('show')?$('mbox').innerText:''")
            tap=lambda q: E("q=>{UI.openedAt=-1e9;const e=$('mbox').querySelector(q);if(e)e.click();return !!e}",q)
            wide=lambda: E("()=>$('mbox').scrollWidth>$('mbox').clientWidth||[...$('mbox').querySelectorAll('.cl b,.keys button')].some(e=>e.scrollWidth>e.clientWidth+1)")
            new=lambda c: E("c=>{window.__e=window.__e||UI.eventCard;UI.eventCard=()=>{};newGame(c,'normal',2026);enterGame(false);for(let i=0;i<10;i++)tickDay();UI.cards.length=0;UI.cardOpen=false;UI.closeDialog();setSpeed(0)}",c)
            for me,foe,cap in (('RUS','UKR',0),('RUS','UKR',1),('UKR','RUS',0)):
                n=f'{me}{" won" if cap else ""}'; await new(me); await E("([c,k])=>peaceTermsDialog(cidx(c),!!k)",[foe,cap]); await W(300); t=await text(); await shot(n.replace(' ','_'))
                ks=await E("()=>[...$('mbox').querySelectorAll('[data-k]')].map(e=>e.dataset.k)"); ok(len(ks)>=4 and len(t.split())<80 and not await wide(),f'{n}: {len(ks)} offers in {len(t.split())} words'); ok(('likely' in t)!=bool(cap),'   the answers stand there, but not after a country gave up')
                for k in ks:
                    await tap(f'[data-k={k}]'); await W(150); c=await text(); a=await E("k=>{const c=cidx(k[0]),r=Peace.evaluate(Peace.build(G.player,c,{preset:{keep:'keep',districts:'districts'}[k[1]]||'white',gov:{puppet:'puppet',regime:'regime'}[k[1]]||null,d:{},rep:0,dmz:false,rel:null,allies:true}));return [r.ok,PeaceUI.whyNot(c,r)]}",[foe,k])
                    ok(len(c.split())<55 and not await wide() and 'undefined' not in c and 'NaN' not in c and (('They accept' in c and 'Sign' in c) if cap else ('Likely yes' if a[0] else 'Likely no') in c and a[1] in c and (a[0] or len(a[1])>9)),f'   {k}: '+' / '.join(x for x in c.split('\n') if x.strip()))
                    if k in('keep','districts'): await shot(n.replace(' ','_')+'_'+k)
                    await tap('#no'); await W(100); ok(await text()==t,'   Cancel: the offers again')
            # the map and back to the card, Adjust, then the deed
            await new('RUS'); await E("peaceTermsDialog(cidx('UKR'),false)"); await tap('[data-k=districts]'); c=await text(); await tap('#pmap'); await W(300); ok(await E("()=>!!PeaceUI.view&&$('pvbar').classList.contains('on')"),'See on map: the borders on the big map'); await shot('map')
            await E("$('pvback').click()"); await W(300); ok(await text()==c,'Back: the same card'); await tap('#no'); await W(100); ok('Build your own deal' in await text(),'Cancel after it: the offers')
            await tap('[data-k=districts]'); await tap('#edit'); await W(300); ok(await E("()=>!!UI.deal&&UI.deal.spec.preset==='districts'"),'Adjust: our own deal starts from this offer'); await shot('deal'); await E("PeaceUI.closeDeal()")
            await E("peaceTermsDialog(cidx('UKR'),false)"); await tap('[data-k=white]'); await tap('#yes'); await W(300); r=await E("G.ops.filter(o=>o.k==='peace'&&o.c===G.player).map(o=>o.spec.preset)"); ok(r==['white'] and not await text(),'Propose: the terms are on the way')
            await new('RUS'); await E("peaceTermsDialog(cidx('UKR'),true)"); await tap('[data-k=keep]'); await tap('#yes'); await W(300); ok(await E("!findWar(G.player,cidx('UKR'))"),'Sign after they gave up: peace')
            ok(not errs,'no errors '+str(errs[:3])); await b.close()
    finally: srv.terminate()
asyncio.run(main()); sys.exit(1 if bad else 0)
