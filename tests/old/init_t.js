const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'../..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[0].fn()}catch(e){}},onLog(){},refreshSaveState(){},render(){}};global.Snd={play(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,World2,Ambition};');
(async()=>{ await A.loadMap(); await A.loadWorld(); A.newGame('TUR','normal'); const G=A.G(); delete G.amb; delete G.dip.fp; delete G.dip.gr; delete G.dip.pub;
 let t=Date.now(); A.World2.ensure(); console.log('ensure ms', Date.now()-t); })();
