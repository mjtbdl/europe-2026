const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
const cards=[], toasts=[];
global.UI={notify(t,k){toasts.push([A.G().day,k,t])},autoPause(){},eventCard(ev){cards.push([A.G().day,ev.kind,ev.title,ev.options.map(o=>o.label).join(' / ')]); try{ev.options[Math.floor(Math.random()*ev.options.length)].fn()}catch(e){console.log('evfail',ev.title,e.stack)}},onLog(){},refreshSaveState(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,cidx,G:()=>G,M,serialize,deserialize,afterLoad,Pol,Econ,Soc,Ops,Goals,GOALS,SPY_ACTS};');
(async()=>{
  await A.loadMap(); await A.loadWorld();
  const a3=process.argv[2]||'DEU', days=+(process.argv[3]||365);
  A.newGame(a3,'normal'); const G=A.G(), P=G.player, cidx=A.cidx;
  const t0=Date.now();
  for(let d=1; d<=days; d++){
    A.tickDay();
    if(d===20){ // player starts operations of every kind
      const gr=cidx(a3==='TUR'?'GRC':'POL'), fr=cidx('FRA');
      G.ec[P].intel=0.6; A.Pol.spyAssign(P,gr,Math.max(1,A.Pol.agents(P)));
      A.Ops.start({k:'envoy',c:P,t:fr,deal:'trade',days:10});
      A.Ops.start({k:'sanc',c:P,t:cidx('RUS'),days:20});
      A.Ops.start({k:'retort',c:P,t:gr,why:'insult',days:4});
      A.Ops.start({k:'law',c:P,to:1,days:30});
      A.Ops.start({k:'merc',c:P,days:20});
      A.Ops.start({k:'proj',c:P,p:'fort',h:G.units.find(u=>u.c===P).h,days:90});
      console.log('probe', JSON.stringify(A.Pol.spyStart(P,P,'probe')).slice(0,120));
    }
    if(d===80){ const gr=cidx(a3==='TUR'?'GRC':'POL'); console.log('net', Math.round(G.dip.spy[P].net[gr]), 'plan', JSON.stringify(A.Pol.spyPlan(P,gr,'intel'))); const r=A.Pol.spyStart(P,gr,'intel'); console.log('intel start', r.ok, r.why||''); console.log('second try', A.Pol.spyStart(P,gr,'sabotage').why); }
  }
  console.log(`${days} days in ${((Date.now()-t0)/days).toFixed(1)} ms/day`);
  console.log('CARDS', cards.length); for(const c of cards) console.log('  ',c.join(' | '));
  console.log('TOASTS'); for(const t of toasts.filter(t=>!/declares war/.test(t[2])).slice(0,40)) console.log('  ',t.join(' | '));
  console.log('war toasts', toasts.filter(t=>/declares war/.test(t[2])).map(t=>t[0]+':'+t[2]).join('; '));
  console.log('goals active', G.goals.map(g=>g.k+' '+A.GOALS[g.k].text(g.d)).join(' || '), 'won', G.goalsWon||0);
  console.log('ops left', G.ops.map(o=>o.k).join(','));
  const news=G.log.slice(0,25).map(x=>x.d+': '+x.t); console.log(news.join('\n'));
  const s=A.serialize(); const o=A.deserialize(s); console.log('save ok', s.length, o.ops.length, o.goals.length);
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
