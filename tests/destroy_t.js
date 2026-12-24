const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[0].fn()}catch(e){}},onLog(){},refreshSaveState(){},render(){}};global.Snd={play(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
let src=files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n');
src+=`;const __rs=retreatOrSurrender; retreatOrSurrender=function(u,f,a){ const m0=u.men; const r=__rs(u,f,a); const k=M.countries[u.c].a3; const s=S[k]=S[k]||{retreats:0,menAtRetreat:0,shattered:0,surrendered:0,breakout:0}; if(u._dead){ if(r==null) s.surrendered++; else s.shattered++; } else if(r==null) s.breakout++; else { s.retreats++; s.menAtRetreat+=m0; } return r; };
const __bl=brigadeLost; brigadeLost=function(u,f,a,how){ const k=M.countries[u.c].a3; H[k]=H[k]||{}; H[k][how]=(H[k][how]||0)+1; return __bl(u,f,a,how); };
global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,cidx,M,MEN};`;
global.S={}; global.H={}; vm.runInThisContext(src);
(async()=>{ await A.loadMap(); await A.loadWorld(); A.newGame('DEU','normal'); const G=A.G(); const M=A.M;
 const ukr=A.cidx('UKR'), rus=A.cidx('RUS');
 const n0={RUS:G.units.filter(u=>u.c===rus).length, UKR:G.units.filter(u=>u.c===ukr).length};
 let low=0, lowDays=0; const seen=new Map();
 for(let d=0;d<365;d++){ const ids=new Set(G.units.map(u=>u.id)); const before=G.units.filter(u=>u.c===rus||u.c===ukr).map(u=>[u.id,u.men,u.out]); A.tickDay(); const now=new Set(G.units.map(u=>u.id)); for(const [id,m,o] of before) if(!now.has(id)){ const k=m<200?'starved/low':'battle'; seen.set(k,(seen.get(k)||0)+1); if(o) seen.set('wasCutOff',(seen.get('wasCutOff')||0)+1);} }
 for(const k of Object.keys(S)) if(S[k].retreats) S[k].avgMenAtRetreat=Math.round(S[k].menAtRetreat/S[k].retreats);
 console.log('start', JSON.stringify(n0), 'end', JSON.stringify({RUS:G.units.filter(u=>u.c===rus).length, UKR:G.units.filter(u=>u.c===ukr).length}), 'trained RUS/UKR', JSON.stringify(S.RUS && S.UKR ? [S.RUS.retreats,S.UKR.retreats]:0));
 for(const k of ['RUS','UKR']) if(S[k]) { delete S[k].menAtRetreat; console.log(k, JSON.stringify(S[k])); }
 console.log('removed', JSON.stringify(Object.fromEntries(seen)));
 const w=G.wars.find(w=>(w.a===rus&&w.b===ukr)||(w.b===rus&&w.a===ukr)); console.log('how', JSON.stringify(H), 'war on', !!w, w?'ws '+Math.round(w.ws)+' kA/kB '+(w.kA||0)+'/'+(w.kB||0)+' a='+M.countries[w.a].a3:'');
 console.log('mp RUS', Math.round(G.cs[rus].mp), 'UKR', Math.round(G.cs[ukr].mp));
})();
