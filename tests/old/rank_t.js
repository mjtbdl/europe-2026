const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'../..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[0].fn()}catch(e){}},onLog(){},refreshSaveState(){},render(){}};global.Snd={play(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,M,Pol,NC,World2};');
(async()=>{ await A.loadMap(); await A.loadWorld(); A.newGame('HUN','normal'); const G=A.G();
 for(let d=0;d<35;d++) A.tickDay();
 const r=Object.entries(G.rank).sort((a,b)=>a[1]-b[1]).slice(0,40).map(([c,k])=>`${k}.${A.M.countries[c].a3} gdp${G.ec[c].gdp.toFixed(0)} pow${A.Pol.power(+c).toFixed(0)} hex${A.M.countries[c].hexes} def${A.Pol.defenders(+c).size} sc${G.rankScore[c].toFixed(0)}`); console.log(r.join('\n'));
})();
