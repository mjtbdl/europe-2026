const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[ev.title.includes('asks for help')?2:0].fn()}catch(e){}},onLog(){},refreshSaveState(){},render(){}};global.Snd={play(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
let src=files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n');
src+=`;const __rs=retreatOrSurrender; retreatOrSurrender=function(u,f,a){ STATS[M.countries[u.c].a3]=(STATS[M.countries[u.c].a3]||0)+1; if(STATS.log.length<12 && u.c!==cidx('ARM')) STATS.log.push([G.day, M.countries[u.c].a3, u.t, u.org.toFixed(1), uAt(f).map(x=>M.countries[x.c].a3).join('+'), a.map(x=>M.countries[x.c].a3+':'+x.t).join(',')]); const r=__rs(u,f,a); if(u._dead) STATS.surr++; return r; };
const __bl=brigadeLost; brigadeLost=function(u,f,a,how){ const k=M.countries[u.c].a3+'<'+(a[0]?M.countries[a[0].c].a3:'-'); (global.H=global.H||{})[k+':'+how]=((global.H||{})[k+':'+how]||0)+1; return __bl(u,f,a,how); };
global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,cidx,Pol,atWar,uAt,frontHexes,M,findPath,hexDist,STATS:null};`;
global.STATS={surr:0,log:[]};
vm.runInThisContext(src);
(async()=>{ await A.loadMap(); await A.loadWorld(); A.newGame('TUR','normal'); const G=A.G(), M=A.M; const P=G.player, az=A.cidx('AZE'), ar=A.cidx('ARM');
 for(let d=0;d<10;d++) A.tickDay();
 if(!A.Pol.allied(P,az)) G.dip.allies.push([P,az]);
 A.Pol.declare(az, ar); A.Pol.declare(P, ar);
 // the player's eastern brigades as an army on offensive toward Yerevan
 const mine=G.units.filter(u=>u.c===P && !u.sail).sort((a,b)=>A.hexDist(a.h,M.countries[ar].cap)-A.hexDist(b.h,M.countries[ar].cap)).slice(0,16);
 G.armies=G.armies||[]; const a={id:1,name:'1st Army',mode:'offensive',enemy:ar,target:M.countries[ar].cap,last:-99}; G.armies.push(a); for(const u of mine) u.army=1;
 const armUnits=()=>G.units.filter(u=>u.c===ar&&!u.sail);
 let empties=0, battlesStarted=0, moves=0, prevPos=new Map(armUnits().map(u=>[u.id,u.h]));
 const capOwner=()=>G.ctrl[M.countries[ar].cap];
 for(let d=0; d<120; d++){
   // count attack orders on hexes that are empty
   for(const u of G.units) if(u.c===P && u.ord && u.ord.k==='attack'){ const t=u.ord.h; if(!A.uAt(t).some(x=>x.c===ar||x.c===az && false)) empties++; else battlesStarted++; }
   A.tickDay();
   for(const u of armUnits()){ const p=prevPos.get(u.id); if(p!=null && p!==u.h) moves++; prevPos.set(u.id,u.h); }
   if(d%20===19){ const held=M.playable.filter(h=>M.country[h]===ar && G.ctrl[h]!==ar); console.log('day',d+1,'ARM brigades',armUnits().length,'ARM hexes lost',held.length,'(TUR',held.filter(h=>G.ctrl[h]===P).length,'AZE',held.filter(h=>G.ctrl[h]===az).length,') ARM moves',moves,'attack orders on empty hexes',empties,'with defenders',battlesStarted, JSON.stringify(STATS), 'TUR near front', G.units.filter(u=>u.c===P&&u.army===1).length, 'capital', capOwner()===ar?'ARM':'taken'); }
 }
 console.log('destroyed', JSON.stringify(global.H||{}));
})();
