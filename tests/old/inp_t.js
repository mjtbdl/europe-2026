const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'../..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[0].fn()}catch(e){}},onLog(){},refreshSaveState(){},render(){}};global.Snd={play(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,M,cidx,Econ2};');
(async()=>{ await A.loadMap(); await A.loadWorld(); A.newGame('TUR','normal'); for(let d=0;d<62;d++) A.tickDay(); const G=A.G();
 for(const a of ['TUR','DEU','FRA','POL','NLD','HUN','GRC','RUS','UKR','LUX','CHE']){const c=A.cidx(a); const e=G.ec[c]; console.log(a, JSON.stringify(Object.fromEntries(Object.entries(e.inp).map(([k,v])=>[k,v.toFixed(2)]))), 'unemp', e.unemp.toFixed(1), 'growth', (e.growth||0).toFixed(2));}
})();
