const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
const cards=[];global.UI={notify(){},autoPause(){},eventCard(ev){cards.push(ev.title);try{ev.options[0].fn()}catch(e){console.log('evfail',e.message)}},onLog(){},refreshSaveState(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,serialize,deserialize,afterLoad,G:()=>G,setG:g=>{G=g}};');
(async()=>{
  await A.loadMap(); await A.loadWorld(); A.newGame('DEU','normal');
  for(let d=0;d<100;d++) A.tickDay();
  const g=A.G(); delete g.ops; delete g.cool; delete g.opSeq; delete g.goals; delete g.goalNext; delete g.goalCd; delete g.goalFirst; delete g.story; delete g.ev.next;
  const s=A.serialize(); const o=A.deserialize(s); A.setG(o); A.afterLoad(); cards.length=0;
  for(let d=0;d<60;d++) A.tickDay();
  console.log('old save resumed: day', A.G().day, 'goals', A.G().goals.length, 'cards', cards.join(' | '));
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
