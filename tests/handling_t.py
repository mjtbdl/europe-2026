"""The hand on the map of 2.2: look around while a card is open, undo of plans, programmes and laws, flick, double tap, the same view after closing, saves with an open card.
python3 tests/handling_t.py  (GAME_DIR, CHROME, PICS=folder for pictures)"""
import asyncio, os, re, glob, subprocess, time
from playwright.async_api import async_playwright
from screen import PORT, SEED, READY, CONT, lead
G = os.environ.get('GAME_DIR', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); PICS = os.environ.get('PICS'); bad = 0
def ok(c, t):
    global bad; print(('PASS ' if c else 'FAIL ') + t); bad += not c
def deeds():
    src = {f: open(f).read() for f in glob.glob(G + '/*.js')}; body = src[os.path.join(G, 'cards.js')].split('const DEED = {')[1].split('\n};')[0]
    have = set(re.findall(r'^  (\w+): ', body, re.M)); used = set(x for s in src.values() for x in re.findall(r"deed\('(\w+)'", s))
    ok(used <= have and len(used) > 30, f'every button of a card has its deed ({len(used)}), missing: {used - have}'); ok(have <= used, f'no deed without a button: {have - used}')
CARD = """(()=>{const a=cidx('GRC'),b=cidx('BGR');UI.eventCard({kind:'war',title:'Greece asks for our help',text:'Bulgaria attacks Greece.',hex:M.countries[a].cap,options:[{label:'Join',effect:'War',fn:deed('joinAlly',a,b)},{label:'Refuse',effect:'Relations fall',fn:deed('rel',a,-8)}]})})()"""
VIEW = "[Math.round(View.x),Math.round(View.y),+View.s.toFixed(4)]"
LOOK = "(()=>{const P=G.player;return JSON.stringify([G.so[P].stab,G.so[P].grp,(G.so[P].grpMod||[]).map(v=>+(v||0).toFixed(6)),[...G.dip.rel],[...G.dip.base],G.ec[P].plans,G.ec[P].progs.length,G.res.run,G.ops],(k,v)=>typeof v==='number'?+v.toFixed(6):v)})()"
async def main():
    s = subprocess.Popen(['python3', '-m', 'http.server', PORT], cwd=G, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); err = []
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            g = await (await b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True)).new_page(); g.on('pageerror', lambda e: err.append(str(e))); await g.add_init_script(SEED); await g.add_init_script("localStorage.setItem('eu2026.guide','done')")
            ev, m, w = g.evaluate, g.mouse, g.wait_for_timeout
            async def pic(n):
                if PICS: await g.screenshot(path=f'{PICS}/{n}.png')
            async def drag(x0, y0, x1, y1, rest=0, n=6):
                await m.move(x0, y0); await m.down()
                for i in range(1, n + 1): await m.move(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); await w(12)
                if rest: await w(rest)
                await m.up()
            async def tap(x, y): await m.move(x, y); await m.down(); await m.up()
            async def place(a3): return await ev(f"(()=>{{const h=M.countries[cidx('{a3}')].cap;return w2s(hx(h),hy(h)).map(v=>v/View.dpr)}})()")
            async def answer(t): await g.locator('#mbox .opt', has_text=t).first.click(); await w(400)
            await g.goto(f'http://localhost:{PORT}/index.html'); await g.wait_for_function(READY, timeout=60000); await lead(g, 'Türkiye'); await w(900); await answer('Take command'); await w(500)

            # a card is open
            await ev(CARD); await w(700); v = await ev(VIEW); await drag(300, 200, 200, 150, 120); await w(100); ok(await ev(VIEW) != v and await ev('UI.cardOpen'), 'the map moves while a decision is open')
            v = await ev(VIEW); await m.move(200, 200); await m.wheel(0, -300); await w(200); ok((await ev(VIEW))[2] > v[2], 'and comes closer')
            await tap(36, 300); await w(200); ok(await ev("$('modes').classList.contains('show')"), 'the key Map works'); await pic('modes'); await g.locator('#modes [data-m="3"]').click(); await w(300); ok(await ev('View.mode') == 3, 'another kind of map'); await ev('setMode(0)')
            await tap(36, 355); await tap(115, 355); await w(400); ok(await ev("UI.paused&&!$('speeds').classList.contains('show')&&UI.cardOpen"), 'the other keys wait')
            await w(300); await ev("centerOn(M.countries[cidx('BGR')].cap,.8)"); await w(300)
            await g.locator('#mbox .look').click(); await w(300); ok(await ev("!$('mbox').offsetWidth&&$('mback').offsetWidth>0&&UI.cardOpen"), 'the card is put aside'); await pic('aside')
            x, y = await place('BGR'); await tap(x, y); await w(500); ok(await ev("R.selHex===M.countries[cidx('BGR')].cap&&$('card').classList.contains('show')"), 'a tap says what is there'); await pic('place')
            await ev("centerOn(M.countries[cidx('BGR')].cap,.4)"); await w(500); r = await ev("(()=>{const b=R.labelHits.find(b=>b[0]===cidx('BGR'));return b&&[(b[1]+b[3])/2,(b[2]+b[4])/2]})()"); await tap(*r); await w(700); ok(await ev("$('mbox').textContent.includes('Bulgaria')&&!UI.cardOpen&&UI.cards.length===1"), 'a name opens the page of that country'); await pic('country')
            await g.locator('#mbox .mx').first.click(); await w(600); ok(await ev("UI.cardOpen&&!!$('mbox').offsetWidth"), 'after it the decision is back'); await pic('card')
            await g.locator('#mbox .look').click(); await w(200); await g.locator('#mback').click(); await w(500); ok(await ev("UI.cardOpen&&!!$('mbox').offsetWidth&&!$('mback').offsetWidth"), 'the key brings the card back')

            # the game is saved with the card
            v = await ev('(Here.keep(),localStorage.getItem(Here.KEY))'); await ev('setMode(5)'); await w(900); await ev('Save.save({cloud:false})'); r0 = await ev("Pol.rel(G.player,cidx('GRC'))"); await g.reload(); await g.wait_for_function(READY, timeout=60000); await w(500); await g.locator(CONT).click(); await w(900)
            ok(await ev("UI.cardOpen&&UI.cur.title==='Greece asks for our help'"), 'after closing the game the same decision is open'); ok(await ev('View.mode') == 5, 'and the same kind of map'); await answer('Refuse'); ok(abs(await ev("Pol.rel(G.player,cidx('GRC'))") - max(-100, r0 - 8)) < .01, 'its button does what it says')
            await ev("setMode(0);View.s=.9;centerOn(M.countries[cidx('POL')].cap,.9)"); await w(1200); v = await ev(VIEW); await ev('Save.save({cloud:false})'); await g.reload(); await g.wait_for_function(READY, timeout=60000); await w(500); await g.locator(CONT).click(); await w(900); u = await ev(VIEW)
            ok(all(abs(a - c) < 3 for a, c in zip(u, v)), f'the same place and zoom {v} {u}')
            n = await ev("""(()=>{const P=G.player,a=cidx('GRC'),b=cidx('BGR');DEED.joinAlly;const cards=[];const old=UI.eventCard;UI.eventCard=e=>{cards.push(e)};try{Will.wars&&0;WarEnd.open({how:'white',foe:b,hex:-1,days:9,from:0,hexes:{},people:{},men:null,home:[],places:{}});}finally{UI.eventCard=old}return cards.map(e=>!!Desk.pack(e))})()"""); ok(n == [True], 'the card at the end of a war can be saved')

            # flick and double tap
            await ev("$('toasts').innerHTML='';Slip.clear();centerOn(M.countries[cidx('POL')].cap,.9)"); await w(300)
            await drag(400, 250, 300, 220); a = await ev(VIEW); await w(150); c = await ev(VIEW); await w(1800); d = await ev(VIEW); await w(300); ok(c[0] > a[0] and d[0] > c[0] and not await ev('Glide.on') and await ev(VIEW) == d, f'a flick lets the map glide, then it rests {a} {c} {d}')
            await drag(300, 220, 400, 250, 120); a = await ev(VIEW); await w(300); ok(await ev(VIEW) == a, 'a finger that stops first moves nothing more')
            await drag(400, 250, 300, 220); await w(40); await tap(300, 200); a = await ev(VIEW); await w(400); ok(await ev(VIEW) == a and not await ev("$('card').classList.contains('show')"), 'a touch stops it and is no tap')
            await ev("centerOn(M.countries[cidx('POL')].cap,.9)"); await w(500); h = await ev("(()=>{for(let y=80;y<300;y+=7)for(let x=80;x<500;x+=7){const h=hexAtScreen(x,y);if(h>=0&&M.ctype[h]===2&&!boxAt(x,y)&&labelAt(x,y)<0)return [x,y,h]}})()"); x, y, h = h
            await tap(x, y); ok(await ev('R.selHex') == h, 'one tap acts at once'); await w(60); await tap(x, y); await w(500); ok(abs(await ev('View.s') - 1.8) < .02 and await ev(f'hexAtScreen({x},{y})') == h and not await ev("$('card').classList.contains('show')"), 'two taps bring the map closer at that place, without the card')
            await ev("centerOn(M.countries[cidx('POL')].cap,.35)"); await w(500); r = await ev("(()=>{const b=R.labelHits.find(b=>b[0]===cidx('POL'));return [(b[1]+b[3])/2,(b[2]+b[4])/2]})()")
            await tap(*r); await w(60); await tap(*r); await w(500); ok(abs(await ev('View.s') - .7) < .02 and not await ev("$('modal').classList.contains('show')"), 'two taps on a name too')
            await w(300); r = await ev("(()=>{const b=R.labelHits.find(b=>b[0]===cidx('POL'));return [(b[1]+b[3])/2,(b[2]+b[4])/2]})()"); await tap(*r); await w(600); ok(await ev("$('modal').classList.contains('show')"), 'one tap opens the page'); await tap(150, 200); await w(600); ok(not await ev("$('modal').classList.contains('show')"), 'a tap beside a page closes it')

            # undo
            async def undo():
                r = await ev("(()=>{const u=document.querySelector('#res .rs:not(.fold) .ud');if(!u)return null;const q=u.getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2]})()")
                if not r: return False
                await w(450); await tap(*r); await w(250); return True
            for n, js in [('a plan', "Act.tap('plan',{k:'kin'})"), ('a programme', "(()=>{const t=Object.keys(PROG).find(t=>Econ.canProg(G.player,t,'national').ok);Act.tap('prog',{t,s:'national'})})()"), ('a law', "Act.tap('law',{i:G.so[G.player].law+1})")]:
                await ev('Slip.clear()'); 
                if n == 'a law': await ev("G.so[G.player].warSup=90;G.so[G.player].ohal=50")
                a = await ev(LOOK); await ev(js); c = await ev(LOOK); await w(300); await pic('undo'); u = await undo(); d = await ev(LOOK); ok(u and c != a and d == a, f'undo of {n}'); 
            await ev("Slip.clear();Econ.setPlans(G.player,['military','industry'])"); a = await ev(LOOK); await ev("Act.tap('plan',{k:'military'})"); c = await ev(LOOK); await w(200); await undo(); import json; A, D = json.loads(a), json.loads(await ev(LOOK)); f = lambda z: sorted(map(str, z)); ok(c != a and A[:5] == D[:5] and f(A[5]) == f(D[5]) and f(A[7]) == f(D[7]), 'undo of a dropped plan gives stability and groups back')
            await ev("Slip.clear()"); a = await ev(LOOK); await ev("Act.tap('plan',{k:'energy'});Act.tap('plan',{k:'energy'});Act.tap('plan',{k:'energy'})"); await w(200); await undo(); ok(await ev(LOOK) == a, 'three quick taps go back together')
            await ev("Slip.clear();Act.tap('law',{i:G.so[G.player].law+1})"); await w(200); await ev("G.ops=[]"); await undo(); ok('Too late' in await ev("$('toasts').textContent"), 'a law that is decided stays')
            await b.close()
    finally: s.terminate()
    ok(not err, f'no errors {err[:3]}')
deeds(); asyncio.run(main()); raise SystemExit(bad > 0)
