from screen import PORT, SEED  # a free port and the fixed game number
import os
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or os.path.dirname(TESTS); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')  # the game folder and the browser
SHOTS=os.path.join(TESTS,'out','shots',''); os.makedirs(SHOTS,exist_ok=True)  # pictures go here, not into git
import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
port=len(sys.argv)>1
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    ok=lambda c,m: print(('PASS ' if c else 'FAIL ')+m)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx=await b.new_context(viewport={'width':390,'height':797} if port else {'width':844,'height':390},device_scale_factor=2,has_touch=True,is_mobile=True); pg=await ctx.new_page(); await pg.add_init_script(SEED); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text else None)
        await pg.add_init_script("try{localStorage.setItem('eu2026.guide','done')}catch(e){}; Object.defineProperty(navigator,'standalone',{get:()=>true}); Object.defineProperty(screen,'height',{get:()=>844}); Object.defineProperty(screen,'width',{get:()=>390})")
        E=pg.evaluate; W=pg.wait_for_timeout; SH=lambda n: pg.screenshot(path=SHOTS+f'r_{"p" if port else "l"}{n}.png')
        await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function("document.getElementById('load').textContent===''",timeout=60000); await pg.fill('#pq','turk'); await pg.tap('#picker .pk'); await pg.tap('#newgame'); await W(800); await pg.tap('#mbox .opt'); await W(500)
        if port:
            r=await E("(()=>{const r=document.getElementById('root'),t=document.getElementById('tabs').getBoundingClientRect(); return [r.style.width,document.documentElement.classList.contains('strip'),t.bottom,innerHeight]})()"); ok(r[1] and r[0]=='797px' and r[2]<=797,'short iPhone screen: everything stays inside the part that can be drawn '+str(r))
        async def taphex(js):
            x,y=await E("(h=>{const [a,b]=w2s(hx(h),hy(h)); const lx=a/View.dpr, ly=b/View.dpr; return ROT.on?[innerWidth-ly,lx]:[lx,ly]})("+js+")"); await pg.touchscreen.tap(x,y); await W(400)
        # training place from the panel
        await pg.tap('#tabs [data-tab=military]'); await W(300); await SH('1'); await E("document.querySelector('[data-act=trainPick]').scrollIntoView({block:'center'})"); await W(150); await SH('1b'); await pg.tap('[data-act=trainPick]'); await W(300)
        await E("window.E1=M.places.find(p=>p.n==='Edirne'||p.n==='Lüleburgaz').i; centerOn(E1,1.2*View.dpr); dirtyMap=true"); await W(400); await taphex("(()=>{for(let k=0;k<6;k++){const j=M.nb[E1*6+k]; if(j>=0&&G.owner[j]===G.player)return j}})()"); ok(await E("G.rally!=null") and await E("UI.tab")=='military','picked on the map: '+(await E("atPlace(G.rally)"))); 
        await E("document.querySelector('[data-act=train]').scrollIntoView({block:'center'})"); await pg.tap('[data-act=train][data-t=armour]'); await W(200); ok(await E("G.cs[G.player].queue[0].at===G.rally"),'the order keeps that place'); await SH('2'); print('  ',(await E("document.getElementById('pbody').innerText")).split('SLOTS BUSY')[1][:560].replace('\n',' | '))
        await E("UI.close(); centerOn(M.countries[G.player].cap,1.2*View.dpr); dirtyMap=true"); await W(300); await taphex("(()=>{const c=M.countries[G.player].cap; return M.playable.find(j=>hexDist(j,c)>2&&hexDist(j,c)<3.4&&!uAt(j).length&&G.owner[j]===G.player)})()"); await SH('3'); await pg.tap('#card [data-c=train]'); await W(300); ok(await E("G.rally===R.selHex"),'"Train here" on a hex card')
        # decision card shows what changed
        await E("hideCard(); UI.eventCard({title:'Strike',kind:'politics',text:'Test',options:[{label:'Raise wages',effect:'Workers +15, stability −2',fn:()=>{grp(G.player,2,15); stab(G.player,-2)}}]})"); await W(500); await pg.tap('#mbox .opt'); await W(400); t=await E("document.getElementById('res').innerText"); ok('Workers' in t and ' to ' in t.replace('\n',' '),'after a decision: '+t.replace('\n',' | ')); await SH('4')
        await E("UI.open('society')"); await W(200); await E("[...document.querySelectorAll('#pnav button')].find(b=>/Interest/.test(b.textContent)).click()"); await W(300); await SH('5')
        # claims, reason for war
        await E("window.GR=cidx('GRC'); const reg=M.regions.findIndex(r=>/East Macedonia/.test(r.n)); const a=Pol.startClaim(G.player,GR,reg,false); a.step=5; a.path='war'; ClaimsMonthly(); const n=M.regions.findIndex(r=>/North Aegean/.test(r.n)); const b=Pol.startClaim(G.player,GR,n,false); b.step=1; b.prog=0.1; UI.close(); UI.open('diplomacy')"); await W(200); await E("[...document.querySelectorAll('#pnav button')].find(b=>/claims/.test(b.textContent)).click()"); await W(300); await SH('6'); print('  ',(await E("document.getElementById('pbody').innerText")).split('YOUR CLAIMS')[1][:260].replace('\n',' | '))
        await E("UI.cdTab='War'; countryDialog(GR)"); await W(450); await SH('7'); print('  ',(await E("document.querySelector('[data-a=war]').innerText")).replace('\n',' | ')); await pg.tap('[data-a=war]'); await W(450); print('  ',(await E("document.getElementById('mbox').innerText")).replace('\n',' | ')[:330]); await E("UI.closeDialog()"); await W(300)
        # pact
        await E("ACT.newBloc({k:'defence'}); UI.close(); UI.open('diplomacy')"); await W(200); await E("document.querySelector('[data-act=inviteList]').scrollIntoView({block:'center'})"); await pg.tap('[data-act=inviteList]'); await W(500); await SH('8'); print('  ',(await E("document.getElementById('mbox').innerText")).replace('\n',' | ')[:420]); await pg.tap('#mbox .opt:not([disabled])'); await W(500); ok(await E("Ops.mine(o=>o.k==='envoy'&&o.deal==='join').length")==1,'invitation sent from the pact list')
        # ally out of reach
        await E("G.dip.allies.push([G.player,cidx('KOS')]); Pass.dirty(); UI.close(); UI.cdTab='Diplomacy'; countryDialog(cidx('KOS'))"); await W(450); await SH('9'); print('  ',(await E("document.getElementById('mbox').innerText")).split('Spies')[1][:330].replace('\n',' | ')); await pg.tap('[data-a=goto]'); await W(300); ok('Albania' in await E("document.querySelector('#mbox h2').innerText"),'one tap to Albania\'s page')
        print('errors',errs[:5]); await b.close()
    srv.terminate()
asyncio.run(main())
