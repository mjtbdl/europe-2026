# release 1, packages 3 and 4, screen: every action shows what it changed. The slip at the top left, the Journal, the forecasts, reports
#   python3 tests/r1_results_ui.py [upright] [list] [only NAME ...]      names: actions country local cards orders sliders fast place taps journal report
# list: prints every action with the rows of its slip (for the list of actions in the report)
from screen import PORT, SEED, READY, CONT, lead
import os, sys, asyncio, subprocess, time, json, re
from playwright.async_api import async_playwright
TESTS=os.path.dirname(os.path.abspath(__file__)); GAME=os.environ.get('GAME_DIR') or '/home/claude/dev/game'; CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
SHOTS=os.path.join(TESTS,'out','shots','r3_'); os.makedirs(os.path.dirname(SHOTS),exist_ok=True)
UP='upright' in sys.argv; LIST='list' in sys.argv; ONLY=[a for a in sys.argv[1:] if a not in('upright','only','list')]; W0,H0=(390,844) if UP else (844,390); TAG='up_' if UP else ''
FONTS='/home/claude/team/release1/lab_ui/f'
CSS=''.join(f'@font-face{{font-family:{f};font-weight:{w};src:url(/__f/{n}.ttf)}}' for f,w,n in [('Barlow',400,'b4'),('Barlow',500,'b5'),('Barlow',600,'b6'),('"Barlow Condensed"',600,'c6'),('"Barlow Condensed"',700,'c7')])
SAFE=':root{--sl:47px!important;--sr:47px!important;--sb:21px!important;--st:0px!important}html.portrait{--sl:47px!important;--sr:34px!important;--sb:0px!important;--st:0px!important}'
CLEAR="clearTimeout(UI.cardT); document.getElementById('modal').classList.remove('show'); UI.cardOpen=false; UI.cards.length=0; UI.held.length=0; UI.resumeTo=0; document.getElementById('toasts').innerHTML=''; Slip.clear();"
bad=0; ROWS=[]
def ok(c,m):
    global bad; bad+=not c; print(('PASS ' if c else 'FAIL ')+m,flush=True)
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',PORT],cwd=GAME,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p: await play(p)
    finally: srv.terminate()
# the open slip as data: title, rows, and what the state says now
SLIP="""()=>{const s=Slip.open; if(!s) return null; const x=s.x, r=l=>(l||[]).map(y=>[Res.name(y),...Res.words(y),Res.side(y)]); return {t:x.t,l:r(x.l),w:(x.w||[]).map(w=>[w.t,r(w.l)]),note:x.note||'',text:s.el.innerText,journal:G.res.done.includes(x),wide:[...s.el.querySelectorAll('*')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow==='visible'&&e.clientWidth>0).map(e=>e.className+':'+e.innerText).slice(0,3)}}"""
# every number of the slip against the state: "to" of what changed at once must be the number now
TRUE="""()=>{const x=Slip.open.x, at=x.c!=null?{c:x.c}:{}, b=Res.snap(at), out=[]; for(const y of x.l){ if(y.k==='cost'||y.k==='back'||y.k[0]==='t'&&(y.k==='t'||y.k[1]===':')||y.k==='relN'||y.r!=null||y.n&&y.k==='unrest'||y.n==='Unrest there'||['out','integ','cul','party'].includes(y.k))continue; if(!(y.k in b))continue; if(Res.words({k:y.k,from:0,to:b[y.k]})[1]!==Res.words({k:y.k,from:0,to:y.to})[1])out.push(y.k+' slip '+y.to+' now '+b[y.k])} return out}"""
async def play(p):
    b=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=await b.new_context(viewport={'width':W0,'height':H0},device_scale_factor=2,has_touch=True,is_mobile=True,service_workers='block'); pg=await ctx.new_page(); E=pg.evaluate; W=pg.wait_for_timeout; errs=[]
    pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append('console '+m.text) if m.type=='error' and 'ERR_' not in m.text and 'Failed to load' not in m.text else None)
    async def css(r): await r.fulfill(content_type='text/css',body=CSS if os.path.isdir(FONTS) else '')
    async def font(r): await r.fulfill(content_type='font/ttf',path=os.path.join(FONTS,os.path.basename(r.request.url)))
    await pg.route(re.compile('fonts.googleapis.com'),css); await pg.route(re.compile('/__f/'),font)
    await pg.add_init_script(SEED); await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='"+SAFE+"';document.head.appendChild(s)});for(const k of ['eu2026.guide','eu2026-test.guide'])try{localStorage.setItem(k,'done')}catch(e){}")
    await pg.goto('http://localhost:'+PORT+'/index.html'); await pg.wait_for_function(READY,timeout=60000); cdp=await ctx.new_cdp_session(pg)
    async def touch(t,pts): await cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
    async def tap(x,y): await touch('touchStart',[(x,y)]); await touch('touchEnd',[])
    def scr(x,y): return (390-y,x) if UP else (x,y)
    async def mid(sel): return await E("s=>{__show(s); const e=[...document.querySelectorAll(s)].find(x=>x.offsetParent&&!x.disabled); if(!e) return null; e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]}",sel)
    async def press(sel,wait=520):
        q=await mid(sel)
        if not q: ok(False,'nothing to tap: '+sel); return False
        await tap(*q); await W(wait); return True
    async def shot(n): await W(250); await E('R.ovDirty=true;wake()'); await W(200); await pg.screenshot(path=SHOTS+TAG+n+'.png')
    async def new(c,days=0):
        await E("([c])=>{if(window.__tick)AI.tick=__tick; UI.eventCard=window.__ec||UI.eventCard; newGame(c,'normal',2026); enterGame(false)}",[c]); await W(250)
        await E("n=>{window.__ec=window.__ec||UI.eventCard; UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}};"+CLEAR+"for(let i=0;i<n;i++)tickDay();"+CLEAR+"UI.close();updateTop();dirtyMap=true;wake()}",days); await W(250)
    want=lambda n: not ONLY or n in ONLY
    fmt=lambda s: s['t']+' || '+' ; '.join((r[0]+' '+(r[1]+' to ' if r[1] else '')+r[2]+{1:' (good)',-1:' (bad)',0:''}[r[3]]) for r in s['l'])+''.join(f" || {w[0]}: "+' ; '.join((r[0]+' '+(r[1]+' to ' if r[1] else '')+r[2]) for r in w[1]) for w in s['w'])+(' || '+s['note'] if s['note'] else '')
    # after a tap: a slip with a number, a text from-to, a date or a sentence; no message; true numbers; nothing wider than the slip
    async def result(name,journal=True,shotname=None):
        s=await E(SLIP)
        if not s: ok(False,f'{name}: NO SLIP. messages: '+await E("document.getElementById('toasts').innerText")); return None
        wrong=await E(TRUE); toast=await E("[...document.querySelectorAll('.toast')].map(t=>t.innerText).join(' / ')"); has=bool(s['l'] or s['w'] or len(s['note'])>12); done=re.fullmatch(r'(?i)[^|]*\b(done|started|ok)\.?',s['note'].strip()) is not None
        good=has and not wrong and not done and not s['wide'] and 'NaN' not in s['text'] and 'undefined' not in s['text'] and (s['journal'] or not journal)
        ok(good,f'{name}: {fmt(s)}'+(f' WRONG {wrong}' if wrong else '')+(f" WIDE {s['wide']}" if s['wide'] else '')+('' if s['journal'] or not journal else ' NOT IN THE JOURNAL')+(f' (message: {toast})' if toast else '')); ROWS.append([name,fmt(s)])
        if shotname: await shot(shotname)
        await E("Slip.clear();document.getElementById('toasts').innerHTML=''"); return s
    async def act(name,data='',tab=None,shotname=None,label=None,wait=520):
        if tab: await E("t=>{if(UI.tab!==t){UI.closeDialog();UI.close();UI.open(t)}}",tab); await W(420)
        await E("Slip.clear();document.getElementById('toasts').innerHTML=''")
        if await press(f'#pbody [data-act={name}]{data}',wait):
            if await E("document.getElementById('modal').classList.contains('show')&&!!document.querySelector('#mbox #yes')"): await press('#mbox #yes',600)   # an emergency, a call-up, brigades out of another army ask first
            return await result(label or name+data,shotname=shotname)

    async def choose(text):   # a button of the open window, by the start of its text
        n=await E("t=>{const b=[...document.querySelectorAll('#mbox button')].find(b=>b.innerText.trim().startsWith(t)); if(!b)return 0; b.id='chosen'; b.scrollIntoView({block:'center'}); return 1}",text); await W(150)
        if not n: ok(False,f'no button "{text}" in the window'); return
        await press('#chosen')
    async def order(name,text,shotname=None):   # what an army does since 3.3: its button on the page, then the choice in the window
        await E("if(UI.tab!=='military'){UI.closeDialog();UI.close();UI.open('military')}"); await W(420); await E("Slip.clear();document.getElementById('toasts').innerHTML=''")
        if await press(f'#pbody [data-act={name}]'): await choose(text); return await result(f'{name}: {text}',shotname=shotname)
    if want('actions'):
        await new('TUR',40); await E("G.pol[G.player].legit=60; G.so[G.player].warSup=80; G.dip.tension=30")
        await act('train','[data-t=infantry]','military','train'); await act('train','[data-t=artillery]'); await act('untrain')
        h=await E("(()=>{const h=M.playable.find(h=>G.ctrl[h]===G.player&&!canTrainAt(G.player,h)&&h!==M.countries[G.player].cap&&M.placeAt.get(h)); setTrain(h); return h})()"); await W(100); await result('train here (hex card)',shotname='rally'); await act('trainCap',tab='military')
        await E("UI.close(); R.sel=new Set(G.units.filter(u=>u.c===G.player).slice(0,5).map(u=>u.id)); showSel(); UI.open('military')"); await W(200); await act('armyNew','','military','army')
        await E("declareWar(G.player,cidx('GRC')); UI.render()"); await W(200); await order('armyOrders','Hold the front','front'); await order('armyOrders','No orders'); await order('armyMore','Disband the army')
        await act('print','','economy','print'); await act('print'); await act('merc',shotname='merc')
        await act('plan','[data-k=welfare]',shotname='plan'); await E("tickDay()"); await act('plan','[data-k=welfare]',label='plan drop')
        await act('tech','[data-id=inf1]',shotname='tech'); await act('autores')
        await E("(()=>{const P=G.player; R.selHex=M.playable.filter(h=>G.owner[h]===P&&M.terrain[h]===5).sort((a,b)=>M.out[b]*G.hm[b]-M.out[a]*G.hm[a])[0]; UI.render()})()"); await act('prog','[data-t=industry][data-s=district]',shotname='prog'); await act('prog','[data-t=energy][data-s=national]'); await act('prog','[data-t=infra][data-s=region]')
        for k,cond in (('fort','1'),('port','1'),('mine','1'),('univ','1')):
            await E("k=>{const P=G.player; const l=M.playable.filter(h=>G.owner[h]===P&&Econ.canProject(P,k,h).ok); R.selHex=l.sort((a,b)=>M.out[b]*G.hm[b]-M.out[a]*G.hm[a])[k==='mine'?0:3]; UI.render()}",k); await act('proj',f'[data-k={k}]',shotname='proj_'+k)
        for k in await E("(UI.open('society'),[...document.querySelectorAll('[data-act=famact]:not(:disabled)')].map(e=>e.dataset.k))"): await act('famact',f'[data-k={k}]','society','fam_'+k)
        for f in ['nat','lib','cl','left','green','reg']:
            for k in await E("f=>{const P=G.player; const w=G.pol[P].parties[G.pol[P].lead]; w.f=f; UI.render(); return Parties.actsFor(P)}",f): await act('famact',f'[data-k={k}]','society')
        for r in await E("Object.keys(REGIMES)"):
            for k in await E("r=>{const P=G.player; G.pol[P].regime=r; UI.render(); return Regime.acts(P).filter(k=>Regime.canAct(P,k).ok)}",r): await act('regact',f'[data-k={k}]','society','reg_'+k)
        await E("G.pol[G.player].regime=null; UI.render()"); await act('campaign','','society','campaign'); await act('media',shotname='media'); await act('rig'); await act('law','[data-i="2"]',shotname='law'); await act('mobilise',shotname='mobilise'); await act('ohal',shotname='ohal'); await act('ohal',label='ohal end')
        await E("G.so[G.player].warSup=90;UI.render()"); await act('totalwar',shotname='total'); await act('totalwar',label='totalwar end'); await E("UI.showConst=true;UI.render()"); await act('constit','[data-to]',shotname='const')
        await E("G.ops=G.ops.filter(o=>o.k!=='spy')"); await act('probe','','diplomacy'); await act('newBloc','[data-k=defence]',shotname='bloc'); await act('leaveBloc'); await E("G.dip.blocs.push({id:77,name:'Test Pact',kind:'defence',members:[cidx('DEU'),cidx('FRA')]});UI.render()"); await act('joinBloc','[data-id="77"]')
        await E("(()=>{const P=G.player,B=G.dip.blocs.find(b=>b.id===77); G.ops=G.ops.filter(o=>o.k!=='askJoin'); B.members.push(P); UI.render()})()"); await E("Slip.clear()"); await press('#pbody [data-act=inviteList][data-id="77"]'); await E("document.querySelectorAll('#mbox [data-c]').forEach(b=>b.disabled=false)"); await press('#mbox [data-c]'); await result('inviteList'); await act('leaveBloc','[data-id="77"]','diplomacy',label='leaveBloc with members')
        await E("(()=>{const P=G.player; G.dip.claims=[]; const t=cidx('BGR'), k=Pol.kinRegions(P,t)[0]; const c=Pol.startClaim(P,t,k?k.r:M.region[ownHexes(t)[0]]); UI.close();UI.open('diplomacy')})()"); await act('rush',shotname='rush'); await act('rush',label='rush off'); await E("G.dip.claims[0].step=4;UI.render()"); await act('cvote',shotname='cvote'); await E("G.ops=G.ops.filter(o=>o.k!=='askvote');G.dip.claims[0].path=null;UI.render()"); await act('cbreak'); await E("G.ops=G.ops.filter(o=>o.k!=='breakaway');G.dip.claims[0].path=null;UI.render()"); await act('cwar')
        await E("(()=>{const c=G.dip.claims[0]; G.ctrl[claimHexes(c)[0]]=G.player; hexListsDirty(); UI.render()})()"); await act('referendum'); await act('dropClaim'); await E("(()=>{const c=Pol.startClaim(cidx('GRC'),G.player,M.region[ownHexes(G.player)[0]]); c.step=2; UI.render()})()"); await act('counter')
        await E("UI.close(); aimCard()") ; await E("G.wars=G.wars.filter(w=>w.a!==G.player&&w.b!==G.player); UI.eventCard=window.__ec; aimCard()"); await pg.wait_for_function("UI.cardOpen",timeout=3000); await W(450); await press('#mbox .opt:not(:disabled):nth-of-type(3)'); await result('aim (card)',shotname='aim'); await E("UI.eventCard=ev=>{try{ev.options[0].fn()}catch(e){}}"); await act('diff','[data-d=hard]','menu')

    if want('country'):
        await new('TUR',40); await E("G.ec[G.player].intel=1; Pol.recompute&&Pol.recompute(); UI.closeDialog()")
        async def cd(c,tab,a,extra='',shotname=None,label=None,keep=False):
            await E("([c,t])=>{UI.cdTab=t; countryDialog(cidx(c))}",[c,tab]); await W(480); await E("Slip.clear()")
            if await press(f'#mbox [data-a="{a}"]{extra}',600):
                if any(k in extra for k in ('sabotage','rebels','stir')): await press('#mbox [data-act=spyGo]',600)   # first the place, since 4.0
                return await result(label or f'{a}{extra} ({c})',shotname=shotname)
        await E("Pol.setBase(G.player,cidx('BGR'),40)")
        for a in ['improve','trade','guarantee','aid','finvest']: await cd('BGR','Politics' if a=='finvest' else 'Diplomacy',a,shotname='c_'+a)
        await cd('BGR','Diplomacy','guarantee',label='guarantee withdrawn'); await cd('BGR','Diplomacy','aid',label='aid stopped'); await cd('ROU','Diplomacy','nap'); await cd('UKR','Diplomacy','alliance'); await cd('GEO','Diplomacy','pass'); await cd('BGR','Diplomacy','straits',shotname='c_straits'); await cd('BGR','Diplomacy','straits',label='straits open'); await cd('KOS','Diplomacy','recog',shotname='c_recog')
        await cd('GRC','Pressure','sanction',shotname='c_sanction'); await E("(()=>{G.ops=G.ops.filter(o=>o.k!=='sanc'); Pol.sanction(G.player,cidx('GRC'))})()"); await cd('GRC','Pressure','sanction',label='sanctions lifted'); await cd('GRC','Pressure','provoke',shotname='c_provoke')
        await E("(()=>{const P=G.player; for(let c=0;c<NC();c++) if(G.dip.spy[P]) G.dip.spy[P].net[c]=70})()")
        await cd('GRC','Claims','hclaim'); await cd('GRC','Claims','cclaim',shotname='c_claim'); await cd('BGR','Claims','claim'); await cd('BGR','Claims','dclaim') if await E("(UI.cdTab='Claims',countryDialog(cidx('BGR')),!!document.querySelector('#mbox [data-a=dclaim]:not(:disabled)'))") else None
        await cd('BGR','Politics','backp',shotname='c_fund'); await cd('BGR','Politics','actv',shotname='c_secret'); await cd('ROU','Spies','spy+',shotname='c_agents'); await cd('ROU','Spies','spy5'); await cd('ROU','Spies','spy-')
        for k in await E("Object.keys(SPY_ACTS).filter(k=>!SPY_ACTS[k].self&&k!=='vote'&&k!=='kin')"): await E("(()=>{G.ops=G.ops.filter(o=>o.k!=='spy');const r=cidx('ROU');G.dip.spy[G.player].net[r]=80;G.so[r].grp[0]=-40;G.ec[r].tech=TECH.filter(t=>Econ.available(G.player,t)).map(t=>t.id)})()"); await cd('ROU','Spies','act',f'[data-k={k}]',shotname='c_spy' if k=='sabotage' else None)
        await E("(()=>{const P=G.player,c=cidx('AZE'); G.dip.rel[P*128+c]=60;G.dip.rel[c*128+P]=60; declareWar(cidx('ARM'),c)})()"); await cd('AZE','War','vol',shotname='c_vol')
        # war itself, terms, and a peace
        await E("(()=>{UI.cdTab='War';countryDialog(cidx('GRC'))})()"); await W(480); await E("Slip.clear()"); await press('#mbox [data-a=war]'); await press('#mbox #yes',700); await result('war (GRC)',shotname='c_war')
        await E("peaceTermsDialog(cidx('GRC'),false)"); await W(500); await press('#mbox [data-k=keep]',600); await result('peace terms (GRC)',shotname='c_terms')
        await E("(()=>{const P=G.player,z=cidx('GRC'); let n=0; for(const h of ownHexes(z).slice()) if(n<20&&h!==M.countries[z].cap){G.ctrl[h]=P;n++} hexListsDirty(); PeaceUI.choose(z,{preset:'keep',d:{},gov:null,rep:0,dmz:false,rel:null,allies:true},true)})()"); await W(300); await result('peace signed (GRC)',shotname='c_peace')

    if want('local'):
        await new('TUR',40); h=await E("(()=>{const P=G.player,nat=natCul(P); const h=M.playable.filter(h=>G.owner[h]===P&&M.cul1[h]!==nat).sort((a,b)=>G.unrest[b]-G.unrest[a])[0]; for(const x of ownHexes(P))if(M.region[x]===M.region[h])G.unrest[x]=Math.min(100,G.unrest[x]+20); return h})()")
        for k in ['police','curfew','talks','arrests','schools','autonomy','bilingual','resettle','assimilate']:
            await E("([h,k])=>{if(k==='assimilate')G.local=G.local.filter(m=>m.k!=='autonomy'); R.selHex=h; localDialog(h)}",[h,k]); await W(480); await E("Slip.clear()"); await press(f'#mbox [data-l={k}]',600); await result('local '+k,shotname='l_'+k)
            if k=='autonomy': await E("Slip.clear()"); await press('#mbox [data-l=revoke]',600); await result('local revoke')
        await E("UI.closeDialog()")

    if want('cards'):
        # every choice of the event list: a slip, and what it says is true
        await new('TUR',40); r=await E("""()=>{const P=G.player,out=[]; const keep=UI.eventCard; UI.eventCard=()=>{}; for(const e of EVENTS){ let n=1; for(let i=0;i<n;i++){ let ev=null; try{ev=Events.again([e.id,P,12345])}catch(x){} if(!ev||ev.options.length<2)break; n=ev.options.length; const q=ev.options[i]; Slip.clear(); let bad=''; try{Act.run({t:q.label,none:q.effect||'',ic:'k_info'},()=>q.fn())}catch(x){bad=String(x)} const s=Slip.open; out.push([ev.title+': '+q.label,s?s.el.innerText.replace(/\\n+/g,' | '):null,q.effect,bad]) }} Slip.clear(); UI.eventCard=keep; return out}""")
        no=[x[0] for x in r if not x[1] and not x[3]]; num=[x for x in r if x[1] and re.search(r'\d',x[1])]; ok(len(r)>=60 and not no,f'{len(r)} choices on cards of the event list, {len(r)-len(no)} with a slip, {len(num)} with numbers'+(f', without: {no[:5]}' if no else '')); print('     could not be tried outside of its situation:',len([x for x in r if x[3]]),[x[0]+' '+x[3] for x in r if x[3]][:3])
        for x in r[:400 if LIST else 6]: print('     ',x[0],'=>',(x[1] or '')[:170],'   [',x[2],']')
        await E("UI.eventCard=window.__ec; UI.eventCard({title:'Strike',kind:'economy',text:'Dockers stop work.',hex:-1,options:[{label:'Give in',effect:'Workers +10, business −6.',fn:()=>{grp(G.player,2,10);grp(G.player,1,-6)}},{label:'Wait',effect:'The strike goes on.',fn:()=>{}}]}); UI.eventCard({title:'Second',kind:'info',text:'x',hex:-1,options:[{label:'A',effect:'a',fn:()=>{stab(G.player,3)}},{label:'B',effect:'b',fn:()=>{}}]})"); await pg.wait_for_function("UI.cardOpen",timeout=3000); await W(450); t0=time.time(); await press('#mbox .opt',300); s=await E(SLIP); ok(s and s['t']=='Strike: Give in' and len(s['l'])==2,'a choice on a card: '+(fmt(s) if s else 'no slip')); await shot('card'); await pg.wait_for_function("UI.cardOpen",timeout=6000); ok(time.time()-t0>2.8,f'the next card waits for the slip: {time.time()-t0:.1f} s'); left=await E("Slip.open&&Slip.open.left"); await W(700); ok(await E("Slip.open.left")==left,'the time of the slip stands still behind an open card'); await press('#mbox .opt:last-child',400); s=await E(SLIP); ok(s['note'].startswith('Nothing changed.'),'a choice that changes nothing says so: '+fmt(s)); await E(CLEAR)

    if want('orders'):
        await new('TUR',40); await E("(()=>{window.__tick=window.__tick||AI.tick;AI.tick=()=>{}; const us=G.units.filter(u=>u.c===G.player&&!u.sail).slice(0,4); const h=us[0].h; for(const u of us){u.h=h;u.army=0;u.path=null;u.ord=null} rebuildIndex(); R.sel=new Set(us.map(u=>u.id)); showSel(); window.__h=h})()"); await W(200)
        await E("(()=>{const P=G.player; const t=M.playable.filter(h=>G.ctrl[h]===P&&hexDist(h,__h)===6)[0]; orderTo(t,false)})()"); await W(150); await result('move',False,'o_move'); await press('#card [data-c=hold]'); await result('hold',False,'o_hold')
        await E("(()=>{const P=G.player,k=cidx('GRC'); if(!atWar(P,k))declareWar(P,k); const f=M.playable.find(h=>G.ctrl[h]===k&&[0,1,2,3,4,5].some(q=>G.ctrl[M.nb[h*6+q]]===P)); const at=[0,1,2,3,4,5].map(q=>M.nb[f*6+q]).find(j=>G.ctrl[j]===P); if(!uAt(f).length)addUnit(k,'infantry',f,{}); for(const u of selUnits())u.h=at; rebuildIndex(); orderTo(f,false)})()"); await W(600); await choose('Attack'); await result('attack',False,'o_attack')
        await E("(()=>{Act.run(armySpec(G.armies[0]||(ACT.armyNew(),G.armies[0])),()=>{const a=G.armies[0],k=cidx('GRC');a.mode='offensive';a.enemy=k;a.target=M.countries[k].cap;a.last=-99})})()"); await W(150); await result('offensive',True,'o_offensive')
        await E("(()=>{const P=G.player,p=M.playable.filter(h=>G.ctrl[h]===P&&(M.flags[h]&2)); const us=G.units.filter(u=>u.c===P&&!u.sail).slice(0,3); for(const u of us){u.h=p[0];u.army=0;u.path=null;u.ord=null} rebuildIndex(); const t=p.find(h=>h!==p[0]&&Sea.plan(us,h).go.length); R.sel=new Set(us.map(u=>u.id)); sailTo(us,t)})()"); await W(500); await press('#mbox #yes',400); await result('sail',True,'o_sail')

    if want('sliders'):
        await new('TUR',40); await E("UI.open('economy')"); await W(300)
        async def knob(i): return await E("i=>{__show('#'+i); const s=document.getElementById(i).closest('.sld'); s.scrollIntoView({block:'center'}); const k=s.querySelector('.kn').getBoundingClientRect(); return [k.left+k.width/2,k.top+k.height/2]}",i)
        along=lambda q,d: (q[0],q[1]+d) if UP else (q[0]+d,q[1])
        for i in ['b_tax','b_mil','b_wel','b_edu','b_infra','b_intel','ln_mil','ln_cons','ln_exp']:
            await E("Slip.clear();document.getElementById('pbody').scrollTop=0"); v0=await E("i=>Slide.val(i)",i); q=await knob(i); top=await E("document.getElementById('pbody').scrollTop"); d=30 if i!='ln_cons' else -40
            await touch('touchStart',[q])
            for k in range(1,7): await touch('touchMove',[along(q,d*k/6)]); await W(35)
            await W(160); live=await E("Slip.live&&Slip.live.el.innerText.replace(/\\n+/g,' | ')"); same=await E("i=>Slide.val(i)",i)==v0; box=await E("i=>document.getElementById(i+'_v').innerText",i)
            if i in('b_tax','b_mil','ln_exp'): await shot('s_'+i)
            await touch('touchEnd',[]); await W(350)
            if i=='b_tax': ok(await E("i=>Slide.val(i)",i)==v0,'taxes wait for their key'); await E("document.querySelector('[data-act=taxSet]').click()"); await W(300); await E("t=>{document.getElementById('pbody').scrollTop=t}",top)
            v1=await E("i=>Slide.val(i)",i); s=await E(SLIP); ok(bool(live) and 'forecast' in live and same and v1!=v0 and s and 'set' in s['text'] and ' to ' in box and s['journal'] and not s['wide'] and await E("document.getElementById('pbody').scrollTop")==top,f'{i} {v0:.4g} to {v1:.4g}: {fmt(s) if s else live}'); ROWS.append(['slider '+i,fmt(s) if s else ''])
        # up or down first: the page scrolls and the value stays, also from the knob
        await E("Slip.clear()"); r=[]
        for i in ['b_wel','b_edu','ln_mil']:
            v0=await E("i=>Slide.val(i)",i); q=await knob(i); a=(q[0],q[1]+0) ; await touch('touchStart',[along(q,60)]); st=await E("document.getElementById('pbody').scrollTop")
            for k in range(1,8): p=along(q,60+(6 if k>5 else 0)); await touch('touchMove',[(p[0]+k*12,p[1]) if UP else (p[0],p[1]-k*12)]); await W(20)
            await touch('touchEnd',[]); await W(400); r.append([i,await E("i=>Slide.val(i)",i)==v0,await E("document.getElementById('pbody').scrollTop")!=st])
        ok(all(x[1] and x[2] for x in r),f'a scroll that begins on a slider moves the page, not the value: {r}')
        r=await E("""()=>{Slide.forget(); const el=document.getElementById('b_tax'),v=+el.value; let m=[]; for(let i=1;i<=80;i++){el.value=v+(i%10)*0.5; Slide.move(el); const a=performance.now(); Slide.show(); m.push(performance.now()-a)} Slide.cur=null; Slide.was={}; Slip.forecast(null); el.value=v; UI.render(); m.sort((a,b)=>a-b); return [m[40],m[79]]}"""); ok(r[0]<4,f'one step of the forecast: {r[0]:.1f} ms in the middle, {r[1]:.1f} ms at most'); r=await E("""()=>{const l=[]; for(const c of ['TUR','DEU','RUS']){newGame(c,'normal',2026); for(let i=0;i<3;i++)tickDay(); UI.close(); UI.open('economy'); const el=document.getElementById('b_mil'),v=+el.value; const m=[]; for(let i=1;i<=60;i++){el.value=v+(i%20)*0.1; Slide.move(el); const a=performance.now(); Slide.show(); m.push(performance.now()-a)} Slide.cur=null; Slide.was={}; Slip.forecast(null); m.sort((a,b)=>a-b); l.push([c,+m[30].toFixed(1)])} return l}"""); ok(all(x[1]<4 for x in r),f'also in large countries: {r} ms')
        # the forecast against the game: a year with and without the change. Wars and incidents rest, or two different worlds are compared
        r=await E("""()=>{const run=t=>{newGame('TUR','normal',2026); const ec=UI.eventCard; UI.eventCard=()=>{}; const cm=Causes.monthly,wd=Pol.declare; Causes.monthly=()=>{}; Pol.declare=()=>{}; for(let i=0;i<12;i++)tickDay(); let f=null; const P=G.player,e=G.ec[P]; if(t){Slide.forget(); Slide.was.b_tax=e.tax; Slide.cur={id:'b_tax',v:e.tax+6}; f=Slide.result(Slide.cur).w; Slide.cur=null; e.tax+=6} for(let i=0;i<365;i++)tickDay(); UI.eventCard=ec; Causes.monthly=cm; Pol.declare=wd; Slip.clear(); return [e.trend,G.so[P].grp[1],G.so[P].stab,Res.budget(P).balance/e.gdp*100,f]}; run(0); const a=run(0),b=run(1);   /* the first game after another country differs a little (BUG-85), so it is not compared */ const w={}; for(const s of b[4])for(const y of s.l)w[y.k]=y.to-y.from; return [b[0]-a[0],b[1]-a[1],b[2]-a[2],w]}"""); w=r[3]; ok(abs(r[0]-w.get('growth',0))<0.1 and abs(r[1]-w.get('g1',0))<3 and abs(r[2]-w.get('stab',r[2]))<1.6,f"taxes +6 for a year, the same game with and without: growth {r[0]:+.2f} (forecast {w.get('growth',0):+.2f}), business {r[1]:+.1f} ({w.get('g1',0):+.1f}), stability {r[2]:+.1f} ({w.get('stab',0):+.1f})")

    if want('fast'):
        # speeds 4 and 5: everything stays three seconds, a line with Undo ten. A week in which only a will moved does not open by itself
        await new('TUR',40); await E("window.__ec=window.__ec||UI.eventCard; UI.eventCard=()=>{}; Slip.clear(); declareWar(G.player,cidx('GRC'))")
        GONE="(()=>new Promise(r=>{const s=%s,t=performance.now(),i=setInterval(()=>{if(!%s||performance.now()-t>15000){clearInterval(i);r(performance.now()-t)}},40)}))()"
        CLEAN="UI.later=[];UI.held=[];document.getElementById('toasts').innerHTML='';Slip.clear();"
        TELL="Act.tell({t:'Test order',l:[{k:'men',from:1701000,to:1684000},{k:'budget',from:-141.3,to:-148.1}]},'t'%s);"
        for sp,lo,hi in ((4,2800,4300),(5,2800,4300),(2,6000,8500)):
            await E(f"{CLEAN}setSpeed({sp});AI.tick=()=>{{}};"+TELL%''); t=await E(GONE%('Slip.open','(Slip.open===s)')); await E("setSpeed(0)"); ok(lo<t<hi,f'speed {sp}: a slip stays {t/1000:.1f} s')
        await E("UI.eventCard=window.__ec;0"); await E(CLEAN+"setSpeed(4);UI.eventCard({title:'Strike',kind:'economy',text:'Dockers stop work.',hex:-1,options:[{label:'Give in',effect:'Workers +10.',fn:()=>grp(G.player,2,10)},{label:'Wait',effect:'',fn:()=>{}}]})"); await pg.wait_for_function("UI.cardOpen",timeout=3000); await W(500)
        await press('#mbox .opt',60); t=await E(GONE%('Slip.open','(Slip.open===s)')); await E("setSpeed(0);UI.eventCard=()=>{};0"); ok(2500<t<4300,f'speed 4: the slip of a decision stays {t/1000:.1f} s, the card had stopped the clock')
        await E(CLEAN+"setSpeed(4);UI.notify('A message of the clock','info')"); t=await E(GONE%("UI.toast()","(s&&s.isConnected)")); await E("setSpeed(0)"); ok(2700<t<4300,f'speed 4: a message stays {t/1000:.1f} s')
        await E(CLEAN+"setSpeed(4);"+TELL%",()=>{}"); t=await E(GONE%('Slip.open','(Slip.open===s)')); f=await E("[!!Slip.folded.length,!!document.querySelector('#res .fold .ud')]"); await E("window.__f=Slip.folded[0]"); t2=await E(GONE%('window.__f','(Slip.folded.includes(s))')); await E("setSpeed(0)"); ok(2800<t<4300 and f==[True,True] and 8500<t+t2<12000,f'speed 4: a slip with Undo folds after {t/1000:.1f} s, its line stays until {(t+t2)/1000:.1f} s')
        WEEK="(([calm,to])=>{%s Slip.last=null; Slip.week({t:'Our wars, this week',d:G.day,week:1,calm,men:calm?0:900,l:[{k:'t',n:'Hexes won and lost',from:'',to:'0 and 0',g:0},{k:'t',n:'Men lost',from:'',to:'we 0, they 0',g:0},{k:'t',n:'Our will to fight',from:'60',to:'60',g:0},{k:'t',n:'Will of Greece',from:'63',to,g:0}]}); return [!!Slip.open,Slip.folded.length]})"%CLEAN
        ok(await E(WEEK,[True,'72'])==[False,1],'the week with a moved will and no losses is one line'); ok(await E(WEEK,[None,'72'])==[True,0],'with losses it opens by itself'); await E("(()=>{Slip.clear();UI.eventCard=window.__ec})()")

    if want('place'):
        # where it stands: x 53, y 46, beside the card of a hex, never over the bar, a window or a card
        await new('TUR',40); RECT="s=>{const e=[...document.querySelectorAll(s)].find(x=>x.offsetParent||getComputedStyle(x).position==='fixed'&&x.offsetWidth); if(!e)return null; const r=e.getBoundingClientRect(); return document.documentElement.classList.contains('portrait')?[r.top,innerWidth-r.right,r.bottom,innerWidth-r.left]:[r.left,r.top,r.right,r.bottom]}"; hit=lambda a,b: a and b and a[0]<b[2]-.5 and a[2]>b[0]+.5 and a[1]<b[3]-.5 and a[3]>b[1]+.5
        big="Act.tell({t:'A long name of an action that needs two lines',l:[{k:'rel:'+cidx('BIH'),from:-28,to:-12},{k:'budget',from:-141.3,to:-148.1},{k:'men',from:1701000,to:1684000}],w:[by('by 1 Feb 2027, about',{k:'g5',from:-23,to:-41})],note:'A sentence that is long enough to need a second line in this place.'},'x"+"');"
        for n,js,sel in [('page',"UI.open('society')",'#panel'),('country page',"UI.close();countryDialog(cidx('BGR'))",'#mbox'),('hex card',"UI.closeDialog();R.selHex=M.countries[G.player].cap;showHex(R.selHex)",'#card'),('peace sheet',"hideCard();declareWar(G.player,cidx('GRC'));PeaceUI.openDeal(cidx('GRC'),false)",'#deal')]:
            await E("Slip.clear();"+js); await W(350); await E(big); await W(450); s=await E(RECT,'#res .rc'); w=await E(RECT,sel); t=await E(RECT,'#top'); X=47; ok(s and abs(s[0]-X)<1.5 and abs(s[1]-37)<1.5 and abs(s[2]-s[0]-250)<1 and not hit(s,w) and not hit(s,t),f'{n}: slip at x {s[0]:.0f}, y {s[1]:.0f}, {s[2]-s[0]:.0f} wide, {s[3]-s[1]:.0f} high, clear of the bar and the window'); await shot('place_'+n.replace(' ','_'))
        r=await E("(()=>{const e=Slip.open.el; return {small:[...e.querySelectorAll('.rn,.rv b,.rt span,.rx')].filter(x=>parseFloat(getComputedStyle(x).fontSize)<13).length,num:parseFloat(getComputedStyle(e.querySelector('.rv b')).fontSize),cut:[...e.querySelectorAll('.rv')].filter(x=>x.scrollWidth>x.clientWidth+1).length}})()"); ok(r['small']==0 and r['num']==15 and r['cut']==0,f'letters: none under 13 px, new numbers {r["num"]} px, no number cut'); await E("PeaceUI.closeDeal();Slip.clear()")

    if want('place'):
        # a tap on the map opens the card of the hex, and the slip moves beside it, under the finger: the same tap must not open the slip's page
        await new('TUR',40); await E("Slip.clear();UI.close();hideCard();centerOn(M.countries[G.player].cap,1.2*View.dpr);dirtyMap=true;wake()"); await W(300); await E(big); await W(700); await tap(*scr(420,150)); await W(500)
        ok(await E("document.getElementById('card').classList.contains('show')&&!UI.tab&&!!Slip.open"),'a tap on the map where the slip will be: the card opens, the slip stays, no page'); await E("Slip.clear();hideCard()")

    if want('taps'):
        await new('TUR',40); await E("G.res.done=[];UI.open('military')"); await W(300); n0=await E("G.cs[G.player].queue.length")
        await press('#pbody [data-act=train][data-t=infantry]',450); await press('#pbody [data-act=train][data-t=infantry]',450); await press('#pbody [data-act=train][data-t=infantry]',450); s=await E(SLIP); ok(s['t'].startswith('3 × ') and await E("document.querySelectorAll('#res .rs').length===1&&G.res.done.length===1") and await E("G.cs[G.player].queue.length")==n0+3,'three quick orders: one slip, one row in the Journal: '+fmt(s))
        await E("Slip.clear();G.res.done=[]"); await E("UI.close();UI.open('society')"); await W(300)
        for i in range(6): await E("i=>Act.run({t:'Action '+i,main:'stab'},()=>stab(G.player,i%2?3:-3))",i); await W(60)
        ok(await E("document.querySelectorAll('#res .rc:not(.fold)').length===1&&document.querySelectorAll('#res .rc.fold').length===2&&G.res.done.length===6&&!!document.querySelector('#tabs .dot')"),'six different actions: one open, two folded, all six in the Journal, gold dot on its button'); await shot('six')
        ok(await E("document.querySelector('#stats .stab').classList.contains('lit')"),'stability in the top bar is gold as long as the slip is open')
        p=await mid('#res .rc'); await tap(*p); await W(500); t=await E("[UI.tab,document.querySelector('#pbody').innerText.includes('Stability'),!!document.querySelector('#pbody .gp')]"); ok(t[0]=='society' and t[2],f'a tap opens the page where the number lives: {t}'); await E("Slip.clear();UI.close()")
        await E("Act.run({t:'Relations',at:{c:cidx('BGR')},c:cidx('BGR'),main:'rel:'+cidx('BGR')},()=>Pol.addRel(G.player,cidx('BGR'),9,0,'Test'))"); await W(350); p=await mid('#res .rc .rr'); await tap(*p); await W(500); ok('Bulgaria' in await E("document.getElementById('mbox').innerText") and await E("document.getElementById('modal').classList.contains('show')"),'relations: it opens the page of the country'); await E("UI.closeDialog();Slip.clear()")
        await E("Act.run({t:'Swipe',main:'stab'},()=>stab(G.player,3))"); await W(350); p=await mid('#res .rc'); mv=(lambda d:(p[0],p[1]+d)) if UP else (lambda d:(p[0]+d,p[1])); await touch('touchStart',[p]); [await touch('touchMove',[mv(-d)]) for d in (10,30,60,90)]; await touch('touchEnd',[]); await W(500); ok(await E("!document.querySelector('#res .rc')&&!UI.tab"),'a swipe to the left puts it away and opens nothing')
        await E("Act.run({t:'Time',main:'stab'},()=>stab(G.player,3))"); ms=await E("Slip.open.ms"); await W(ms+700); ok(ms==6000 and await E("!document.querySelector('#res .rc')"),f'one row: gone after {ms/1000} s')

    if want('report'):
        # a finished mine: the slip of the start says what it will bring, the report compares
        await new('TUR',40); await E("(()=>{const P=G.player,l=M.playable.filter(h=>G.owner[h]===P&&Econ.canProject(P,'mine',h).ok); R.selHex=l.sort((a,b)=>M.out[b]*G.hm[b]-M.out[a]*G.hm[a])[0]; centerOn(R.selHex,34*View.dpr/M.HEX); UI.open('economy')})()"); await W(300); await press('#pbody [data-act=proj][data-k=mine]',500); s=await E(SLIP); ok(s and s['w'] and 'Output there' in s['w'][0][1][0][0],'start: '+fmt(s)); await shot('mine_start'); await E("UI.close();UI.open('events')"); await W(200); ok('Output there' in await E("__ptext().split('Results')[0]"),'the Journal says under "Under way" what it will bring'); await E("UI.close();Slip.clear();UI.closeDialog()")
        await E("(()=>{UI.eventCard=()=>{}; const n=Ops.mine(o=>o.k==='proj')[0]; while(n.e-1>G.day)tickDay(); Slip.clear(); document.getElementById('toasts').innerHTML=''; G.res.done=G.res.done.slice(0,3); const sh=Slow.show; Slow.show=()=>{}; tickDay(); Slow.show=sh; Slip.clear(); G.res.wait=(G.res.wait||[]).filter(y=>/^Mine/.test(y.t)); Slow.show(); updateTop(); dirtyMap=true; wake()})()"); await W(450); s=await E(SLIP); a=await E("[document.getElementById('toasts').innerText,G.res.run.length,Slip.open.x.h===R.selHex]"); ok(s and 'is ready' in s['t'] and s['l'] and s['l'][0][3]==1 and re.search('As expected|We expected|Our part',s['note']) is not None and 'finished' not in a[0] and a[1]>=0,f"the end: {fmt(s) if s else None}, no message besides it"); await shot('mine_ready')
        h=await E("Slip.open.x.h"); await tap(*(await mid('#res .rc'))); await W(500); ok(await E("R.selHex")==h and await E("document.getElementById('card').classList.contains('show')"),'a tap goes to the mine')
        await E("(()=>{const P=G.player,l=M.playable.filter(h=>G.owner[h]===P&&Econ.canProject(P,'fort',h).ok); const h=l[5]; Act.tap('proj',{k:'fort',h}); G.owner[h]=cidx('GRC'); G.ctrl[h]=cidx('GRC'); hexListsDirty(); Slip.clear(); const o=Ops.mine(x=>x.k==='proj'&&x.h===h)[0]; o.e=G.day; Ops.tick(); G.res.wait=G.res.wait.filter(y=>/^Fort/.test(y.t)); G.res.win=-99; Slow.show()})()"); await W(300); s=await E(SLIP); ok(s and 'lost the land' in s['note'] and 'stopped' in s['t'] and not s['l'],'work that stops says why and what is gone: '+(fmt(s) if s else ''))
        # other work that ends: a vote on conscription, talks, mercenaries
        for n,js in [('law',"Ops.start({k:'law',c:P,to:G.so[P].law+1,days:1})"),('talks',"(()=>{const h=M.playable.filter(h=>G.owner[h]===P).sort((a,b)=>G.unrest[b]-G.unrest[a])[0]; Ops.start({k:'local',c:P,t:P,lk:'talks',a:M.region[h],days:1})})()"),('mercenaries',"Ops.start({k:'merc',c:P,days:1})")]:
            await E("()=>{const P=G.player; G.so[P].warSup=90; G.so[P].ohal=3; Slip.clear(); document.getElementById('toasts').innerHTML=''; G.res.done=[]; "+js+"; const o=G.ops[G.ops.length-1]; o.e=G.day; Ops.tick(); return 1}"); await W(300); s=await E(SLIP); t=await E("document.getElementById('toasts').innerText"); ok(s and s['l'] and s['journal'] and not re.search('done',s['note']),f'{n} at its end: '+(fmt(s) if s else 'no slip')+(f' (message: {t})' if t else ''))
        await E("(()=>{Slip.clear(); const P=G.player; G.goals=[{k:'growth',d:{from:1},s:G.day,e:G.day+300}]; Goals.tick()})()"); await W(300); s=await E(SLIP); ok(s and s['t'].startswith('Goal achieved') and len(s['l'])==2 and not await E("document.getElementById('toasts').innerText"),'a goal: what the reward changed: '+(fmt(s) if s else 'no slip'))
        # call from the rule files: slow work with our own part
        await E("(()=>{Slip.clear(); Res.open('t','Diplomats in Greece',{main:'rel:'+cidx('GRC'),from:-28,exp:-16,until:G.day+180,c:cidx('GRC')}); for(let i=0;i<6;i++)Res.give('t',2); Res.close('t',{to:-19})})()"); await W(300); s=await E(SLIP); ok('Our part: +12, other things −3.' in s['note'] and 'We expected −16.' in s['note'],'Res.open, give, close: '+fmt(s)); await shot('report_part')

    if want('journal'):
        await new('TUR',40); await E("(()=>{for(let i=0;i<50;i++)Act.run({t:'Action '+i,main:'stab',note:i%7?null:'A sentence.'},()=>{stab(G.player,i%2?3:-3);grp(G.player,i%8,4)}); Slip.clear(); UI.open('events')})()"); await W(300); r=await E("(()=>{const n=document.querySelectorAll('#pbody .jr').length; document.querySelector('#pbody [data-act=resAll]').click(); const m=document.querySelectorAll('#pbody .jr').length; const t=document.querySelectorAll('#pbody .jr .rh')[0].innerText; UI.allRes=false; UI.render(); return [n,m,G.res.done.length,t]})()"); ok(r[0]==8 and r[1]==40 and r[2]==40,f'section Results: {r[0]} rows, all {r[1]} after a tap, at most 40 are kept'); await E("[...document.querySelectorAll('#pbody h3')].find(h=>/^Results/.test(h.textContent)).scrollIntoView()"); await shot('journal')
        z=await E("(()=>{const a=serialize().length, k=G.res; G.res={run:[],done:[]}; const b=serialize().length; G.res=k; return [a-b,a]})()"); ok(z[0]<15*1024,f'40 results take {z[0]/1024:.1f} KB of {z[1]/1024:.0f} KB in the save'); await E("(()=>{const s=serialize(); G=deserialize(s); afterLoad(); enterGame(false); UI.close(); UI.open('events')})()"); await W(300); ok(await E("document.querySelectorAll('#pbody .jr').length===8&&G.res.done.length===40"),'after saving and loading they are still there'); await E("(()=>{delete G.res; afterLoad(); UI.close(); UI.open('events')})()"); ok('What your actions change' in await E("__ptext()"),'an old save without the list starts empty')

    ok(not errs,'no errors on the screen '+' | '.join(errs[:4])); await b.close()
    if LIST: json.dump(ROWS,open(os.path.join(TESTS,'out','r3_list.json'),'w'),ensure_ascii=False,indent=0)
asyncio.run(main()); print('errors',0 if not bad else bad); raise SystemExit(1 if bad else 0)
