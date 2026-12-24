const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),vm=require('vm'); const dir=process.argv[2]||GAME; const notes=[],cards=[];
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(t){notes.push(t)},autoPause(){},eventCard(ev){cards.push(ev)},onLog(){},refreshSaveState(){},render(){},dialog(){},closeDialog(){}};global.localStorage={getItem(){return null},setItem(){}};
global.fetch=async u=>({ok:true,text:async()=>fs.readFileSync(dir+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(dir+'/'+u,'utf8'))});
const files='core world names sim ai econ politics society events ops claims local world2 politics2 regimes society2 military2 economy2 events2 peace nation passage'.split(' ').map(f=>f+'.js');
const errs=[]; const ce=console.error; console.error=(...a)=>errs.push(a.map(x=>x&&x.stack?x.stack.split('\n').slice(0,3).join(' '):String(x)).join(' '));
vm.runInThisContext(files.map(f=>fs.readFileSync(dir+'/'+f,'utf8')).join('\n'));
const ok=(c,t)=>console.log((c?'PASS ':'FAIL ')+t);
(async()=>{ await loadMap(); await loadWorld();
 const T=cidx('TUR'),A=cidx('AZE'),R=cidx('ARM'),Ge=cidx('GEO'),NK=()=>M.playable.filter(h=>G.owner[h]===A&&hexDist(h,M.placeAt.size?h:h)>=0);
 const border=(x,y)=>M.playable.find(h=>G.ctrl[h]===x&&[0,1,2,3,4,5].some(k=>{const j=M.nb[h*6+k];return j>=0&&G.ctrl[j]===y}));
 const adj=(h,y,free)=>{for(let k=0;k<6;k++){const j=M.nb[h*6+k];if(j>=0&&G.ctrl[j]===y&&(!free||!uAt(j).some(u=>u.c===y)))return j} return -1};
 const fresh=(p)=>{newGame(p,'normal');notes.length=0;cards.length=0;rebuildIndex()};
 // 1 marching into an ally
 fresh('TUR'); ok(!canEnter(T,border(Ge,T)),'closed before'); const ally=()=>{G.dip.allies.push([T,Ge]);Pass.dirty()}; ally(); const t0=border(T,Ge), n0=adj(t0,Ge); ok(canEnter(T,n0)&&!canEnter(T,border(cidx('BGR'),T))&&!!findPath(T,t0,border(A,Ge)),'allied land is open, a neighbour without an agreement is not');
 const u=addUnit(T,'infantry',t0); u.path=findPath(T,t0,n0); u.ord={k:'move'}; for(let i=0;i<12;i++)tickDay(); ok(u.h===n0&&G.ctrl[n0]===Ge&&!G.occ[n0]&&inSupply(T,u.h),'a brigade walks in, takes nothing and is supplied');
 // 2 joint war from allied land; supply reaches the hex taken from there
 declareWar(Ge,R); declareWar(T,R); const naH=M.playable.filter(h=>G.ctrl[h]===Ge&&adj(h,R)>=0)[0]; u.path=null;u.ord=null;u.h=naH; rebuildIndex(); const tgt=adj(naH,R); for(const x of G.units.filter(x=>x.c===R&&x.h===tgt)) x.h=M.countries[R].cap; rebuildIndex();
 u.ord={k:'attack',h:tgt}; for(let i=0;i<25&&G.ctrl[tgt]!==T;i++){tickDay()} ok(G.ctrl[tgt]===T,'enemy hex taken from allied land: held by '+cname(G.ctrl[tgt])); rebuildIndex(); supplyCache=new Map(); supplyAge.clear(); ok(inSupply(T,tgt),'and supplied through the ally');
 // 3 enemy standing on an ally's hex is beaten: hex stays the ally's
 { const h=naH; const e=addUnit(R,'infantry',h,{org:0.05}); for(const x of G.units.filter(x=>x.h===h&&x!==e)) x.h=M.countries[x.c].cap; const s=[0,1,2,3,4,5].map(k=>M.nb[h*6+k]).find(j=>j>=0&&G.ctrl[j]===Ge&&!uAt(j).some(x=>x.c===R)); const as=[0,1,2,3].map(()=>addUnit(T,'armour',s)); for(const a of as)a.ord={k:'attack',h}; rebuildIndex(); resolveBattles(); resolveBattles(); resolveBattles(); ok(G.ctrl[h]===Ge,'enemy driven off an ally\'s hex: it stays '+cname(G.ctrl[h])); }
 // 4 asking a neutral neighbour
 fresh('TUR'); const a0=Pol.wouldAccept(T,Ge,'pass'); console.log('   Georgia now:',a0.ok,a0.why,'rel',Pol.rel(T,Ge)); Pol.addRel(T,Ge,-60); const a1=Pol.wouldAccept(T,Ge,'pass'); ok(!a1.ok,'refused when relations are poor: '+a1.why); Pol.addRel(T,Ge,100); declareWar(T,R);
 Ops.start({k:'envoy',c:T,t:Ge,deal:'pass',b:0,days:3}); for(let i=0;i<4;i++)tickDay(); ok(Pass.ok(T,Ge),'envoy brings passage: '+notes.filter(n=>/passage/.test(n)).join(' | ')+' · '+Pass.term(T,Ge));
 const g1=M.playable.find(h=>G.ctrl[h]===Ge&&adj(h,R,1)>=0), v=addUnit(T,'mech',g1), foeH=adj(g1,R,1); rebuildIndex(); const r0=Pol.rel(Ge,R); v.ord={k:'attack',h:foeH}; for(let i=0;i<6;i++)tickDay();
 ok(G.dip.cb.some(x=>x.c===R&&x.t===Ge)&&Pol.rel(Ge,R)<r0-20,'attacking from a neutral host makes it a target: '+notes.filter(n=>/reason for war/.test(n))[0]);
 // Armenia sees brigades on Georgian land as a front
 { const g2=M.playable.find(h=>G.ctrl[h]===Ge&&adj(h,R)>=0); addUnit(T,'infantry',g2); rebuildIndex(); const b0=frontHexes(R,[T]).filter(h=>hexDist(h,g2)<=1.1).length; Pass.daily(); rebuildIndex(); ok(frontHexes(R,[T]).filter(h=>hexDist(h,g2)<=1.1).length>=1,'the enemy guards against brigades across a neutral border'); }
 // 5 save and load keep it
 { const s=serialize(); G=deserialize(s); afterLoad(); Pass.dirty(); ok(Pass.ok(T,Ge)&&Pass.list().filter(x=>!x.base).length===1,'passage survives a save'); }
 // 6 closing: a month to leave, then home
 G.dip.acc=G.dip.acc.filter(x=>x.h!==Ge); Pass.dirty(); const stay=addUnit(T,'infantry',g1); G.dip.pu={[T+':'+Ge]:1}; notes.length=0; tickDay(); ok(Pass.ok(T,Ge)&&/30 days to leave/.test(notes.join()),'when it ends: '+notes.filter(n=>/leave/.test(n))[0]);
 for(let i=0;i<32;i++)tickDay(); const su=G.units.find(x=>x.id===stay.id); ok(!Pass.ok(T,Ge)&&(!su||G.ctrl[su.h]===T),'after a month they are home: '+notes.filter(n=>/hurry/.test(n))[0]); ok(!Pass.list().some(x=>x.grace),'and the notice is gone');
 // 7 alliance broken
 fresh('TUR'); ally(); const k=addUnit(T,'infantry',n0); tickDay(); Pol.breakAlliance(T,Ge); tickDay(); ok(Pass.ok(T,Ge)&&Pass.list().some(x=>x.grace),'a broken alliance gives a month too');
 // 8 war with the host: thrown out at once
 declareWar(T,Ge); ok(G.ctrl[k.h]===T&&k.org<=TYPES.infantry.org*0.41,'war with the host drives our brigades out, no surprise attack from inside');
 // 9 AI sends help to an ally's front
 fresh('GEO'); ally(); const homeT=G.units.filter(x=>x.c===T).length; declareWar(Ge,R); declareWar(T,R); let mx=0,first=-1; for(let i=0;i<60;i++){tickDay(); const n=G.units.filter(x=>x.c===T&&G.ctrl[x.h]===Ge).length; if(n&&first<0)first=i; mx=Math.max(mx,n)} ok(mx>0,`Türkiye (computer) sends up to ${mx} of ${homeT} brigades onto our land, first on day ${first}; note: ${notes.filter(n=>/enter our land/.test(n))[0]}`);
 console.log('   Armenia held',ctrlHexes(R).length,'of',ownHexes(R).length,'hexes'); for(const w of [...G.wars]) if((w.a===T||w.b===T)&&(w.a===R||w.b===R)) makePeace(T,R,'white'); for(const w of [...G.wars]) if((w.a===A||w.b===Ge)&&(w.a===R||w.b===R)) makePeace(Ge,R,'white'); for(let i=0;i<70;i++)tickDay(); ok(!G.units.some(x=>x.c===T&&G.ctrl[x.h]===Ge),'after peace they march home: '+G.units.filter(x=>x.c===T&&G.ctrl[x.h]===Ge).length+' left');
 // 10 AI asks the player for the way
 fresh('GEO'); Pol.addRel(cidx('GEO'),T,60); const Ru=cidx('RUS'); declareWar(T,Ru); let asked=null; for(let i=0;i<240&&!asked;i++){tickDay(); asked=cards.find(c=>/asks for passage/.test(c.title))} ok(!!asked,'a country that cannot reach its enemy asks us: '+(asked?asked.title+' — '+asked.options[0].effect:'')); if(asked){asked.options[0].fn(); ok(Pass.ok(T,cidx('GEO')),'and may cross once we agree'); let n=0;for(let i=0;i<60;i++){tickDay(); n=Math.max(n,G.units.filter(x=>x.c===T&&G.ctrl[x.h]===G.player).length)} ok(n>0,'its brigades come: '+n); Pass.close(G.player,T); for(let i=0;i<34;i++)tickDay(); ok(!G.units.some(x=>x.c===T&&!x.sail&&G.ctrl[x.h]===G.player),'and leave when we close the way');}
 // 11 relations and alliances are untouched by the first months
 fresh('TUR'); const rel0=Float64Array.from(G.dip.rel), al0=G.dip.allies.length; for(let i=0;i<45;i++)tickDay(); let ch=0,n=0; for(let a=0;a<54;a++)for(let b=0;b<a;b++){ if(rel0[a*128+b]){n++; if(Math.abs(G.dip.rel[a*128+b]-rel0[a*128+b])>30)ch++;} } ok(ch<n*0.05&&G.dip.allies.length>=al0-1,`relations keep their course (${ch} of ${n} moved by more than 30), alliances ${al0} → ${G.dip.allies.length}`);
 console.log('errors',errs.length,[...new Set(errs)].slice(0,4));
})().catch(e=>console.log('CRASH',e.stack));
