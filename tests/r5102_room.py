# version 5.10.2: everything has its place. Slips never stand over the keys at the left, notes hold their words, a card with a choice shows the choice, its numbers and both keys together,
# no page of a panel has words over words, the strait and "Ask them to join" ask first, land that is asked for has a white edge
#   python3 tests/r5102_room.py [upright]      GAME_DIR: another copy of the game
import sys,os,asyncio,subprocess,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from screen import PORT,SEED,READY
from playwright.async_api import async_playwright
GAME=os.environ.get('GAME_DIR',os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); UP='upright' in sys.argv; bad=0
def ok(c,t):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+t,flush=True)
JS='''window.q=c=>cidx(c);window.off=()=>{clearTimeout(UI.cardT);UI.cards.length=0;UI.held.length=0;UI.cardOpen=false;UI.closeDialog();clearTimeout(UI.cardT);UI.close();hideCard();Slip.clear();$('toasts').innerHTML=''};window.nap=t=>new Promise(r=>setTimeout(r,t));
window.box=e=>[e.offsetLeft,e.offsetTop,e.offsetLeft+e.offsetWidth,e.offsetTop+e.offsetHeight];
window.slip=(t,n,o)=>Slip.show({t,ic:'k_war',l:Array.from({length:n},(_,i)=>({k:'t',n:'Thing '+i,from:i,to:i+5})),w:[{t:'by 1 Jan 2027, about',l:[{k:'t',n:'Output',from:4,to:3}]}],note:'Most countries see no reason for this war, and they will say so.'},{own:1,...o});
// words that lie on other words or leave their line: every pair of texts beside each other in one row of a page
window.clash=b=>{const out=[],R=e=>{const g=document.createRange();g.selectNodeContents(e);return g.getBoundingClientRect()};for(const row of b.querySelectorAll('.ln,.row,.cl>div,.ctabs,#pnav')){if(!row.offsetParent)continue;const l=[...row.children].filter(e=>e.offsetParent&&e.textContent.trim()&&!e.matches('.btns')).map(e=>[e.textContent.trim().slice(0,30),R(e)]);
 for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){const [a,x]=l[i],[c,y]=l[j];if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1.5&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>3)out.push(a+' / '+c)}}return out};0'''
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); pg=await (await b.new_context(viewport={'width':390,'height':844} if UP else {'width':844,'height':390},has_touch=True,is_mobile=True,service_workers='block')).new_page(); errs=[]; E=pg.evaluate
            pg.on('pageerror',lambda e: errs.append(str(e)))
            await pg.add_init_script(SEED+";try{localStorage.setItem('eu2026.guide','done')}catch(e){}"); await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function(READY,timeout=60000); await E(JS)
            await E("()=>{newGame('TUR','normal',2026);enterGame(false);UI.eventCard=()=>{};for(let i=0;i<4;i++)tickDay();off();GoalLine._k=0;updateTop();return nap(300)}")
            r=await E("()=>{slip('First',5);const a=[box($('res'))[3]];slip('Second',5);a.push(box($('res'))[3]);slip('Third with an Undo',5,{undo:()=>''});a.push(box($('res'))[3]);slip('Last',5);a.push(box($('res'))[3]);return [a,$('selt').offsetTop,!!$('res').querySelector('.ud'),$('res').querySelector('.mo')?.textContent,$('res').querySelectorAll('.rr').length,$('goal').offsetHeight>0]}")
            ok(max(r[0])<=r[1]-6 and r[2] and 'more' in (r[3] or '') and r[4]>=1 and r[5],f'slips end above Select, the line with Undo stays, the rest is counted {r}')
            await E("off()"); g=await E("(()=>{const g=$('goal'),b=box(g),x=b[0]+60,out=[];for(let y=b[1]+1;y<b[3];y+=3){const [cx,cy]=document.documentElement.classList.contains('portrait')?[innerWidth-y,x]:[x,y],e=document.elementFromPoint(cx,cy);if(!g.contains(e))out.push(y-b[1]+' '+(e&&e.className))}return out})()"); ok(not g,f'the whole goal line can be tapped {g}')
            r=await E("()=>{const out=[];for(const t of ['Short one','Germany and 19 others put sanctions on us and nobody knows what will come of it in the end','A longer one: the harvest failed in the south and bread costs more than ever before, say the papers']){$('toasts').innerHTML='';UI.say(t,'bad',5);const e=$('toasts').firstChild,g=document.createRange();g.selectNodeContents(e);const a=g.getBoundingClientRect(),b=e.getBoundingClientRect();out.push(a.top>=b.top-1&&a.bottom<=b.bottom+1&&a.left>=b.left-1&&a.right<=b.right+1)}UI.say('two','info',5);out.push([...$('toasts').children].filter(e=>e.offsetHeight).length===1);return out}"); ok(all(r),f'notes hold their words, one at a time {r}')
            # cards with a choice, by real taps
            async def pick(name,js):
                await E("()=>{off();return nap(60)}"); await E(js); await E("()=>{UI.openedAt=0;return nap(60)}")
                see=lambda: E("()=>{const m=$('mbox'),k=m.querySelector('.keys'),R=e=>e.getBoundingClientRect(),up=document.documentElement.classList.contains('portrait'),inn=e=>{const a=R(e),b=R(m);return e.offsetParent&&a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1},c=m.querySelector('.chs'),on=c&&!c.hidden?c:m.querySelector('.cc .on');return [!!on&&inn(on),[...k.children].filter(e=>!e.hidden).every(inn),m.querySelector('.cf').offsetParent&&m.querySelector('.cl')&&!inn(m.querySelector('.cl'))?1:0,!!(c&&!c.hidden),on?on.innerText.replace(/\\n/g,' '):m.innerText.slice(0,200)]}")
                a=await see(); ok(a[0] and a[1] and a[2]==0,f'{name}: choice and numbers and keys in sight {a}')
                if a[3]:
                    await pg.locator('#mbox .chs').tap(); await E("nap(450)"); n=await E("document.querySelectorAll('#mbox .cc .ln').length"); await E("UI.openedAt=0"); o=pg.locator('#mbox .cc .ln:not([disabled])').nth(n-1 if n<3 else 2); w=(await o.locator('.grow').inner_text()).split('\n')[0]; await o.tap(); await E("nap(80)"); c=await see(); ok(w in c[4] and c[0] and c[2]==0,f'{name}: another choice by a tap, "{w}" stands in the row {c}')
            await pick('found a party',"Cards.country('plant',q('GRC'),{},()=>{})"); await pick('aid',"Cards.country('aid',q('GRC'),{},()=>{})"); await pick('tariff',"Cards.country('tariff',q('GRC'),{},()=>{})"); await pick('stop selling',"Cards.country('stopsell',q('GRC'),{},()=>{})")
            r=await E("(()=>{const t=ASK.stopSet({c:q('GRC')});return [t.v,t.c.find(x=>x.v===t.v).f]})()"); ok(r[1]!='none now',f'Stop selling starts with something we sell {r}')
            r=await E("()=>{off();const c=q('RUS'),s=Strait.of(G.player)[0],a=Pol.rel(G.player,c);ACT.straitFor({c,s});return nap(60).then(()=>[Pol.rel(G.player,c)===a,!!$('mbox').querySelector('.keys'),Strait.rule(G.player,s,c),/undefined/.test($('mbox').innerText)])}"); ok(r==[True,True,0,False],f'the strait asks first {r}')
            await pick('strait',"ACT.straitFor({c:q('RUS'),s:Strait.of(G.player)[0]})")
            r=await E("()=>{off();const n=G.ops?G.ops.length:0;ACT.uniteAsk({c:q('AZE')});return nap(60).then(()=>[$('mbox').querySelector('h2').innerText,(G.ops?G.ops.length:0)-n])}"); ok('join us' in r[0] and r[1]==0,f'Ask them to join asks first {r}')
            r=await E("()=>{const go=()=>{};off();TableUI.ask('x','<p></p>',[['Attack','',go,''],['Not now','',null,'pri']]);const a=[...$('mbox').querySelectorAll('.keys button')].map(b=>b.className);TableUI.ask('x','<p></p>',[['Attack','',go,'pri'],['Not now','',null,'']]);return [a,[...$('mbox').querySelectorAll('.keys button')].map(b=>b.className)]}"); ok(r==[['pri',''],['','pri']],f'a bad attack: Cancel is the bright key {r}')
            # words over words, on every page of every panel and every tab of a country
            r=await E("async()=>{const out=[];off();for(const c of ['TUR','POL','UKR']){newGame(c,'normal',2026);enterGame(false);UI.eventCard=()=>{};for(let i=0;i<9;i++)tickDay();off();for(const t in UI.PAGES){if(t==='events'&&!UI.PAGES[t])continue;UI.close();UI.open(t);for(let i=0;i<UI.PAGES[t].length;i++){UI.page=i;UI.render();for(const x of clash($('panel')))out.push(c+' '+UI.PAGES[t][i][0]+': '+x)}}UI.close();for(const k of ['GRC','RUS']){if(k===c)continue;countryDialog(q(k));for(const n of [...document.querySelectorAll('.ctabs button')].map(b=>b.dataset.t)){UI.cdTab=n;countryDialog(q(k));for(const x of clash($('mbox')))out.push(c+' '+k+' '+n+': '+x)}UI.closeDialog()}await nap(0)}return [...new Set(out)]}"); ok(not r,f'no words over words on any page {len(r)} {r[:12]}')
            r=await E("()=>{UI.open('society','Draft');UI.page=0;UI.render();return [...$('pbody').children].filter(e=>e.hasAttribute('hidden')?e.getClientRects().length:0).length}"); ok(r==0,'no curve without a name under another page')
            # land that is asked for: its edge is white, on the picture itself
            r=await E("async()=>{off();const c=q('RUS'),P=G.player,cl={c:P,t:c,kind:'any',scope:'region',region:M.region[M.countries[c].cap]};Cards.show(()=>CCARD.claimOf(c,{kind:'any',scope:'region',region:cl.region},'x','y.'),{},()=>{});await nap(1200);const a=[!!R.want&&R.want.size,Look2.stake];UI.closeDialog();await nap(500);return [...a,!!R.want,Look2.stake]}"); ok(r[0]>0 and r[1] and not r[2] and not r[3],f'a claim shows its land with an edge before the decision, and it goes again {r}')
            ok(await E("(newGame('POL','normal',2026),dateStr(G.wars.find(w=>w.start<0).start))")=='24 Feb 2022','the war in Ukraine began on 24 February 2022')
            ok(not errs,'no errors on the screen '+' | '.join(errs[:3])); await b.close()
    finally: srv.kill()
asyncio.run(main()); print('errors',bad); sys.exit(bad>0)
