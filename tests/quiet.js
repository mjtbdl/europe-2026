const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[0].fn()}catch(e){}},onLog(){},refreshSaveState(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,M,Pol,NC};');
(async()=>{
  await A.loadMap(); await A.loadWorld(); A.newGame(process.argv[2]||'DEU','normal'); const G=A.G();
  const yrs=+(process.argv[3]||3); let minStab=[], seen=new Set();
  for(let d=1; d<=365*yrs; d++){ A.tickDay();
    if(d%365===0){ const st=[]; for(let c=0;c<A.NC();c++) if(G.so[c]&&G.ec[c]) st.push([A.M.countries[c].a3, Math.round(G.so[c].stab)]); st.sort((a,b)=>a[1]-b[1]);
      const rel=[]; for(let a=0;a<A.NC();a++) for(let b=a+1;b<A.NC();b++) if(G.ec[a]&&G.ec[b]&&A.Pol.rel(a,b)<-25) rel.push(A.M.countries[a].a3+'-'+A.M.countries[b].a3+':'+A.Pol.rel(a,b));
      console.log(`year ${d/365}: tension ${Math.round(G.dip.tension)} wars ${G.wars.map(w=>A.M.countries[w.a].a3+'-'+A.M.countries[w.b].a3).join(',')||'none'} | lowest stability ${st.slice(0,5).map(x=>x.join(' ')).join(', ')} | pairs below -25: ${rel.length} ${rel.slice(0,8).join(' ')}`); }
  }
  const keys=/becomes a|new .*party|friendly government|funds|declares war|rise up|rebel|coup|civil war|separatist|ceasefire|peace|Coalition|coalition|sees its chance|massing|mobilise|independence|referendum|votes|ambition|annex/i;
  const log=G.log.filter(x=>keys.test(x.t)).reverse(); console.log('\nKEY EVENTS'); for(const x of log.slice(0,40)) console.log(' ', x.d, x.t);
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
