// node heal_t.js make <dir> <out> <player> <years> | node heal_t.js load <dir> <in>
const fs=require('fs'),path=require('path'),vm=require('vm');
const [,,mode,dir,file,player,years]=process.argv;
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[0].fn()}catch(e){}},onLog(){},refreshSaveState(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async u=>({ok:true,text:async()=>fs.readFileSync(dir+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(dir+'/'+u,'utf8'))});
let sd=7; Math.random=()=>{sd=(sd*1103515245+12345)&0x7fffffff; return sd/0x7fffffff};
const files='core world names sim ai econ politics society events ops claims local world2 politics2 regimes society2 military2 economy2 events2 peace nation passage'.split(' ').map(f=>f+'.js').filter(f=>fs.existsSync(path.join(dir,f)));
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,setG:g=>{G=g},M,serialize,deserialize,afterLoad};');
const bad=()=>{const G=A.G(),o=[];for(let c=0;c<G.ec.length;c++){const e=G.ec[c];if(!e)continue;const b=['gdp','debt','infl','equip','mpool'].filter(k=>k in e&&!Number.isFinite(e[k]));if(b.length)o.push(A.M.countries[c].n+':'+b)}const u=G.units.filter(u=>!Number.isFinite(u.org)||!Number.isFinite(u.str??u.men??1)).length;return {bad:o,units:u,tension:G.dip.tension}};
(async()=>{await A.loadMap();await A.loadWorld();
 if(mode==='make'){A.newGame(player,'normal');for(let d=0;d<365*years;d++)A.tickDay();console.log('made',JSON.stringify(bad()));fs.writeFileSync(file,A.serialize())}
 else{const g=A.deserialize(fs.readFileSync(file,'utf8'));A.setG(g);A.afterLoad();console.log('loaded day',A.G().day,JSON.stringify(bad()));let err=0;for(let d=0;d<200;d++)try{A.tickDay()}catch(e){if(!err++)console.log(e.stack.slice(0,400))}console.log('after 200 days',JSON.stringify(bad()),'errors',err)}
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
