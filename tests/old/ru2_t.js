// who stands on whose land over two years, and how the war in Ukraine goes. args: dir
const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'../..'); // the game folder
const fs=require('fs'),vm=require('vm'); const dir=process.argv[2]||GAME;
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[ev.options.length-1].fn()}catch(e){}},onLog(){},refreshSaveState(){},render(){},dialog(){},closeDialog(){}};global.localStorage={getItem(){return null},setItem(){}};
global.fetch=async u=>({ok:true,text:async()=>fs.readFileSync(dir+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(dir+'/'+u,'utf8'))});
const files='core world names sim ai econ politics society events ops claims local world2 politics2 regimes society2 military2 economy2 events2 peace nation passage'.split(' ').map(f=>f+'.js').filter(f=>fs.existsSync(dir+'/'+f));
vm.runInThisContext(files.map(f=>fs.readFileSync(dir+'/'+f,'utf8')).join('\n'));
(async()=>{await loadMap();await loadWorld();newGame('PRT','normal');G.seed=+process.argv[3]||7;const R=cidx('RUS'),U=cidx('UKR');const n0=ctrlHexes(U).length;const g={};let ms=0;
global.seen={};for(let d=1;d<=730;d++){const t=process.hrtime.bigint();tickDay();ms+=Number(process.hrtime.bigint()-t)/1e6;if(d%10===0){const s={};for(const u of G.units)if(!u.sail&&G.ctrl[u.h]!==u.c&&!atWar(u.c,G.ctrl[u.h])){const k=cname(u.c)+' in '+cname(G.ctrl[u.h]);s[k]=(s[k]||0)+1}for(const k in s){g[k]=g[k]||[0,0];g[k][0]++;g[k][1]=Math.max(g[k][1],s[k])}}
 if(d%60===0)console.log(d,ctrlHexes(U).length,G.wars.filter(w=>w.a===U||w.b===U).map(w=>cname(w.a)+'-'+cname(w.b)+' '+JSON.stringify(w.via||{})).join('; '));if(d%182===0)console.log('day',d,'UKR holds',ctrlHexes(U).length,'of',n0,'war',!!findWar(R,U),'brigades',G.units.filter(u=>u.c===R).length,G.units.filter(u=>u.c===U).length)}
console.log('avg ms/day',(ms/730).toFixed(1),JSON.stringify(g));console.log(G.log.filter(x=>/passage|through to fight|reason for war against|renews/.test(x.t)).map(x=>x.d+': '+x.t).slice(0,12).join('\n'));})();
