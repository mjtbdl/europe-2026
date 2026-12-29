"""The map of 2.1: friends and enemies light up, names of regions and mountains, a town under a brigade keeps its name. python3 tests/map_t.py  (GAME_DIR, CHROME)"""
import asyncio, os, subprocess, time
from playwright.async_api import async_playwright
from screen import PORT, SEED, READY, lead
G = os.environ.get('GAME_DIR', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); bad = 0
def ok(c, t):
    global bad; print(('PASS ' if c else 'FAIL ') + t); bad += not c
AT = "window.at=(x,y,s)=>{View.s=s*View.dpr;View.x=x-View.w/2/View.s;View.y=y-View.h/2/View.s;clampView();R.dirty=R.jump=true;wake()}"
async def main():
    s = subprocess.Popen(['python3', '-m', 'http.server', PORT], cwd=G, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); err = []
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            g = await (await b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True)).new_page(); g.on('pageerror', lambda e: err.append(str(e))); await g.add_init_script(SEED); await g.add_init_script("localStorage.setItem('eu2026.guide','done')")
            await g.goto(f'http://localhost:{PORT}/index.html'); await g.wait_for_function(READY, timeout=60000); await lead(g, 'Türkiye'); await g.wait_for_timeout(900)
            await g.evaluate("document.querySelector('#mbox .opt:last-child')?.click()"); await g.wait_for_timeout(700); await g.evaluate(AT)
            role = "Look2.M.roles[cidx('%s')]"
            await g.evaluate("at(2700,2300,.5);countryDialog(cidx('POL'))"); await g.wait_for_timeout(900)
            r = await g.evaluate("[Look2.ties," + ','.join(role % c for c in ['POL', 'LTU', 'EST', 'DEU']) + ",document.querySelector('#mbox .ties').textContent]")
            ok(r[:5] == [1, 1, 2, 2, 0] and 'Lithuania' in r[5], f'the page of Poland lights its allies {r}')
            await g.evaluate("countryDialog(cidx('RUS'))"); await g.wait_for_timeout(500); r = await g.evaluate("[" + role % 'UKR' + ',' + role % 'BLR' + "]"); ok(r == [4, 2], f'Russia: Ukraine is the enemy, Belarus an ally {r}')
            await g.evaluate("UI.closeDialog()"); await g.wait_for_timeout(900); ok(await g.evaluate("Look2.ties") == 0, 'closing the page puts the colours back')
            await g.evaluate("showHex(R.selHex=M.countries[cidx('UKR')].cap);wake()"); await g.wait_for_timeout(900); ok(await g.evaluate("Look2.ties===1&&" + role % 'RUS' + "===4"), 'a tap on a place in Ukraine lights Russia')
            await g.evaluate("showHex(R.selHex=M.countries[G.player].cap);wake()"); await g.wait_for_timeout(900); ok(await g.evaluate("Look2.ties") == 0, 'our own land lights nothing')
            await g.evaluate("hideCard();R.selHex=-1;at(1300,2700,1.05)"); await g.wait_for_timeout(600); n = await g.evaluate("Marks2.gn.map(g=>g.q.name)"); ok(1 <= len(n) <= 14 and 'Brittany' in n, f'names of regions from near: {n}')
            await g.evaluate("at(1300,2700,.29)"); await g.wait_for_timeout(500); ok(await g.evaluate("!Marks2.gn"), 'none from far')
            # the three levels of 5.3
            await g.evaluate("window.has=k=>Marks2.boxes.some(b=>String(b[4]).startsWith(k));window.names=()=>[...Marks2.names.keys()].map(c=>M.countries[c].a3);window.near=(c,s)=>{const h=M.countries[cidx(c)].cap;at(hx(h),hy(h),s)};0")
            await g.evaluate("near('DEU',.25)"); await g.wait_for_timeout(600); r = await g.evaluate("[names(),has('town'),Marks2.stacks.length]"); ok({'DEU', 'POL', 'FRA'} <= set(r[0]) and not r[1] and not r[2], f'top level: names of countries, no towns, no brigades {r}')
            await g.evaluate("near('CHE',.7)"); await g.wait_for_timeout(600); r = await g.evaluate("[names(),has('town'),has('geo')]"); ok('CHE' in r[0] and not {'DEU', 'FRA', 'ITA', 'AUT'} & set(r[0]) and r[1] and r[2], f'middle level: towns and regions, of the countries only small ones without room on top {r}')
            await g.evaluate("near('CHE',1.7)"); await g.wait_for_timeout(600); r = await g.evaluate("names()"); ok(not r, f'close level: no names of countries {r}')
            await g.evaluate("near('TUR',.45)"); await g.wait_for_timeout(600); n = await g.evaluate("(()=>{const s=new Set(),put=Signs.put;Signs.put=function(c,g,h,...a){s.add(cname(G.ctrl[h]));return put.call(this,c,g,h,...a)};__redraw();Signs.put=put;return [...s]})()"); ok(n == ['Türkiye'], f'from far only our own signs {n}')
            await g.evaluate("near('GRC',.9);window.p=M.places.filter(p=>p.p<3e5&&M.countries[G.owner[p.i]].cap!==p.i).map(p=>p.n)"); await g.wait_for_timeout(600); q = "Marks2.boxes.filter(b=>String(b[4]).startsWith('dot')).map(b=>b[4].slice(3)).filter(n=>p.includes(n)).length"; r = [await g.evaluate(q)]; await g.evaluate("near('GRC',1.6)"); await g.wait_for_timeout(600); r.append(await g.evaluate(q)); ok(r[0] == 0 and r[1] > 0, f'small towns only from near {r}')
            await g.evaluate("near('DEU',.6)"); await g.wait_for_timeout(600); r = await g.evaluate("(async()=>{const out=[];let w=0;for(let s=.6;s>.24;s*=.96){const c=M.countries[cidx('DEU')].cap;View.s=s*View.dpr;View.x=hx(c)-View.w/2/View.s;View.y=hy(c)-View.h/2/View.s;clampView();R.dirty=true;draw();w=Math.max(w,Marks2.ms);out.push(names().length)}return [out[0],out.at(-1),Math.round(w)]})()"); ok(r[1] >= 6, f'zooming out in one movement brings the names of countries back at once (names before, after, slowest picture in ms) {r}')
            await g.evaluate("setMode(4);at(1300,2700,1.05)"); await g.wait_for_timeout(500); ok(await g.evaluate("!Marks2.gn"), 'none in the other kinds of the map'); await g.evaluate("setMode(0)")
            await g.evaluate("at(2900,3900,1.3)"); await g.wait_for_timeout(600); ok(await g.evaluate("(()=>{const h=M.countries[cidx('GRC')].cap,x=(hx(h)-View.x)*View.s,y=(hy(h)-View.y)*View.s;return Marks2.stacks.some(s=>Math.abs(s.x-x)<30&&Math.abs(s.y-y)<30)&&Marks2.boxes.some(b=>b[4]==='town'&&Math.abs(b[0]+b[2]/2-x)<90&&Math.abs(b[1]+b[3]/2-y)<30)})()"), 'Athens keeps its name under a brigade')
            c = await g.evaluate("(()=>{const l=[];baseBorders().forEach((s,a)=>{for(const b of s)if(a<b)l.push([apart(hexOf(defOf(a).mapColour),hexOf(defOf(b).mapColour)),M.countries[a].a3,M.countries[b].a3])});return l.sort((x,y)=>x[0]-y[0])[0]})()"); ok(c[0] >= 12, f'neighbours have different colours, the closest are {c}')
            await b.close()
    finally: s.terminate()
    ok(not err, f'no errors {err[:3]}')
asyncio.run(main()); raise SystemExit(bad > 0)
