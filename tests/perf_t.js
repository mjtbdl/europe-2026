const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[0].fn()}catch(e){}},onLog(){},refreshSaveState(){},render(){}};global.Snd={play(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,M,Pol,Soc,Econ,World2,Parties,Regime,Society2,Mil2,Econ2,Local,Ambition,Events,Ops,Goals,AI};');
(async()=>{ await A.loadMap(); await A.loadWorld(); A.newGame('TUR','normal');
 // wrap object methods to time them
 const T={}; const wrap=(o,name,k)=>{const f=o[k]; o[k]=function(...a){const t=process.hrtime.bigint(); const r=f.apply(this,a); T[name]=(T[name]||0)+Number(process.hrtime.bigint()-t)/1e6; return r;};};
 for (const [o,n] of [[A.World2,'World2'],[A.Parties,'Parties'],[A.Regime,'Regime'],[A.Society2,'Society2'],[A.Mil2,'Mil2'],[A.Econ2,'Econ2'],[A.Local,'Local'],[A.Ambition,'Ambition']]) for (const k of ['monthly','build','flashTick','coalitions','jackals','aiSpies','ranking','aimTick']) if (typeof o[k]==='function') wrap(o,n+'.'+k,k);
 for (const k of ['monthly','unrestTick']) wrap(A.Soc,'Soc.'+k,k);
 for (const k of ['monthly','aiMonthly']) wrap(A.Pol,'Pol.'+k,k);
 wrap(A.Econ,'Econ.monthly','monthly'); wrap(A.Events,'Events.daily','daily'); wrap(A.Events,'Events.monthly','monthly'); wrap(A.Ops,'Ops.tick','tick'); wrap(A.Goals,'Goals.tick','tick');
 const days=[]; let t0=Date.now();
 for(let d=0;d<365;d++){const t=process.hrtime.bigint(); A.tickDay(); days.push(Number(process.hrtime.bigint()-t)/1e6);}
 days.sort((a,b)=>a-b); console.log('per day ms: median',days[182].toFixed(1),'p90',days[328].toFixed(1),'max',days[364].toFixed(1),'total',(Date.now()-t0));
 console.log(Object.entries(T).sort((a,b)=>b[1]-a[1]).slice(0,20).map(([k,v])=>k+' '+(v/12).toFixed(1)+'ms/month').join('\n'));
})();
