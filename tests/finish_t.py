"""The screen of 2.3: the window for city names, "Set taxes", the price of a war, "Ask to join", the card of brigades. python3 tests/finish_t.py [upright]  (GAME_DIR, CHROME)"""
import asyncio, os, subprocess, sys, time
from playwright.async_api import async_playwright
from screen import PORT, SEED, READY, lead
G = os.environ.get('GAME_DIR', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); UP = 'upright' in sys.argv; SHOTS = os.environ.get('SHOTS'); bad = 0
def ok(c, t):
    global bad; print(('PASS ' if c else 'FAIL ') + t); bad += not c
# the middle of an element or a hex, where a finger has to go (the game turns itself when the phone is upright)
MID = "q=>{const e=document.querySelector(q);e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}"
HEX = "h=>{const [x,y]=w2s(hx(h),hy(h)).map(v=>v/View.dpr);return ROT.on?[innerWidth-y,x]:[x,y]}"
async def main():
    s = subprocess.Popen(['python3', '-m', 'http.server', PORT], cwd=G, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); err = []
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            g = await (await b.new_context(viewport={'width': 390, 'height': 844} if UP else {'width': 844, 'height': 390}, has_touch=True)).new_page(); E = g.evaluate; g.on('pageerror', lambda e: err.append(str(e))); await g.add_init_script(SEED); await g.add_init_script("localStorage.setItem('eu2026.guide','done')")
            await g.goto(f'http://localhost:{PORT}/index.html'); await g.wait_for_function(READY, timeout=60000); await lead(g, 'Türkiye'); await g.wait_for_timeout(900); await E("document.querySelector('#mbox .opt:last-child')?.click()"); await g.wait_for_timeout(600)
            async def tap(q): await g.wait_for_timeout(450); await g.touchscreen.tap(*(await E(MID, q) if isinstance(q, str) else q)); await g.wait_for_timeout(500)
            async def shot(n):
                if SHOTS: await g.screenshot(path=f'{SHOTS}/{n}{"_up" if UP else ""}.png')
            # taxes
            await E("UI.open('economy','Budget')"); drag = "d=>{const e=document.getElementById('b_tax');e.value=+e.value+d;Slide.move(e);Slide.set(e)}"; tax = "G.ec[G.player].tax"; t0 = await E(tax)
            await E(drag, 3); ok(await E(tax) == t0 and await E("document.querySelector('[data-act=taxSet]').textContent") == f'Set taxes to {t0 + 3}%', 'the finger only chooses'); await shot('tax')
            await tap('[data-act=taxSet]'); ok(await E(tax) == t0 + 3 and await E("!document.querySelector('[data-act=taxSet]')"), '"Set taxes" sets them'); await tap('[data-act=taxBack]'); ok(await E(tax) == t0 and await E("!document.querySelector('[data-act=taxBack]')"), 'one key takes them back')
            await E(drag, 2); await tap('[data-act=taxDrop]'); ok(await E(tax) == t0 and await E("Slide.draft") is None, '"Stay" forgets the choice')
            await E(drag, 2); await tap('[data-act=taxSet]'); await E("UI.close();while(dateOf(G.day).getUTCDate()!==1)tickDay();UI.closeDialog();UI.cards.length=0;UI.cardOpen=false;UI.open('economy','Budget')"); ok(await E(tax) == t0 + 2 and await E("!Slide.taxBack()"), 'from the 1st on they count, and cannot be taken back')
            # blocs
            await E("G.dip.blocs.length||G.dip.blocs.push({id:1,name:'Test Pact',kind:'defence',founder:cidx('ITA'),members:[cidx('ITA'),cidx('ESP'),cidx('FRA')]})"); await E("UI.open('diplomacy','Blocs')"); r = await E("[...document.querySelectorAll('[data-act=joinBloc]')].map(b=>[b.parentElement.innerText,Pol.blocAnswer(G.player,G.dip.blocs.find(x=>x.id===+b.dataset.id)).ok])"); ok(len(r) > 0 and all(('likely accept' if a else 'would refuse now') in t for t, a in r), f'"Ask to join" says what they would answer ({len(r)} blocs)'); await shot('blocs')
            n = await E("(()=>{const P=G.player,B=G.dip.blocs.find(b=>!b.members.includes(P));for(const m of B.members)Pol.addRel(P,m,200);const a=Pol.blocAnswer(P,B).ok;Ops.resolve({k:'askJoin',c:P,b:B.id});return [a,B.members.includes(P)]})()"); ok(n == [True, True], 'and the answer keeps to it')
            # war
            await E("UI.close();Slip.clear();UI.cdTab='Pressure';countryDialog(cidx('GRC'))"); ok(await E("!document.querySelector('#mbox .warn')"), 'the first key of a war is not red'); await tap('#mbox [data-a=war]'); await shot('war')
            r = await E("[...document.querySelectorAll('#mbox .rr .rn')].map(e=>e.textContent)"); ok(len(r) >= 5 and 'Sanctions on us' in r and await E("document.querySelectorAll('#mbox .warn').length") == 1, f'its price stands in rows: {r}')
            w = await E("Pol.warPrice(G.player,cidx('GRC'))"); await tap('#yes'); n = await E("(()=>{const P=G.player,w=findWar(P,cidx('GRC'));return [!!w,Will.role(w,P).v,Will.role(w,cidx('GRC')).v,G.dip.sanc.filter(s=>s[1]===P).map(s=>s[0]),enemiesOf(P)]})()"); ok(n[0] and max(abs(a - b) for a, b in zip(n[1:3], w['will'])) <= 1 and abs(len(n[3]) - w['sanc']['n']) <= 8 and set(n[4]) <= {*(x['k'] for x in w['help']), await E("cidx('GRC')")}, f'and it was right: will {n[1:3]}, {len(n[3])} sanctions, about {w["sanc"]["n"]} expected')
            # the card of brigades
            await E("UI.closeDialog();UI.close();UI.cards.length=0;UI.cardOpen=false;$('modal').classList.remove('show');Slip.clear();window.U=G.units.filter(u=>u.c===G.player&&!u.sail&&hx(u.h)>2900)[0].h;View.s=1.2*View.dpr;View.x=hx(U)-690*View.dpr/View.s;View.y=hy(U)-200*View.dpr/View.s;clampView();R.dirty=R.jump=true;wake()"); await g.wait_for_timeout(500)
            await tap(await E(HEX, await E("U"))); await g.wait_for_timeout(500); r = await E("[R.sel.size,w2s(hx(U),0)[0]+2*M.HEX*View.s,freeWidth(),View.w]"); ok(r[0] > 0 and r[1] <= r[2] < r[3], f'brigades under the card come out, with the land around them {r}'); await shot('card')
            q = await E(HEX, await E("U")); c = await g.context.new_cdp_session(g); pt = lambda d: [{'x': q[0] + d, 'y': q[1] + d}]; vis = "getComputedStyle(document.getElementById('card')).visibility"
            await c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pt(0)}); await c.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pt(20)}); await g.wait_for_timeout(100); a = await E(vis); await c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await g.wait_for_timeout(200); ok([a, await E(vis)] == ['hidden', 'visible'], 'while an order is drawn the card makes room')
            # a new name
            await E("R.sel.clear();hideCard();Slip.clear();window.H=M.places.find(p=>p.n==='Thessaloniki').i;G.owner[H]=G.ctrl[H]=G.player;hexListsDirty();dirtyMap=true;R.selHex=H;showHex(H);centerOn(H,1.6*View.dpr)"); await tap('#card [data-c=name]'); await tap('#mbox [data-i="0"]'); ok(await E("M.placeAt.get(H).n") == 'Selanik' and 'Selanik' in await E("document.querySelector('#card h4').textContent"), 'one tap gives the name our people use'); await shot('named')
            await tap('#card [data-c=name]'); await tap('.nm-in input'); await g.keyboard.type('Yeni Liman'); await shot('names'); fs = await E("parseFloat(getComputedStyle(document.querySelector('.nm-in input')).fontSize)"); await g.keyboard.press('Enter'); await g.wait_for_timeout(300); ok(await E("M.placeAt.get(H).n") == 'Yeni Liman' and fs >= 16, 'and one of our own can be written')
            await b.close()
    finally: s.terminate()
    ok(not err, f'no errors {err[:3]}')
asyncio.run(main()); raise SystemExit(bad > 0)
