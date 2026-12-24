const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'../..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(){},onLog(){},refreshSaveState(){}};global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async()=>({ok:true,text:async()=>fs.readFileSync(GAME+'/map.json','utf8')});
let src=['core.js','sim.js','ai.js'].map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n');
// instrument flips with a reason
src=src.replace("function flipHex(h, c) {","function flipHex(h, c, why) { global.FL.push({h,c,day:G.day,why:why||global.WHY});");
src=src.replace("if (ok && any && holder >= 0) flipHex(i, holder);","if (ok && any && holder >= 0) flipHex(i, holder, 'pocket');");
src=src.replace("if (o.d <= 0) { flipHex(h, o.c); delete G.occ[k]; }","if (o.d <= 0) { flipHex(h, o.c, 'occupy'); delete G.occ[k]; }");
src=src.replace("flipHex(t, attC); delete G.occ[t];","flipHex(t, attC, 'battle'); delete G.occ[t];");
src=src.replace("    u._dead = true; G.cs[u.c].cas += u.men;","    u._dead = true; G.cs[u.c].cas += u.men; global.SUR.push({c:u.c,h:from,day:G.day,nbs:[0,1,2,3,4,5].map(k=>M.nb[from*6+k])});");
global.SUR=[];global.FL=[];
vm.runInThisContext(src+';global.A={loadMap,newGame,tickDay,cidx,G:()=>G,M};');
(async()=>{await A.loadMap();A.newGame('TUR','normal');for(let d=1;d<=200;d++)A.tickDay();
const ua=A.cidx('UKR');const s=SUR.filter(x=>x.c===ua);console.log('surrenders',s.length);
const why={};for(const x of s){for(const j of x.nbs){if(j<0)continue;const f=FL.filter(f=>f.h===j&&f.day<=x.day).pop(); const k=f?f.why:'start'; why[k]=(why[k]||0)+1;}}
console.log('how neighbours of surrendered units became enemy:',JSON.stringify(why));
const all={};for(const f of FL){all[f.why]=(all[f.why]||0)+1;}console.log('all flips',JSON.stringify(all));
})();
