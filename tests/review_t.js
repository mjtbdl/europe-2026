const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
const events=[];
global.UI={notify(){},autoPause(){},eventCard(ev){events.push(ev.title); try{ev.options[0].fn()}catch(e){console.log('evfail',ev.title,e.message)}},onLog(){},refreshSaveState(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'];
let src=files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n');
src+=`;global.__setG=x=>{G=x;};global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,cidx,M,Peace,Capital,makePeace,peaceMap};`;
UI.dialog=()=>{}; UI.closeDialog=()=>{};
vm.runInThisContext(src);
const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
(async()=>{ await A.loadMap(); await A.loadWorld(); const M=A.M; let G;
 UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){}};
 const reload=()=>{ const s=serialize(); G=deserialize(s); __setG(G); afterLoad(); battles=new Map(); rebuildIndex(); return G; };
 // 1. a second game in the same session: does the AI still place its brigades?
 A.newGame('DEU','normal'); for(let i=0;i<40;i++) tickDay();
 A.newGame('DEU','normal'); G=A.G(); const rus=cidx('RUS'), ukr=cidx('UKR');
 let orders=0; for(let i=0;i<20;i++){ tickDay(); orders+=G.units.filter(u=>(u.c===rus||u.c===ukr)&&u.path&&u.path.length).length; }
 ok((AI.lastAssign[rus]??-99)<=G.day,'1 AI timers restart in a second game (last assignment day '+AI.lastAssign[rus]+', today '+G.day+', move orders '+orders+')');
 // 2. two allies attack the same hex together
 A.newGame('TUR','normal'); G=A.G(); const P=G.player, ar=cidx('ARM'), az=cidx('AZE'); Pol.declare(az,ar); Pol.declare(P,ar); rebuildIndex();
 let t=-1; for(const h of M.playable){ if(G.ctrl[h]!==ar) continue; let n=0; for(let k=0;k<6;k++) if(M.nb[h*6+k]>=0) n++; if(n>=4){t=h;break;} }
 const nb=[0,1,2,3,4,5].map(k=>M.nb[t*6+k]).filter(x=>x>=0);
 const mv=(c,h)=>{const u=G.units.find(x=>x.c===c&&!x._t); u._t=1; u.h=h; u.path=null; u.org=typeOf(u).org; u.men=4000; G.ctrl[h]=c; u.ord={k:'attack',h:t}; return u;};
 for(const u of G.units) if(nb.includes(u.h)||u.h===t) u.h=M.countries[u.c].cap;
 const d=G.units.find(x=>x.c===ar); d.h=t; d.org=typeOf(d).org; d.men=4000; const a1=mv(P,nb[0]), a2=mv(az,nb[1]); rebuildIndex(); resolveBattles();
 const b=battles.get(t); ok(b&&b.att.includes(a1.id)&&b.att.includes(a2.id),'2 allies fight side by side for one hex (attackers in the battle: '+(b?b.att.length:0)+' of 2)');
 // enemies of each other must not
 // 3. foreign-backed rebels
 const u0=addUnit(ar,'infantry',M.countries[ar].cap,{org:0.8}); const org0=u0.org; const i0=ar; const allies0=G.dip.allies.length; Society2.sponsorRebels(cidx('RUS'),ar,az); ok(u0.org>=org0,'3 foreign weapons make rebels stronger, not weaker (organisation '+org0.toFixed(0)+' -> '+u0.org.toFixed(0)+' of 60)'); G.dip.allies.length=allies0;
 // 4. breakaway stays a frozen conflict and can vote to join
 A.newGame('RUS','normal'); G=A.G(); const R=G.player, est=cidx('EST'); const cl=Pol.startClaim(R,est,Pol.kinRegions(R,est)[0].r); const hs=claimHexes(cl).filter(h=>kinShare(R,h)>=35); for(const h of hs) G.unrest[h]=90;
 const br=Pol.breakaway(cl); if(br.ok){ ClaimsMonthly(); ok((G.dip.frozen||[]).some(f=>f.b===br.i),'4 a breakaway we back is still on record a month later'); World2.ensure(); Nation.daily(); World2.ranking(); ok(G.rank[br.i]!=null,'4b a new state is counted in the world ranking'); } else console.log('breakaway not possible', br.why);
 // 5. port built in play survives save and load, and does not leak into a new game
 const ph=M.playable.find(h=>G.owner[h]===R&&(M.flags[h]&1)&&!(M.flags[h]&2)); Econ.projectDone(R,'port',ph); 
 const flags0=M.flags.slice(); M.flags[ph]&=~2; /* a fresh page loads the map from disk */ reload(); ok(!!(M.flags[ph]&2),'5 a port we built is still there after loading');
 M.flags.set(flags0); A.newGame('RUS','normal'); G=A.G(); ok(!(M.flags[ph]&2),'5b and is gone in a new game');
 // 6. reserves
 const res0=M.countries[R].res; Soc.mobilise(R); const res1=M.countries[R].res; A.newGame('RUS','normal'); ok(M.countries[R].res===res0,'6 reserves are full again in a new game ('+res0+' -> '+res1+' -> '+M.countries[R].res+')'); G=A.G();
 // 7. exhaustion after peace
 G.cs[R].exh=70; for(const w of [...G.wars]) makePeace(w.a,w.b,'white'); for(let i=0;i<365;i++) tickDay(); ok(G.cs[R].exh<60||enemiesOf(R).length>0,'7 war exhaustion fades in a year of peace (70 -> '+G.cs[R].exh.toFixed(0)+')');
 // 8. war score of a new war ignores losses in other wars
 A.newGame('TUR','normal'); G=A.G(); G.cs[rus].cas=300000; Pol.declare(G.player,rus); const w=findWar(G.player,rus); w.ws=undefined; updateWar(w); ok(Math.abs(wsFor(w,G.player))<2,'8 a new war starts at 0 (war score on day one: '+wsFor(w,G.player).toFixed(1)+')');
 // 9. an annexed country disappears
 A.newGame('TUR','normal'); G=A.G(); const c9=cidx('ARM'); Pol.declare(G.player,c9); for(const h of M.playable) if(G.owner[h]===c9) G.ctrl[h]=G.player; hexListsDirty(); makePeace(G.player,c9,'keep'); for(let i=0;i<45;i++) tickDay();
 ok(!G.units.some(u=>u.c===c9),'9 an annexed country has no army left (brigades: '+G.units.filter(u=>u.c===c9).length+')'); ok(!(G.rank[c9]),'9b and is out of the ranking'); ok(!G.dip.allies.some(x=>x.includes(c9))&&!G.dip.claims.some(x=>x.c===c9||x.t===c9),'9c and out of treaties and claims');
 // 10. dead mercenaries cost nothing
 const e=G.ec[G.player]; const n10=e.merc; for(let k=0;k<3;k++){ const u=addUnit(G.player,'infantry',M.countries[G.player].cap); u.merc=1; e.merc++; } Econ.monthly(); const up1=e.last.upkeepNeed; G.units=G.units.filter(u=>!u.merc); Econ.monthly(); const up2=e.last.upkeepNeed; ok(up2<up1*0.98,'10 upkeep falls when mercenaries die ('+up1.toFixed(2)+' -> '+up2.toFixed(2)+')');
 // 11. landing brigades survive a save
 const lu=G.units.find(u=>u.c===G.player); lu.landing=true; lu.ord={k:'attack',h:lu.h}; const lid=lu.id; reload(); ok(G.units.find(u=>u.id===lid).landing===true,'11 a landing in progress survives a save');
 // 12. opportunists respect a truce
 A.newGame('DEU','normal'); G=A.G(); Peace.ensure(); const lg=[]; const L=cidx('ARM'), k=cidx('AZE'); Peace.addTruce(k,L); Pol.setBase(k,L,-100); G.wars.push({a:cidx('RUS'),b:L,start:G.day,ws:50,occA:0.6,occB:0}); World2.ensure(); World2.addGrudge(k,L,100); for(let i=0;i<400;i++) World2.jackals(); ok(!G.log.some(x=>/sees its chance/.test(x.t)&&x.t.startsWith('Azer')),'12 no false attack news during a truce');
 // 13. the player loses everything
 A.newGame('ARM','normal'); G=A.G(); let ended=0; UI.gameOver=()=>{ended++}; const cards=[]; UI.eventCard=ev=>{cards.push(ev.title); try{ev.options[0].fn()}catch(e){}}; const tk=cidx('TUR'); Pol.declare(tk,G.player); for(const h of M.playable) if(G.owner[h]===G.player) G.ctrl[h]=tk; hexListsDirty(); makePeace(tk,G.player,'keep'); cards.length=0; for(let i=0;i<40;i++) tickDay(); ok(ended>0||cards.some(t=>/fallen|no longer|gone|end of/i.test(t)),'13 losing the whole country is acknowledged (cards: '+cards.slice(0,3).join(' | ')+')');
})().catch(e=>console.log('ERR',e.stack));
