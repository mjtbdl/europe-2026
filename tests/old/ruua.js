const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'../..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(){},onLog(){},refreshSaveState(){}};global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async()=>({ok:true,text:async()=>fs.readFileSync(GAME+'/map.json','utf8')});
vm.runInThisContext(['core.js','sim.js','ai.js'].map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,newGame,tickDay,cidx,G:()=>G,M};');
(async()=>{await A.loadMap();A.newGame('TUR',process.argv[2]||'normal');const G=A.G(),M=A.M;const ru=A.cidx('RUS'),ua=A.cidx('UKR');
const held=()=>{let r=0,b=0;for(const i of M.playable){if(G.owner[i]===ua&&G.ctrl[i]===ru)r++;if(G.owner[i]===ru&&G.ctrl[i]===ua)b++;}return r+' (UA in RU: '+b+')';};
for(let d=1;d<=365;d++){A.tickDay();if(d%45===0){const g=A.G();console.log('day',d,'RU-held',held(),'RU units',g.units.filter(u=>u.c===ru).length,'UA units',g.units.filter(u=>u.c===ua).length,'exh',Math.round(g.cs[ru].exh),Math.round(g.cs[ua].exh),'wars',g.wars.length);}}
})();
setTimeout(()=>{const g=A.G();const ru=A.cidx('RUS'),ua=A.cidx('UKR');let s={};for(const e of g.log){if(e.t.includes('surrendered')){const k=e.t.split(' ')[0];s[k]=(s[k]||0)+1;}}
console.log('surrenders',JSON.stringify(s),'RU out-of-supply now',g.units.filter(u=>u.c===ru&&u.out).length,'RU cas',Math.round(g.cs[ru].cas),'UA cas',Math.round(g.cs[ua].cas),'RU mp',Math.round(g.cs[ru].mp),'RU queue',g.cs[ru].queue.length);},100);
