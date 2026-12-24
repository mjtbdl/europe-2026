const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
const events=[];
global.UI={notify(){},autoPause(){},eventCard(ev){events.push(ev.title); try{ev.options[0].fn()}catch(e){console.log('evfail',ev.title,e.message)}},onLog(){},refreshSaveState(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,cidx,G:()=>G,M,serialize,deserialize,afterLoad,Pol,Econ,Soc};');
(async()=>{
  await A.loadMap(); await A.loadWorld();
  const player = process.argv[2]||'TUR';
  A.newGame(player,'normal'); const G=A.G(), M=A.M;
  const P=G.player; const e=G.ec[P];
  const show=(c)=>{const e=G.ec[c],so=G.so[c],p=G.pol[c];return `${M.countries[c].n}: GDP ${e.gdp.toFixed(0)} debt ${(e.debt/e.gdp*100).toFixed(0)}% bal ${(e.last.balance||0).toFixed(1)} infl ${e.infl.toFixed(1)} gro ${(e.growth||0).toFixed(2)} rating ${e.rating} equip ${e.equip.toFixed(2)} stab ${so.stab.toFixed(0)} war ${so.warSup.toFixed(0)} lead ${p.parties[p.lead].n} ${p.leader.n} tech ${e.tech.length}`;};
  console.log(show(P)); console.log(show(A.cidx('RUS'))); console.log(show(A.cidx('UKR'))); console.log(show(A.cidx('DEU')));
  let t0=Date.now();
  for(let d=1; d<=365*(+process.argv[3]||3); d++){ A.tickDay(); if(d%365===0){ console.log('--- year', d/365, 'ms/day', ((Date.now()-t0)/d).toFixed(1), 'wars', G.wars.map(w=>M.countries[w.a].a3+'-'+M.countries[w.b].a3).join(' '), 'countries', M.countries.length, 'tension', G.dip.tension.toFixed(0));
     for (const a3 of [player,'RUS','UKR','DEU','GRC','SRB','HUN']) { const c=A.cidx(a3); if(c>=0) console.log(' ', show(c)); } } }
  console.log('events seen by player:', events.slice(0,30).join(' | '));
  const log=G.log.filter(x=>/declares war|election|coup|Uprising|Civil war|defaults|alliance|sabotage|annexes/.test(x.t)).slice(0,40).map(x=>x.d+': '+x.t);
  console.log(log.join('\n'));
  const s=A.serialize(); console.log('save chars', s.length); const o=A.deserialize(s); console.log('reload ok', o.units.length, o.ec.length, o.dip.rel.length);
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
