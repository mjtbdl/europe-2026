const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
const cards=[];
global.UI={notify(){},autoPause(){},eventCard(ev){cards.push(ev.title+' | '+ev.options.map(o=>o.label).join(' / '));},onLog(){},refreshSaveState(){},render(){}};global.Snd={play(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,cidx,Pol,atWar};');
(async()=>{ await A.loadMap(); await A.loadWorld(); A.newGame('TUR','normal'); const G=A.G(); const P=G.player, az=A.cidx('AZE'), ar=A.cidx('ARM');
 if(!A.Pol.allied(P,az)) G.dip.allies.push([P,az]);
 console.log('before: cb on ARM?', !!A.Pol.hasCB(P,ar));
 G.day=10; A.Pol.declare(az, ar);
 console.log('cards:', cards);
 const cb=A.Pol.hasCB(P,ar); console.log('after: cb on ARM?', !!cb, 'ally', cb && cb.ally===az);
 const relBefore=A.Pol.rel(P, A.cidx('FRA')); A.Pol.declare(P, ar); console.log('at war', A.atWar(P,ar), 'France relation change', A.Pol.rel(P,A.cidx('FRA'))-relBefore);
})();
