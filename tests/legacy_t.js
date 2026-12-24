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
 const P=G.player, ar=A.cidx('ARM'), az=A.cidx('AZE'); const yer=M.countries[ar].cap;
 Pol.declare(az, ar); G.owner[yer]=P; G.ctrl[yer]=P; delete G.capx; delete G.caph; hexListsDirty();
 A.Peace.load(); console.log('seat', hexName(M.countries[ar].cap), 'home', hexName(homeCap(ar)), 'fallen', capFallen(ar), 'supply source ok', inSupply(ar, M.countries[ar].cap));
})();
