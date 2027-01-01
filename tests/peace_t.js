const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
const events=[];
global.UI={notify(){},autoPause(){},eventCard(ev){events.push(ev.title); try{ev.options[0].fn()}catch(e){console.log('evfail',ev.title,e.message)}},onLog(){},refreshSaveState(){}};
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(GAME+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(GAME+'/'+u,'utf8'))});
const files=require('./lib.js').files(GAME);
let src=files.map(f=>fs.readFileSync(path.join(GAME,f),'utf8')).join('\n');
src+=`;global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,cidx,M,Peace,Capital,makePeace,peaceMap};`;
UI.dialog=()=>{}; UI.closeDialog=()=>{};
vm.runInThisContext(src);
const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
(async()=>{ await A.loadMap(); await A.loadWorld(); A.newGame('TUR','normal',2026); const G=A.G(), M=A.M;
 UI.eventCard=function(ev){try{ev.options[0].fn()}catch(e){console.log('card err',e.message)}};
 const P=G.player, ar=A.cidx('ARM'), az=A.cidx('AZE');
 G.dip.allies.push([P, az]); Pol.declare(az, ar); if (!atWar(P, ar)) Pol.declare(P, ar);   // allies by their own choice: a game starts without alliances
 ok(atWar(P,ar)&&atWar(az,ar),'both at war with Armenia');
 const yer=M.countries[ar].cap; const arm=M.playable.filter(h=>G.owner[h]===ar).sort((a,b)=>hx(a)-hx(b));
 // Türkiye takes the west incl. Yerevan, Azerbaijan the east
 for(const h of arm.slice(0,Math.round(arm.length*0.45))) G.ctrl[h]=P;
 for(const h of arm.slice(-Math.round(arm.length*0.2))) G.ctrl[h]=az;
 G.ctrl[yer]=ar; hexListsDirty(); flipHex(yer,P);
 ok(M.countries[ar].cap!==yer && G.caph[ar]===yer, 'Armenia government moved from Yerevan to '+hexName(M.countries[ar].cap));
 ok(capFallen(ar), 'capital counts as fallen');
 ok(G.ctrl[M.countries[ar].cap]===ar, 'new seat is held by Armenia');
 // deals
 const keep=Peace.build(P,ar,{preset:'keep',allies:true}); const ev=Peace.evaluate(keep);
 console.log('keep eval', JSON.stringify({give:Math.round(ev.give),ask:Math.round(ev.ask),ok:ev.ok, allies:keep.allies.map(cname)}));
 ok(keep.allies.includes(az),'Azerbaijan counted as ally in the war');
 const big=Peace.build(P,ar,{preset:'districts',rep:2,dmz:true,gov:'puppet',allies:true}); const ev2=Peace.evaluate(big);
 ok(ev2.ask>ev.ask,'bigger demands cost more ('+Math.round(ev2.ask)+' vs '+Math.round(ev.ask)+')');
 console.log('terms:', Peace.terms(big).join(' | '));
 const info=Peace.landInfo(P,keep.land); console.log('land info', JSON.stringify(info));
 // apply a full deal as after capitulation
 const deal=Peace.build(P,ar,{preset:'keep',rep:1,dmz:true,allies:true,cap:true});
 const debt0=G.ec[ar].debt, debtT=G.ec[P].debt;
 Peace.apply(deal);
 ok(!atWar(P,ar) && !atWar(az,ar),'joint peace ended both wars');
 ok(!!Peace.truce(P,ar) && !!Peace.truce(az,ar),'truces with both');
 ok(G.owner[yer]===P,'Yerevan kept by Türkiye');
 ok(G.owner[M.countries[ar].cap]===ar && G.caph[ar]===M.countries[ar].cap,'Armenia has a permanent new capital: '+hexName(M.countries[ar].cap));
 const z=G.dip.dmz[0]; ok(z && z.c===ar && z.hexes.length>0,'demilitarised zone of '+(z?z.hexes.length:0)+' hexes');
 rebuildIndex(); ok(!G.units.some(u=>u.c===ar && Peace.zoneSet(z).has(u.h)),'no Armenian brigades in the zone');
 ok(!canEnter(ar, z.hexes[0]),'Armenia cannot enter the zone');
 // truce blocks the computer, costs the player
 Pol.declare(ar,P); ok(!atWar(ar,P),'Armenia (computer) does not break the truce');
 const st0=G.so[P].stab; Pol.declare(P,ar); ok(atWar(P,ar) && G.so[P].stab<st0 && !Peace.truce(P,ar),'player breaking truce pays (stab '+Math.round(st0)+'→'+Math.round(G.so[P].stab)+')');
 ok(!G.dip.dmz.some(z=>z.c===ar&&z.by===P),'zone ends when the truce is broken');
 makePeace(P,ar,'white');
 // reparations
 const r=G.dip.rep.find(x=>x.f===ar); ok(!!r,'reparations '+(r?money(r.amt):'')+' a year');
 Peace.abroad(ar,G.ec[ar]); Peace.abroad(P,G.ec[P]); ok(Math.abs(Peace.reps(ar).out-r.amt)<1e-9 && G.ec[ar].repOut>0 && G.ec[P].repIn>0,'Armenia pays');
 // release a nation from Russia
 const rus=A.cidx('RUS'); const rel=Peace.releasable(rus); console.log('releasable from Russia:', rel.map(x=>x.name+' '+x.hexes.length).join(', '));
 Pol.declare(P,rus); for(const h of ownHexes(rus).slice(0,120)) G.ctrl[h]=P; hexListsDirty(); // only a winner that holds land may ask for this
 const d2=Peace.build(P,rus,{preset:'white',rel:rel[0]?rel[0].cul:null,cap:true}); const nc=NC(); Peace.apply(d2);
 ok(NC()===nc+1 && M.countries[nc].n===rel[0].name,'released '+M.countries[nc].n+' with '+ownHexes(nc).length+' hexes, allied: '+Pol.allied(P,nc));
 // coalition capitulation: Georgia attacked by Russia and Armenia; Georgia gives up to both
 const ge=A.cidx('GEO'); Pol.declare(rus, ge); declareWar(ar, ge);
 const gh=M.playable.filter(h=>G.owner[h]===ge); for(const h of gh.slice(0,Math.round(gh.length*0.5))) G.ctrl[h]=rus; G.ctrl[M.countries[ge].cap]=rus; G.cs[ge].exh=80; hexListsDirty();
 Mil2.capitulations(); ok(!atWar(rus,ge)&&!atWar(ar,ge),'Georgia capitulated to Russia and Armenia together');
 // offers without screens: the player takes an offer
 Pol.declare(P, A.cidx('SYR')<0?A.cidx('BGR'):A.cidx('BGR')); const bg=A.cidx('BGR'); Peace.offer(bg,'ask'); ok(!atWar(P,bg),'offer accepted ends the war');
 // save and load keep it all
 const s=JSON.stringify(G, (k,v)=> (v instanceof Float32Array||v instanceof Uint8Array||v instanceof Int8Array||v instanceof Int16Array||v instanceof Uint16Array)?Array.from(v):v);
 ok(s.includes('"truce"') && s.includes('"capx"') && s.includes('"rep"'),'saved fields present');
 for(let i=0;i<60;i++) tickDay();
 ok(true,'60 more days run fine; wars '+G.wars.length);
})().catch(e=>console.log('ERR',e.stack));
