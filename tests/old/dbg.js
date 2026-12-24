const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'../..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(){},onLog(){},refreshSaveState(){}};global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async()=>({ok:true,text:async()=>fs.readFileSync(GAME+'/map.json','utf8')});
let src=['core.js','sim.js','ai.js'].map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n');
src=src.replace("    u._dead = true; G.cs[u.c].cas += u.men;","    u._dead = true; G.cs[u.c].cas += u.men; global.SUR.push({c:u.c,h:from,nb:[0,1,2,3,4,5].map(k=>{const j=M.nb[from*6+k]; return j<0?'x':(G.ctrl[j]===u.c?'own'+(uAt(j).some(x=>atWar(x.c,u.c))?'+E':''):'E')}).join(','),org:u.org,day:G.day,own:G.ctrl[from]===u.c,mates:uAt(from).filter(x=>x.c===u.c).length, wasOwner:G.owner[from]===u.c, moving:!!(u.path&&u.path.length), ord:u.ord&&u.ord.k});");
global.SUR=[];
vm.runInThisContext(src+';global.A={loadMap,newGame,tickDay,cidx,G:()=>G,M};');
(async()=>{await A.loadMap();A.newGame('TUR','normal');for(let d=1;d<=120;d++)A.tickDay();
const ua=A.cidx('UKR');const s=SUR.filter(x=>x.c===ua);console.log(s.length);console.log(s.slice(0,15).map(x=>x.day+' '+x.nb+' ownhex='+x.own+' mates='+x.mates+' owner='+x.wasOwner+' moving='+x.moving+' ord='+x.ord).join('\n'));})();
