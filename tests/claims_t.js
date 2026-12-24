const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
const cards=[];
global.UI={notify(t){},autoPause(){},eventCard(ev){cards.push(ev.title+' :: '+ev.text); try{ev.options[0].fn()}catch(e){console.log('evfail',ev.title,e.message)}},onLog(){},refreshSaveState(){},render(){},opsChanged:false};
global.Snd={play(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,cidx,G:()=>G,M,serialize,deserialize,afterLoad,Pol,Ops,Local,claimVote,claimName,claimHexes};');
(async()=>{
  await A.loadMap(); await A.loadWorld();
  A.newGame('HUN','normal'); const G=A.G(), M=A.M, P=G.player;
  const ro=A.cidx('ROU'), sk=A.cidx('SVK');
  const kr=A.Pol.kinRegions(P,ro); console.log('kin regions in ROU', kr.slice(0,3).map(k=>M.regions[k.r].n+' '+k.share.toFixed(0)));
  const cl=A.Pol.startClaim(P,ro,kr[0].r); cl.rush=true;
  let d=0; while(cl.step<4 && d<400){A.tickDay();d++;} console.log('reached crossroads day',d,'step',cl.step,'vote',A.claimVote(cl).toFixed(0), A.claimName(cl));
  for(let k=0;k<60;k++)A.tickDay(); console.log('still waiting', cl.step);
  console.log('acceptance', A.Pol.voteAcceptance(cl).toFixed(2));
  cl.path='vote'; A.Ops.start({k:'askvote',c:P,t:ro,cl:cl.id,days:5});
  for(let k=0;k<40;k++)A.tickDay();
  console.log('after ask: claims', G.dip.claims.map(x=>x.step+' '+x.refused), 'cb', G.dip.cb.filter(x=>x.c===P).length, 'ops', G.ops.filter(o=>o.c===P).map(o=>o.k));
  for(let k=0;k<35;k++)A.tickDay();
  console.log('owner hexes HUN', M.playable.filter(h=>G.owner[h]===P).length);
  // breakaway path on Slovakia
  const kr2=A.Pol.kinRegions(P,sk); console.log('kin SVK', kr2.slice(0,2).map(k=>M.regions[k.r].n+' '+k.share.toFixed(0)));
  const c2=A.Pol.startClaim(P,sk,kr2[0].r); c2.step=4; c2.path='break';
  for(const h of A.claimHexes(c2)) G.unrest[h]=60;
  const r=A.Pol.breakaway(c2); console.log('breakaway', r.ok, r.why||'', r.ok?M.countries[r.i].n+' hexes '+r.n:'', 'leader', r.ok?G.pol[r.i].leader.n:'');
  for(let k=0;k<30;k++)A.tickDay();
  console.log('frozen', JSON.stringify(G.dip.frozen), 'wars with SVK', G.wars.filter(w=>w.a===sk||w.b===sk).length);
  // district claim and country claim
  const d3=A.Pol.startClaim(P,ro,0,false,'district',M.district[A.claimHexes(cl).length?A.claimHexes(cl)[0]:M.playable.find(h=>G.owner[h]===ro)]); console.log('district claim', d3 && A.claimName(d3));
  const c4=A.Pol.startClaim(P,sk,-1,true,'country'); console.log('country claim', c4 && A.claimName(c4), A.claimVote(c4).toFixed(0));
  // local measures
  const h=M.playable.find(x=>G.owner[x]===P && M.cul1[x]!==M.countries[P].w.cul) ?? M.playable.find(x=>G.owner[x]===P);
  const reg=M.region[h]; console.log('region', M.regions[reg].n, 'minority', A.Local.minority(P,reg).toFixed(2));
  for (const k of ['police','talks','schools','assimilate','autonomy','resettle']) console.log(k, JSON.stringify(A.Local.start(P,k,k==='police'?'district':'region',k==='police'?M.district[h]:reg)));
  const before=M.csh[h]+' '+M.cul1[h];
  for(let k=0;k<120;k++)A.tickDay();
  console.log('culture', before,'->',M.csh[h]+' '+M.cul1[h], 'local active', G.local.map(x=>x.k));
  const s=A.serialize(); const o=A.deserialize(s); console.log('culx saved', Object.keys(o.culx||{}).length);
  console.log(cards.join('\n'));
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
