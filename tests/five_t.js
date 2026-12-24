const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),vm=require('vm'); const dir=GAME; const notes=[],cards=[];
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(t){notes.push(t)},autoPause(){},eventCard(ev){cards.push(ev)},onLog(){},refreshSaveState(){},render(){},dialog(){},closeDialog(){},gameOver(){}};global.localStorage={getItem(){return null},setItem(){}};
global.fetch=async u=>({ok:true,text:async()=>fs.readFileSync(dir+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(dir+'/'+u,'utf8'))});
const files='core world names sim ai econ politics society events ops claims local world2 politics2 regimes society2 military2 economy2 events2 peace nation passage'.split(' ').map(f=>f+'.js');
const errs=[]; console.error=(...a)=>errs.push(a.map(x=>x&&x.stack?x.stack.split('\n').slice(0,3).join(' '):String(x)).join(' '));
global.esc=s=>String(s);vm.runInThisContext(files.map(f=>fs.readFileSync(dir+'/'+f,'utf8')).join('\n'));
const ok=(c,t)=>console.log((c?'PASS ':'FAIL ')+t);
(async()=>{ await loadMap(); await loadWorld(); const T=cidx('TUR'),K=cidx('KOS'),R=cidx('ARM'),Gr=cidx('GRC'),S=cidx('SRB');
 const fresh=p=>{newGame(p,'normal');notes.length=0;cards.length=0;rebuildIndex()};
 fresh('TUR'); const e=G.ec[T]; console.log('   costs', TYPE_KEYS.map(k=>`${k}: ${TYPES[k].men} men, ${money(trainCost(T,k))}, ${money(e.upk*TYPES[k].upk)}/y`).join(' | '), '| army', money(e.last.upkeepNeed), 'budget', money(e.last.milSpend));
 ok(new Set(TYPE_KEYS.map(k=>trainCost(T,k))).size===5&&trainCost(T,'armour')>3*trainCost(T,'infantry'),'each type has its own price');
 ok(Math.abs(e.last.upkeepNeed/(e.gdp*e.mil/100)-0.55)<0.02,'the starting army costs the same share of the budget as before');
 // training place
 const kars=M.places.find(p=>p.n==='Kars')||M.places.filter(p=>G.owner[p.i]===T)[8]; G.cs[T].queue=[{t:'infantry',left:3,total:45,at:kars.i}]; const n0=G.units.length; for(let i=0;i<4;i++)tickDay(); const nu=G.units.filter(u=>u.c===T).sort((a,b)=>b.id-a.id)[0]; ok(nu.h===kars.i&&nu.men===4000,`brigade trained in ${kars.n}: appears ${nearPlaceName(nu.h)}`);
 for(let i=0;i<6;i++)addUnit(T,'infantry',kars.i); rebuildIndex(); const h2=trainHex(T,kars.i);  ok(h2!==kars.i&&hexDist(h2,kars.i)<1.5,'full hex: the next one appears beside it');
 G.ctrl[kars.i]=R; ok(G.ctrl[trainHex(T,kars.i)]===T,'lost hex: it appears on our own land nearby'); G.ctrl[kars.i]=T;
 { const s=serialize(); G.cs[T].queue=[{t:'armour',left:9,total:100,at:kars.i}]; G.rally=kars.i; const s2=serialize(); G=deserialize(s2); afterLoad(); ok(G.rally===kars.i&&G.cs[T].queue[0].at===kars.i,'the place survives a save'); }
 // groups
 const so=G.so[T]; const w0=so.grp[2]; grp(T,2,8); ok(Math.abs(so.grp[2]-w0-8)<1e-9,`workers ${w0.toFixed(1)} → ${so.grp[2].toFixed(1)} at once`); const base=G.so[T].grp[2]; for(let i=0;i<200;i++)tickDay(); console.log('   workers half a year later', G.so[T].grp[2].toFixed(1),'fading part',(G.so[T].grpMod[2]||0).toFixed(1));
 // claims
 fresh('TUR'); const reg=M.regions.findIndex(r=>/East Macedonia/.test(r.n)); const cl=Pol.startClaim(T,Gr,reg,false); cl.step=5; cl.path='war'; for(let i=0;i<1000;i++){tickDay(); if(atWar(T,Gr))break} ok(!!Pol.hasCB(T,Gr),'a finished claim is still a reason for war after '+G.day+' days');
 // Kosovo
 fresh('TUR'); G.dip.blocs.push({id:9,name:'Ankara Pact',kind:'defence',members:[T]}); Pol.addRel(T,K,-15); ok(Pol.wouldAccept(T,K,'join').ok,'Kosovo joins at relations of '+Pol.rel(T,K)+' because it fears Serbia'); Pol.addRel(T,K,-10); ok(!Pol.wouldAccept(T,K,'join').ok,'but not at '+Pol.rel(T,K)+': '+Pol.wouldAccept(T,K,'join').why); console.log('   Georgia:',JSON.stringify(Pol.wouldAccept(T,cidx('GEO'),'join')),'Bosnia:',JSON.stringify(Pol.wouldAccept(T,cidx('BIH'),'join')));
 { const t0=Date.now(); const w=Pass.ways(T,K); console.log('   ways to Kosovo',JSON.stringify({land:w.land&&w.land.ask.map(cname),sea:w.sea&&[w.sea.ask.map(cname),cname(w.sea.at)]}),Date.now()-t0,'ms'); ok(w.sea&&w.sea.ask.length===1&&cname(w.sea.ask[0])==='Albania','the sea way goes through Albania'); Pass.grant(cidx('ALB'),T,365); const w2=Pass.ways(T,K); ok(w2.sea&&!w2.sea.ask.length,'open once Albania agrees'); ok(Pass.ways(T,cidx('GEO')).open||Pass.ways(T,cidx('GEO')).land,'neighbours: '+JSON.stringify(Pass.ways(T,cidx('GEO')))); }
 // coalition
 let strikes=0,plans=0; for(const seed of (process.argv[2]?[]:[1,2,3,4])){fresh('TUR'); G.seed=seed; for(let y=0;y<6*365;y++){ if(y%400===50){const t=Pol.neighbours(T).find(k=>k<NC()&&G.ec[k]&&!atWar(T,k)&&M.countries[k].hexes>5); if(t!=null&&enemiesOf(T).length<2)Pol.declare(T,t);} if(y%400===350)for(const w of [...G.wars])if(w.a===T||w.b===T)makePeace(w.a,w.b,'keep'); tickDay(); if(G.over)break;} plans+=G.log.filter(x=>/Coalition against Türkiye is massing/.test(x.t)).length; const st=G.log.filter(x=>/marches with the Coalition against Türkiye/.test(x.t)).length; strikes+=st>0; console.log('   seed',seed,'aggr',Math.round(G.dip.aggr[T]||0),'coalition',(G.dip.blocs.find(b=>b.vs===T)||{members:[]}).members.map(cname).join(','),'cards',cards.filter(c=>/coalition/i.test(c.title)).map(c=>c.title).join('; '));} console.log('   aggressive Türkiye: coalition plans',plans,'joint attacks in',strikes,'of 4 games');
 console.log('errors',errs.length,[...new Set(errs)].slice(0,3));
})().catch(e=>console.log('CRASH',e.stack));
