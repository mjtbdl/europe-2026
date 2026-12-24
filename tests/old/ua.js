const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'../..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[0].fn()}catch(e){}},onLog(){},refreshSaveState(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
vm.runInThisContext(['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js'].map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,cidx,G:()=>G,M,battles:()=>battles};');
(async()=>{await A.loadMap();await A.loadWorld();A.newGame('TUR','normal');const G=A.G(),M=A.M;const ru=A.cidx('RUS'),ua=A.cidx('UKR');
for(let d=1;d<=900;d++){A.tickDay(); if(d%60===0){let held=0,un=0,n=0;for(const h of M.playable){if(G.owner[h]===ua){n++;un+=G.unrest[h];if(G.ctrl[h]===ru)held++;}}
const e=G.ec[ua],so=G.so[ua];console.log('d',d,'held',held,'uaU',G.units.filter(u=>u.c===ua).length,'ruU',G.units.filter(u=>u.c===ru).length,'gdp',e.gdp.toFixed(0),'prod',e.prod.toFixed(3),'stab',so.stab.toFixed(0),'unrest',(un/n).toFixed(0),'exh',G.cs[ua].exh.toFixed(0),'aid',(e.aidIn||0).toFixed(0),'bal',(e.last.balance||0).toFixed(0),'grp',so.grp.map(x=>x.toFixed(0)).join(','),'legit',G.pol[ua].legit.toFixed(0),'wars',G.wars.length,'ten',G.dip.tension.toFixed(0));}}})();
