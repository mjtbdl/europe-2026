const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[0].fn()}catch(e){}},onLog(){},refreshSaveState(){},render(){}};global.Snd={play(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
let src=files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n');
src+=`;const __rs=retreatOrSurrender; retreatOrSurrender=function(u,f,a){ const r=__rs(u,f,a); const k=M.countries[u.c].a3; S[k]=S[k]||{n:0,men:0,dead:0}; S[k].n++; S[k].men+=(r||0); if(u._dead) S[k].dead++; return r; };
global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,cidx,M};`;
global.S={}; vm.runInThisContext(src);
(async()=>{ await A.loadMap(); await A.loadWorld(); A.newGame('DEU','normal'); const G=A.G();
 const ukr=A.cidx('UKR'), rus=A.cidx('RUS');
 let endDay=-1; for(let d=0;d<365;d++){ A.tickDay(); if(endDay<0 && !G.wars.some(w=>(w.a===rus&&w.b===ukr)||(w.b===rus&&w.a===ukr))) { endDay=G.day; console.log('RUS-UKR war ended day', G.day, G.log.slice(-3).map(l=>l.t||l[1]||JSON.stringify(l)).join(' | ')); } }
 const w=G.wars.find(w=>(w.a===rus&&w.b===ukr)||(w.b===rus&&w.a===ukr));
 console.log('retreats', JSON.stringify(S), 'war still on', !!w, w?('ws '+Math.round(w.ws)+' routs A/B '+(w.routA||0)+'/'+(w.routB||0)):'', 'cas RUS', Math.round(G.cs[rus].cas), 'UKR', Math.round(G.cs[ukr].cas));
})();
