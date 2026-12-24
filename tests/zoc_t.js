const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
const events=[];
global.UI={notify(){},autoPause(){},eventCard(ev){events.push(ev.title); try{ev.options[0].fn()}catch(e){console.log('evfail',ev.title,e.message)}},onLog(){},refreshSaveState(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
let src=files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n');
src+=`;global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,cidx,M,Peace,Capital,makePeace,peaceMap};`;
UI.dialog=()=>{}; UI.closeDialog=()=>{};
vm.runInThisContext(src);
(async()=>{ await A.loadMap(); await A.loadWorld(); A.newGame('TUR','normal'); const G=A.G(), M=A.M;
 const P=G.player, ar=A.cidx('ARM'); Pol.declare(P, ar);
 for (const u of G.units) if (u.c===ar) u.ret=null;
 // an empty Armenian hex next to exactly one Armenian brigade
 rebuildIndex();
 const arm=M.playable.filter(h=>G.owner[h]===ar && !uAt(h).length);
 let h=-1, foe=null; for (const x of arm) { const f=[]; for(let k=0;k<6;k++){const j=M.nb[x*6+k]; if(j>=0) for(const u of uAt(j)) if(u.c===ar) f.push(u);} if (f.length===1){h=x;foe=f[0];break;} }
 const mine=G.units.filter(u=>u.c===P).slice(0,2);
 mine[0].h=h; mine[0].path=null; mine[0].ord=null; rebuildIndex(); startOcc(h,P); const d0=G.occ[h].d;
 const fh=foe.h; for(let i=0;i<3;i++) { foe.h=fh; foe.org=typeOf(foe).org; foe.ret=null; foe.path=null; foe.ord=null; mine[0].path=null; mine[0].ord=null; rebuildIndex(); tickDay(); }
 console.log('1 vs 1: status', G.occ[h]&&G.occ[h].st, 'days', d0, '->', G.occ[h]&&G.occ[h].d, 'state', unitState(mine[0]));
 mine[1].h=h; mine[1].path=null; mine[1].ord=null; rebuildIndex();
 for(let i=0;i<2;i++) { foe.h=fh; foe.org=typeOf(foe).org; foe.ret=null; foe.path=null; foe.ord=null; for(const m of mine){m.path=null;m.ord=null;} rebuildIndex(); tickDay(); }
 console.log('2 vs 1: status', G.occ[h]&&G.occ[h].st, 'days left', G.occ[h]?G.occ[h].d:'taken', 'ctrl', cname(G.ctrl[h]));
})();
