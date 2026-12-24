const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
const dir=process.argv[2]||GAME; const files=process.argv[3]?process.argv[3].split(','):require('./lib.js').files(dir);
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[0].fn()}catch(e){}},onLog(){},refreshSaveState(){},render(){}};global.Snd={play(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(dir+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(dir+'/'+u,'utf8'))});
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,serialize};');
(async()=>{ await A.loadMap(); await A.loadWorld(); A.newGame('TUR','normal',2026);
 for(let d=0;d<200;d++) A.tickDay();
 const days=[]; for(let d=0;d<730;d++){const t=process.hrtime.bigint(); A.tickDay(); days.push(Number(process.hrtime.bigint()-t)/1e6);}
 const s=[...days].sort((a,b)=>a-b); const top=s.slice(-24);
 console.log('median',s[365].toFixed(1),'p95',s[693].toFixed(1),'worst month spikes avg',(top.reduce((a,b)=>a+b,0)/top.length).toFixed(0),'max',s[729].toFixed(0),'wars',A.G().wars.length);
 const t=process.hrtime.bigint(); const str=A.serialize(); console.log('save ms', (Number(process.hrtime.bigint()-t)/1e6).toFixed(0), 'chars', str.length);
})();
