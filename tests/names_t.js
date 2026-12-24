const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),vm=require('vm'),path=require('path');
global.window=global;global.localStorage={getItem(){return null},setItem(){}};global.document={getElementById(){return null}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js'];
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,cidx,G:()=>G,M,makeName,Pol};');
(async()=>{await A.loadMap();await A.loadWorld();A.newGame(A.cidx('DEU'),1);
for(const a of ['TUR','POL','CZE','LTU','RUS','ISL','GRC','AZE','NLD','SVK']){const c=A.cidx(a);const out=[];for(let i=0;i<5;i++)out.push(A.makeName(c));console.log(a,out.join(' | '));}
for(const a of ['DEU','GBR','TUR','FRA']){const c=A.cidx(a);console.log(a,A.G().pol[c].parties.map(x=>x.n+': '+x.ln).join('; '));}
const c=A.cidx('DEU');A.Pol.election(c);console.log('after election',A.G().pol[c].leader);
})();
