const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[0].fn()}catch(e){}},onLog(){},refreshSaveState(){},render(){}};global.Snd={play(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=require('./lib.js').files(GAME);
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,M,serialize,taReplacer};');
(async()=>{ await A.loadMap(); await A.loadWorld(); A.newGame('TUR','normal',2026); for(let d=0;d<400;d++) A.tickDay(); const G=A.G();
 const out=[]; for(const k in G){ out.push([k, JSON.stringify(G[k], A.taReplacer).length]); } out.sort((a,b)=>b[1]-a[1]); console.log(out.slice(0,12));
 const d=[]; for(const k in G.dip){ d.push([k, JSON.stringify(G.dip[k], A.taReplacer).length]); } d.sort((a,b)=>b[1]-a[1]); console.log(d.slice(0,8)); })();
